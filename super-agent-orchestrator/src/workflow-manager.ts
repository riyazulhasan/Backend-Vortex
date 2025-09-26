import { DatabaseManager } from './database.js';

export interface WorkflowStep {
  id: string;
  name: string;
  agentType: string;
  status: 'pending' | 'in-progress' | 'completed';
  dependencies: string[];
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  status: 'draft' | 'active' | 'paused' | 'completed';
  steps: WorkflowStep[];
  progress: number;
  config?: any;
}

export class WorkflowManager {
  constructor(private db: DatabaseManager) {}

  async getAllWorkflows(): Promise<Workflow[]> {
    const result = await this.db.query(`
      SELECT 
        workflow_id as id,
        name,
        description,
        status,
        steps,
        progress,
        config
      FROM workflows 
      ORDER BY created_at DESC
    `);

    return result.rows.map(row => ({
      ...row,
      steps: row.steps || [],
      config: row.config || {},
    }));
  }

  async getWorkflow(id: string): Promise<Workflow | null> {
    const result = await this.db.query(`
      SELECT 
        workflow_id as id,
        name,
        description,
        status,
        steps,
        progress,
        config
      FROM workflows 
      WHERE workflow_id = $1
    `, [id]);

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      ...row,
      steps: row.steps || [],
      config: row.config || {},
    };
  }

  async createWorkflow(data: Partial<Workflow>): Promise<Workflow> {
    const workflowId = data.id || `workflow-${Date.now()}`;
    
    const result = await this.db.query(`
      INSERT INTO workflows (
        workflow_id, name, description, status, steps, progress, config
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING 
        workflow_id as id,
        name,
        description,
        status,
        steps,
        progress,
        config
    `, [
      workflowId,
      data.name || 'New Workflow',
      data.description || '',
      data.status || 'draft',
      JSON.stringify(data.steps || []),
      data.progress || 0,
      JSON.stringify(data.config || {})
    ]);

    const row = result.rows[0];
    return {
      ...row,
      steps: row.steps || [],
      config: row.config || {},
    };
  }

  async updateWorkflow(id: string, data: Partial<Workflow>): Promise<Workflow> {
    const fields = [];
    const values = [];
    let paramCount = 1;

    if (data.name !== undefined) {
      fields.push(`name = $${paramCount++}`);
      values.push(data.name);
    }
    if (data.description !== undefined) {
      fields.push(`description = $${paramCount++}`);
      values.push(data.description);
    }
    if (data.status !== undefined) {
      fields.push(`status = $${paramCount++}`);
      values.push(data.status);
    }
    if (data.steps !== undefined) {
      fields.push(`steps = $${paramCount++}`);
      values.push(JSON.stringify(data.steps));
    }
    if (data.progress !== undefined) {
      fields.push(`progress = $${paramCount++}`);
      values.push(data.progress);
    }
    if (data.config !== undefined) {
      fields.push(`config = $${paramCount++}`);
      values.push(JSON.stringify(data.config));
    }

    fields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const result = await this.db.query(`
      UPDATE workflows 
      SET ${fields.join(', ')}
      WHERE workflow_id = $${paramCount}
      RETURNING 
        workflow_id as id,
        name,
        description,
        status,
        steps,
        progress,
        config
    `, values);

    if (result.rows.length === 0) {
      throw new Error('Workflow not found');
    }

    const row = result.rows[0];
    return {
      ...row,
      steps: row.steps || [],
      config: row.config || {},
    };
  }

  async deleteWorkflow(id: string): Promise<void> {
    const result = await this.db.query(
      'DELETE FROM workflows WHERE workflow_id = $1',
      [id]
    );

    if (result.rowCount === 0) {
      throw new Error('Workflow not found');
    }
  }

  async startWorkflow(id: string): Promise<any> {
    const workflow = await this.getWorkflow(id);
    if (!workflow) {
      throw new Error('Workflow not found');
    }

    // Update workflow status
    await this.db.query(`
      UPDATE workflows 
      SET status = 'active', updated_at = CURRENT_TIMESTAMP
      WHERE workflow_id = $1
    `, [id]);

    // Start first step
    if (workflow.steps.length > 0) {
      const firstStep = workflow.steps[0];
      await this.startWorkflowStep(id, firstStep.id);
    }

    return { success: true, status: 'started' };
  }

  async pauseWorkflow(id: string): Promise<any> {
    await this.db.query(`
      UPDATE workflows 
      SET status = 'paused', updated_at = CURRENT_TIMESTAMP
      WHERE workflow_id = $1
    `, [id]);

    return { success: true, status: 'paused' };
  }

  async resumeWorkflow(id: string): Promise<any> {
    await this.db.query(`
      UPDATE workflows 
      SET status = 'active', updated_at = CURRENT_TIMESTAMP
      WHERE workflow_id = $1
    `, [id]);

    return { success: true, status: 'resumed' };
  }

  async startWorkflowStep(workflowId: string, stepId: string): Promise<any> {
    const workflow = await this.getWorkflow(workflowId);
    if (!workflow) {
      throw new Error('Workflow not found');
    }

    const stepIndex = workflow.steps.findIndex(step => step.id === stepId);
    if (stepIndex === -1) {
      throw new Error('Step not found');
    }

    const step = workflow.steps[stepIndex];
    
    // Check dependencies
    const dependenciesMet = step.dependencies.every(depId => {
      const depStep = workflow.steps.find(s => s.id === depId);
      return depStep && depStep.status === 'completed';
    });

    if (!dependenciesMet) {
      throw new Error('Dependencies not met');
    }

    // Update step status
    workflow.steps[stepIndex].status = 'in-progress';
    
    await this.db.query(`
      UPDATE workflows 
      SET steps = $1, updated_at = CURRENT_TIMESTAMP
      WHERE workflow_id = $2
    `, [JSON.stringify(workflow.steps), workflowId]);

    // Simulate step execution
    setTimeout(async () => {
      await this.completeWorkflowStep(workflowId, stepId);
    }, Math.random() * 5000 + 2000); // 2-7 seconds

    return { success: true, status: 'started' };
  }

  async completeWorkflowStep(workflowId: string, stepId: string): Promise<any> {
    const workflow = await this.getWorkflow(workflowId);
    if (!workflow) {
      throw new Error('Workflow not found');
    }

    const stepIndex = workflow.steps.findIndex(step => step.id === stepId);
    if (stepIndex === -1) {
      throw new Error('Step not found');
    }

    // Update step status
    workflow.steps[stepIndex].status = 'completed';
    
    // Calculate overall progress
    const completedSteps = workflow.steps.filter(step => step.status === 'completed').length;
    const progress = Math.round((completedSteps / workflow.steps.length) * 100);

    // Check if workflow is complete
    const isComplete = workflow.steps.every(step => step.status === 'completed');
    const status = isComplete ? 'completed' : 'active';

    await this.db.query(`
      UPDATE workflows 
      SET steps = $1, progress = $2, status = $3, updated_at = CURRENT_TIMESTAMP
      WHERE workflow_id = $4
    `, [JSON.stringify(workflow.steps), progress, status, workflowId]);

    // Start next step if workflow is still active
    if (!isComplete) {
      const nextStep = workflow.steps.find(step => 
        step.status === 'pending' && 
        step.dependencies.every(depId => {
          const depStep = workflow.steps.find(s => s.id === depId);
          return depStep && depStep.status === 'completed';
        })
      );

      if (nextStep) {
        setTimeout(async () => {
          await this.startWorkflowStep(workflowId, nextStep.id);
        }, 1000);
      }
    }

    return { success: true, status: 'completed', progress };
  }

  async getWorkflowAnalytics(): Promise<any> {
    const result = await this.db.query(`
      SELECT 
        COUNT(*) as total_workflows,
        COUNT(CASE WHEN status = 'active' THEN 1 END) as active_workflows,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_workflows,
        COUNT(CASE WHEN status = 'paused' THEN 1 END) as paused_workflows,
        AVG(progress) as avg_progress
      FROM workflows
    `);

    const stats = result.rows[0];
    
    return {
      totalWorkflows: parseInt(stats.total_workflows),
      activeWorkflows: parseInt(stats.active_workflows),
      completedWorkflows: parseInt(stats.completed_workflows),
      pausedWorkflows: parseInt(stats.paused_workflows),
      avgProgress: Math.round(parseFloat(stats.avg_progress) || 0),
    };
  }
}
