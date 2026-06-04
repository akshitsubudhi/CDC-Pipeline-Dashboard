package config

import (
	"os"
)

// Config holds the application configuration parameters.
type Config struct {
	DatabaseURL string
	Port        string
	CorsOrigin  string
}

// Load reads configuration from environment variables with sensible defaults.
func Load() *Config {
	return &Config{
		DatabaseURL: getEnv("DATABASE_URL", "postgres://postgres:postgres@localhost:5432/postgres?replication=database"),
		Port:        getEnv("PORT", "8080"),
		CorsOrigin:  getEnv("CORS_ORIGIN", "http://localhost:5173"),
	}
}

func getEnv(key, defaultValue string) string {
	if value, exists := os.LookupEnv(key); exists {
		return value
	}
	return defaultValue
}
