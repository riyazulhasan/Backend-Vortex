# 🚀 Complete VORTEX API Documentation - Port 8080

## ✅ **All APIs Successfully Working on Port 8080!**

All backend APIs are now accessible through **port 8080 only**. No other ports are active.

**Base URL**: `http://192.168.1.60:8080`

---

## 🔐 **Authentication APIs**

### **POST /login**
**Description**: User login
**Request Body**:
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```
**Response**:
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "user_1234567890",
      "email": "user@example.com",
      "name": "User Name",
      "organization": "Company",
      "plan": "free"
    },
    "tokens": {
      "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "expiresIn": "15m"
    }
  }
}
```

### **POST /register**
**Description**: User registration
**Request Body**:
```json
{
  "email": "newuser@example.com",
  "password": "password123",
  "name": "New User",
  "organization": "Company Name" // Optional
}
```
**Response**: Same as login

### **POST /verify**
**Description**: Verify JWT token
**Request Body**:
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```
**Response**:
```json
{
  "success": true,
  "data": {
    "valid": true,
    "user": {
      "userId": "user_1234567890",
      "email": "user@example.com",
      "name": "User Name",
      "organization": "Company",
      "plan": "free"
    }
  }
}
```

---

## 🧠 **Context Engine APIs**

### **GET /context/health**
**Description**: Context engine health check
**Response**:
```json
{
  "success": true,
  "data": {
    "service": "context-engine",
    "status": "healthy",
    "timestamp": "2025-09-26T06:26:09.994Z",
    "uptime": 83.702578922
  }
}
```

### **POST /context/sessions**
**Description**: Create new context session
**Request Body**:
```json
{
  "userId": "user_1234567890",
  "title": "Session Title",
  "metadata": {
    "type": "conversation",
    "tags": ["ai", "chat"]
  }
}
```
**Response**:
```json
{
  "success": true,
  "data": {
    "session": {
      "id": "session_1234567890",
      "userId": "user_1234567890",
      "title": "Session Title",
      "metadata": {...},
      "createdAt": "2025-09-26T06:26:09.994Z"
    }
  }
}
```

### **GET /context/sessions**
**Description**: Get all context sessions
**Response**:
```json
{
  "success": true,
  "data": {
    "sessions": [...]
  }
}
```

---

## 🔍 **RAG Engine APIs**

### **GET /rag/health**
**Description**: RAG engine health check
**Response**:
```json
{
  "success": true,
  "data": {
    "service": "rag-engine",
    "status": "healthy",
    "timestamp": "2025-09-26T06:26:09.994Z",
    "uptime": 83.702578922
  }
}
```

### **GET /rag/documents**
**Description**: Get all documents
**Response**:
```json
{
  "success": true,
  "data": {
    "documents": [],
    "total": 0
  }
}
```

### **GET /rag/knowledge-bases**
**Description**: Get knowledge bases
**Response**:
```json
{
  "success": true,
  "data": {
    "knowledgeBases": [
      {
        "id": "kb1",
        "name": "General Knowledge",
        "documentCount": 150
      },
      {
        "id": "kb2",
        "name": "Technical Docs",
        "documentCount": 75
      }
    ]
  }
}
```

### **POST /rag/search**
**Description**: Search documents
**Request Body**:
```json
{
  "query": "search term",
  "limit": 10
}
```
**Response**:
```json
{
  "success": true,
  "data": {
    "results": [
      {
        "id": "doc1",
        "title": "Sample Document",
        "relevance": 0.95,
        "content": "Sample content..."
      }
    ],
    "query": "search term",
    "total": 1
  }
}
```

---

## ✨ **Prompt Engine APIs**

### **GET /prompt/health**
**Description**: Prompt engine health check
**Response**:
```json
{
  "success": true,
  "data": {
    "service": "prompt-engine",
    "status": "healthy",
    "timestamp": "2025-09-26T06:26:09.994Z",
    "uptime": 83.702578922
  }
}
```

### **GET /prompt/metrics**
**Description**: Get prompt optimization metrics
**Response**:
```json
{
  "success": true,
  "data": {
    "clarityScore": 85,
    "specificity": 78,
    "effectiveness": 92,
    "coherence": 88
  }
}
```

### **GET /prompt/templates**
**Description**: Get prompt templates
**Response**:
```json
{
  "success": true,
  "data": {
    "templates": [
      {
        "id": "t1",
        "name": "Creative Writing",
        "category": "writing",
        "content": "Write a creative story about..."
      },
      {
        "id": "t2",
        "name": "Code Review",
        "category": "development",
        "content": "Review this code for..."
      }
    ]
  }
}
```

### **POST /prompt/optimize**
**Description**: Optimize a prompt
**Request Body**:
```json
{
  "prompt": "Write a story about a robot",
  "optimizationType": "clarity"
}
```
**Response**:
```json
{
  "success": true,
  "data": {
    "originalPrompt": "Write a story about a robot",
    "optimizedPrompt": "[CLARITY] Write a story about a robot",
    "improvements": ["Enhanced clarity", "Better structure"],
    "score": 85
  }
}
```

---

## 🔧 **Meta Compiler APIs**

### **GET /compiler/health**
**Description**: Meta compiler health check
**Response**:
```json
{
  "success": true,
  "data": {
    "service": "meta-compiler",
    "status": "healthy",
    "timestamp": "2025-09-26T06:26:09.994Z",
    "uptime": 83.702578922
  }
}
```

### **GET /compiler/stats**
**Description**: Get compilation statistics
**Response**:
```json
{
  "success": true,
  "data": {
    "totalCompilations": 1250,
    "successRate": 94.5,
    "avgCompileTime": 1.2,
    "totalLines": 45600
  }
}
```

### **POST /compiler/compile**
**Description**: Compile source code
**Request Body**:
```json
{
  "sourceCode": "print('hello world')",
  "language": "python"
}
```
**Response**:
```json
{
  "success": true,
  "data": {
    "sourceCode": "print('hello world')",
    "compiledOutput": "hello world",
    "language": "python",
    "compileTime": 1.2
  }
}
```

---

## 📊 **Plugin Host APIs**

### **GET /monitor/overview**
**Description**: Get system monitoring overview
**Response**:
```json
{
  "success": true,
  "data": {
    "service": "unified-plugin-host",
    "status": "healthy",
    "timestamp": "2025-09-26T06:25:46.902Z",
    "uptime": 60,
    "system": {
      "memory": {
        "used": 21,
        "total": 23,
        "external": 4,
        "rss": 84
      },
      "cpu": {
        "user": 1316636,
        "system": 162696
      }
    },
    "plugins": {
      "total": 0,
      "active": 0,
      "list": []
    },
    "policy": {
      "routes": {},
      "gates": {
        "shadowMin": 500,
        "shadowSim": 0.4,
        "shadowP95x": 1.2,
        "abStart": 10,
        "abStep": 20,
        "abIntervalSec": 600
      },
      "sticky": "tenant"
    },
    "metrics": {
      "http_requests_total": "Available at /metrics",
      "http_request_duration": "Available at /metrics",
      "sandbox_executions": "Available at /metrics",
      "shadow_comparisons": "Available at /metrics"
    }
  }
}
```

---

## 🧪 **Testing Commands**

### **Test Authentication**
```bash
# Register a new user
curl -X POST -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123","name":"Test User"}' \
  http://192.168.1.60:8080/register

