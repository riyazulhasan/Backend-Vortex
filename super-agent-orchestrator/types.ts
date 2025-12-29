export interface Agent {
  id: string;
  name: string;
  type: "specialist" | "coordinator" | "executor" | "monitor";
  status: "active" | "idle" | "busy" | "error";
  capabilities: string[];
  currentTask?: string;
  performance: {
    tasksCompleted: number;
    successRate: number;
    avgResponseTime: number;
  };
  lastActivity: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: "pending" | "in-progress" | "completed" | "failed";
  priority: "low" | "medium" | "high" | "critical";
  assignedAgents: string[];
  progress: number;
  createdAt: string;
  estimatedCompletion?: string;
  metadata?: Record<string, any>;
}

export interface WorkflowItem {
  id: string;
  name: string;
  description: string;
  status: "active" | "paused" | "completed";
  steps: Array<{
    id: string;
    name: string;
    agentType: string;
    status: "pending" | "in-progress" | "completed";
    dependencies: string[];
  }>;
  progress: number;
}

export interface AgentRun {
  run_id: string;
  team_id?: string;
  objective: string;
  state: 'pending' | 'running' | 'paused' | 'completed' | 'failed';
  budgets?: {
    latency_ms?: number;
    tokens?: number;
    cost_usd?: number;
  };
  dag?: {
    nodes: Record<string, any>;
    edges: [string, string][];
    outputs?: string[];
  };
  created_at: string;
  completed_at?: string;
}

export interface AgentEvent {
  type: 'planning' | 'message' | 'tool_start' | 'tool_end' | 'critique' | 'checkpoint' | 'handoff' | 'final' | 'heartbeat';
  run_id: string;
  timestamp?: string;
  payload?: any;
}

export interface AgentRunRequest {
  team_id?: string;
  objective: string;
  input?: any;
  dag?: any;
  budgets?: {
    latency_ms?: number;
    tokens?: number;
    cost_usd?: number;
  };
  timeouts?: {
    overall_ms?: number;
    per_tool_ms?: number;
  };
  tools_allowed?: string[];
  context_refs?: string[];
  hints?: any;
}

export interface Team {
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

export interface Tool {
  name: string;
  version: string;
  input: Record<string, any>;
  output: Record<string, any>;
  retryable: boolean;
  timeout_ms: number;
}

export interface DAGNode {
  id: string;
  role: string;
  tool?: string;
  inputs?: Record<string, any>;
}

export interface DAG {
  nodes: Record<string, DAGNode>;
  edges: [string, string][];
  outputs?: string[];
}

export interface RunOptions {
  budgets?: {
    latency_ms?: number;
    tokens?: number;
    cost_usd?: number;
  };
  timeouts?: {
    overall_ms?: number;
    per_tool_ms?: number;
  };
}
