import express from 'express';
import cors from 'cors';
import { DatabaseManager } from './database.js';
import { AgentManager } from './agent-manager.js';
import { TaskManager } from './task-manager.js';
import { WorkflowManager } from './workflow-manager.js';

const app = express();
const PORT = process.env.PORT || 3005;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize services
const db = new DatabaseManager();
const agentManager = new AgentManager(db);
const taskManager = new TaskManager(db);
const workflowManager = new WorkflowManager(db);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', service: 'super-agent-orchestrator', timestamp: new Date().toISOString() });
});

// Agent Management APIs
app.get('/agents', async (req, res) => {
  try {
    const agents = await agentManager.getAllAgents();
    res.json({ success: true, data: agents });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/agents/:id', async (req, res) => {
  try {
    const agent = await agentManager.getAgent(req.params.id);
    if (!agent) {
      return res.status(404).json({ success: false, error: 'Agent not found' });
    }
    res.json({ success: true, data: agent });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/agents', async (req, res) => {
  try {
    const agent = await agentManager.createAgent(req.body);
    res.status(201).json({ success: true, data: agent });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.put('/agents/:id', async (req, res) => {
  try {
    const agent = await agentManager.updateAgent(req.params.id, req.body);
    res.json({ success: true, data: agent });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.delete('/agents/:id', async (req, res) => {
  try {
    await agentManager.deleteAgent(req.params.id);
    res.json({ success: true, message: 'Agent deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/agents/:id/deploy', async (req, res) => {
  try {
    const result = await agentManager.deployAgent(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/agents/:id/stop', async (req, res) => {
  try {
    const result = await agentManager.stopAgent(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Task Management APIs
app.get('/tasks', async (req, res) => {
  try {
    const { status, priority, limit = 50, offset = 0 } = req.query;
    const tasks = await taskManager.getTasks({
      status: status as string,
      priority: priority as string,
      limit: Number(limit),
      offset: Number(offset),
    });
    res.json({ success: true, data: tasks });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/tasks/:id', async (req, res) => {
  try {
    const task = await taskManager.getTask(req.params.id);
    if (!task) {
      return res.status(404).json({ success: false, error: 'Task not found' });
    }
    res.json({ success: true, data: task });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/tasks', async (req, res) => {
  try {
    const task = await taskManager.createTask(req.body);
    res.status(201).json({ success: true, data: task });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.put('/tasks/:id', async (req, res) => {
  try {
    const task = await taskManager.updateTask(req.params.id, req.body);
    res.json({ success: true, data: task });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.delete('/tasks/:id', async (req, res) => {
  try {
    await taskManager.deleteTask(req.params.id);
    res.json({ success: true, message: 'Task deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/tasks/:id/assign', async (req, res) => {
  try {
    const { agentIds } = req.body;
    const result = await taskManager.assignTask(req.params.id, agentIds);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.post('/tasks/:id/start', async (req, res) => {
  try {
    const result = await taskManager.startTask(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/tasks/:id/complete', async (req, res) => {
  try {
    const { result: taskResult } = req.body;
    const result = await taskManager.completeTask(req.params.id, taskResult);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Workflow Management APIs
app.get('/workflows', async (req, res) => {
  try {
    const workflows = await workflowManager.getAllWorkflows();
    res.json({ success: true, data: workflows });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/workflows/:id', async (req, res) => {
  try {
    const workflow = await workflowManager.getWorkflow(req.params.id);
    if (!workflow) {
      return res.status(404).json({ success: false, error: 'Workflow not found' });
    }
    res.json({ success: true, data: workflow });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/workflows', async (req, res) => {
  try {
    const workflow = await workflowManager.createWorkflow(req.body);
    res.status(201).json({ success: true, data: workflow });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.put('/workflows/:id', async (req, res) => {
  try {
    const workflow = await workflowManager.updateWorkflow(req.params.id, req.body);
    res.json({ success: true, data: workflow });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.delete('/workflows/:id', async (req, res) => {
  try {
    await workflowManager.deleteWorkflow(req.params.id);
    res.json({ success: true, message: 'Workflow deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/workflows/:id/start', async (req, res) => {
  try {
    const result = await workflowManager.startWorkflow(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/workflows/:id/pause', async (req, res) => {
  try {
    const result = await workflowManager.pauseWorkflow(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/workflows/:id/resume', async (req, res) => {
  try {
    const result = await workflowManager.resumeWorkflow(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Analytics APIs
app.get('/analytics/overview', async (req, res) => {
  try {
    const overview = await agentManager.getAnalyticsOverview();
    res.json({ success: true, data: overview });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/analytics/performance', async (req, res) => {
  try {
    const performance = await agentManager.getPerformanceMetrics();
    res.json({ success: true, data: performance });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Error handling middleware
app.use((error: any, req: any, res: any, next: any) => {
  console.error('Error:', error);
  res.status(500).json({ success: false, error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, error: 'Endpoint not found' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Super Agent Orchestrator API running on port ${PORT}`);
});

export default app;
