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
      // Agents table
      `CREATE TABLE IF NOT EXISTS agents (
        id SERIAL PRIMARY KEY,
        agent_id VARCHAR(255) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        type VARCHAR(50) NOT NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'idle',
        capabilities JSONB NOT NULL DEFAULT '[]',
        current_task VARCHAR(255),
        performance JSONB NOT NULL DEFAULT '{"tasksCompleted": 0, "successRate": 0, "avgResponseTime": 0}',
        last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        config JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`,

      // Tasks table
      `CREATE TABLE IF NOT EXISTS tasks (
        id SERIAL PRIMARY KEY,
        task_id VARCHAR(255) UNIQUE NOT NULL,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        status VARCHAR(50) NOT NULL DEFAULT 'pending',
        priority VARCHAR(20) NOT NULL DEFAULT 'medium',
        assigned_agents JSONB NOT NULL DEFAULT '[]',
        progress INTEGER DEFAULT 0,
        result JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        estimated_completion TIMESTAMP
      )`,

      // Workflows table
      `CREATE TABLE IF NOT EXISTS workflows (
        id SERIAL PRIMARY KEY,
        workflow_id VARCHAR(255) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        status VARCHAR(50) NOT NULL DEFAULT 'draft',
        steps JSONB NOT NULL DEFAULT '[]',
        progress INTEGER DEFAULT 0,
        config JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`,

      // Task assignments table
      `CREATE TABLE IF NOT EXISTS task_assignments (
        id SERIAL PRIMARY KEY,
        task_id VARCHAR(255) NOT NULL,
        agent_id VARCHAR(255) NOT NULL,
        assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        status VARCHAR(50) DEFAULT 'assigned',
        FOREIGN KEY (task_id) REFERENCES tasks(task_id) ON DELETE CASCADE,
        FOREIGN KEY (agent_id) REFERENCES agents(agent_id) ON DELETE CASCADE,
        UNIQUE(task_id, agent_id)
      )`,

      // Agent logs table
      `CREATE TABLE IF NOT EXISTS agent_logs (
        id SERIAL PRIMARY KEY,
        agent_id VARCHAR(255) NOT NULL,
        level VARCHAR(20) NOT NULL,
        message TEXT NOT NULL,
        metadata JSONB,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (agent_id) REFERENCES agents(agent_id) ON DELETE CASCADE
      )`,

      // Create indexes
      `CREATE INDEX IF NOT EXISTS idx_agents_status ON agents(status)`,
      `CREATE INDEX IF NOT EXISTS idx_agents_type ON agents(type)`,
      `CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status)`,
      `CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority)`,
      `CREATE INDEX IF NOT EXISTS idx_workflows_status ON workflows(status)`,
      `CREATE INDEX IF NOT EXISTS idx_task_assignments_task ON task_assignments(task_id)`,
      `CREATE INDEX IF NOT EXISTS idx_task_assignments_agent ON task_assignments(agent_id)`,
      `CREATE INDEX IF NOT EXISTS idx_agent_logs_agent ON agent_logs(agent_id)`,
      `CREATE INDEX IF NOT EXISTS idx_agent_logs_timestamp ON agent_logs(timestamp)`,
    ];

    for (const query of queries) {
      await this.query(query);
    }
  }

  async close() {
    await this.pool.end();
  }
}
