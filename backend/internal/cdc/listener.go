package cdc

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"

	"github.com/jackc/pglogrepl"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgproto3"
	"github.com/yourname/cdc-dashboard/internal/config"
)

// Listener connects to PostgreSQL logical replication and streams events.
type Listener struct {
	cfg          *config.Config
	changeEvents chan ChangeEvent
}

// NewListener returns a new replication Listener instance.
func NewListener(cfg *config.Config, changeEvents chan ChangeEvent) *Listener {
	return &Listener{
		cfg:          cfg,
		changeEvents: changeEvents,
	}
}

// Start opens a logical replication connection, ensures publication/slot exist,
// and streams WAL events.
func (l *Listener) Start(ctx context.Context) error {
	slotName := "cdc_dashboard_slot"
	publicationName := "cdc_pub"

	// 1. Parse connection string config
	connConfig, err := pgconn.ParseConfig(l.cfg.DatabaseURL)
	if err != nil {
		return fmt.Errorf("failed to parse DatabaseURL: %w", err)
	}

	// 2. Enable logical replication mode
	if connConfig.RuntimeParams == nil {
		connConfig.RuntimeParams = make(map[string]string)
	}
	connConfig.RuntimeParams["replication"] = "database"

	// 3. Connect to database in replication mode
	conn, err := pgconn.ConnectConfig(ctx, connConfig)
	if err != nil {
		return fmt.Errorf("failed to connect to postgres in replication mode: %w", err)
	}
	defer conn.Close(ctx)

	// 4. Ensure publication exists (optional setup fallback)
	res := conn.Exec(ctx, fmt.Sprintf("CREATE PUBLICATION %s FOR ALL TABLES;", publicationName))
	if _, err := res.ReadAll(); err != nil {
		if pge, ok := err.(*pgconn.PgError); ok && pge.Code == "42710" {
			log.Printf("Replication publication %s already exists.", publicationName)
		} else {
			log.Printf("Warning: could not create publication %s: %v", publicationName, err)
		}
	}

	// 5. Get system ID and timeline pos
	sysident, err := pglogrepl.IdentifySystem(ctx, conn)
	if err != nil {
		return fmt.Errorf("IdentifySystem failed: %w", err)
	}

	// 6. Create replication slot if it doesn't exist
	var startLSN pglogrepl.LSN
	slot, err := pglogrepl.CreateReplicationSlot(ctx, conn, slotName, "pgoutput", pglogrepl.CreateReplicationSlotOptions{Temporary: false})
	if err != nil {
		if pge, ok := err.(*pgconn.PgError); ok && pge.Code == "42710" {
			log.Printf("Replication slot %s already exists. Starting from current system LSN.", slotName)
			startLSN = sysident.XLogPos
		} else {
			return fmt.Errorf("CreateReplicationSlot failed: %w", err)
		}
	} else {
		log.Printf("Created replication slot %s successfully at consistent point %s.", slotName, slot.ConsistentPoint)
		startLSN = slot.ConsistentPoint
	}

	// 7. Start logical replication
	pluginArgs := []string{
		"proto_version '1'",
		fmt.Sprintf("publication_names '%s'", publicationName),
	}
	err = pglogrepl.StartReplication(ctx, conn, slotName, startLSN, pglogrepl.StartReplicationOptions{
		PluginArguments: pluginArgs,
	})
	if err != nil {
		return fmt.Errorf("StartReplication failed: %w", err)
	}
	log.Printf("CDC replication started from LSN: %s", startLSN)

	// 8. Event parser and keepalive loop setup
	parser := NewParser()
	lastProcessedLSN := startLSN
	standbyMessageTimeout := 10 * time.Second
	nextStandbyMessageDeadline := time.Now().Add(standbyMessageTimeout)

	for {
		select {
		case <-ctx.Done():
			return ctx.Err()
		default:
		}

		now := time.Now()
		if now.After(nextStandbyMessageDeadline) {
			err = pglogrepl.SendStandbyStatusUpdate(ctx, conn, pglogrepl.StandbyStatusUpdate{
				WALWritePosition:   lastProcessedLSN,
				WALApplyPosition:   lastProcessedLSN,
				WALFlushedPosition: lastProcessedLSN,
				ClientTime:         now,
				ReplyRequested:     false,
			})
			if err != nil {
				return fmt.Errorf("SendStandbyStatusUpdate failed: %w", err)
			}
			nextStandbyMessageDeadline = time.Now().Add(standbyMessageTimeout)
		}

		// Read with deadline to ensure keepalive updates trigger even when idle
		receiveCtx, receiveCancel := context.WithDeadline(ctx, nextStandbyMessageDeadline)
		rawMsg, err := conn.ReceiveMessage(receiveCtx)
		receiveCancel()

		if err != nil {
			if errors.Is(err, context.DeadlineExceeded) {
				continue
			}
			var pgErr *pgconn.ConnectError
			if errors.As(err, &pgErr) || pgconn.Timeout(err) {
				continue
			}
			return fmt.Errorf("ReceiveMessage failed: %w", err)
		}

		if copyData, ok := rawMsg.(*pgproto3.CopyData); ok {
			payload := copyData.Data
			if len(payload) == 0 {
				continue
			}

			switch payload[0] {
			case pglogrepl.PrimaryKeepaliveMessageByte:
				pkm, err := pglogrepl.ParsePrimaryKeepaliveMessage(payload[1:])
				if err != nil {
					log.Printf("ParsePrimaryKeepaliveMessage failed: %v", err)
					continue
				}
				if pkm.ReplyRequested {
					nextStandbyMessageDeadline = time.Now() // Force status update on next iteration
				}

			case pglogrepl.XLogDataByte:
				xld, err := pglogrepl.ParseXLogData(payload[1:])
				if err != nil {
					log.Printf("ParseXLogData failed: %v", err)
					continue
				}

				// Update processed LSN position
				lastProcessedLSN = xld.WALStart + pglogrepl.LSN(len(xld.WALData))

				// Parse WAL binary message
				event, err := parser.Parse(xld.WALData, xld.WALStart, xld.ServerTime)
				if err != nil {
					log.Printf("Failed to parse replication message: %v", err)
					continue
				}

				if event != nil {
					// Send parsed change event to channel
					select {
					case l.changeEvents <- *event:
					case <-ctx.Done():
						return ctx.Err()
					}
				}
			}
		}
	}
}
