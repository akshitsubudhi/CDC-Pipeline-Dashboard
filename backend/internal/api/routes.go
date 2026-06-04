package api

import (
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/yourname/cdc-dashboard/internal/config"
	"github.com/yourname/cdc-dashboard/internal/hub"
)

// NewRouter registers application routes, CORS settings, and timeout policies.
func NewRouter(h *hub.Hub, store *Store) http.Handler {
	r := chi.NewRouter()

	cfg := config.Load()

	// Core middlewares
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(middleware.Timeout(30 * time.Second))
	r.Use(corsMiddleware(cfg.CorsOrigin))

	handler := NewHandler(h, store)

	// API Routes
	r.Get("/api/tables", handler.ListTables)
	r.Get("/api/stats", handler.GetStats)
	r.Get("/ws", handler.HandleWS)

	return r
}

func corsMiddleware(allowedOrigin string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Access-Control-Allow-Origin", allowedOrigin)
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

			if r.Method == "OPTIONS" {
				w.WriteHeader(http.StatusOK)
				return
			}

			next.ServeHTTP(w, r)
		})
	}
}
