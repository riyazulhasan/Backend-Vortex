import express from 'express';
import { OrchestratorEngine } from './orchestrator.js';
import { ToolAdapter } from './tool_adapter.js';
import { CheckpointStore } from './checkpoint_store.js';

const router = express.Router();

// Initialize orchestrator components
const toolAdapter = new ToolAdapter();
const checkpointStore = new CheckpointStore();
const orchestrator = new OrchestratorEngine(toolAdapter, checkpointStore);

// Store active runs
const activeRuns = new Map<string, any>();

// Register some basic tools
toolAdapter.register('echo', (args: any) => {
  return { message: args.message || 'Hello from echo tool' };
});

toolAdapter.register('delay', async (args: any) => {
  const delay = args.delay || 1000;
  await new Promise(resolve => setTimeout(resolve, delay));
  return { delayed: delay };
});

toolAdapter.register('math', (args: any) => {
  const { operation, a, b } = args;
  switch (operation) {
    case 'add': return { result: a + b };
    case 'subtract': return { result: a - b };
    case 'multiply': return { result: a * b };
    case 'divide': return { result: b !== 0 ? a / b : 'Error: Division by zero' };
    default: return { error: 'Unknown operation' };
  }
});

// POST /agents/run - Start an agent run (SSE)
router.post('/agents/run', (req, res) => {
  const { team_id, objective, input, dag, budgets, timeouts, tools_allowed, context_refs, hints } = req.body;

  if (!objective) {
    return res.status(400).json({ error: { code: 'MISSING_OBJECTIVE', message: 'Objective is required' } });
  }

  const runId = `run_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  // Set up SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Cache-Control'
  });

  // Store run info
  const runInfo = {
    run_id: runId,
    state: 'running',
    objective,
    created_at: new Date().toISOString(),
    budgets: budgets || {}
  };
  activeRuns.set(runId, runInfo);

  // Set up event listeners
  orchestrator.on('event', (event) => {
    if (event.run_id === runId) {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
      
      if (event.type === 'final') {
        runInfo.state = event.outcome === 'done' ? 'completed' : 'failed';
        runInfo.completed_at = new Date().toISOString();
        res.end();
      }
    }
  });

  // Start the orchestration
  if (dag) {
    orchestrator.run(runId, dag, { budgets, timeouts }).catch(err => {
      res.write(`data: ${JSON.stringify({
        type: 'error',
        run_id: runId,
        error: err.message
      })}\n\n`);
      res.end();
    });
  } else {
    // Simple single-step execution
    const simpleDag = {
      nodes: {
        'step1': {
          id: 'step1',
          role: 'executor',
          tool: 'echo',
          inputs: { message: objective }
        }
      },
      edges: []
    };
    
    orchestrator.run(runId, simpleDag, { budgets, timeouts }).catch(err => {
      res.write(`data: ${JSON.stringify({
        type: 'error',
        run_id: runId,
        error: err.message
      })}\n\n`);
      res.end();
    });
  }
});

// POST /agents/plan - Compile a DAG plan
router.post('/agents/plan', (req, res) => {
  const { objective, input, constraints } = req.body;

  if (!objective) {
    return res.status(400).json({ error: { code: 'MISSING_OBJECTIVE', message: 'Objective is required' } });
  }

  // Simple plan generation based on objective
  const plan = {
    nodes: {
      'analyze': {
        id: 'analyze',
        role: 'analyzer',
        tool: 'echo',
        inputs: { message: `Analyzing: ${objective}` }
      },
      'execute': {
        id: 'execute',
        role: 'executor',
        tool: 'echo',
        inputs: { message: `Executing: ${objective}` }
      }
    },
    edges: [['analyze', 'execute']],
    outputs: ['execute']
  };

  res.json(plan);
});

// POST /agents/cancel - Cancel a run
router.post('/agents/cancel', (req, res) => {
  const { run_id } = req.query;

  if (!run_id || typeof run_id !== 'string') {
    return res.status(400).json({ error: { code: 'MISSING_RUN_ID', message: 'run_id is required' } });
  }

  const run = activeRuns.get(run_id);
  if (!run) {
    return res.status(404).json({ error: { code: 'RUN_NOT_FOUND', message: 'Run not found' } });
  }

  run.state = 'cancelled';
  run.completed_at = new Date().toISOString();

  res.json({ message: 'Run cancelled' });
});

// POST /agents/resume - Resume a paused run
router.post('/agents/resume', (req, res) => {
  const { run_id } = req.query;

  if (!run_id || typeof run_id !== 'string') {
    return res.status(400).json({ error: { code: 'MISSING_RUN_ID', message: 'run_id is required' } });
  }

  const run = activeRuns.get(run_id);
  if (!run) {
    return res.status(404).json({ error: { code: 'RUN_NOT_FOUND', message: 'Run not found' } });
  }

  if (run.state !== 'paused') {
    return res.status(400).json({ error: { code: 'INVALID_STATE', message: 'Run is not paused' } });
  }

  run.state = 'running';
  res.json({ message: 'Run resumed' });
});

// GET /agents/events - Get event history
router.get('/agents/events', (req, res) => {
  const { run_id } = req.query;

  if (!run_id || typeof run_id !== 'string') {
    return res.status(400).json({ error: { code: 'MISSING_RUN_ID', message: 'run_id is required' } });
  }

  const events = checkpointStore.list(run_id);
  res.json(events);
});

// GET /agents/runs/:id - Get run info
router.get('/agents/runs/:id', (req, res) => {
  const { id } = req.params;
  const run = activeRuns.get(id);

  if (!run) {
    return res.status(404).json({ error: { code: 'RUN_NOT_FOUND', message: 'Run not found' } });
  }

  res.json(run);
});

// GET /teams - List teams
router.get('/teams', (req, res) => {
  const teams = [
    {
      team_id: 'default',
      name: 'Default Team',
      pattern: 'homogeneous',
      roles: [
        {
          name: 'executor',
          capabilities: ['execute', 'analyze'],
          tools: ['echo', 'delay', 'math'],
          limits: {}
        }
      ]
    }
  ];

  res.json(teams);
});

// POST /teams - Create/Update team
router.post('/teams', (req, res) => {
  const team = req.body;
  
  // Validate team structure
  if (!team.team_id || !team.name) {
    return res.status(400).json({ error: { code: 'INVALID_TEAM', message: 'team_id and name are required' } });
  }

  res.json({ message: 'Team created/updated' });
});

// GET /tools - List tools
router.get('/tools', (req, res) => {
  const tools = toolAdapter.listTools().map(name => ({
    name,
    version: '1.0.0',
    schema: {},
    retryable: true,
    timeout_ms: 60000
  }));

  res.json(tools);
});

// POST /tools - Register/Update tool
router.post('/tools', (req, res) => {
  const { name, schema, retryable, timeout_ms } = req.body;

  if (!name || !schema) {
    return res.status(400).json({ error: { code: 'INVALID_TOOL', message: 'name and schema are required' } });
  }

  res.json({ message: 'Tool registered/updated' });
});

// POST /tools/invoke - Invoke tool
router.post('/tools/invoke', async (req, res) => {
  const { tool, args } = req.body;

  if (!tool) {
    return res.status(400).json({ error: { code: 'MISSING_TOOL', message: 'tool is required' } });
  }

  try {
    const result = await toolAdapter.invoke(tool, args || {});
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: { code: 'TOOL_ERROR', message: err.message } });
  }
});

export default router;
