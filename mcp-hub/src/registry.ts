import { CFG, McpServerConfig } from "./config.js";
import { McpClient } from "./mcpClient.js";

export class McpRegistry {
  private clients = new Map<string, McpClient>();

  constructor(private log: (o: any) => void) {}

  async loadFromEnv() {
    const list: McpServerConfig[] = JSON.parse(CFG.SERVERS_JSON);
    await this.reload(list);
  }

  async reload(list: McpServerConfig[]) {
    // close missing
    const incomingIds = new Set(list.map(s => s.id));
    for (const [id, client] of this.clients) {
      if (!incomingIds.has(id)) { 
        client.close(); 
        this.clients.delete(id); 
      }
    }
    // add/update
    for (const cfg of list) {
      const existing = this.clients.get(cfg.id);
      if (existing) {
        existing.close();
        this.clients.delete(cfg.id);
      }
      const c = new McpClient(cfg, (o) => this.log({ ...o, server: cfg.id }));
      this.clients.set(cfg.id, c);
      await c.connect();
    }
  }

  allServers() {
    return Array.from(this.clients.values()).map(c => ({
      id: c.id, 
      healthy: c.healthy, 
      tools: c.tools
    }));
  }

  pickServer(tool: string, preferred?: string) {
    if (preferred) {
      const c = this.clients.get(preferred);
      if (c && c.healthy && c.allowed(tool) && c.tools.includes(tool)) return c;
    }
    // naive pick: first healthy that exposes tool
    for (const c of this.clients.values()) {
      if (c.healthy && c.allowed(tool) && c.tools.includes(tool)) return c;
    }
    return null;
  }

  async execute(tool: string, params: any, preferred?: string) {
    const c = this.pickServer(tool, preferred);
    if (!c) throw new Error(`no healthy MCP server exposes tool=${tool}`);
    return c.execute(tool, params);
  }
}
