# CDC Dashboard

A full-stack, real-time Change Data Capture (CDC) dashboard that monitors and streams PostgreSQL database modifications (INSERT, UPDATE, DELETE) instantly to a React frontend. By tapping into PostgreSQL's Write-Ahead Log (WAL) using logical replication via the `pgoutput` plugin, the Go backend captures transactional commits as they happen and broadcasts them over WebSockets, displaying them in a high-fidelity, responsive timeline chart.

## Architecture

```
                                    +-----------------------+
                                    |     React Frontend    |
                                    |  (Zustand / Recharts) |
                                    +-----------------------+
                                                ^
                                                | WebSockets (ws://)
                                                v
                                    +-----------------------+
                                    |   Go Backend Server   |
                                    |  (CDC Listener/Hub)   |
                                    +-----------------------+
                                         |             ^
                 REST API queries        |             |  Logical replication stream
                 (CORS Allowed)          v             |  (pgoutput protocol)
                                    +-----------------------+
                                    |     PostgreSQL 15     |
                                    |  (wal_level=logical)  |
                                    +-----------------------+
```

## What This Demonstrates

1.  **WAL Logical Replication**: Connecting to PostgreSQL as a replication client to parse native pgoutput message formats (Relations, Inserts, Updates, Deletes) at specific Log Sequence Numbers (LSN).
2.  **WebSocket Broadcast**: Establishing a centralized hub to push event notifications to concurrent browser sessions in real-time.
3.  **Real-Time Data Visualization**: A responsive React interface featuring:
    *   **StatsBar**: Live counting of DML transactions.
    *   **Throughput Chart**: Recharts line chart showing ingestion throughput bucketed in 10-second windows.
    *   **Event Timeline**: Virtualized scrolling feed highlighting new table modifications as they occur.

## Quick Start

1.  Clone the repository and navigate into the folder:
    ```bash
    git clone <repository-url> cdc-dashboard
    cd cdc-dashboard
    ```

2.  Boot up the stack using Docker Compose:
    ```bash
    docker compose up --build
    ```

3.  Open your browser and visit:
    *   **Frontend Dashboard**: [http://localhost:5173](http://localhost:5173)
    *   **Backend Server**: [http://localhost:8080](http://localhost:8080)

## Demo Mode

To run the application with **automated mock write load**, start the containers with the `DEMO_MODE=true` environment flag. This automatically inserts, updates, and deletes random rows across the tables every 500ms so you can see live data stream into the dashboard immediately:

```bash
DEMO_MODE=true docker compose up --build
```

## How to Generate Demo Data Manually

If you prefer to generate writes manually, run this Bash script loop to insert mock user profiles into PostgreSQL every 2 seconds:

```bash
# Set database connection variable
export DATABASE_URL="postgres://postgres:postgres@localhost:5432/postgres?sslmode=disable"

# Execute database insertion loop
while true; do
  psql $DATABASE_URL -c "INSERT INTO users(name, email) VALUES(md5(random()::text), md5(random()::text) || '@test.com')"
  sleep 2
done
```

*Note: Make sure the `postgresql-client` (`psql`) is installed on your local machine to run this script, or execute insertions directly in the PostgreSQL container:*
```bash
docker exec -it cdc-postgres psql -U postgres -d postgres -c "INSERT INTO users(name, email) VALUES('Demo User', 'demo@test.com')"
```
