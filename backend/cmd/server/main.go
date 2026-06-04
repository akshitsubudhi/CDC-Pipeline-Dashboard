package main

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/yourname/cdc-dashboard/internal/api"
	"github.com/yourname/cdc-dashboard/internal/cdc"
	"github.com/yourname/cdc-dashboard/internal/config"
	"github.com/yourname/cdc-dashboard/internal/hub"
)

func main() {
	log.Println("Starting CDC Dashboard server...")

	// 1. Load Configurations
	cfg := config.Load()

	// 2. Establish Database Connection (using pgxpool)
	poolConfig, err := pgxpool.ParseConfig(cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("Unable to parse database URL: %v", err)
	}

	// Remove replication runtime parameter for standard pool queries
	if poolConfig.ConnConfig.RuntimeParams != nil {
		delete(poolConfig.ConnConfig.RuntimeParams, "replication")
	}

	poolCtx, poolCancel := context.WithTimeout(context.Background(), 10*time.Second)
	pool, err := pgxpool.NewWithConfig(poolCtx, poolConfig)
	poolCancel()

	if err != nil {
		log.Fatalf("Unable to create connection pool: %v", err)
	}
	defer pool.Close()
	log.Println("Connected to Postgres successfully (pgxpool).")

	// Start demo-mode load generator if active
	if os.Getenv("DEMO_MODE") == "true" {
		log.Println("DEMO_MODE=true detected. Bootstrapping background load generator...")
		go cdc.GenerateLoad(pool)
	}

	// 3. Initialize WebSocket Broadcaster Hub
	wsHub := hub.NewHub()
	go wsHub.Run()

	// 4. Initialize Store
	store := api.NewStore()

	// 5. Initialize CDC Channel
	changeEvents := make(chan cdc.ChangeEvent, 1000)

	// 6. Spawn dispatcher routine to record events and broadcast to WebSocket clients
	go func() {
		log.Println("Started background WAL event dispatcher...")
		for event := range changeEvents {
			// Record statistics in the Store
			store.Record(event)

			// Marshal and broadcast event
			data, err := json.Marshal(event)
			if err != nil {
				log.Printf("Failed to marshal change event: %v", err)
				continue
			}
			wsHub.Broadcast(data)
		}
	}()

	// 7. Spawn CDC logical replication listener in a background goroutine
	cdcCtx, cancelCDC := context.WithCancel(context.Background())
	defer cancelCDC()

	cdcListener := cdc.NewListener(cfg, changeEvents)
	go func() {
		log.Println("Starting background CDC replication listener...")
		if err := cdcListener.Start(cdcCtx); err != nil {
			if !errors.Is(err, context.Canceled) && err.Error() != "context canceled" {
				log.Printf("CDC replication listener stopped with error: %v", err)
			} else {
				log.Println("CDC replication listener stopped gracefully.")
			}
		}
	}()

	// 8. Setup Router and HTTP Server
	router := api.NewRouter(wsHub, store)

	server := &http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      router,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
	}

	// 9. Handle Signal Interrupts for Graceful Shutdown
	shutdownChan := make(chan os.Signal, 1)
	signal.Notify(shutdownChan, os.Interrupt, syscall.SIGTERM)

	go func() {
		log.Printf("HTTP Server is listening on port %s...", cfg.Port)
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("HTTP server failed: %v", err)
		}
	}()

	<-shutdownChan
	log.Println("Received termination signal. Shutting down gracefully...")

	// Cancel replication listener context first
	cancelCDC()
	close(changeEvents)

	// Shutdown HTTP Server
	serverCtx, serverCancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer serverCancel()
	if err := server.Shutdown(serverCtx); err != nil {
		log.Printf("HTTP Server shutdown error: %v", err)
	}

	log.Println("Go Server successfully shut down.")
}
