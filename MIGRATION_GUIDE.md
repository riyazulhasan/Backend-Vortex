# Database Migration Guide

This guide covers migrating all databases for both the Unified Plugin Host (UPH) and MCP Hub projects.

## 🗄️ Database Overview

Both projects use a distributed persistent memory mesh with the following databases:

- **PostgreSQL** - Main relational database with pgvector extension
- **Redis** - Caching, sessions, and real-time data
- **Neo4j** - Graph database for relationships and dependencies
- **Weaviate** - Vector database for semantic search and embeddings
- **NATS** - Message streaming (no schema required)

## 🚀 Quick Start

### Option 1: Run All Migrations (Recommended)

```bash
# For UPH
cd unified-plugin-host
npm install
npm run migrate:all

# For MCP Hub
cd mcp-hub
npm install
npm run migrate:all
```

### Option 2: Run Individual Migrations

```bash
# PostgreSQL migrations
npm run migrate

# Redis initialization
npm run migrate:redis

# Neo4j schema setup
npm run migrate:neo4j

# Weaviate vector schemas
npm run migrate:weaviate
```

## 📊 Database Schemas

### PostgreSQL (UPH)

**Tables Created:**
- `handoffs` - Agent handoff data with vector embeddings
- `plugins` - Plugin registry and metadata
- `plugin_executions` - Execution logs and performance data
- `audit_logs` - Security and compliance logs
- `a_b_tests` - A/B testing configuration
- `embeddings` - Vector embeddings for semantic search

**Extensions:**
- `uuid-ossp` - UUID generation
- `pgvector` - Vector similarity search

### PostgreSQL (MCP Hub)

**Tables Created:**
- `mcp_servers` - MCP server registry
- `mcp_tools` - Tool registry and metadata
- `tool_executions` - Tool execution logs
- `circuit_breakers` - Circuit breaker states
- `handoffs` - Agent handoff data
- `agent_sessions` - Agent session management
- `tool_usage_stats` - Tool usage analytics
- `embeddings` - Vector embeddings for semantic search

### Redis (UPH)

**Keys Initialized:**
- `uph:plugins:*` - Plugin cache and versions
- `uph:ab:config` - A/B testing configuration
- `uph:circuit_breakers` - Circuit breaker states
- `uph:rate_limits` - Rate limiting buckets
- `uph:sessions` - Session storage
- `uph:metrics:*` - Metrics aggregation
- `uph:queue:*` - Execution queues
- `uph:tenants` - Tenant configurations

### Redis (MCP Hub)

**Keys Initialized:**
- `mcp:servers:*` - MCP server registry
- `mcp:tools:*` - Tool registry and discovery
- `mcp:circuit_breakers` - Circuit breaker states
- `mcp:rate_limits` - Rate limiting buckets
- `mcp:sessions` - Agent sessions
- `mcp:stats:*` - Usage statistics
- `mcp:connections` - WebSocket connections
- `mcp:handoffs` - Agent handoffs

### Neo4j (UPH)

**Node Types:**
- `Plugin` - Plugin nodes with metadata
- `Tenant` - Tenant/organization nodes
- `Agent` - Agent nodes (auth, db, frontend)
- `Task` - Task nodes
- `Category` - Plugin categories
- `Slot` - Plugin slots

**Relationships:**
- `HAS_AGENT` - Tenant → Agent
- `DEPENDS_ON` - Agent → Agent
- `HANDOFF_TO` - Agent → Agent
- `HAS_CATEGORY` - Slot → Category

### Neo4j (MCP Hub)

**Node Types:**
- `MCPServer` - MCP server nodes
- `Tool` - Tool nodes
- `Agent` - Agent nodes (mcp_coordinator, tool_executor, discovery)
- `Session` - Agent session nodes
- `Category` - Tool categories
- `Capability` - Tool capabilities

**Relationships:**
- `HAS_CATEGORY` - Server → Category
- `COORDINATES` - Agent → Agent
- `USES` - Agent → Agent
- `SUPPORTS` - Category → Capability

### Weaviate (UPH)

**Classes:**
- `Plugin` - Plugin embeddings and metadata
- `Handoff` - Agent handoff embeddings
- `Execution` - Execution log embeddings
- `AuditLog` - Audit log embeddings

### Weaviate (MCP Hub)

**Classes:**
- `MCPServer` - MCP server embeddings
- `Tool` - Tool embeddings and metadata
- `AgentSession` - Session embeddings
- `ToolExecution` - Execution log embeddings

## 🔧 Environment Variables

Make sure these are set in your `.env` files:

```bash
# Database URLs
PG_URL=postgres://user:pass@postgres:5432/memory
REDIS_URL=redis://redis:6379
NEO4J_URL=neo4j://neo4j:7687
NEO4J_USER=neo4j
NEO4J_PASS=pass
WEAVIATE_HOST=http://weaviate:8080

# Mode
MODE=mvp
```

## 🐳 Docker Compose

Both projects include `docker-compose.yml` files with all database services:

```bash
# Start all databases
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f
```

## 🧪 Testing Migrations

### Verify PostgreSQL
```bash
# Connect to database
psql postgres://user:pass@localhost:5432/memory

# Check tables
\dt

# Check extensions
\dx
```

### Verify Redis
```bash
# Connect to Redis
redis-cli

# Check keys
KEYS uph:*
KEYS mcp:*
```

### Verify Neo4j
```bash
# Open Neo4j Browser
http://localhost:7474

# Run queries
MATCH (n) RETURN n LIMIT 25
```

### Verify Weaviate
```bash
# Check schemas
curl http://localhost:8080/v1/schema
```

## 🚨 Troubleshooting

### Common Issues

1. **Connection Refused**
   - Ensure databases are running: `docker-compose ps`
   - Check environment variables in `.env`

2. **Permission Denied**
   - Verify database credentials
   - Check user permissions

3. **Schema Already Exists**
   - This is normal for re-runs
   - Scripts are idempotent

4. **Vector Extension Missing**
   - Ensure pgvector extension is installed
   - Use `ankane/pgvector` Docker image

### Reset Everything

```bash
# Stop and remove all containers
docker-compose down -v

# Remove volumes
docker volume prune

# Start fresh
docker-compose up -d
npm run migrate:all
```

## 📈 Performance

### Indexes Created
- PostgreSQL: 15+ indexes for optimal query performance
- Neo4j: 8+ indexes for graph traversal
- Weaviate: Vector indexes for similarity search

### TTL Settings
- Redis: Temporary data expires automatically
- Queues: 1 hour TTL
- Cache: 30 minutes TTL

## 🔒 Security

- All connections use environment variables
- No hardcoded credentials
- Database users have minimal required permissions
- Vector embeddings are encrypted in transit

## 📝 Next Steps

After successful migration:

1. Start the applications:
   ```bash
   npm run dev
   ```

2. Test the admin endpoints:
   ```bash
   # UPH Admin
   curl http://localhost:8080/admin/health

   # MCP Hub Admin
   curl http://localhost:8090/healthz
   ```

3. Monitor database performance:
   ```bash
   # PostgreSQL
   docker-compose exec postgres psql -U user -d memory -c "SELECT * FROM pg_stat_activity;"

   # Redis
   docker-compose exec redis redis-cli info memory
   ```

## 🆘 Support

If you encounter issues:

1. Check the logs: `docker-compose logs`
2. Verify environment variables
3. Ensure all services are running
4. Check database connectivity

The migration scripts are idempotent and can be run multiple times safely.
