# 🔧 Admin Dashboard Demo

## Unified Plugin Host (UPH) Admin Features

### 🔐 Authentication Required
The UPH admin endpoints require JWT authentication. Here's how to use them:

### 1. **Plugin Management**

#### List All Plugins
```bash
# Requires JWT token in Authorization header
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  http://localhost:8080/admin/plugins
```

**Response:**
```json
{
  "ok": true,
  "items": [
    {
      "slot": "llm",
      "name": "baseline",
      "version": "1.0.0",
      "digest": "sha256-abc123...",
      "schema_hash": "def456...",
      "capabilities": ["generate"],
      "egress_allow": ["https://api.openai.com"]
    }
  ]
}
```

#### Upload New Plugin
```bash
# Upload plugin with manifest, WASM file, and optional attestation
curl -X POST \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "manifest=@plugin-manifest.json" \
  -F "wasm=@plugin.wasm" \
  -F "attestation=@attestation.json" \
  http://localhost:8080/admin/plugins/upload
```

### 2. **Policy Management**

#### Get Current Policy
```bash
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  http://localhost:8080/admin/policy
```

**Response:**
```json
{
  "ok": true,
  "policy": {
    "sticky": "tenant",
    "routes": {
      "llm": {
        "mode": "baseline",
        "sticky": "tenant",
        "baseline": {"name": "baseline", "version": "1.0.0"},
        "candidate": {"name": "candidate", "version": "1.1.0"},
        "percent": 10
      }
    }
  },
  "gates": {
    "shadowMin": 500,
    "shadowSim": 0.4,
    "shadowP95x": 1.2,
    "abStart": 10,
    "abStep": 20,
    "abIntervalSec": 600
  }
}
```

#### Update Policy
```bash
curl -X POST \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "sticky": "user",
    "routes": {
      "llm": {
        "mode": "candidate",
        "percent": 25,
        "sticky": "user"
      }
    }
  }' \
  http://localhost:8080/admin/policy
```

### 3. **A/B Testing & Rollouts**

#### Promote Plugin (A/B Testing)
```bash
curl -X POST \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "slot": "llm",
    "baseline": {"name": "baseline", "version": "1.0.0"},
    "candidate": {"name": "candidate", "version": "1.1.0"},
    "startPercent": 10
  }' \
  http://localhost:8080/admin/plugins/promote
```

#### Rollback Plugin
```bash
curl -X POST \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"slot": "llm"}' \
  http://localhost:8080/admin/plugins/rollback
```

### 4. **Audit Log**
```bash
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  http://localhost:8080/admin/audit
```

**Response:**
```json
{
  "ok": true,
  "items": [
    {
      "ts": "2024-01-15T10:30:00.000Z",
      "action": "upload",
      "slot": "llm",
      "plugin_id": "baseline",
      "plugin_version": "1.0.0",
      "digest": "sha256-abc123..."
    },
    {
      "ts": "2024-01-15T10:35:00.000Z",
      "action": "promote",
      "slot": "llm",
      "details": {
        "mode": "candidate",
        "percent": 10,
        "sticky": "tenant"
      }
    }
  ]
}
```

---

## MCP Hub Admin Features

### 1. **Server Management**

#### List All MCP Servers
```bash
curl http://localhost:8090/tools
```

**Response:**
```json
[
  {
    "id": "github",
    "healthy": true,
    "tools": ["github.createIssue", "github.listRepos", "github.getUser"]
  },
  {
    "id": "slack",
    "healthy": true,
    "tools": ["slack.postMessage", "slack.listChannels"]
  }
]
```

#### Hot-Reload MCP Servers
```bash
curl -X POST \
  -H "Content-Type: application/json" \
  -d '[
    {
      "id": "github",
      "url": "wss://mcp.your-gh-server/ws",
      "authHeader": "Authorization: Bearer YOUR_GITHUB_TOKEN",
      "toolsAllow": ["github.*"],
      "toolsDeny": ["github.delete*"]
    },
    {
      "id": "slack",
      "url": "wss://mcp.your-slack-server/ws",
      "authHeader": "Authorization: Bearer YOUR_SLACK_TOKEN",
      "toolsAllow": ["slack.*"]
    }
  ]' \
  http://localhost:8090/admin/reload
```

**Response:**
```json
{
  "ok": true,
  "servers": [
    {
      "id": "github",
      "healthy": true,
      "tools": ["github.createIssue", "github.listRepos"]
    },
    {
      "id": "slack",
      "healthy": true,
      "tools": ["slack.postMessage"]
    }
  ]
}
```

### 2. **Tool Execution**

#### Execute Tool
```bash
curl -X POST \
  -H "Content-Type: application/json" \
  -d '{
    "tool": "github.createIssue",
    "params": {
      "repo": "owner/repo",
      "title": "Bug Report",
      "body": "Description of the issue"
    },
    "preferredServer": "github"
  }' \
  http://localhost:8090/tools/execute
```

**Response:**
```json
{
  "ok": true,
  "result": {
    "issue_number": 123,
    "html_url": "https://github.com/owner/repo/issues/123"
  }
}
```

---

## 🔐 JWT Token Generation

To test the UPH admin endpoints, you'll need a JWT token. Here's how to generate one:

### Using Node.js:
```javascript
const jwt = require('jsonwebtoken');

const token = jwt.sign(
  {
    sub: 'admin-user',
    email: 'admin@example.com',
    roles: ['uph-admin', 'sre', 'ops']
  },
  'your-jwt-secret',
  { expiresIn: '1h' }
);

console.log('JWT Token:', token);
```

### Using curl with JWT:
```bash
# Replace YOUR_JWT_TOKEN with the generated token
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  http://localhost:8080/admin/plugins
```

---

## 🎯 Admin Dashboard Features Summary

### **Unified Plugin Host Admin:**
- ✅ **Plugin Upload/Management** - Upload WASM plugins with signatures
- ✅ **A/B Testing** - Promote/rollback plugins with percentage control
- ✅ **Policy Management** - Configure routing and shadow testing
- ✅ **Audit Logging** - Track all admin actions
- ✅ **JWT Authentication** - Secure admin access
- ✅ **Schema Validation** - Ensure plugin compatibility

### **MCP Hub Admin:**
- ✅ **Server Management** - Hot-reload MCP server configurations
- ✅ **Tool Discovery** - List available tools from all servers
- ✅ **Tool Execution** - Execute tools with server selection
- ✅ **Health Monitoring** - Real-time server health status
- ✅ **Circuit Breaker** - Automatic failure detection and recovery

Both admin systems are production-ready with comprehensive security, monitoring, and management capabilities! 🚀
