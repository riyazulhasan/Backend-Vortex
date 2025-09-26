import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pino from 'pino';
import pinoHttp from 'pino-http';
import Redis from 'ioredis';
import jwt from 'jsonwebtoken';
import { DatabaseManager } from './database.js';
import { MetaContextEngine } from './context-engine.js';
import { SystemMonitor } from './monitoring.js';
import { ContextEngineConfig } from './types.js';

const log = pino({ level: 'info' });
const app = express();

// JWT Middleware
const JWT_SECRET = process.env.JWT_ACCESS_SECRET || 'your-access-secret-key';

const requireAuth = (req: any, res: any, next: any) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return res.status(401).json({ success: false, error: 'Authorization header is required' });
    }

    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'Invalid authorization header format' });
    }

    const token = authHeader.slice(7);
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    
    req.user = decoded;
    next();
  } catch (error: any) {
    return res.status(401).json({ success: false, error: 'Invalid or expired token' });
  }
};

// Configuration
const config: ContextEngineConfig = {
  database: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'vortex_db',
    username: process.env.DB_USER || 'riyazul',
    password: process.env.DB_PASSWORD || 'qazplmq1w2e3r4',
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD,
  },
  openai: process.env.OPENAI_API_KEY ? {
    apiKey: process.env.OPENAI_API_KEY,
    model: process.env.OPENAI_MODEL || 'gpt-3.5-turbo',
  } : undefined,
  rollingSummary: {
    maxMessages: parseInt(process.env.MAX_MESSAGES || '20'),
    compressionRatio: parseFloat(process.env.COMPRESSION_RATIO || '0.3'),
    importanceThreshold: parseFloat(process.env.IMPORTANCE_THRESHOLD || '0.5'),
    enableCrossSession: process.env.ENABLE_CROSS_SESSION === 'true',
    summaryModel: process.env.SUMMARY_MODEL || 'gpt-3.5-turbo',
  },
  memoryVault: {
    maxSessions: parseInt(process.env.MAX_SESSIONS || '1000'),
    retentionDays: parseInt(process.env.RETENTION_DAYS || '365'),
    enableArchiving: process.env.ENABLE_ARCHIVING === 'true',
    compressionLevel: (process.env.COMPRESSION_LEVEL as 'low' | 'medium' | 'high') || 'medium',
  },
  contextWindow: {
    maxTokens: parseInt(process.env.MAX_TOKENS || '4000'),
    overlapTokens: parseInt(process.env.OVERLAP_TOKENS || '200'),
    strategy: (process.env.CONTEXT_STRATEGY as 'sliding' | 'fixed' | 'adaptive') || 'adaptive',
    enableSummarization: process.env.ENABLE_SUMMARIZATION === 'true',
  },
};

// Initialize services
const db = new DatabaseManager(config.database);
const redis = new Redis(config.redis);
const contextEngine = new MetaContextEngine(db, redis, config.openai?.apiKey);
const systemMonitor = new SystemMonitor(db, redis, contextEngine);

