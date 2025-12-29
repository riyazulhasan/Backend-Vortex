import { Agent, Task, WorkflowItem } from './types';

export interface AgentDefinition {
  name: string;
  version: string;
  sdk: string;
  entry: string;
  roles: string[];
  capabilities: string[];
  tools: Array<{
    type: string;
    server?: string;
    scopes?: string[];
  }>;
  routing: {
    profile: string;
  };
  context: {
    max_prompt_tokens: number;
    max_context_docs: number;
  };
  quotas: {
    cpu_ms: number;
    mem_mb: number;
    wall_ms: number;
    tokens: number;
  };
  policies: string[];
  artifacts: string[];
  eval: {
    suite: string;
    threshold: number;
  };
  security: {
    signing: string;
    attestations: string[];
  };
}

export interface TeamDefinition {
  team_id: string;
  name: string;
  pattern: 'homogeneous' | 'heterogeneous' | 'hierarchical' | 'market';
  roles: Array<{
    name: string;
    capabilities: string[];
    tools: string[];
    limits: Record<string, any>;
  }>;
}

export interface ToolDefinition {
  name: string;
  version: string;
  input: Record<string, any>;
  output: Record<string, any>;
  retryable: boolean;
  timeout_ms: number;
}

export interface TaskTemplate {
  id: string;
  name: string;
  description: string;
  category: 'research' | 'analysis' | 'generation' | 'review' | 'coordination' | 'execution';
  requiredCapabilities: string[];
  requiredTools: string[];
  estimatedDuration: number;
  complexity: 'low' | 'medium' | 'high';
  dependencies?: string[];
  outputs: string[];
  parameters: Record<string, any>;
}

export class DynamicTaskGenerator {
  private agentDefinitions: Map<string, AgentDefinition> = new Map();
  private teamDefinitions: Map<string, TeamDefinition> = new Map();
  private toolDefinitions: Map<string, ToolDefinition> = new Map();
  private taskTemplates: Map<string, TaskTemplate> = new Map();

  constructor() {
    this.initializeDefaultTemplates();
  }

  private initializeDefaultTemplates() {
    // Research tasks
    this.taskTemplates.set('research_market_analysis', {
      id: 'research_market_analysis',
      name: 'Market Analysis Research',
      description: 'Comprehensive market research and analysis',
      category: 'research',
      requiredCapabilities: ['rag.read', 'http.request', 'data_analysis'],
      requiredTools: ['web_search', 'data_processor'],
      estimatedDuration: 1800, // 30 minutes
      complexity: 'high',
      outputs: ['market_report.md', 'citations.json', 'data_insights.json'],
      parameters: {
        target_market: 'string',
        time_period: 'string',
        depth_level: 'shallow|medium|deep'
      }
    });

    this.taskTemplates.set('research_competitor_analysis', {
      id: 'research_competitor_analysis',
      name: 'Competitor Analysis',
      description: 'Analyze competitor landscape and positioning',
      category: 'research',
      requiredCapabilities: ['web_search', 'data_analysis', 'report_generation'],
      requiredTools: ['competitor_scraper', 'analysis_engine'],
      estimatedDuration: 1200, // 20 minutes
      complexity: 'medium',
      outputs: ['competitor_report.md', 'comparison_matrix.json'],
      parameters: {
        competitors: 'array',
        analysis_depth: 'basic|detailed|comprehensive'
      }
    });

    // Generation tasks
    this.taskTemplates.set('generate_report', {
      id: 'generate_report',
      name: 'Report Generation',
      description: 'Generate comprehensive reports based on research data',
      category: 'generation',
      requiredCapabilities: ['report_generation', 'text_synthesis', 'formatting'],
      requiredTools: ['report_generator', 'template_engine'],
      estimatedDuration: 900, // 15 minutes
      complexity: 'medium',
      dependencies: ['research_market_analysis'],
      outputs: ['final_report.md', 'executive_summary.md'],
      parameters: {
        report_type: 'executive|technical|detailed',
        format: 'markdown|pdf|docx',
        include_charts: 'boolean'
      }
    });

    this.taskTemplates.set('generate_presentation', {
      id: 'generate_presentation',
      name: 'Presentation Generation',
      description: 'Create presentation slides from research data',
      category: 'generation',
      requiredCapabilities: ['presentation_creation', 'visual_design', 'content_synthesis'],
      requiredTools: ['slide_generator', 'chart_creator'],
      estimatedDuration: 600, // 10 minutes
      complexity: 'medium',
      dependencies: ['generate_report'],
      outputs: ['presentation.pptx', 'speaker_notes.md'],
      parameters: {
        slide_count: 'number',
        style: 'corporate|creative|minimal',
        include_animations: 'boolean'
      }
    });

    // Analysis tasks
    this.taskTemplates.set('analyze_data', {
      id: 'analyze_data',
      name: 'Data Analysis',
      description: 'Perform statistical analysis on collected data',
      category: 'analysis',
      requiredCapabilities: ['data_analysis', 'statistics', 'visualization'],
      requiredTools: ['data_processor', 'statistical_engine', 'chart_generator'],
      estimatedDuration: 1500, // 25 minutes
      complexity: 'high',
      outputs: ['analysis_results.json', 'charts.png', 'insights.md'],
      parameters: {
        analysis_type: 'descriptive|inferential|predictive',
        confidence_level: 'number',
        visualization_type: 'bar|line|pie|scatter'
      }
    });

    // Review tasks
    this.taskTemplates.set('review_content', {
      id: 'review_content',
      name: 'Content Review',
      description: 'Review and quality-check generated content',
      category: 'review',
      requiredCapabilities: ['content_review', 'quality_assessment', 'editing'],
      requiredTools: ['review_engine', 'quality_checker'],
      estimatedDuration: 300, // 5 minutes
      complexity: 'low',
      dependencies: ['generate_report'],
      outputs: ['review_feedback.md', 'quality_score.json'],
      parameters: {
        review_criteria: 'array',
        quality_threshold: 'number',
        auto_approve: 'boolean'
      }
    });

    // Coordination tasks
    this.taskTemplates.set('coordinate_team', {
      id: 'coordinate_team',
      name: 'Team Coordination',
      description: 'Coordinate team activities and resource allocation',
      category: 'coordination',
      requiredCapabilities: ['team_management', 'resource_allocation', 'workflow_coordination'],
      requiredTools: ['team_manager', 'resource_allocator'],
      estimatedDuration: 180, // 3 minutes
      complexity: 'low',
      outputs: ['coordination_plan.json', 'resource_allocation.json'],
      parameters: {
        team_size: 'number',
        priority_level: 'low|medium|high|critical',
        deadline: 'datetime'
      }
    });
  }

