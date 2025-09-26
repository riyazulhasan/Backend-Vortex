import { WebSocket } from "ws";
import { v4 as uuid } from "uuid";
import { CFG, McpServerConfig } from "./config.js";
import { RpcRequest, RpcResponse, isResponse } from "./jsonrpc.js";

type Pending = { 
  resolve: (v: any) => void; 
  reject: (e: any) => void; 
  timer: NodeJS.Timeout 
};

export class McpClient {
  readonly id: string;
  private ws: WebSocket | null = null;
  private pending = new Map<string | number, Pending>();
  private reconnecting = false;
  private closed = false;
  private hbTimer?: NodeJS.Timeout;
  private failures = 0;
  private circuitOpenUntil = 0;

  tools: string[] = []; // discovered tool names

  constructor(public cfg: McpServerConfig, private log: (o: any) => void) {
    this.id = cfg.id;
  }

  get healthy() {
    return this.ws?.readyState === WebSocket.OPEN && Date.now() >= this.circuitOpenUntil;
  }

  async connect() {
    if (Date.now() < this.circuitOpenUntil) return; // circuit open
    await this._connect();
  }

  private async _connect() {
    if (this.reconnecting || this.ws?.readyState === WebSocket.OPEN) return;
    this.reconnecting = true;

    const headers: Record<string, string> = {};
    if (this.cfg.authHeader) {
      const [name, ...rest] = this.cfg.authHeader.split(":");
      headers[name.trim()] = rest.join(":").trim();
    }

    try {
      const ws = new WebSocket(this.cfg.url, { headers });
      this.ws = ws;

      ws.on("open", async () => {
        this.failures = 0;
        this.log({ msg: "mcp connected", server: this.id });
        await this.discover();
        this.startHeartbeat();
      });

      ws.on("message", (buf) => {
        try {
          const msg = JSON.parse(buf.toString());
          if (isResponse(msg)) {
            const p = this.pending.get(msg.id);
            if (!p) return;
            clearTimeout(p.timer);
            this.pending.delete(msg.id);
            if (msg.error) p.reject(new Error(`${msg.error.code}: ${msg.error.message}`));
            else p.resolve(msg.result);
          }
          // notifications ignored for now
        } catch (_) {}
      });

      ws.on("close", () => this.onClose());
      ws.on("error", (e) => {
        this.log({ lvl: "warn", msg: "mcp error", server: this.id, err: String(e) });
      });
    } finally {
      this.reconnecting = false;
    }
  }

  private onClose() {
    this.stopHeartbeat();
    // fail all pending
    for (const [, p] of this.pending) { 
      clearTimeout(p.timer); 
      p.reject(new Error("connection closed")); 
    }
    this.pending.clear();

    if (this.closed) return;

    this.failures++;
    if (this.failures >= CFG.CIRCUIT_THRESHOLD) {
      this.circuitOpenUntil = Date.now() + CFG.CIRCUIT_COOLDOWN_MS;
      this.log({ lvl: "warn", msg: "circuit opened", server: this.id });
    }

    const backoff = Math.min(
      CFG.RECONNECT_MAX_MS,
      CFG.RECONNECT_BASE_MS * Math.pow(2, Math.min(this.failures, 6))
    );
    setTimeout(() => this.connect().catch(() => {}), backoff);
  }

  private startHeartbeat() {
    this.hbTimer = setInterval(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      // send ping via JSON-RPC notification if supported
      this.ws.send(JSON.stringify({ jsonrpc: "2.0", method: "mcp.ping" }));
    }, CFG.HEARTBEAT_MS);
  }

  private stopHeartbeat() { 
    if (this.hbTimer) clearInterval(this.hbTimer); 
  }

  close() {
    this.closed = true;
    this.stopHeartbeat();
    this.ws?.close();
  }

  private call(method: string, params?: any): Promise<any> {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return reject(new Error("not connected"));
      const req: RpcRequest = { jsonrpc: "2.0", id: uuid(), method, params };
      const timer = setTimeout(() => {
        this.pending.delete(req.id);
        reject(new Error(`timeout ${method}`));
      }, CFG.REQ_TIMEOUT_MS);
      this.pending.set(req.id, { resolve, reject, timer });
      this.ws.send(JSON.stringify(req));
    });
  }

  async discover() {
    try {
      // Standard MCP methods: tools/list (example; adjust to your MCP servers)
      const res = await this.call("tools/list");
      const names = (res?.tools || []).map((t: any) => String(t.name));
      this.tools = names.filter((n: string) => this.allowed(n));
      this.log({ msg: "tools discovered", server: this.id, count: this.tools.length });
    } catch (e: any) {
      this.log({ lvl: "warn", msg: "discover failed", server: this.id, err: e.message });
      this.tools = [];
    }
  }

  allowed(name: string) {
    const { toolsAllow, toolsDeny } = this.cfg;
    if (toolsDeny?.some(p => match(name, p))) return false;
    if (!toolsAllow || toolsAllow.length === 0) return true;
    return toolsAllow.some(p => match(name, p));
  }

  async execute(tool: string, params: any) {
    if (!this.allowed(tool)) throw new Error(`tool denied: ${tool}`);
    const res = await this.call("tools/execute", { name: tool, arguments: params });
    return res;
  }
}

function match(name: string, pattern: string) {
  if (pattern.endsWith("*")) return name.startsWith(pattern.slice(0, -1));
  return name === pattern;
}
