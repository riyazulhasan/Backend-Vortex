# MCP Hub - Model Context Protocol Integration Layer

A production-ready MCP (Model Context Protocol) integration layer that provides persistent connections to multiple MCP servers, tool discovery, routed execution, retries, circuit breaker, and a REST API for seamless integration with AI agents and orchestrators.

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   AI Agents     │    │   Orchestrator  │    │   External Apps │
│   (SDK)         │    │   (Helper)      │    │                 │
└─────────┬───────┘    └─────────┬───────┘    └─────────┬───────┘
          │                      │                      │
          └──────────────────────┼──────────────────────┘
                                 │
                    ┌─────────────▼─────────────┐
                    │      Gateway              │
                    │  (JWT Auth + Rate Limit)  │
                    └─────────────┬─────────────┘
                                  │
                    ┌─────────────▼─────────────┐
                    │      MCP Hub              │
                    │  (WebSocket + Circuit     │
                    │   Breaker + Discovery)    │
                    └─────────────┬─────────────┘
                                  │
                    ┌─────────────▼─────────────┐
                    │   MCP Servers             │
                    │  (GitHub, Slack, etc.)    │
                    └───────────────────────────┘
```

## 🚀 Quick Start

### Prerequisites

- Node.js 20+
- Docker (optional)
- MCP servers (GitHub, Slack, etc.)

### Installation

1. **Clone and setup the project:**
```bash
cd mcp-hub
npm install
```

2. **Configure environment variables:**
```bash
cp .env.example .env
# Edit .env with your MCP server configurations
```

3. **Start the MCP Hub:**
```bash
npm run dev
```

4. **Start the Gateway (in another terminal):**
```bash
cd gateway
npm install
npm run dev
```

### Docker Setup

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f mcp_hub
```

## 📋 Environment Variables

### MCP Hub (.env)

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `8090` | MCP Hub server port |
| `MCP_SERVERS_JSON` | `[]` | JSON array of MCP server configurations |
| `REQ_TIMEOUT_MS` | `15000` | Request timeout in milliseconds |
| `RECONNECT_BASE_MS` | `500` | Base reconnection delay |
| `RECONNECT_MAX_MS` | `15000` | Maximum reconnection delay |
| `HEARTBEAT_MS` | `15000` | Heartbeat interval |
| `CIRCUIT_THRESHOLD` | `5` | Circuit breaker failure threshold |
| `CIRCUIT_COOLDOWN_MS` | `30000` | Circuit breaker cooldown period |

### Gateway (.env)

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `8080` | Gateway server port |
| `MCP_HUB_URL` | `http://mcp_hub:8090` | MCP Hub internal URL |
| `JWT_SECRET` | `your-secret-key` | JWT signing secret |

### Orchestrator (.env)

| Variable | Default | Description |
|----------|---------|-------------|
| `GATEWAY_URL` | `http://gateway:8080` | Gateway URL |
| `GATEWAY_JWT` | `your-service-jwt` | Service JWT token |

## 🔌 API Endpoints

### MCP Hub (Port 8090)

#### `GET /healthz`
Health check endpoint.

**Response:**
```json
{
  "ok": true
}
```

#### `GET /tools`
List all available tools from connected MCP servers.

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

#### `POST /tools/execute`
Execute a tool on an MCP server.

**Request:**
```json
{
  "tool": "github.createIssue",
  "params": {
    "repo": "owner/repo",
    "title": "Bug Report",
    "body": "Description of the issue"
  },
  "preferredServer": "github"
}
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

#### `POST /admin/reload`
Hot-reload MCP server configurations.

**Request:**
```json
[
  {
    "id": "github",
    "url": "wss://mcp.your-gh-server/ws",
    "authHeader": "Authorization: Bearer YOUR_TOKEN",
    "toolsAllow": ["github.*"],
    "toolsDeny": ["github.delete*"]
  }
]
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
    }
  ]
}
```

### Gateway (Port 8080)

#### `GET /api/tools/list`
List available tools (requires JWT authentication).

**Headers:**
```
Authorization: Bearer <your-jwt-token>
```

**Response:**
```json
[
  {
    "id": "github",
    "healthy": true,
    "tools": ["github.createIssue", "github.listRepos"]
  }
]
```

#### `POST /api/tools/execute`
Execute a tool (requires JWT authentication + rate limiting).

**Headers:**
```
Authorization: Bearer <your-jwt-token>
```

**Request:**
```json
{
  "tool": "slack.postMessage",
  "params": {
    "channel": "#general",
    "text": "Hello from MCP!"
  },
  "preferredServer": "slack"
}
```

**Response:**
```json
{
  "ok": true,
  "result": {
    "ts": "1234567890.123456",
    "channel": "C1234567890",
    "message": {
      "text": "Hello from MCP!",
      "user": "U1234567890"
    }
  }
}
```

## 🛠️ Usage Examples

### Using the Orchestrator Helper

```typescript
import { callTool, listTools } from './orchestrator/src/tools.js';