  registerAgentDefinition(definition: AgentDefinition) {
    this.agentDefinitions.set(definition.name, definition);
  }

  registerTeamDefinition(definition: TeamDefinition) {
    this.teamDefinitions.set(definition.team_id, definition);
  }

  registerToolDefinition(definition: ToolDefinition) {
    this.toolDefinitions.set(definition.name, definition);
  }

  generateTasksFromAgent(agentName: string, context: any): Task[] {
    const agentDef = this.agentDefinitions.get(agentName);
    if (!agentDef) {
      throw new Error(`Agent definition not found: ${agentName}`);
    }

    const tasks: Task[] = [];
    
    // Generate tasks based on agent capabilities
    for (const capability of agentDef.capabilities) {
      const matchingTemplates = Array.from(this.taskTemplates.values())
        .filter(template => template.requiredCapabilities.includes(capability));

      for (const template of matchingTemplates) {
        const task = this.createTaskFromTemplate(template, agentDef, context);
        tasks.push(task);
      }
    }

    return tasks;
  }

  generateTasksFromTeam(teamId: string, objective: string, context: any): Task[] {
    const teamDef = this.teamDefinitions.get(teamId);
    if (!teamDef) {
      throw new Error(`Team definition not found: ${teamId}`);
    }

    const tasks: Task[] = [];
    const roleTasks = new Map<string, Task[]>();

    // Generate tasks for each role in the team
    for (const role of teamDef.roles) {
      const roleTasksList: Task[] = [];
      
      // Find templates that match this role's capabilities
      for (const capability of role.capabilities) {
        const matchingTemplates = Array.from(this.taskTemplates.values())
          .filter(template => template.requiredCapabilities.includes(capability));

        for (const template of matchingTemplates) {
          const task = this.createTaskFromTemplate(template, { 
            name: role.name, 
            capabilities: role.capabilities,
            tools: role.tools 
          } as any, context);
          
          task.assignedAgents = [role.name];
          roleTasksList.push(task);
        }
      }

      roleTasks.set(role.name, roleTasksList);
    }

    // Create coordination tasks based on team pattern
    if (teamDef.pattern === 'hierarchical') {
      const coordinationTask = this.createCoordinationTask(teamDef, objective, context);
      tasks.push(coordinationTask);
    }

    // Add all role tasks
    for (const roleTaskList of roleTasks.values()) {
      tasks.push(...roleTaskList);
    }

    return tasks;
  }

  generateWorkflowFromTeam(teamId: string, objective: string, context: any): WorkflowItem {
    const teamDef = this.teamDefinitions.get(teamId);
    if (!teamDef) {
      throw new Error(`Team definition not found: ${teamId}`);
    }

    const steps = teamDef.roles.map((role, index) => ({
      id: `step-${index + 1}`,
      name: `${role.name} Task`,
      agentType: role.name,
      status: 'pending' as const,
      dependencies: index > 0 ? [`step-${index}`] : []
    }));

    return {
      id: `workflow-${teamId}-${Date.now()}`,
      name: `${teamDef.name} Workflow`,
      description: `Automated workflow for: ${objective}`,
      status: 'active',
      progress: 0,
      steps
    };
  }

