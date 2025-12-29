import express from 'express';
import { DynamicTaskGenerator } from './dynamic-task-generator.js';
import { AgentDefinition, TeamDefinition, ToolDefinition } from './dynamic-task-generator.js';

const router = express.Router();
const taskGenerator = new DynamicTaskGenerator();

// Load default definitions from ZIP files
const loadDefaultDefinitions = () => {
  // Load agent definitions
  const reportDrafterAgent: AgentDefinition = {
    name: "report-drafter",
    version: "1.2.0",
    sdk: "vortex-agent-sdk@>=1.0",
    entry: "main.wasm",
    roles: ["tasker", "synthesizer"],
    capabilities: ["rag.read", "files.read", "http.request", "report_generation"],
    tools: [{
      type: "mcp",
      server: "kb-index",
      scopes: ["kb:reports"]
    }],
    routing: { profile: "balanced" },
    context: {
      max_prompt_tokens: 12000,
      max_context_docs: 12
    },
    quotas: {
      cpu_ms: 2000,
      mem_mb: 256,
      wall_ms: 8000,
      tokens: 8000
    },
    policies: ["deny-internet-unknown", "tenant-rls", "pii-redact"],
    artifacts: ["draft.md", "citations.json", "trace.json"],
    eval: {
      suite: "vortex/writing@>=1.1",
      threshold: 0.78
    },
    security: {
      signing: "sigstore-dsse",
      attestations: ["sbom", "slsa"]
    }
  };

  const researchAgent: AgentDefinition = {
    name: "research-specialist",
    version: "1.0.0",
    sdk: "vortex-agent-sdk@>=1.0",
    entry: "research.wasm",
    roles: ["researcher", "analyst"],
    capabilities: ["web_search", "data_analysis", "research_synthesis"],
    tools: [{
      type: "mcp",
      server: "web-search",
      scopes: ["web:research"]
    }],
    routing: { profile: "balanced" },
    context: {
      max_prompt_tokens: 8000,
      max_context_docs: 15
    },
    quotas: {
      cpu_ms: 3000,
      mem_mb: 512,
      wall_ms: 12000,
      tokens: 10000
    },
    policies: ["deny-internet-unknown", "research-ethics"],
    artifacts: ["research_notes.md", "sources.json", "analysis.json"],
    eval: {
      suite: "vortex/research@>=1.0",
      threshold: 0.85
    },
    security: {
      signing: "sigstore-dsse",
      attestations: ["sbom"]
    }
  };

  // Load team definitions
  const quarterlyReportTeam: TeamDefinition = {
    team_id: "quarterly_report_team",
    name: "Quarterly Report Team",
    pattern: "hierarchical",
    roles: [
      {
        name: "researcher",
        capabilities: ["web_search", "data_analysis", "research_synthesis"],
        tools: ["web_search", "data_processor"],
        limits: { max_sources: 50, max_analysis_depth: "deep" }
      },
      {
        name: "planner",
        capabilities: ["task_planning", "workflow_design", "resource_allocation"],
        tools: ["planner_engine", "workflow_designer"],
        limits: { max_parallel_tasks: 5 }
      },
      {
        name: "writer",
        capabilities: ["report_generation", "content_synthesis", "formatting"],
        tools: ["report_generator", "template_engine"],
        limits: { max_report_length: 10000 }
      },
      {
        name: "reviewer",
        capabilities: ["content_review", "quality_assessment", "editing"],
        tools: ["review_engine", "quality_checker"],
        limits: { review_threshold: 0.8 }
      }
    ]
  };

  const dataAnalysisTeam: TeamDefinition = {
    team_id: "data_analysis_team",
    name: "Data Analysis Team",
    pattern: "heterogeneous",
    roles: [
      {
        name: "data_collector",
        capabilities: ["data_collection", "api_integration", "data_validation"],
        tools: ["data_collector", "api_client"],
        limits: { max_data_size: "1GB" }
      },
      {
        name: "data_processor",
        capabilities: ["data_processing", "data_cleaning", "data_transformation"],
        tools: ["data_processor", "etl_engine"],
        limits: { processing_timeout: 3600 }
      },
      {
        name: "data_analyst",
        capabilities: ["statistical_analysis", "data_visualization", "insight_generation"],
        tools: ["statistical_engine", "chart_generator"],
        limits: { max_analysis_complexity: "advanced" }
      }
    ]
  };

  // Load tool definitions
  const webSearchTool: ToolDefinition = {
    name: "web_search",
    version: "1.0.0",
    input: {
      query: { type: "string", required: true },
      max_results: { type: "number", default: 10 },
      language: { type: "string", default: "en" }
    },
    output: {
      results: { type: "array" },
      total_count: { type: "number" },
      search_time: { type: "number" }
    },
    retryable: true,
    timeout_ms: 30000
  };

  const reportGeneratorTool: ToolDefinition = {
    name: "report_generator",
    version: "1.0.0",
    input: {
      template: { type: "string", required: true },
      data: { type: "object", required: true },
      format: { type: "string", enum: ["markdown", "pdf", "docx"] }
    },
    output: {
      report_url: { type: "string" },
      report_id: { type: "string" },
      word_count: { type: "number" }
    },
    retryable: true,
    timeout_ms: 60000
  };

  // Register all definitions
  taskGenerator.registerAgentDefinition(reportDrafterAgent);
  taskGenerator.registerAgentDefinition(researchAgent);
  taskGenerator.registerTeamDefinition(quarterlyReportTeam);
  taskGenerator.registerTeamDefinition(dataAnalysisTeam);
  taskGenerator.registerToolDefinition(webSearchTool);
  taskGenerator.registerToolDefinition(reportGeneratorTool);
};

