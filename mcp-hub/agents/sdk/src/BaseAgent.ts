import { callTool, executeWorkflow, ToolExecutionResult } from "../../orchestrator/src/tools.js";

export interface AgentConfig {
  userId: string;
  sessionId: string;
  model?: string;
  kinds?: string[];
  maxRetries?: number;
  timeout?: number;
  budget?: number;
}

export interface AgentResponse {
  content: string;
  usage: { input: number; output: number };
  contextTokens: number;
  budget: number;
  tools?: ToolExecutionResult[];
  error?: string;
}

export abstract class BaseAgent {
  protected userId: string;
  protected sessionId: string;
  protected model: string;
  protected kinds: string[];
  protected maxRetries: number;
  protected timeout: number;
  protected budget: number;
  protected usedBudget: number = 0;

  constructor(config: AgentConfig) {
    this.userId = config.userId;
    this.sessionId = config.sessionId;
    this.model = config.model || "gpt-4o-mini";
    this.kinds = config.kinds || [];
    this.maxRetries = config.maxRetries || 3;
    this.timeout = config.timeout || 30000;
    this.budget = config.budget || 1.0;
  }

  protected abstract handle(content: string): Promise<any>;

  async think(task: string, temperature = 0.2): Promise<AgentResponse> {
    try {
      // Check budget
      if (this.usedBudget >= this.budget) {
        return {
          content: "Budget exceeded",
          usage: { input: 0, output: 0 },
          contextTokens: 0,
          budget: this.budget,
          error: "Agent budget exceeded"
        };
      }

      // This would integrate with your LLM pipeline
      // For now, we'll simulate the response
      const content = `Simulated response for task: ${task}`;
      const usage = { input: 100, output: 50 };
      const contextTokens = 100;
      const cost = (usage.input + usage.output) * 0.0001; // Simulated cost
      
      this.usedBudget += cost;

      const result = await this.handle(content);
      return { 
        content: result, 
        usage, 
        contextTokens, 
        budget: this.budget - this.usedBudget 
      };
    } catch (error: any) {
      return {
        content: "",
        usage: { input: 0, output: 0 },
        contextTokens: 0,
        budget: this.budget - this.usedBudget,
        error: error.message
      };
    }
  }

  // New: invoke MCP tools transparently
  async useTool(tool: string, params?: Record<string, any>, preferredServer?: string): Promise<ToolExecutionResult> {
    try {
      return await callTool({ tool, params, preferredServer });
    } catch (error: any) {
      return {
        tool,
        params: params || {},
        result: null,
        server: preferredServer || 'default',
        timestamp: new Date().toISOString(),
        executionTime: 0,
        success: false,
        error: error.message
      };
    }
  }

  async executeWorkflow(tools: Array<{ tool: string; params?: any; server?: string }>) {
    try {
      return await executeWorkflow(tools);
    } catch (error: any) {
      return {
        workflow: tools,
        results: [],
        summary: {
          totalTools: tools.length,
          successfulTools: 0,
          failedTools: tools.length,
          totalExecutionTime: 0,
          success: false,
          error: error.message
        },
        timestamp: new Date().toISOString()
      };
    }
  }

  async processWithTools(task: string, tools: Array<{ tool: string; params?: any; server?: string }> = []) {
    try {
      // First, think about the task
      const thought = await this.think(task);
      
      if (thought.error) {
        return { thought, tools: [] };
      }

      // Execute tools if provided
      let toolResults: ToolExecutionResult[] = [];
      if (tools.length > 0) {
        const workflowResult = await this.executeWorkflow(tools);
        toolResults = workflowResult.results;
      }

      return { thought, tools: toolResults };
    } catch (error: any) {
      return {
        thought: {
          content: "",
          usage: { input: 0, output: 0 },
          contextTokens: 0,
          budget: this.budget - this.usedBudget,
          error: error.message
        },
        tools: []
      };
    }
  }

  getBudgetStatus() {
    return {
      total: this.budget,
      used: this.usedBudget,
      remaining: this.budget - this.usedBudget,
      percentage: (this.usedBudget / this.budget) * 100
    };
  }

  resetBudget() {
    this.usedBudget = 0;
  }
}
