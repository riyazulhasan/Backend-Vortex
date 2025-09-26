import axios from "axios";
import { createErrorResponse, ERROR_CODES } from "../../shared/error-handler.js";

const GATEWAY_URL = process.env.GATEWAY_URL || "http://gateway:8081";
const GATEWAY_JWT = process.env.GATEWAY_JWT || "";

export interface ToolExecutionResult {
  tool: string;
  params: any;
  result: any;
  server: string;
  timestamp: string;
  executionTime: number;
  success: boolean;
  error?: string;
}

export async function callTool(opts: {
  tool: string;
  params?: Record<string, any>;
  preferredServer?: string;
}): Promise<ToolExecutionResult> {
  const startTime = Date.now();
  
  try {
    const { data } = await axios.post(
      `${GATEWAY_URL}/api/tools/execute`,
      { tool: opts.tool, params: opts.params || {}, preferredServer: opts.preferredServer },
      { headers: { Authorization: `Bearer ${GATEWAY_JWT}` }, timeout: 25_000 }
    );
    
    if (!data?.ok) {
      throw new Error(data?.error?.message || data?.error || "Tool execution failed");
    }
    
    const executionTime = Date.now() - startTime;
    
    return {
      tool: opts.tool,
      params: opts.params || {},
      result: data.result,
      server: opts.preferredServer || 'default',
      timestamp: new Date().toISOString(),
      executionTime,
      success: true
    };
  } catch (error: any) {
    const executionTime = Date.now() - startTime;
    
    return {
      tool: opts.tool,
      params: opts.params || {},
      result: null,
      server: opts.preferredServer || 'default',
      timestamp: new Date().toISOString(),
      executionTime,
      success: false,
      error: error.message || 'Unknown error occurred'
    };
  }
}

export async function listTools() {
  try {
    const { data } = await axios.get(
      `${GATEWAY_URL}/api/tools/list`,
      { headers: { Authorization: `Bearer ${GATEWAY_JWT}` }, timeout: 10_000 }
    );
    return data;
  } catch (error: any) {
    throw new Error(`Failed to list tools: ${error.message}`);
  }
}

export async function executeWorkflow(tools: Array<{ tool: string; params?: Record<string, any>; server?: string }>) {
  const results: ToolExecutionResult[] = [];
  const startTime = Date.now();
  
  try {
    // Execute tools sequentially for now (could be parallelized)
    for (const { tool, params, server } of tools) {
      const result = await callTool({ tool, params, preferredServer: server });
      results.push(result);
      
      // Stop on first failure if configured
      if (!result.success && process.env.STOP_ON_FAILURE === 'true') {
        break;
      }
    }
    
    const totalTime = Date.now() - startTime;
    const successCount = results.filter(r => r.success).length;
    
    return {
      workflow: tools,
      results,
      summary: {
        totalTools: tools.length,
        successfulTools: successCount,
        failedTools: tools.length - successCount,
        totalExecutionTime: totalTime,
        success: successCount === tools.length
      },
      timestamp: new Date().toISOString()
    };
  } catch (error: any) {
    return {
      workflow: tools,
      results,
      summary: {
        totalTools: tools.length,
        successfulTools: results.filter(r => r.success).length,
        failedTools: tools.length - results.filter(r => r.success).length,
        totalExecutionTime: Date.now() - startTime,
        success: false,
        error: error.message
      },
      timestamp: new Date().toISOString()
    };
  }
}