// Initialize with default definitions
loadDefaultDefinitions();

// POST /api/dynamic-tasks/agents/:agentName/generate
router.post('/agents/:agentName/generate', async (req, res) => {
  try {
    const { agentName } = req.params;
    const context = req.body.context || {};

    const tasks = taskGenerator.generateTasksFromAgent(agentName, context);

    res.json({
      success: true,
      agent: agentName,
      tasks_generated: tasks.length,
      tasks
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});

// POST /api/dynamic-tasks/teams/:teamId/generate
router.post('/teams/:teamId/generate', async (req, res) => {
  try {
    const { teamId } = req.params;
    const { objective, context = {} } = req.body;

    if (!objective) {
      return res.status(400).json({
        success: false,
        error: 'Objective is required'
      });
    }

    const tasks = taskGenerator.generateTasksFromTeam(teamId, objective, context);

    res.json({
      success: true,
      team: teamId,
      objective,
      tasks_generated: tasks.length,
      tasks
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});

// POST /api/dynamic-tasks/teams/:teamId/workflow
router.post('/teams/:teamId/workflow', async (req, res) => {
  try {
    const { teamId } = req.params;
    const { objective, context = {} } = req.body;

    if (!objective) {
      return res.status(400).json({
        success: false,
        error: 'Objective is required'
      });
    }

    const workflow = taskGenerator.generateWorkflowFromTeam(teamId, objective, context);

    res.json({
      success: true,
      team: teamId,
      objective,
      workflow
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});

// POST /api/dynamic-tasks/teams/:teamId/dag
router.post('/teams/:teamId/dag', async (req, res) => {
  try {
    const { teamId } = req.params;
    const { objective, context = {} } = req.body;

    if (!objective) {
      return res.status(400).json({
        success: false,
        error: 'Objective is required'
      });
    }

    const dag = taskGenerator.generateDAGFromTeam(teamId, objective, context);

    res.json({
      success: true,
      team: teamId,
      objective,
      dag
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});

// POST /api/dynamic-tasks/definitions/agent
router.post('/definitions/agent', async (req, res) => {
  try {
    const agentDefinition = req.body;
    taskGenerator.loadAgentDefinitionFromZip(agentDefinition);

    res.json({
      success: true,
      message: `Agent definition '${agentDefinition.name}' registered successfully`
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});

// POST /api/dynamic-tasks/definitions/team
router.post('/definitions/team', async (req, res) => {
  try {
    const teamDefinition = req.body;
    taskGenerator.loadTeamDefinitionFromZip(teamDefinition);

    res.json({
      success: true,
      message: `Team definition '${teamDefinition.name}' registered successfully`
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});

// POST /api/dynamic-tasks/definitions/tool
router.post('/definitions/tool', async (req, res) => {
  try {
    const toolDefinition = req.body;
    taskGenerator.loadToolDefinitionFromZip(toolDefinition);

    res.json({
      success: true,
      message: `Tool definition '${toolDefinition.name}' registered successfully`
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});

// GET /api/dynamic-tasks/templates
router.get('/templates', async (req, res) => {
  try {
    const { category, complexity } = req.query;
    
    let templates = taskGenerator.getAvailableTemplates();
    
    if (category) {
      templates = taskGenerator.getTemplatesByCategory(category as string);
    }
    
    if (complexity) {
      templates = templates.filter(t => t.complexity === complexity);
    }

    res.json({
      success: true,
      templates,
      count: templates.length
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// GET /api/dynamic-tasks/templates/categories
router.get('/templates/categories', async (req, res) => {
  try {
    const templates = taskGenerator.getAvailableTemplates();
    const categories = [...new Set(templates.map(t => t.category))];

    res.json({
      success: true,
      categories
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// POST /api/dynamic-tasks/batch-generate
router.post('/batch-generate', async (req, res) => {
  try {
    const { agents, teams, objective, context = {} } = req.body;

    const results = {
      agent_tasks: {},
      team_tasks: {},
      team_workflows: {},
      team_dags: {}
    };

    // Generate tasks for each agent
    if (agents && Array.isArray(agents)) {
      for (const agentName of agents) {
        try {
          const tasks = taskGenerator.generateTasksFromAgent(agentName, context);
          results.agent_tasks[agentName] = tasks;
        } catch (error: any) {
          results.agent_tasks[agentName] = { error: error.message };
        }
      }
    }

    // Generate tasks, workflows, and DAGs for each team
    if (teams && Array.isArray(teams)) {
      for (const teamId of teams) {
        try {
          const tasks = taskGenerator.generateTasksFromTeam(teamId, objective, context);
          const workflow = taskGenerator.generateWorkflowFromTeam(teamId, objective, context);
          const dag = taskGenerator.generateDAGFromTeam(teamId, objective, context);

          results.team_tasks[teamId] = tasks;
          results.team_workflows[teamId] = workflow;
          results.team_dags[teamId] = dag;
        } catch (error: any) {
          results.team_tasks[teamId] = { error: error.message };
          results.team_workflows[teamId] = { error: error.message };
          results.team_dags[teamId] = { error: error.message };
        }
      }
    }

    res.json({
      success: true,
      objective,
      results
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

export default router;