# Login with existing user
curl -X POST -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123"}' \
  http://192.168.1.60:8080/login

# Verify token
curl -X POST -H "Content-Type: application/json" \
  -d '{"token":"YOUR_ACCESS_TOKEN"}' \
  http://192.168.1.60:8080/verify
```

### **Test Context Engine**
```bash
# Health check
curl http://192.168.1.60:8080/context/health

# Create session
curl -X POST -H "Content-Type: application/json" \
  -d '{"userId":"user_123","title":"Test Session"}' \
  http://192.168.1.60:8080/context/sessions

# Get sessions
curl http://192.168.1.60:8080/context/sessions
```

### **Test RAG Engine**
```bash
# Health check
curl http://192.168.1.60:8080/rag/health

# Get documents
curl http://192.168.1.60:8080/rag/documents

# Get knowledge bases
curl http://192.168.1.60:8080/rag/knowledge-bases

# Search documents
curl -X POST -H "Content-Type: application/json" \
  -d '{"query":"artificial intelligence","limit":5}' \
  http://192.168.1.60:8080/rag/search
```

### **Test Prompt Engine**
```bash
# Health check
curl http://192.168.1.60:8080/prompt/health

# Get metrics
curl http://192.168.1.60:8080/prompt/metrics

# Get templates
curl http://192.168.1.60:8080/prompt/templates

# Optimize prompt
curl -X POST -H "Content-Type: application/json" \
  -d '{"prompt":"Write a story about a robot","optimizationType":"clarity"}' \
  http://192.168.1.60:8080/prompt/optimize
```

### **Test Meta Compiler**
```bash
# Health check
curl http://192.168.1.60:8080/compiler/health

# Get stats
curl http://192.168.1.60:8080/compiler/stats

# Compile code
curl -X POST -H "Content-Type: application/json" \
  -d '{"sourceCode":"print(\"hello world\")","language":"python"}' \
  http://192.168.1.60:8080/compiler/compile
```

### **Test Plugin Host**
```bash
# Get monitoring overview
curl http://192.168.1.60:8080/monitor/overview
```

---

## 🎯 **Summary**

✅ **All APIs working on port 8080 only**
✅ **No other ports active**
✅ **Authentication system fully functional**
✅ **All service endpoints implemented**
✅ **CORS properly configured**
✅ **JWT token authentication working**
✅ **Mock data responses for all endpoints**

**Total Endpoints**: 15+ API endpoints
**Base URL**: `http://192.168.1.60:8080`
**Status**: ✅ **FULLY OPERATIONAL**

The backend is now completely unified on port 8080 with all APIs working correctly!
