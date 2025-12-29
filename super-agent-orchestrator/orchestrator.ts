import { EventEmitter } from 'events';
import { BudgetManager } from './budget.js';
import { ToolAdapter } from './tool_adapter.js';
import { CheckpointStore } from './checkpoint_store.js';

export type Node = { 
  id: string; 
  role: string; 
  tool?: string; 
  inputs?: Record<string, any> 
};

export type DAG = { 
  nodes: Record<string, Node>; 
  edges: [string, string][]; 
  outputs?: string[] 
};

export type RunOpts = { 
  budgets?: { 
    latency_ms?: number; 
    tokens?: number; 
    cost_usd?: number 
  }; 
  timeouts?: { 
    overall_ms?: number; 
    per_tool_ms?: number 
  } 
};

export class OrchestratorEngine extends EventEmitter {
  budget: BudgetManager;
  tools: ToolAdapter;
  cps: CheckpointStore;

  constructor(tools: ToolAdapter, cps: CheckpointStore) {
    super();
    this.budget = new BudgetManager();
    this.tools = tools;
    this.cps = cps;
  }

  async run(run_id: string, dag: DAG, opts: RunOpts = {}) {
    const start = Date.now();
    
    // Emit planning event
    this.emit('event', { 
      type: 'planning', 
      run_id, 
      plan: Object.keys(dag.nodes).map(k => dag.nodes[k]) 
    });

    // Calculate in-degrees for topological sort
    const indeg = new Map<string, number>();
    Object.keys(dag.nodes).forEach(n => indeg.set(n, 0));
    
    for (const [a, b] of dag.edges) {
      indeg.set(b, (indeg.get(b) || 0) + 1);
    }

    // Find ready nodes (no dependencies)
    const ready = Object.keys(dag.nodes).filter(n => (indeg.get(n) || 0) === 0);
    const q = [...ready];
    const done = new Set<string>();

    while (q.length) {
      const id = q.shift()!;
      const node = dag.nodes[id];

      if (node.tool) {
        const args = node.inputs || {};
        
        // Emit tool start event
        this.emit('event', { 
          type: 'tool_start', 
          run_id, 
          tool: node.tool, 
          args 
        });

        const t0 = Date.now();
        
        try {
          const out = await this.tools.invoke(
            node.tool, 
            args, 
            opts.timeouts?.per_tool_ms || 60000
          );
          
          const latency_ms = Date.now() - t0;
          this.budget.addLatency(latency_ms);
          
          // Emit tool end event
          this.emit('event', { 
            type: 'tool_end', 
            run_id, 
            tool: node.tool, 
            status: 'ok', 
            output: out, 
            latency_ms 
          });

          // Save checkpoint
          const ck = this.cps.save(run_id, { node: id, output: out });
          this.emit('event', { 
            type: 'checkpoint', 
            run_id, 
            checkpoint_id: ck, 
            artifacts: [] 
          });
        } catch (e: any) {
          this.emit('event', { 
            type: 'tool_end', 
            run_id, 
            tool: node.tool, 
            status: 'error', 
            output: String(e) 
          });
          
          // Stop on error
          this.emit('event', { 
            type: 'final', 
            run_id, 
            text: 'failed', 
            outcome: 'failed', 
            usage: { latency_ms: Date.now() - start } 
          });
          return;
        }
      }

      done.add(id);

      // Update dependencies
      for (const [a, b] of dag.edges) {
        if (a === id) {
          const d = (indeg.get(b) || 0) - 1;
          indeg.set(b, d);
          if (d === 0) q.push(b);
        }
      }

      // Check budget constraints
      if (opts.budgets?.latency_ms && (Date.now() - start) > opts.budgets.latency_ms) {
        this.emit('event', { 
          type: 'final', 
          run_id, 
          text: 'budget_exceeded', 
          outcome: 'budget_exceeded', 
          usage: { latency_ms: Date.now() - start } 
        });
        return;
      }
    }

    // Emit final success event
    this.emit('event', { 
      type: 'final', 
      run_id, 
      text: 'done', 
      outcome: 'done', 
      usage: { latency_ms: Date.now() - start } 
    });
  }
}
