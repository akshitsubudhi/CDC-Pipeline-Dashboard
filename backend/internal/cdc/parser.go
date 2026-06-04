package cdc

import (
	"fmt"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pglogrepl"
)

// ChangeEvent represents a structured WAL database change event.
type ChangeEvent struct {
	ID        string                 `json:"id"`
	Table     string                 `json:"table"`
	Operation string                 `json:"action"` // Maps to "action" in frontend JSON
	Data      map[string]interface{} `json:"data"`
	OldData   map[string]interface{} `json:"oldData,omitempty"`
	Timestamp time.Time              `json:"timestamp"`
	LSN       string                 `json:"lsn"`
}

// Parser parses pgoutput messages and manages relation schema caches.
type Parser struct {
	relations map[uint32]*pglogrepl.RelationMessage
	mu        sync.RWMutex
}

// NewParser creates a new Parser instance.
func NewParser() *Parser {
	return &Parser{
		relations: make(map[uint32]*pglogrepl.RelationMessage),
	}
}

// Parse decodes pgoutput replication payloads into structured ChangeEvents.
func (p *Parser) Parse(walData []byte, lsn pglogrepl.LSN, serverTime time.Time) (*ChangeEvent, error) {
	logicalMsg, err := pglogrepl.Parse(walData)
	if err != nil {
		return nil, fmt.Errorf("failed to parse logical replication message: %w", err)
	}

	lsnStr := fmt.Sprintf("%X/%X", uint32(uint64(lsn)>>32), uint32(lsn))

	p.mu.Lock()
	defer p.mu.Unlock()

	switch msg := logicalMsg.(type) {
	case *pglogrepl.RelationMessage:
		p.relations[msg.RelationID] = msg
		return nil, nil

	case *pglogrepl.InsertMessage:
		rel, ok := p.relations[msg.RelationID]
		if !ok {
			return nil, fmt.Errorf("unknown relation ID: %d", msg.RelationID)
		}
		data := decodeTuple(rel, msg.Tuple)
		return &ChangeEvent{
			ID:        uuid.New().String(),
			Table:     rel.RelationName,
			Operation: "INSERT",
			Data:      data,
			Timestamp: serverTime,
			LSN:       lsnStr,
		}, nil

	case *pglogrepl.UpdateMessage:
		rel, ok := p.relations[msg.RelationID]
		if !ok {
			return nil, fmt.Errorf("unknown relation ID: %d", msg.RelationID)
		}
		data := decodeTuple(rel, msg.NewTuple)
		var oldData map[string]interface{}
		if msg.OldTuple != nil {
			oldData = decodeTuple(rel, msg.OldTuple)
		}
		return &ChangeEvent{
			ID:        uuid.New().String(),
			Table:     rel.RelationName,
			Operation: "UPDATE",
			Data:      data,
			OldData:   oldData,
			Timestamp: serverTime,
			LSN:       lsnStr,
		}, nil

	case *pglogrepl.DeleteMessage:
		rel, ok := p.relations[msg.RelationID]
		if !ok {
			return nil, fmt.Errorf("unknown relation ID: %d", msg.RelationID)
		}
		var oldData map[string]interface{}
		if msg.OldTuple != nil {
			oldData = decodeTuple(rel, msg.OldTuple)
		}
		return &ChangeEvent{
			ID:        uuid.New().String(),
			Table:     rel.RelationName,
			Operation: "DELETE",
			Data:      oldData, // Delete sends the old tuple data representing what was deleted
			Timestamp: serverTime,
			LSN:       lsnStr,
		}, nil
	}

	return nil, nil
}

func decodeTuple(relation *pglogrepl.RelationMessage, tuple *pglogrepl.TupleData) map[string]interface{} {
	data := make(map[string]interface{})
	for idx, col := range tuple.Columns {
		if idx >= len(relation.Columns) {
			break
		}
		colName := relation.Columns[idx].Name
		switch col.DataType {
		case 'n': // null
			data[colName] = nil
		case 'u': // unchanged TOAST
			data[colName] = "[unchanged toast]"
		case 't': // text formatted value
			data[colName] = string(col.Data)
		default:
			data[colName] = string(col.Data)
		}
	}
	return data
}
