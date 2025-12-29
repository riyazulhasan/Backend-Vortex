import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';
import YAML from 'yaml';

// Import route handlers
import agentRoutes from './super-agent-orchestrator/agent_routes.js';
import contractRoutes from './adaptive-contracts/contract_routes.js';
import dynamicTaskRoutes from './super-agent-orchestrator/dynamic-task-routes.js';
import databaseRoutes from './super-agent-orchestrator/database-routes.js';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 8080;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '2.1.0',
    services: {
      agents: 'running',
      contracts: 'running',
      auth: 'running'
    }
  });
});

// API versioning middleware
app.use((req, res, next) => {
  req.apiVersion = req.headers['api-version'] || '2.1.0';
  next();
});

// Mount route handlers
app.use('/api/v2', agentRoutes);
app.use('/api/v2', contractRoutes);
app.use('/api/v2/dynamic-tasks', dynamicTaskRoutes);
app.use('/api/v2/dynamic-tasks/database', databaseRoutes);

// Meta features endpoint
app.get('/meta/features', (req, res) => {
  res.json({
    version: '2.1.0',
    features: [
      'multi-agent-orchestration',
      'adaptive-contracts',
      'hypercontracts',
      'event-streaming',
      'checkpoint-management',
      'budget-tracking',
      'tool-adaptation',
      'contract-negotiation',
      'formal-verification',
      'policy-enforcement',
      'dynamic-task-generation',
      'agent-definition-management',
      'team-pattern-orchestration',
      'workflow-automation'
    ],
    capabilities: {
      agents: {
        maxConcurrentRuns: 100,
        supportedTools: ['echo', 'delay', 'math', 'http', 'database'],
        eventTypes: ['planning', 'message', 'tool_start', 'tool_end', 'critique', 'checkpoint', 'handoff', 'final', 'heartbeat']
      },
      contracts: {
        metaContracts: true,
        hyperContracts: true,
        negotiation: true,
        validation: true,
        formalVerification: true
      },
      dynamicTasks: {
        agentTaskGeneration: true,
        teamTaskGeneration: true,
        workflowGeneration: true,
        dagGeneration: true,
        templateManagement: true,
        batchGeneration: true
      },
      database: {
        realTimeSync: true,
        searchAndFilter: true,
        backupAndRestore: true,
        statistics: true,
        crudOperations: true
      }
    }
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Invalid JSON in request body'
      }
    });
  }

  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request payload too large'
      }
    });
  }

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
      trace_id: req.headers['x-trace-id'] || 'unknown'
    }
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`
    }
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 VORTEX Backend Server running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`🔧 Meta features: http://localhost:${PORT}/meta/features`);
  console.log(`🤖 Agents API: http://localhost:${PORT}/api/v2/agents/*`);
  console.log(`📋 Contracts API: http://localhost:${PORT}/api/v2/contracts/*`);
  console.log(`⚡ Dynamic Tasks API: http://localhost:${PORT}/api/v2/dynamic-tasks/*`);
  console.log(`🗄️ Database API: http://localhost:${PORT}/api/v2/dynamic-tasks/database/*`);
  console.log(`🌐 CORS enabled for: ${process.env.FRONTEND_URL || 'http://localhost:3000'}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  process.exit(0);
});

export default app;
