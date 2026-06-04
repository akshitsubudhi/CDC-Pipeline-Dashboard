-- Set replication configuration via ALTER SYSTEM
ALTER SYSTEM SET wal_level = 'logical';

-- Create tables
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT,
    email TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    name TEXT,
    price NUMERIC(10, 2),
    stock INT
);

CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    user_id INT,
    amount NUMERIC(10, 2),
    status TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Set replica identity to FULL so WAL events carry previous column data on UPDATE/DELETE
ALTER TABLE users REPLICA IDENTITY FULL;
ALTER TABLE products REPLICA IDENTITY FULL;
ALTER TABLE orders REPLICA IDENTITY FULL;

-- Create logical replication publication
-- Note: FOR ALL TABLES requires superuser, which the default postgres user is.
CREATE PUBLICATION cdc_pub FOR ALL TABLES;

-- Seed data: 10 rows for users
INSERT INTO users (name, email) VALUES
    ('James Smith', 'james.smith@example.com'),
    ('Mary Johnson', 'mary.johnson@example.com'),
    ('John Williams', 'john.williams@example.com'),
    ('Patricia Brown', 'patricia.brown@example.com'),
    ('Robert Jones', 'robert.jones@example.com'),
    ('Jennifer Garcia', 'jennifer.garcia@example.com'),
    ('Michael Miller', 'michael.miller@example.com'),
    ('Linda Davis', 'linda.davis@example.com'),
    ('William Rodriguez', 'william.rodriguez@example.com'),
    ('Elizabeth Martinez', 'elizabeth.martinez@example.com');

-- Seed data: 10 rows for products
INSERT INTO products (name, price, stock) VALUES
    ('AeroGlow Mechanical Keyboard', 129.99, 45),
    ('PrecisionPro Wireless Mouse', 59.99, 120),
    ('UltraWide 34-inch Monitor', 499.50, 15),
    ('ThunderBolt USB-C Docking Station', 189.99, 30),
    ('CarbonFiber Laptop Stand', 45.00, 80),
    ('HD Noise-Cancelling Headphones', 299.99, 25),
    ('UltraHD 4K Webcam', 89.99, 50),
    ('RGB Desk Pad (XL)', 29.99, 150),
    ('Smart LED Strip Lights', 19.99, 200),
    ('Ergonomic Memory Foam Cushion', 39.99, 65);

-- Seed data: 10 rows for orders
INSERT INTO orders (user_id, amount, status) VALUES
    (1, 189.98, 'COMPLETED'),
    (2, 59.99, 'PENDING'),
    (3, 499.50, 'COMPLETED'),
    (4, 45.00, 'COMPLETED'),
    (5, 478.98, 'PROCESSING'),
    (6, 29.99, 'PENDING'),
    (7, 89.99, 'COMPLETED'),
    (8, 339.98, 'PROCESSING'),
    (9, 19.99, 'COMPLETED'),
    (10, 39.99, 'PENDING');
