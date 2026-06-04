package cdc

import (
	"context"
	"fmt"
	"math/rand"
	"os"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// GenerateLoad inserts, updates, and deletes random rows every 500ms if DEMO_MODE=true.
func GenerateLoad(db *pgxpool.Pool) {
	if os.Getenv("DEMO_MODE") != "true" {
		return
	}

	r := rand.New(rand.NewSource(time.Now().UnixNano()))
	ctx := context.Background()

	tables := []string{"users", "products", "orders"}
	ops := []string{"INSERT", "UPDATE", "DELETE"}

	firstNames := []string{"Alex", "Chris", "Jordan", "Taylor", "Morgan", "Sam", "Jamie", "Pat"}
	lastNames := []string{"Miller", "Smith", "Johnson", "Davis", "Brown", "Wilson", "Thomas"}
	statuses := []string{"PENDING", "PROCESSING", "COMPLETED"}
	productNames := []string{"Mouse", "Keyboard", "Headphones", "Monitor", "Dock", "Stand"}

	ticker := time.NewTicker(500 * time.Millisecond)
	defer ticker.Stop()

	for range ticker.C {
		table := tables[r.Intn(len(tables))]
		op := ops[r.Intn(len(ops))]

		switch table {
		case "users":
			switch op {
			case "INSERT":
				name := fmt.Sprintf("%s %s", firstNames[r.Intn(len(firstNames))], lastNames[r.Intn(len(lastNames))])
				email := fmt.Sprintf("%s.%d@example.com", firstNames[r.Intn(len(firstNames))], r.Intn(100000))
				_, _ = db.Exec(ctx, "INSERT INTO users (name, email) VALUES ($1, $2)", name, email)
			case "UPDATE":
				name := fmt.Sprintf("%s %s", firstNames[r.Intn(len(firstNames))], lastNames[r.Intn(len(lastNames))])
				_, _ = db.Exec(ctx, "UPDATE users SET name = $1 WHERE id = (SELECT id FROM users ORDER BY random() LIMIT 1)", name)
			case "DELETE":
				var count int
				_ = db.QueryRow(ctx, "SELECT count(*) FROM users").Scan(&count)
				if count > 5 {
					_, _ = db.Exec(ctx, "DELETE FROM users WHERE id = (SELECT id FROM users ORDER BY random() LIMIT 1)")
				} else {
					// Fallback to INSERT if count is low
					name := fmt.Sprintf("%s %s", firstNames[r.Intn(len(firstNames))], lastNames[r.Intn(len(lastNames))])
					email := fmt.Sprintf("%s.%d@example.com", firstNames[r.Intn(len(firstNames))], r.Intn(100000))
					_, _ = db.Exec(ctx, "INSERT INTO users (name, email) VALUES ($1, $2)", name, email)
				}
			}

		case "products":
			switch op {
			case "INSERT":
				name := fmt.Sprintf("Demo %s %d", productNames[r.Intn(len(productNames))], r.Intn(100))
				price := float64(r.Intn(500)) + 0.99
				stock := r.Intn(100)
				_, _ = db.Exec(ctx, "INSERT INTO products (name, price, stock) VALUES ($1, $2, $3)", name, price, stock)
			case "UPDATE":
				price := float64(r.Intn(500)) + 0.99
				stock := r.Intn(100)
				_, _ = db.Exec(ctx, "UPDATE products SET price = $1, stock = $2 WHERE id = (SELECT id FROM products ORDER BY random() LIMIT 1)", price, stock)
			case "DELETE":
				var count int
				_ = db.QueryRow(ctx, "SELECT count(*) FROM products").Scan(&count)
				if count > 5 {
					_, _ = db.Exec(ctx, "DELETE FROM products WHERE id = (SELECT id FROM products ORDER BY random() LIMIT 1)")
				}
			}

		case "orders":
			switch op {
			case "INSERT":
				amount := float64(r.Intn(1000)) + 0.50
				status := statuses[r.Intn(len(statuses))]
				var userId int
				err := db.QueryRow(ctx, "SELECT id FROM users ORDER BY random() LIMIT 1").Scan(&userId)
				if err == nil {
					_, _ = db.Exec(ctx, "INSERT INTO orders (user_id, amount, status) VALUES ($1, $2, $3)", userId, amount, status)
				}
			case "UPDATE":
				status := statuses[r.Intn(len(statuses))]
				_, _ = db.Exec(ctx, "UPDATE orders SET status = $1 WHERE id = (SELECT id FROM orders ORDER BY random() LIMIT 1)", status)
			case "DELETE":
				var count int
				_ = db.QueryRow(ctx, "SELECT count(*) FROM orders").Scan(&count)
				if count > 5 {
					_, _ = db.Exec(ctx, "DELETE FROM orders WHERE id = (SELECT id FROM orders ORDER BY random() LIMIT 1)")
				}
			}
		}
	}
}
