import express from 'express';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();

// In-memory database simulation (replace with real database)
interface DatabaseRecord {
  id: string;
  type: 'task' | 'workflow' | 'template';
  data: any;
  createdAt: string;
  updatedAt: string;
  metadata?: Record<string, any>;
}

let database: DatabaseRecord[] = [];

// GET /api/v2/dynamic-tasks/database/status
router.get('/status', async (req, res) => {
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
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message,
      status: 'disconnected'
    });
  }
});

// POST /api/v2/dynamic-tasks/database/save
router.post('/save', async (req, res) => {
  try {
    const { tasks, workflows, templates } = req.body;
    const savedRecords: string[] = [];

    // Save tasks
    if (tasks && Array.isArray(tasks)) {
      for (const task of tasks) {
        const record: DatabaseRecord = {
          id: task.id || uuidv4(),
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
        const record: DatabaseRecord = {
          id: workflow.id || uuidv4(),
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

    // Save templates
    if (templates && Array.isArray(templates)) {
      for (const template of templates) {
        const record: DatabaseRecord = {
          id: template.id || uuidv4(),
          type: 'template',
          data: template,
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
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// GET /api/v2/dynamic-tasks/database/load
router.get('/load', async (req, res) => {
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
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// GET /api/v2/dynamic-tasks/database/search
router.get('/search', async (req, res) => {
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
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// PUT /api/v2/dynamic-tasks/database/update/:id
router.put('/update/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const recordIndex = database.findIndex(r => r.id === id);
    if (recordIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Record not found'
      });
    }

    // Update the record
    database[recordIndex] = {
      ...database[recordIndex],
      data: { ...database[recordIndex].data, ...updateData },
      updatedAt: new Date().toISOString()
    };

    res.json({
      success: true,
      message: 'Record updated successfully',
      record: database[recordIndex]
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// DELETE /api/v2/dynamic-tasks/database/delete/:id
router.delete('/delete/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const recordIndex = database.findIndex(r => r.id === id);
    if (recordIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Record not found'
      });
    }

    const deletedRecord = database.splice(recordIndex, 1)[0];

    res.json({
      success: true,
      message: 'Record deleted successfully',
      deletedRecord,
      totalRecords: database.length
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// DELETE /api/v2/dynamic-tasks/database/clear
router.delete('/clear', async (req, res) => {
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
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// GET /api/v2/dynamic-tasks/database/stats
router.get('/stats', async (req, res) => {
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
      }, {} as Record<string, number>),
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
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// POST /api/v2/dynamic-tasks/database/backup
router.post('/backup', async (req, res) => {
  try {
    const backup = {
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      recordCount: database.length,
      data: database
    };

    res.json({
      success: true,
      message: 'Backup created successfully',
      backup
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// POST /api/v2/dynamic-tasks/database/restore
router.post('/restore', async (req, res) => {
  try {
    const { backup } = req.body;

    if (!backup || !backup.data || !Array.isArray(backup.data)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid backup data'
      });
    }

    database = backup.data;
    const restoredCount = database.length;

    res.json({
      success: true,
      message: `Restored ${restoredCount} records from backup`,
      restoredCount
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

export default router;
