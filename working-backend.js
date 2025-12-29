import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());

// Simple UUID generator (no external dependencies)
function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// In-memory database simulation
let database = [];

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    version: '2.1.0'
  });
});

// Meta features endpoint
app.get('/meta/features', (req, res) => {
  res.json({
    version: '2.1.0',
    name: 'VORTEX Backend API',
    description: 'VORTEX Super Agent Orchestration & Dynamic Task Generation API',
    features: [
      'super-agent-orchestration',
      'adaptive-contracts',
      'dynamic-task-generation',
      'agent-definition-management',
      'team-pattern-orchestration',
      'workflow-automation',
      'database-integration'
    ],
    capabilities: {
      agents: {
        orchestration: true,
        toolInvocation: true,
        eventStreaming: true,
        checkpointing: true,
        budgetManagement: true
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

// Dynamic Task Generator Templates
app.get('/api/v2/dynamic-tasks/templates', (req, res) => {
  const templates = [
    {
      id: 'research-analysis',
      name: 'Research Analysis',
      description: 'Comprehensive research and analysis task for gathering insights and synthesizing information',
      category: 'research',
      requiredCapabilities: ['research', 'analysis', 'synthesis', 'critical-thinking'],
      requiredTools: ['web-search', 'document-analysis', 'data-processing', 'citation-manager'],
      estimatedDuration: 1800, // 30 minutes
      complexity: 'medium',
      outputs: ['research-report', 'analysis-summary', 'key-findings', 'bibliography'],
      parameters: {
        researchDepth: 'comprehensive',
        outputFormat: 'structured',
        citationStyle: 'APA'
      }
    },
    {
      id: 'content-generation',
      name: 'Content Generation',
      description: 'Generate high-quality content based on specific requirements and target audience',
      category: 'generation',
      requiredCapabilities: ['writing', 'creativity', 'adaptation', 'style-matching'],
      requiredTools: ['text-generation', 'style-analysis', 'quality-check', 'plagiarism-detector'],
      estimatedDuration: 1200, // 20 minutes
      complexity: 'low',
      outputs: ['generated-content', 'style-guide', 'quality-metrics', 'seo-optimization'],
      parameters: {
        contentType: 'article',
        targetAudience: 'general',
        tone: 'professional'
      }
    },
    {
      id: 'data-processing',
      name: 'Data Processing',
      description: 'Process and analyze large datasets with statistical analysis and visualization',
      category: 'analysis',
      requiredCapabilities: ['data-analysis', 'statistics', 'visualization', 'pattern-recognition'],
      requiredTools: ['data-processor', 'statistical-analysis', 'chart-generator', 'database-connector'],
      estimatedDuration: 3600, // 60 minutes
      complexity: 'high',
      outputs: ['processed-data', 'statistical-report', 'visualizations', 'insights'],
      parameters: {
        dataSize: 'large',
        analysisType: 'comprehensive',
        visualizationType: 'interactive'
      }
    },
    {
      id: 'code-review',
      name: 'Code Review',
      description: 'Comprehensive code review with security analysis and best practices validation',
      category: 'review',
      requiredCapabilities: ['code-analysis', 'security-review', 'best-practices', 'documentation'],
      requiredTools: ['code-analyzer', 'security-scanner', 'linter', 'documentation-generator'],
      estimatedDuration: 2400, // 40 minutes
      complexity: 'high',
      outputs: ['review-report', 'security-findings', 'improvement-suggestions', 'documentation'],
      parameters: {
        language: 'javascript',
        reviewDepth: 'comprehensive',
        securityLevel: 'high'
      }
    },
    {
      id: 'team-coordination',
      name: 'Team Coordination',
      description: 'Coordinate team activities and manage project workflows efficiently',
      category: 'coordination',
      requiredCapabilities: ['project-management', 'communication', 'scheduling', 'resource-allocation'],
      requiredTools: ['project-manager', 'communication-platform', 'calendar-sync', 'resource-tracker'],
      estimatedDuration: 1500, // 25 minutes
      complexity: 'medium',
      outputs: ['coordination-plan', 'schedule', 'resource-allocation', 'status-report'],
      parameters: {
        teamSize: 'medium',
        projectDuration: 'sprint',
        communicationStyle: 'agile'
      }
    },
    {
      id: 'automated-execution',
      name: 'Automated Execution',
      description: 'Execute automated workflows and processes with monitoring and error handling',
      category: 'execution',
      requiredCapabilities: ['automation', 'monitoring', 'error-handling', 'optimization'],
      requiredTools: ['workflow-engine', 'monitoring-system', 'error-tracker', 'performance-analyzer'],
      estimatedDuration: 3000, // 50 minutes
      complexity: 'high',
      outputs: ['execution-log', 'performance-metrics', 'error-report', 'optimization-suggestions'],
      parameters: {
        executionType: 'automated',
        monitoringLevel: 'comprehensive',
        errorHandling: 'robust'
      }
    }
  ];

  res.json({
    success: true,
    templates,
    total: templates.length
  });
});

// Dynamic Task Generator Categories
app.get('/api/v2/dynamic-tasks/templates/categories', (req, res) => {
  const categories = ['research', 'analysis', 'generation', 'review', 'coordination', 'execution'];
  
  res.json({
    success: true,
    categories
  });
});

// Database Status
app.get('/api/v2/dynamic-tasks/database/status', (req, res) => {
  try {
    const recordCount = database.length;
    const lastSync = database.length > 0 
      ? new Date(Math.max(...database.map(r => new Date(r.updatedAt).getTime()))).toISOString()
      : new Date().toISOString();

    res.json({
      success: true,
      status: 'connected',
      recordCount,
      lastSync,
      database: 'in-memory',
      version: '1.0.0'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
      status: 'disconnected'
    });
  }
});

// Database Save
app.post('/api/v2/dynamic-tasks/database/save', (req, res) => {
  try {
    const { tasks, workflows, templates } = req.body;
    const savedRecords = [];

    // Save tasks
    if (tasks && Array.isArray(tasks)) {
      for (const task of tasks) {
        const record = {
          id: task.id || generateUUID(),
          type: 'task',
          data: task,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          metadata: {
            source: 'dynamic-task-generator',
            version: '1.0.0'
          }
        };

        // Check if record already exists
        const existingIndex = database.findIndex(r => r.id === record.id);
        if (existingIndex >= 0) {
          database[existingIndex] = record;
        } else {
          database.push(record);
        }
        savedRecords.push(record.id);
      }
    }

    // Save workflows
    if (workflows && Array.isArray(workflows)) {
      for (const workflow of workflows) {
        const record = {
          id: workflow.id || generateUUID(),
          type: 'workflow',
          data: workflow,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          metadata: {
            source: 'dynamic-task-generator',
            version: '1.0.0'
          }
        };

        const existingIndex = database.findIndex(r => r.id === record.id);
        if (existingIndex >= 0) {
          database[existingIndex] = record;
        } else {
          database.push(record);
        }
        savedRecords.push(record.id);
      }
    }

    res.json({
      success: true,
      message: `Successfully saved ${savedRecords.length} records to database`,
      savedRecords,
      totalRecords: database.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Database Load
app.get('/api/v2/dynamic-tasks/database/load', (req, res) => {
  try {
    const { type, limit = 100, offset = 0 } = req.query;

    let filteredRecords = database;

    // Filter by type if specified
    if (type && (type === 'task' || type === 'workflow' || type === 'template')) {
      filteredRecords = database.filter(r => r.type === type);
    }

    // Apply pagination
    const paginatedRecords = filteredRecords.slice(Number(offset), Number(offset) + Number(limit));

    // Separate by type
    const tasks = paginatedRecords.filter(r => r.type === 'task').map(r => r.data);
    const workflows = paginatedRecords.filter(r => r.type === 'workflow').map(r => r.data);
    const templates = paginatedRecords.filter(r => r.type === 'template').map(r => r.data);

    res.json({
      success: true,
      data: {
        tasks,
        workflows,
        templates,
        totalRecords: filteredRecords.length,
        returnedRecords: paginatedRecords.length,
        pagination: {
          limit: Number(limit),
          offset: Number(offset),
          hasMore: Number(offset) + Number(limit) < filteredRecords.length
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Database Search
app.get('/api/v2/dynamic-tasks/database/search', (req, res) => {
  try {
    const { q, type, category, complexity } = req.query;

    if (!q) {
      return res.status(400).json({
        success: false,
        error: 'Search query is required'
      });
    }

    let filteredRecords = database;

    // Filter by type if specified
    if (type && (type === 'task' || type === 'workflow' || type === 'template')) {
      filteredRecords = filteredRecords.filter(r => r.type === type);
    }

    // Search in data
    const searchResults = filteredRecords.filter(record => {
      const searchableText = JSON.stringify(record.data).toLowerCase();
      return searchableText.includes(String(q).toLowerCase());
    });

    // Additional filters
    if (category) {
      const categoryResults = searchResults.filter(record => 
        record.data.category === category
      );
      searchResults.splice(0, searchResults.length, ...categoryResults);
    }

    if (complexity) {
      const complexityResults = searchResults.filter(record => 
        record.data.complexity === complexity
      );
      searchResults.splice(0, searchResults.length, ...complexityResults);
    }

    // Separate by type
    const tasks = searchResults.filter(r => r.type === 'task').map(r => r.data);
    const workflows = searchResults.filter(r => r.type === 'workflow').map(r => r.data);
    const templates = searchResults.filter(r => r.type === 'template').map(r => r.data);

    res.json({
      success: true,
      data: {
        tasks,
        workflows,
        templates,
        totalResults: searchResults.length,
        query: q
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Database Clear
app.delete('/api/v2/dynamic-tasks/database/clear', (req, res) => {
  try {
    const { type } = req.query;

    if (type && (type === 'task' || type === 'workflow' || type === 'template')) {
      // Clear specific type
      const initialLength = database.length;
      database = database.filter(r => r.type !== type);
      const deletedCount = initialLength - database.length;

      res.json({
        success: true,
        message: `Cleared ${deletedCount} ${type} records`,
        deletedCount,
        remainingRecords: database.length
      });
    } else {
      // Clear all
      const deletedCount = database.length;
      database = [];

      res.json({
        success: true,
        message: `Cleared all ${deletedCount} records from database`,
        deletedCount,
        remainingRecords: 0
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Database Stats
app.get('/api/v2/dynamic-tasks/database/stats', (req, res) => {
  try {
    const stats = {
      totalRecords: database.length,
      byType: {
        tasks: database.filter(r => r.type === 'task').length,
        workflows: database.filter(r => r.type === 'workflow').length,
        templates: database.filter(r => r.type === 'template').length
      },
      byStatus: {
        active: database.filter(r => r.data.status === 'active' || r.data.status === 'in-progress').length,
        completed: database.filter(r => r.data.status === 'completed').length,
        pending: database.filter(r => r.data.status === 'pending').length,
        failed: database.filter(r => r.data.status === 'failed').length
      },
      byComplexity: {
        low: database.filter(r => r.data.complexity === 'low').length,
        medium: database.filter(r => r.data.complexity === 'medium').length,
        high: database.filter(r => r.data.complexity === 'high').length
      },
      byCategory: database.reduce((acc, record) => {
        const category = record.data.category;
        if (category) {
          acc[category] = (acc[category] || 0) + 1;
        }
        return acc;
      }, {}),
      recentActivity: database
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 10)
        .map(r => ({
          id: r.id,
          type: r.type,
          updatedAt: r.updatedAt,
          title: r.data.title || r.data.name || 'Untitled'
        }))
    };

    res.json({
      success: true,
      stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Agent Task Generation
app.post('/api/v2/dynamic-tasks/agents/:agentName/generate', (req, res) => {
  try {
    const { agentName } = req.params;
    const { context = {} } = req.body;

    // Generate mock tasks based on agent name
    const tasks = [
      {
        id: generateUUID(),
        title: `Research Task for ${agentName}`,
        description: `Conduct comprehensive research using ${agentName} capabilities to gather insights and analyze data`,
        status: 'pending',
        priority: 'medium',
        assignedAgents: [agentName],
        progress: 0,
        createdAt: new Date().toISOString(),
        metadata: {
          agentType: agentName,
          context,
          estimatedDuration: '30 minutes',
          category: 'research',
          complexity: 'medium'
        }
      },
      {
        id: generateUUID(),
        title: `Analysis Task for ${agentName}`,
        description: `Perform detailed analysis using ${agentName} expertise to extract meaningful insights`,
        status: 'pending',
        priority: 'high',
        assignedAgents: [agentName],
        progress: 0,
        createdAt: new Date().toISOString(),
        metadata: {
          agentType: agentName,
          context,
          estimatedDuration: '45 minutes',
          category: 'analysis',
          complexity: 'high'
        }
      },
      {
        id: generateUUID(),
        title: `Content Generation for ${agentName}`,
        description: `Generate high-quality content using ${agentName} creative capabilities`,
        status: 'pending',
        priority: 'low',
        assignedAgents: [agentName],
        progress: 0,
        createdAt: new Date().toISOString(),
        metadata: {
          agentType: agentName,
          context,
          estimatedDuration: '20 minutes',
          category: 'generation',
          complexity: 'low'
        }
      }
    ];

    res.json({
      success: true,
      tasks,
      tasks_generated: tasks.length,
      agent: agentName,
      context
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Team Task Generation
app.post('/api/v2/dynamic-tasks/teams/:teamId/generate', (req, res) => {
  try {
    const { teamId } = req.params;
    const { objective, context = {} } = req.body;

    // Generate mock team tasks
    const tasks = [
      {
        id: generateUUID(),
        title: `Team Coordination: ${objective}`,
        description: `Coordinate team efforts and manage workflow for: ${objective}`,
        status: 'pending',
        priority: 'high',
        assignedAgents: [teamId],
        progress: 0,
        createdAt: new Date().toISOString(),
        metadata: {
          teamId,
          objective,
          context,
          estimatedDuration: '60 minutes',
          category: 'coordination',
          complexity: 'medium'
        }
      },
      {
        id: generateUUID(),
        title: `Team Review: ${objective}`,
        description: `Review team deliverables and provide feedback for: ${objective}`,
        status: 'pending',
        priority: 'medium',
        assignedAgents: [teamId],
        progress: 0,
        createdAt: new Date().toISOString(),
        metadata: {
          teamId,
          objective,
          context,
          estimatedDuration: '30 minutes',
          category: 'review',
          complexity: 'medium'
        }
      },
      {
        id: generateUUID(),
        title: `Team Execution: ${objective}`,
        description: `Execute team tasks and monitor progress for: ${objective}`,
        status: 'pending',
        priority: 'high',
        assignedAgents: [teamId],
        progress: 0,
        createdAt: new Date().toISOString(),
        metadata: {
          teamId,
          objective,
          context,
          estimatedDuration: '90 minutes',
          category: 'execution',
          complexity: 'high'
        }
      }
    ];

    res.json({
      success: true,
      tasks,
      tasks_generated: tasks.length,
      team: teamId,
      objective,
      context
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    success: false,
    error: err.message || 'Internal server error'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 VORTEX Working Backend Server running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`🔧 Meta features: http://localhost:${PORT}/meta/features`);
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