// List available tools
const tools = await listTools();
console.log('Available tools:', tools);

// Execute a tool
const result = await callTool({
  tool: 'github.createIssue',
  params: {
    repo: 'owner/repo',
    title: 'New Feature Request',
    body: 'Please implement this feature'
  },
  preferredServer: 'github'
});
console.log('Issue created:', result);
```

### Using the Agent SDK

```typescript
import { BaseAgent } from './agents/sdk/src/BaseAgent.js';

class MyAgent extends BaseAgent {
  protected async handle(content: string) {
    // Process the content
    return { processed: content };
  }

  async createIssue(title: string, body: string) {
    return this.useTool('github.createIssue', {
      repo: 'my-org/my-repo',
      title,
      body
    }, 'github');
  }

  async sendNotification(message: string) {
    return this.useTool('slack.postMessage', {
      channel: '#notifications',
      text: message
    }, 'slack');
  }
}

// Usage
const agent = new MyAgent('user123', 'session456');
await agent.createIssue('Bug Report', 'Found a bug in the system');
await agent.sendNotification('Issue created successfully!');
```

### Direct MCP Hub Usage

```bash
# List available tools
curl http://localhost:8090/tools

# Execute a tool
curl -X POST http://localhost:8090/tools/execute \
  -H "Content-Type: application/json" \
  -d '{
    "tool": "github.createIssue",
    "params": {
      "repo": "owner/repo",
      "title": "Test Issue",
      "body": "This is a test issue"
    }
  }'
```

## 🔧 MCP Server Configuration

Configure your MCP servers in the `MCP_SERVERS_JSON` environment variable:

```json
[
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
]
```

### Configuration Options

- `id`: Unique identifier for the MCP server
- `url`: WebSocket URL for the MCP server
- `authHeader`: Optional authentication header (format: "HeaderName: value")
- `toolsAllow`: Array of allowed tool patterns (supports `*` wildcard)
- `toolsDeny`: Array of denied tool patterns (supports `*` wildcard)

## 🔒 Security Features

- **JWT Authentication**: Gateway endpoints require valid JWT tokens
- **Rate Limiting**: Configurable rate limits for tool execution
- **Circuit Breaker**: Automatic failure detection and recovery
- **Tool Filtering**: Allow/deny lists for tool access control
- **Timeout Protection**: Configurable request timeouts

## 📊 Monitoring & Observability

- **Health Checks**: `/healthz` endpoints for all services
- **Structured Logging**: JSON logs with Pino
- **Connection Status**: Real-time server health monitoring
- **Error Tracking**: Comprehensive error handling and reporting

## 🚀 Production Deployment

### Docker Compose

```bash
# Start all services
docker-compose up -d

# Scale services
docker-compose up -d --scale mcp_hub=3

# View logs
docker-compose logs -f
```

### Kubernetes

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: mcp-hub
spec:
  replicas: 3
  selector:
    matchLabels:
      app: mcp-hub
  template:
    metadata:
      labels:
        app: mcp-hub
    spec:
      containers:
      - name: mcp-hub
        image: your-registry/mcp-hub:latest
        ports:
        - containerPort: 8090
        env:
        - name: MCP_SERVERS_JSON
          valueFrom:
            configMapKeyRef:
              name: mcp-config
              key: servers.json
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details.

## 🆘 Support

- **Documentation**: Check this README and inline code comments
- **Issues**: Report bugs and feature requests on GitHub
- **Discussions**: Join community discussions for help and ideas

---

**Built with ❤️ for the AI community**
