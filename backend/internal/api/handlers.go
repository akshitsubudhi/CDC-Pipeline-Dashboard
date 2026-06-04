package api

import (
	"encoding/json"
	"net/http"
	"sync"

	"github.com/yourname/cdc-dashboard/internal/cdc"
	"github.com/yourname/cdc-dashboard/internal/hub"
)

// Store records accumulative statistics of captured events in-memory.
type Store struct {
	mu          sync.RWMutex
	tableCount  map[string]int
	opCount     map[string]int
	totalEvents int
}

// NewStore instantiates a Store.
func NewStore() *Store {
	return &Store{
		tableCount: make(map[string]int),
		opCount:    make(map[string]int),
	}
}

// Record updates stats with details from an incoming change event.
func (s *Store) Record(event cdc.ChangeEvent) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.totalEvents++
	s.tableCount[event.Table]++
	s.opCount[event.Operation]++
}

// TableStats returns a copy of seen tables and their counts.
func (s *Store) TableStats() map[string]int {
	s.mu.RLock()
	defer s.mu.RUnlock()
	stats := make(map[string]int)
	for k, v := range s.tableCount {
		stats[k] = v
	}
	return stats
}

// OpStats returns a copy of operations stats.
func (s *Store) OpStats() map[string]int {
	s.mu.RLock()
	defer s.mu.RUnlock()
	stats := make(map[string]int)
	for k, v := range s.opCount {
		stats[k] = v
	}
	return stats
}

// Total returns the total events count.
func (s *Store) Total() int {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.totalEvents
}

// Handler handles API REST requests.
type Handler struct {
	hub   *hub.Hub
	store *Store
}

// NewHandler creates a Handler.
func NewHandler(h *hub.Hub, s *Store) *Handler {
	return &Handler{
		hub:   h,
		store: s,
	}
}

// ListTables returns list of seen tables in CDC events.
func (h *Handler) ListTables(w http.ResponseWriter, r *http.Request) {
	tableStats := h.store.TableStats()
	tables := make([]string, 0, len(tableStats))
	for table := range tableStats {
		tables = append(tables, table)
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(tables)
}

// GetStats returns total event metrics and connected client counts.
func (h *Handler) GetStats(w http.ResponseWriter, r *http.Request) {
	stats := map[string]interface{}{
		"total_events":      h.store.Total(),
		"events_by_table":   h.store.TableStats(),
		"events_by_op":      h.store.OpStats(),
		"connected_clients": h.hub.ConnectedClients(),
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(stats)
}

// HandleWS upgrades HTTP connection and routes to WebSocket Hub.
func (h *Handler) HandleWS(w http.ResponseWriter, r *http.Request) {
	hub.ServeWS(h.hub, w, r)
}
