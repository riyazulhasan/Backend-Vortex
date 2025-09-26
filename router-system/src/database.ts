import { Pool } from 'pg';

export class DatabaseManager {
  private pool: Pool;

  constructor() {
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL || 'postgresql://user:password@localhost:5432/vortex_db',
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });
  }

  async query(text: string, params?: any[]) {
    const client = await this.pool.connect();
    try {
      const result = await client.query(text, params);
      return result;
    } finally {
      client.release();
    }
  }

  async initTables() {
    const queries = [
      // Routes table
      `CREATE TABLE IF NOT EXISTS routes (
        id SERIAL PRIMARY KEY,
        route_id VARCHAR(255) UNIQUE NOT NULL,
        path VARCHAR(500) NOT NULL,
        method VARCHAR(10) NOT NULL,
        destination VARCHAR(500) NOT NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'active',
        requests INTEGER DEFAULT 0,
        avg_response_time INTEGER DEFAULT 0,
        error_rate DECIMAL(5,2) DEFAULT 0.0,
        last_accessed TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        config JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`,

      // Load balancers table
      `CREATE TABLE IF NOT EXISTS load_balancers (
        id SERIAL PRIMARY KEY,
        lb_id VARCHAR(255) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        algorithm VARCHAR(50) NOT NULL DEFAULT 'round-robin',
        status VARCHAR(50) NOT NULL DEFAULT 'healthy',
        total_requests INTEGER DEFAULT 0,
        active_connections INTEGER DEFAULT 0,
        config JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`,

      // Servers table
      `CREATE TABLE IF NOT EXISTS servers (
        id SERIAL PRIMARY KEY,
        server_id VARCHAR(255) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        url VARCHAR(500) NOT NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'online',
        load INTEGER DEFAULT 0,
        response_time INTEGER DEFAULT 0,
        uptime DECIMAL(5,2) DEFAULT 100.0,
        lb_id VARCHAR(255),
        config JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (lb_id) REFERENCES load_balancers(lb_id) ON DELETE SET NULL
      )`,

      // Traffic logs table
      `CREATE TABLE IF NOT EXISTS traffic_logs (
        id SERIAL PRIMARY KEY,
        route_id VARCHAR(255),
        server_id VARCHAR(255),
        method VARCHAR(10) NOT NULL,
        path VARCHAR(500) NOT NULL,
        status_code INTEGER NOT NULL,
        response_time INTEGER NOT NULL,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (route_id) REFERENCES routes(route_id) ON DELETE SET NULL,
        FOREIGN KEY (server_id) REFERENCES servers(server_id) ON DELETE SET NULL
      )`,

      // Create indexes
      `CREATE INDEX IF NOT EXISTS idx_routes_path ON routes(path)`,
      `CREATE INDEX IF NOT EXISTS idx_routes_method ON routes(method)`,
      `CREATE INDEX IF NOT EXISTS idx_routes_status ON routes(status)`,
      `CREATE INDEX IF NOT EXISTS idx_servers_lb ON servers(lb_id)`,
      `CREATE INDEX IF NOT EXISTS idx_servers_status ON servers(status)`,
      `CREATE INDEX IF NOT EXISTS idx_traffic_logs_timestamp ON traffic_logs(timestamp)`,
      `CREATE INDEX IF NOT EXISTS idx_traffic_logs_route ON traffic_logs(route_id)`,
    ];

    for (const query of queries) {
      await this.query(query);
    }
  }

  async close() {
    await this.pool.end();
  }
}