  generateDAGFromTeam(teamId: string, objective: string, context: any): any {
    const teamDef = this.teamDefinitions.get(teamId);
    if (!teamDef) {
      throw new Error(`Team definition not found: ${teamId}`);
    }

    const nodes: Record<string, any> = {};
    const edges: [string, string][] = [];

    // Create nodes for each role
    teamDef.roles.forEach((role, index) => {
      const nodeId = role.name.toLowerCase();
      nodes[nodeId] = {
        id: nodeId,
        role: role.name,
        capabilities: role.capabilities,
        tools: role.tools,
        limits: role.limits
      };

      // Create edges based on team pattern
      if (teamDef.pattern === 'hierarchical' && index > 0) {
        const prevRole = teamDef.roles[index - 1];
        edges.push([prevRole.name.toLowerCase(), nodeId]);
      } else if (teamDef.pattern === 'heterogeneous' && index > 0) {
        // Create parallel execution for heterogeneous teams
        const prevRole = teamDef.roles[index - 1];
        edges.push([prevRole.name.toLowerCase(), nodeId]);
      }
    });

    return {
      nodes,
      edges,
      outputs: [teamDef.roles[teamDef.roles.length - 1].name.toLowerCase()],
      metadata: {
        team_id: teamId,
        objective,
        pattern: teamDef.pattern,
        created_at: new Date().toISOString()
      }
    };
  }

  private createTaskFromTemplate(template: TaskTemplate, agent: any, context: any): Task {
    const taskId = `${template.id}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    return {
      id: taskId,
      title: template.name,
      description: template.description,
      status: 'pending',
      priority: this.determinePriority(template.complexity, context),
      assignedAgents: [],
      progress: 0,
      createdAt: new Date().toISOString(),
      estimatedCompletion: this.calculateEstimatedCompletion(template.estimatedDuration),
      metadata: {
        template_id: template.id,
        category: template.category,
        complexity: template.complexity,
        required_capabilities: template.requiredCapabilities,
        required_tools: template.requiredTools,
        parameters: template.parameters,
        dependencies: template.dependencies || [],
        expected_outputs: template.outputs
      }
    };
  }

  private createCoordinationTask(teamDef: TeamDefinition, objective: string, context: any): Task {
    return {
      id: `coordination-${teamDef.team_id}-${Date.now()}`,
      title: `Coordinate ${teamDef.name}`,
      description: `Coordinate team activities for: ${objective}`,
      status: 'pending',
      priority: 'high',
      assignedAgents: ['coordinator'],
      progress: 0,
      createdAt: new Date().toISOString(),
      metadata: {
        team_id: teamDef.team_id,
        team_pattern: teamDef.pattern,
        objective,
        coordination_type: 'team_management'
      }
    };
  }

  private determinePriority(complexity: string, context: any): 'low' | 'medium' | 'high' | 'critical' {
    if (context.urgent) return 'critical';
    if (context.deadline && new Date(context.deadline) < new Date(Date.now() + 24 * 60 * 60 * 1000)) return 'high';
    
    switch (complexity) {
      case 'high': return 'high';
      case 'medium': return 'medium';
      case 'low': return 'low';
      default: return 'medium';
    }
  }

  private calculateEstimatedCompletion(durationSeconds: number): string {
    const completionTime = new Date(Date.now() + durationSeconds * 1000);
    return completionTime.toISOString();
  }

  // Load definitions from ZIP file content
  loadAgentDefinitionFromZip(definition: any) {
    const agentDef: AgentDefinition = {
      name: definition.name,
      version: definition.version,
      sdk: definition.sdk,
      entry: definition.entry,
      roles: definition.roles || [],
      capabilities: definition.capabilities || [],
      tools: definition.tools || [],
      routing: definition.routing || { profile: 'balanced' },
      context: definition.context || { max_prompt_tokens: 4000, max_context_docs: 10 },
      quotas: definition.quotas || { cpu_ms: 2000, mem_mb: 256, wall_ms: 60000, tokens: 4000 },
      policies: definition.policies || [],
      artifacts: definition.artifacts || [],
      eval: definition.eval || { suite: 'default', threshold: 0.7 },
      security: definition.security || { signing: 'none', attestations: [] }
    };

    this.registerAgentDefinition(agentDef);
  }

  loadTeamDefinitionFromZip(definition: any) {
    const teamDef: TeamDefinition = {
      team_id: definition.team_id || definition.name,
      name: definition.name,
      pattern: definition.pattern || 'heterogeneous',
      roles: definition.roles || []
    };

    this.registerTeamDefinition(teamDef);
  }

  loadToolDefinitionFromZip(definition: any) {
    const toolDef: ToolDefinition = {
      name: definition.name,
      version: definition.version || '1.0.0',
      input: definition.input || {},
      output: definition.output || {},
      retryable: definition.retryable !== false,
      timeout_ms: definition.timeout_ms || 60000
    };

    this.registerToolDefinition(toolDef);
  }

  // Get available task templates
  getAvailableTemplates(): TaskTemplate[] {
    return Array.from(this.taskTemplates.values());
  }

  // Get templates by category
  getTemplatesByCategory(category: string): TaskTemplate[] {
    return Array.from(this.taskTemplates.values())
      .filter(template => template.category === category);
  }

  // Get templates by complexity
  getTemplatesByComplexity(complexity: string): TaskTemplate[] {
    return Array.from(this.taskTemplates.values())
      .filter(template => template.complexity === complexity);
  }
}