// CORS Configuration
const corsOptions = {
  origin: function (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    const allowedOrigins = [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://192.168.1.60:3000',
      'http://192.168.1.60:3004',
      'http://192.168.1.60:8080',
      'http://192.168.1.60:3009',
      'http://localhost:3004',
      'http://localhost:8080',
      'http://localhost:3009',
      'http://127.0.0.1:3004',
      'http://127.0.0.1:8080',
      'http://127.0.0.1:3009'
    ];
    
    // Normalize origin by removing trailing slash for comparison
    const normalizedOrigin = origin.endsWith('/') ? origin.slice(0, -1) : origin;
    
    if (allowedOrigins.includes(normalizedOrigin)) {
      callback(null, true);
    } else {
      console.log('CORS blocked origin:', origin, 'normalized:', normalizedOrigin);
      callback(new Error('Not allowed by CORS'), false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Requested-With',
    'Accept',
    'Origin',
    'Access-Control-Request-Method',
    'Access-Control-Request-Headers',
    'Cache-Control',
    'Pragma'
  ],
  exposedHeaders: ['Authorization'],
  optionsSuccessStatus: 200,
  preflightContinue: false
};

// Middleware
app.use(helmet());
app.use(cors(corsOptions));

// Handle preflight requests explicitly
app.options('*', (req, res) => {
  const origin = req.headers.origin;
  const allowedOrigins = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://192.168.1.60:3000',
    'http://192.168.1.60:3004',
    'http://192.168.1.60:8080',
    'http://192.168.1.60:3009',
    'http://localhost:3004',
    'http://localhost:8080',
    'http://localhost:3009',
    'http://127.0.0.1:3004',
    'http://127.0.0.1:8080',
    'http://127.0.0.1:3009'
  ];
  
  if (origin && allowedOrigins.includes(origin)) {
    res.header('Access-Control-Allow-Origin', origin);
  } else {
    res.header('Access-Control-Allow-Origin', '*');
  }
  
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin, Access-Control-Request-Method, Access-Control-Request-Headers, Cache-Control, Pragma');
  res.header('Access-Control-Allow-Credentials', 'true');
  res.header('Access-Control-Max-Age', '86400'); // 24 hours
  res.sendStatus(200);
});

app.use(express.json({ limit: '10mb' }));
app.use(pinoHttp({ logger: log as any }));

// Request tracking middleware for metrics
app.use((req, res, next) => {
  const startTime = Date.now();
  
  res.on('finish', () => {
    const responseTime = Date.now() - startTime;
    systemMonitor.recordRequest(responseTime);
  });
  
  next();
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// Session management endpoints
app.post('/sessions', requireAuth, async (req, res) => {
  try {
    const { userId, title, metadata } = req.body;
    if (!userId || !title) {
      return res.status(400).json({ error: 'userId and title are required' });
    }

    const session = await contextEngine.createSession(userId, title, metadata || {});
    res.json(session);
  } catch (error) {
    log.error({ error }, 'Failed to create session');
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/sessions/:sessionId', requireAuth, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = await contextEngine.getSession(sessionId);
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    res.json(session);
  } catch (error) {
    log.error({ error }, 'Failed to get session');
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/users/:userId/sessions', requireAuth, async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit = 50, offset = 0 } = req.query;
    
    const sessions = await contextEngine.getSessionsByUser(
      userId, 
      parseInt(limit as string), 
      parseInt(offset as string)
    );
    
    res.json(sessions);
  } catch (error) {
    log.error({ error }, 'Failed to get user sessions');
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/sessions/:sessionId', requireAuth, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const updates = req.body;
    
    await contextEngine.updateSession(sessionId, updates);
    res.json({ success: true });
  } catch (error) {
    log.error({ error }, 'Failed to update session');
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.delete('/sessions/:sessionId', requireAuth, async (req, res) => {
  try {
    const { sessionId } = req.params;
    await contextEngine.deleteSession(sessionId);
    res.json({ success: true });
  } catch (error) {
    log.error({ error }, 'Failed to delete session');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Message management endpoints
app.post('/sessions/:sessionId/messages', requireAuth, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { role, content, metadata, importance } = req.body;
    
    if (!role || !content) {
      return res.status(400).json({ error: 'role and content are required' });
    }

    const message = await contextEngine.addMessage(
      sessionId,
      role,
      content,
      metadata || {},
      importance || 0.5
    );
    
    res.json(message);
  } catch (error) {
    log.error({ error }, 'Failed to add message');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Context retrieval endpoints
app.post('/context', requireAuth, async (req, res) => {
  try {
    const query = req.body;
    const context = await contextEngine.getContext(query);
    res.json(context);
  } catch (error) {
    log.error({ error }, 'Failed to get context');
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/context/cross-session', requireAuth, async (req, res) => {
  try {
    const { userId, query, limit } = req.body;
    
    if (!userId || !query) {
      return res.status(400).json({ error: 'userId and query are required' });
    }

    const context = await contextEngine.getCrossSessionContext(userId, query, limit);
    res.json(context);
  } catch (error) {
    log.error({ error }, 'Failed to get cross-session context');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Memory vault endpoints
app.get('/users/:userId/memory-vault/stats', requireAuth, async (req, res) => {
  try {
    const { userId } = req.params;
    const stats = await contextEngine.getMemoryVaultStats(userId);
    res.json(stats);
  } catch (error) {
    log.error({ error }, 'Failed to get memory vault stats');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Configuration endpoints
app.get('/config', requireAuth, (req, res) => {
  res.json({
    rollingSummary: config.rollingSummary,
    memoryVault: config.memoryVault,
    contextWindow: config.contextWindow,
  });
});

app.put('/config', requireAuth, (req, res) => {
  try {
    const updates = req.body;
    
    if (updates.rollingSummary) {
      Object.assign(config.rollingSummary, updates.rollingSummary);
    }
    if (updates.memoryVault) {
      Object.assign(config.memoryVault, updates.memoryVault);
    }
    if (updates.contextWindow) {
      Object.assign(config.contextWindow, updates.contextWindow);
    }
    
    res.json({ success: true, config });
  } catch (error) {
    log.error({ error }, 'Failed to update config');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Monitoring and data checking endpoints
app.get('/monitor/overview', requireAuth, async (req, res) => {
  try {
    const overview = await systemMonitor.getSystemOverview();
    res.json(overview);
  } catch (error) {
    log.error({ error }, 'Failed to get system overview');
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/monitor/metrics', requireAuth, async (req, res) => {
  try {
    const metrics = await systemMonitor.getDetailedMetrics();
    res.json(metrics);
  } catch (error) {
    log.error({ error }, 'Failed to get detailed metrics');
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/monitor/health', requireAuth, async (req, res) => {
  try {
    const health = await systemMonitor['getHealthStatus']();
    res.json(health);
  } catch (error) {
    log.error({ error }, 'Failed to get health status');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Data verification endpoints
app.get('/data/sessions', requireAuth, async (req, res) => {
  try {
    const { limit = 10, offset = 0, userId } = req.query;
    
    if (userId) {
      const sessions = await contextEngine.getSessionsByUser(userId as string, parseInt(limit as string), parseInt(offset as string));
      res.json({ sessions, count: sessions.length });
    } else {
      // Get all sessions (admin endpoint)
      const client = await db['pool'].connect();
      try {
        const result = await client.query(`
          SELECT s.*, 
                 (SELECT COUNT(*) FROM context_messages WHERE session_id = s.id) as message_count,
                 (SELECT COUNT(*) FROM context_summaries WHERE session_id = s.id) as summary_count
          FROM context_sessions s
          ORDER BY s.created_at DESC
          LIMIT $1 OFFSET $2
        `, [parseInt(limit as string), parseInt(offset as string)]);
        
        res.json({ sessions: result.rows, count: result.rows.length });
      } finally {
        client.release();
      }
    }
  } catch (error) {
    log.error({ error }, 'Failed to get sessions data');
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/data/messages/:sessionId', requireAuth, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { limit = 50, offset = 0 } = req.query;
    
    const messages = await contextEngine['db'].getMessages(sessionId, parseInt(limit as string), parseInt(offset as string));
    res.json({ messages, count: messages.length });
  } catch (error) {
    log.error({ error }, 'Failed to get messages data');
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/data/summaries/:sessionId', requireAuth, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { limit = 10 } = req.query;
    
    const summaries = await contextEngine['db'].getSummaries(sessionId, parseInt(limit as string));
    res.json({ summaries, count: summaries.length });
  } catch (error) {
    log.error({ error }, 'Failed to get summaries data');
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/data/stats', requireAuth, async (req, res) => {
  try {
    const client = await db['pool'].connect();
    try {
      const [sessionsResult, messagesResult, summariesResult, recentActivityResult] = await Promise.all([
        client.query('SELECT COUNT(*) as count FROM context_sessions'),
        client.query('SELECT COUNT(*) as count FROM context_messages'),
        client.query('SELECT COUNT(*) as count FROM context_summaries'),
        client.query(`
          SELECT 
            COUNT(CASE WHEN created_at > NOW() - INTERVAL '1 hour' THEN 1 END) as sessions_last_hour,
            COUNT(CASE WHEN created_at > NOW() - INTERVAL '24 hours' THEN 1 END) as sessions_last_day,
            (SELECT COUNT(*) FROM context_messages WHERE timestamp > NOW() - INTERVAL '1 hour') as messages_last_hour,
            (SELECT COUNT(*) FROM context_messages WHERE timestamp > NOW() - INTERVAL '24 hours') as messages_last_day
          FROM context_sessions
        `)
      ]);

      const stats = {
        total: {
          sessions: parseInt(sessionsResult.rows[0].count),
          messages: parseInt(messagesResult.rows[0].count),
          summaries: parseInt(summariesResult.rows[0].count)
        },
        recent: {
          sessionsLastHour: parseInt(recentActivityResult.rows[0].sessions_last_hour),
          sessionsLastDay: parseInt(recentActivityResult.rows[0].sessions_last_day),
          messagesLastHour: parseInt(recentActivityResult.rows[0].messages_last_hour),
          messagesLastDay: parseInt(recentActivityResult.rows[0].messages_last_day)
        },
        timestamp: new Date().toISOString()
      };

      res.json(stats);
    } finally {
      client.release();
    }
  } catch (error) {
    log.error({ error }, 'Failed to get data stats');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Error handling middleware
app.use((error: any, req: any, res: any, next: any) => {
  log.error({ error, req: { url: req.url, method: req.method } }, 'Unhandled error');
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Initialize database and start server
async function start() {
  try {
    await db.initialize();
    log.info('Database initialized');
    
    const PORT = process.env.PORT || 3001;
    app.listen(PORT, () => {
      log.info({ port: PORT }, 'Meta Context Engine started');
    });
  } catch (error) {
    log.error({ error }, 'Failed to start server');
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  log.info('SIGTERM received, shutting down gracefully');
  await db.close();
  await redis.quit();
  process.exit(0);
});

process.on('SIGINT', async () => {
  log.info('SIGINT received, shutting down gracefully');
  await db.close();
  await redis.quit();
  process.exit(0);
});

start();
