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
      // Integrations table
      `CREATE TABLE IF NOT EXISTS integrations (
        id SERIAL PRIMARY KEY,
        integration_id VARCHAR(255) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        type VARCHAR(50) NOT NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'disconnected',
        provider VARCHAR(255) NOT NULL,
        version VARCHAR(50) NOT NULL,
        config JSONB,
        health_score INTEGER DEFAULT 0,
        throughput INTEGER DEFAULT 0,
        latency INTEGER DEFAULT 0,
        error_rate DECIMAL(5,2) DEFAULT 0.0,
        last_sync TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`,

      // System modules table
      `CREATE TABLE IF NOT EXISTS system_modules (
        id SERIAL PRIMARY KEY,
        module_id VARCHAR(255) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'offline',
        cpu_usage INTEGER DEFAULT 0,
        memory_usage INTEGER DEFAULT 0,
        disk_usage INTEGER DEFAULT 0,
        network_usage INTEGER DEFAULT 0,
        uptime VARCHAR(50) DEFAULT '0s',
        last_heartbeat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`,

      // Security policies table
      `CREATE TABLE IF NOT EXISTS security_policies (
        id SERIAL PRIMARY KEY,
        policy_id VARCHAR(255) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        rules JSONB NOT NULL,
        enabled BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`,

      // System logs table
      `CREATE TABLE IF NOT EXISTS system_logs (
        id SERIAL PRIMARY KEY,
        level VARCHAR(20) NOT NULL,
        module VARCHAR(100),
        message TEXT NOT NULL,
        metadata JSONB,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`,

      // Alerts table
      `CREATE TABLE IF NOT EXISTS alerts (
        id SERIAL PRIMARY KEY,
        alert_id VARCHAR(255) UNIQUE NOT NULL,
        type VARCHAR(50) NOT NULL,
        severity VARCHAR(20) NOT NULL,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        status VARCHAR(20) DEFAULT 'active',
        metadata JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        resolved_at TIMESTAMP
      )`,

      // Create indexes
      `CREATE INDEX IF NOT EXISTS idx_integrations_status ON integrations(status)`,
      `CREATE INDEX IF NOT EXISTS idx_integrations_type ON integrations(type)`,
      `CREATE INDEX IF NOT EXISTS idx_modules_status ON system_modules(status)`,
      `CREATE INDEX IF NOT EXISTS idx_logs_timestamp ON system_logs(timestamp)`,
      `CREATE INDEX IF NOT EXISTS idx_logs_level ON system_logs(level)`,
      `CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status)`,
      `CREATE INDEX IF NOT EXISTS idx_alerts_severity ON alerts(severity)`,
    ];

    for (const query of queries) {
      await this.query(query);
    }
  }

  async close() {
    await this.pool.end();
  }
}
