import express from 'express';
import { Request, Response } from 'express';

const router = express.Router();

// Mock data for workspace statistics
const mockWorkspaceStats = {
  activePrompts: 12,
  totalOptimizations: 1247,
  averageScore: 89.5,
  templatesUsed: 23,
  lastUpdated: new Date().toISOString()
};

// Mock data for recent activity
const mockRecentActivity = [
  {
    id: '1',
    type: 'optimization',
    prompt: 'Write a creative story about AI',
    score: 92,
    timestamp: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    optimizationType: 'creativity'
  },
  {
    id: '2',
    type: 'template',
    template: 'Meta-Prompt Generator',
    usage: 15,
    timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
    category: 'Meta-Engineering'
  },
  {
    id: '3',
    type: 'optimization',
    prompt: 'Explain quantum computing',
    score: 88,
    timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    optimizationType: 'technical'
  },
  {
    id: '4',
    type: 'template',
    template: 'Creative Writing Assistant',
    usage: 8,
    timestamp: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    category: 'Creative'
  },
  {
    id: '5',
    type: 'optimization',
    prompt: 'Generate marketing copy for a new product',
    score: 95,
    timestamp: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    optimizationType: 'effectiveness'
  }
];

// Mock data for performance analytics
const mockAnalytics = {
  weeklyOptimizations: [12, 15, 18, 22, 19, 25, 28],
  scoreTrend: [85, 87, 89, 91, 88, 92, 89],
  templateUsage: {
    'Meta-Prompt Generator': 15,
    'Creative Writing Assistant': 12,
    'Technical Documentation': 8,
    'Code Review Assistant': 7
  },
  insights: [
    {
      type: 'improvement',
      message: 'Your prompt clarity has improved by 15% this week',
      impact: 'high',
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
    },
    {
      type: 'suggestion',
      message: 'Consider using more specific examples in your prompts',
      impact: 'medium',
      timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString()
    },
    {
      type: 'achievement',
      message: 'You\'ve reached 90%+ optimization rate for 3 consecutive days!',
      impact: 'high',
      timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString()
    }
  ]
};

// Get workspace statistics
router.get('/stats', async (req: Request, res: Response) => {
  try {
    // Simulate some dynamic data
    const stats = {
      ...mockWorkspaceStats,
      activePrompts: Math.floor(Math.random() * 10) + 8, // 8-17
      totalOptimizations: mockWorkspaceStats.totalOptimizations + Math.floor(Math.random() * 10),
      averageScore: Math.round((Math.random() * 10 + 85) * 10) / 10, // 85-95
      templatesUsed: Math.floor(Math.random() * 5) + 20, // 20-24
      lastUpdated: new Date().toISOString()
    };

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Error fetching workspace stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch workspace statistics'
    });
  }
});

// Get recent activity
router.get('/activity', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const offset = parseInt(req.query.offset as string) || 0;
    
    // Simulate some dynamic activity
    const activity = mockRecentActivity.slice(offset, offset + limit).map(item => ({
      ...item,
      timestamp: new Date(Date.now() - Math.random() * 60 * 60 * 1000).toISOString()
    }));

    res.json({
      success: true,
      data: {
        activities: activity,
        total: mockRecentActivity.length,
        hasMore: offset + limit < mockRecentActivity.length
      }
    });
  } catch (error) {
    console.error('Error fetching recent activity:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch recent activity'
    });
  }
});

// Get performance analytics
router.get('/analytics', async (req: Request, res: Response) => {
  try {
    res.json({
      success: true,
      data: mockAnalytics
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch analytics'
    });
  }
});

// Get complete workspace data
router.get('/', async (req: Request, res: Response) => {
  try {
    const stats = {
      ...mockWorkspaceStats,
      activePrompts: Math.floor(Math.random() * 10) + 8,
      totalOptimizations: mockWorkspaceStats.totalOptimizations + Math.floor(Math.random() * 10),
      averageScore: Math.round((Math.random() * 10 + 85) * 10) / 10,
      templatesUsed: Math.floor(Math.random() * 5) + 20,
      lastUpdated: new Date().toISOString()
    };

    const activity = mockRecentActivity.slice(0, 5).map(item => ({
      ...item,
      timestamp: new Date(Date.now() - Math.random() * 60 * 60 * 1000).toISOString()
    }));

    const workspaceData = {
      stats,
      recentActivity: activity,
      analytics: mockAnalytics
    };

    res.json({
      success: true,
      data: workspaceData
    });
  } catch (error) {
    console.error('Error fetching workspace data:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch workspace data'
    });
  }
});

export default router;
