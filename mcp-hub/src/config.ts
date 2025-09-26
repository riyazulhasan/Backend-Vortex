export type McpServerConfig = {
  id: string;
  // "github", "slack", etc.
  url: string;
  // ws(s)://... (MCP over WebSocket)
  authHeader?: string;
  // optional "Authorization: Bearer ..."
  toolsAllow?: string[];
  // allow-list (patterns supported: "*" suffix)
  toolsDeny?: string[];
  // deny-list
};

export const cfg = {
  port: parseInt(process.env.PORT || '8090', 10),
  env: process.env.NODE_ENV || 'development',
  serviceName: process.env.SERVICE_NAME || 'mcp-hub',
  mode: process.env.MODE || 'development',
  // Database connections
  pgUrl: process.env.PG_URL || '',
  redisUrl: process.env.REDIS_URL || '',
  natsUrl: process.env.NATS_URL || '',
  weaviateHost: process.env.WEAVIATE_HOST || '',
  neo4jUrl: process.env.NEO4J_URL || '',
  neo4jUser: process.env.NEO4J_USER || '',
  neo4jPass: process.env.NEO4J_PASS || '',
  // MCP-specific configuration
  serversJson: process.env.MCP_SERVERS_JSON || "[]",
  reqTimeoutMs: parseInt(process.env.REQ_TIMEOUT_MS || '15000', 10),
  reconnectBaseMs: parseInt(process.env.RECONNECT_BASE_MS || '500', 10),
  reconnectMaxMs: parseInt(process.env.RECONNECT_MAX_MS || '15000', 10),
  heartbeatMs: parseInt(process.env.HEARTBEAT_MS || '15000', 10),
  circuitThreshold: parseInt(process.env.CIRCUIT_THRESHOLD || '5', 10),
  circuitCooldownMs: parseInt(process.env.CIRCUIT_COOLDOWN_MS || '30000', 10),
  // Security
  jwtSecret: process.env.JWT_SECRET || 'your-jwt-secret-key',
  // Observability
  promUrl: process.env.PROM_URL || 'http://prometheus.monitoring.svc:9090'
} as const;
