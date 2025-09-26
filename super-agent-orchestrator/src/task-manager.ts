import { DatabaseManager } from './database.js';

export interface Task {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'in-progress' | 'completed' | 'failed';
  priority: 'low' | 'medium' | 'high' | 'critical';
  assignedAgents: string[];
  progress: number;
  createdAt: string;
  estimatedCompletion?: string;
  result?: any;
}

export class TaskManager {
  constructor(private db: DatabaseManager) {}

  async getTasks(options: { status?: string; priority?: string; limit: number; offset: number }): Promise<Task[]> {
    let query = `
      SELECT 
        task_id as id,
        title,
        description,
        status,
        priority,
        assigned_agents as "assignedAgents",
        progress,
        result,
        created_at as "createdAt",
        estimated_completion as "estimatedCompletion"
      FROM tasks 
      WHERE 1=1
    `;
    
    const params = [];
    let paramCount = 1;

    if (options.status) {
      query += ` AND status = $${paramCount++}`;
      params.push(options.status);
    }

    if (options.priority) {
      query += ` AND priority = $${paramCount++}`;
      params.push(options.priority);
    }

    query += ` ORDER BY created_at DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    params.push(options.limit, options.offset);

    const result = await this.db.query(query, params);
    return result.rows.map(row => ({
      ...row,
      assignedAgents: row.assignedAgents || [],
      createdAt: new Date(row.createdAt).toISOString(),
    }));
  }

  async getTask(id: string): Promise<Task | null> {
    const result = await this.db.query(`
      SELECT 
        task_id as id,
        title,
        description,
        status,
        priority,
        assigned_agents as "assignedAgents",
        progress,
        result,
        created_at as "createdAt",
        estimated_completion as "estimatedCompletion"
      FROM tasks 
      WHERE task_id = $1
    `, [id]);

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      ...row,
      assignedAgents: row.assignedAgents || [],
      createdAt: new Date(row.createdAt).toISOString(),
    };
  }

  async createTask(data: Partial<Task>): Promise<Task> {
    const taskId = data.id || `task-${Date.now()}`;
    
    const result = await this.db.query(`
      INSERT INTO tasks (
        task_id, title, description, status, priority, 
        assigned_agents, progress, estimated_completion
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING 
        task_id as id,
        title,
        description,
        status,
        priority,
        assigned_agents as "assignedAgents",
        progress,
        result,
        created_at as "createdAt",
        estimated_completion as "estimatedCompletion"
    `, [
      taskId,
      data.title || 'New Task',
      data.description || '',
      data.status || 'pending',
      data.priority || 'medium',
      JSON.stringify(data.assignedAgents || []),
      data.progress || 0,
      data.estimatedCompletion || null
    ]);

    const row = result.rows[0];
    return {
      ...row,
      assignedAgents: row.assignedAgents || [],
      createdAt: new Date(row.createdAt).toISOString(),
    };
  }

  async updateTask(id: string, data: Partial<Task>): Promise<Task> {
    const fields = [];
    const values = [];
    let paramCount = 1;

    if (data.title !== undefined) {
      fields.push(`title = $${paramCount++}`);
      values.push(data.title);
    }
    if (data.description !== undefined) {
      fields.push(`description = $${paramCount++}`);
      values.push(data.description);
    }
    if (data.status !== undefined) {
      fields.push(`status = $${paramCount++}`);
      values.push(data.status);
    }
    if (data.priority !== undefined) {
      fields.push(`priority = $${paramCount++}`);
      values.push(data.priority);
    }
    if (data.progress !== undefined) {
      fields.push(`progress = $${paramCount++}`);
      values.push(data.progress);
    }
    if (data.assignedAgents !== undefined) {
      fields.push(`assigned_agents = $${paramCount++}`);
      values.push(JSON.stringify(data.assignedAgents));
    }
    if (data.result !== undefined) {
      fields.push(`result = $${paramCount++}`);
      values.push(JSON.stringify(data.result));
    }

    fields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const result = await this.db.query(`
      UPDATE tasks 
      SET ${fields.join(', ')}
      WHERE task_id = $${paramCount}
      RETURNING 
        task_id as id,
        title,
        description,
        status,
        priority,
        assigned_agents as "assignedAgents",
        progress,
        result,
        created_at as "createdAt",
        estimated_completion as "estimatedCompletion"
    `, values);

    if (result.rows.length === 0) {
      throw new Error('Task not found');
    }

    const row = result.rows[0];
    return {
      ...row,
      assignedAgents: row.assignedAgents || [],
      createdAt: new Date(row.createdAt).toISOString(),
    };
  }

  async deleteTask(id: string): Promise<void> {
    const result = await this.db.query(
      'DELETE FROM tasks WHERE task_id = $1',
      [id]
    );

    if (result.rowCount === 0) {
      throw new Error('Task not found');
    }
  }

  async assignTask(taskId: string, agentIds: string[]): Promise<any> {
    // Update task assigned agents
    await this.db.query(`
      UPDATE tasks 
      SET assigned_agents = $1, updated_at = CURRENT_TIMESTAMP
      WHERE task_id = $2
    `, [JSON.stringify(agentIds), taskId]);

    // Create task assignments
    for (const agentId of agentIds) {
      await this.db.query(`
        INSERT INTO task_assignments (task_id, agent_id, status)
        VALUES ($1, $2, 'assigned')
        ON CONFLICT (task_id, agent_id) DO UPDATE SET
          status = 'assigned',
          assigned_at = CURRENT_TIMESTAMP
      `, [taskId, agentId]);
    }

    return { success: true, assignedAgents: agentIds };
  }

  async startTask(taskId: string): Promise<any> {
    // Update task status
    await this.db.query(`
      UPDATE tasks 
      SET status = 'in-progress', updated_at = CURRENT_TIMESTAMP
      WHERE task_id = $1
    `, [taskId]);

    // Update agent statuses
    const task = await this.getTask(taskId);
    if (task && task.assignedAgents.length > 0) {
      await this.db.query(`
        UPDATE agents 
        SET status = 'busy', current_task = $1, last_activity = CURRENT_TIMESTAMP
        WHERE agent_id = ANY($2)
      `, [taskId, task.assignedAgents]);
    }

    return { success: true, status: 'started' };
  }

  async completeTask(taskId: string, result: any): Promise<any> {
    // Update task status and result
    await this.db.query(`
      UPDATE tasks 
      SET status = 'completed', progress = 100, result = $1, updated_at = CURRENT_TIMESTAMP
      WHERE task_id = $2
    `, [JSON.stringify(result), taskId]);

    // Update agent statuses and performance
    const task = await this.getTask(taskId);
    if (task && task.assignedAgents.length > 0) {
      await this.db.query(`
        UPDATE agents 
        SET 
          status = 'active', 
          current_task = NULL, 
          last_activity = CURRENT_TIMESTAMP,
          performance = jsonb_set(
            jsonb_set(
              performance, 
              '{tasksCompleted}', 
              to_jsonb((performance->>'tasksCompleted')::int + 1)
            ),
            '{successRate}',
            to_jsonb(
              CASE 
                WHEN (performance->>'tasksCompleted')::int = 0 THEN 100.0
                ELSE ((performance->>'tasksCompleted')::int * (performance->>'successRate')::float + 100.0) / 
                     ((performance->>'tasksCompleted')::int + 1)
              END
            )
          )
        WHERE agent_id = ANY($1)
      `, [task.assignedAgents]);
    }

    return { success: true, status: 'completed', result };
  }

  async failTask(taskId: string, error: any): Promise<any> {
    // Update task status
    await this.db.query(`
      UPDATE tasks 
      SET status = 'failed', result = $1, updated_at = CURRENT_TIMESTAMP
      WHERE task_id = $2
    `, [JSON.stringify({ error }), taskId]);

    // Update agent statuses
    const task = await this.getTask(taskId);
    if (task && task.assignedAgents.length > 0) {
      await this.db.query(`
        UPDATE agents 
        SET status = 'error', current_task = NULL, last_activity = CURRENT_TIMESTAMP
        WHERE agent_id = ANY($1)
      `, [task.assignedAgents]);
    }

    return { success: true, status: 'failed', error };
  }
}
