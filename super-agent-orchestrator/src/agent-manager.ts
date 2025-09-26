import { DatabaseManager } from './database.js';

export interface Agent {
  id: string;
  name: string;
  type: 'specialist' | 'coordinator' | 'executor' | 'monitor';
  status: 'active' | 'idle' | 'busy' | 'error';
  capabilities: string[];
  currentTask?: string;
  performance: {
    tasksCompleted: number;
    successRate: number;
    avgResponseTime: number;
  };
  lastActivity: string;
}

export class AgentManager {
  constructor(private db: DatabaseManager) {}

  async getAllAgents(): Promise<Agent[]> {
    const result = await this.db.query(`
      SELECT 
        agent_id as id,
        name,
        type,
        status,
        capabilities,
        current_task as "currentTask",
        performance,
        last_activity as "lastActivity"
      FROM agents 
      ORDER BY created_at DESC
    `);

    return result.rows.map(row => ({
      ...row,
      capabilities: row.capabilities || [],
      performance: row.performance || { tasksCompleted: 0, successRate: 0, avgResponseTime: 0 },
      lastActivity: this.formatLastActivity(row.lastActivity),
    }));
  }

  async getAgent(id: string): Promise<Agent | null> {
    const result = await this.db.query(`
      SELECT 
        agent_id as id,
        name,
        type,
        status,
        capabilities,
        current_task as "currentTask",
        performance,
        last_activity as "lastActivity"
      FROM agents 
      WHERE agent_id = $1
    `, [id]);

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      ...row,
      capabilities: row.capabilities || [],
      performance: row.performance || { tasksCompleted: 0, successRate: 0, avgResponseTime: 0 },
      lastActivity: this.formatLastActivity(row.lastActivity),
    };
  }

  async createAgent(data: Partial<Agent>): Promise<Agent> {
    const agentId = data.id || `agent-${Date.now()}`;
    
    const result = await this.db.query(`
      INSERT INTO agents (
        agent_id, name, type, status, capabilities, 
        current_task, performance, config
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING 
        agent_id as id,
        name,
        type,
        status,
        capabilities,
        current_task as "currentTask",
        performance,
        last_activity as "lastActivity"
    `, [
      agentId,
      data.name || 'New Agent',
      data.type || 'specialist',
      data.status || 'idle',
      JSON.stringify(data.capabilities || []),
      data.currentTask || null,
      JSON.stringify(data.performance || { tasksCompleted: 0, successRate: 0, avgResponseTime: 0 }),
      JSON.stringify(data.config || {})
    ]);

    const row = result.rows[0];
    return {
      ...row,
      capabilities: row.capabilities || [],
      performance: row.performance || { tasksCompleted: 0, successRate: 0, avgResponseTime: 0 },
      lastActivity: this.formatLastActivity(row.lastActivity),
    };
  }

  async updateAgent(id: string, data: Partial<Agent>): Promise<Agent> {
    const fields = [];
    const values = [];
    let paramCount = 1;

    if (data.name !== undefined) {
      fields.push(`name = $${paramCount++}`);
      values.push(data.name);
    }
    if (data.status !== undefined) {
      fields.push(`status = $${paramCount++}`);
      values.push(data.status);
    }
    if (data.capabilities !== undefined) {
      fields.push(`capabilities = $${paramCount++}`);
      values.push(JSON.stringify(data.capabilities));
    }
    if (data.currentTask !== undefined) {
      fields.push(`current_task = $${paramCount++}`);
      values.push(data.currentTask);
    }
    if (data.performance !== undefined) {
      fields.push(`performance = $${paramCount++}`);
      values.push(JSON.stringify(data.performance));
    }

    fields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const result = await this.db.query(`
      UPDATE agents 
      SET ${fields.join(', ')}
      WHERE agent_id = $${paramCount}
      RETURNING 
        agent_id as id,
        name,
        type,
        status,
        capabilities,
        current_task as "currentTask",
        performance,
        last_activity as "lastActivity"
    `, values);

    if (result.rows.length === 0) {
      throw new Error('Agent not found');
    }

    const row = result.rows[0];
    return {
      ...row,
      capabilities: row.capabilities || [],
      performance: row.performance || { tasksCompleted: 0, successRate: 0, avgResponseTime: 0 },
      lastActivity: this.formatLastActivity(row.lastActivity),
    };
  }

  async deleteAgent(id: string): Promise<void> {
    const result = await this.db.query(
      'DELETE FROM agents WHERE agent_id = $1',
      [id]
    );

    if (result.rowCount === 0) {
      throw new Error('Agent not found');
    }
  }

  async deployAgent(id: string): Promise<any> {
    // Update agent status to active
    await this.db.query(`
      UPDATE agents 
      SET status = 'active', last_activity = CURRENT_TIMESTAMP
      WHERE agent_id = $1
    `, [id]);

    // Log deployment
    await this.logAgentActivity(id, 'info', 'Agent deployed successfully');

    return { success: true, status: 'deployed' };
  }

  async stopAgent(id: string): Promise<any> {
    // Update agent status to idle
    await this.db.query(`
      UPDATE agents 
      SET status = 'idle', current_task = NULL, last_activity = CURRENT_TIMESTAMP
      WHERE agent_id = $1
    `, [id]);

    // Log stop
    await this.logAgentActivity(id, 'info', 'Agent stopped');

    return { success: true, status: 'stopped' };
  }

  async getAnalyticsOverview(): Promise<any> {
    const result = await this.db.query(`
      SELECT 
        COUNT(*) as total_agents,
        COUNT(CASE WHEN status = 'active' THEN 1 END) as active_agents,
        COUNT(CASE WHEN status = 'busy' THEN 1 END) as busy_agents,
        COUNT(CASE WHEN status = 'idle' THEN 1 END) as idle_agents,
        COUNT(CASE WHEN status = 'error' THEN 1 END) as error_agents,
        AVG((performance->>'tasksCompleted')::int) as avg_tasks_completed,
        AVG((performance->>'successRate')::float) as avg_success_rate,
        AVG((performance->>'avgResponseTime')::float) as avg_response_time
      FROM agents
    `);

    const stats = result.rows[0];
    
    return {
      totalAgents: parseInt(stats.total_agents),
      activeAgents: parseInt(stats.active_agents),
      busyAgents: parseInt(stats.busy_agents),
      idleAgents: parseInt(stats.idle_agents),
      errorAgents: parseInt(stats.error_agents),
      avgTasksCompleted: Math.round(parseFloat(stats.avg_tasks_completed) || 0),
      avgSuccessRate: Math.round((parseFloat(stats.avg_success_rate) || 0) * 10) / 10,
      avgResponseTime: Math.round((parseFloat(stats.avg_response_time) || 0) * 10) / 10,
    };
  }

  async getPerformanceMetrics(): Promise<any> {
    const result = await this.db.query(`
      SELECT 
        type,
        COUNT(*) as count,
        AVG((performance->>'tasksCompleted')::int) as avg_tasks,
        AVG((performance->>'successRate')::float) as avg_success_rate,
        AVG((performance->>'avgResponseTime')::float) as avg_response_time
      FROM agents 
      GROUP BY type
    `);

    return result.rows.map(row => ({
      type: row.type,
      count: parseInt(row.count),
      avgTasks: Math.round(parseFloat(row.avg_tasks) || 0),
      avgSuccessRate: Math.round((parseFloat(row.avg_success_rate) || 0) * 10) / 10,
      avgResponseTime: Math.round((parseFloat(row.avg_response_time) || 0) * 10) / 10,
    }));
  }

  async logAgentActivity(agentId: string, level: string, message: string, metadata?: any): Promise<void> {
    await this.db.query(`
      INSERT INTO agent_logs (agent_id, level, message, metadata)
      VALUES ($1, $2, $3, $4)
    `, [agentId, level, message, JSON.stringify(metadata || {})]);
  }

  private formatLastActivity(timestamp: Date): string {
    const now = new Date();
    const diff = now.getTime() - new Date(timestamp).getTime();
    const minutes = Math.floor(diff / 60000);
    
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
    
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    
    const days = Math.floor(hours / 24);
    return `${days} day${days > 1 ? 's' : ''} ago`;
  }
}
