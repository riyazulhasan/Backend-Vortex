import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import cors from 'cors';
import helmet from 'helmet';
import pino from 'pino';
import pinoHttp from 'pino-http';
import Redis from 'ioredis';
import { MultiModalDatabase } from './database.js';
import { MultiModalProcessor } from './multimodal-processor.js';
import { MultiModalConfig } from './types.js';

const log = pino({ level: 'info' });
const app = express();

// Configuration
const config: MultiModalConfig = {
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'vortex_multimodal',
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD,
  },
  openai: process.env.OPENAI_API_KEY ? {
    apiKey: process.env.OPENAI_API_KEY,
    visionModel: process.env.OPENAI_VISION_MODEL || 'gpt-4-vision-preview',
    audioModel: process.env.OPENAI_AUDIO_MODEL || 'whisper-1',
    embeddingModel: process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',
  } : undefined,
  storage: {
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760'), // 10MB
    allowedMimeTypes: (process.env.ALLOWED_MIME_TYPES || 'image/jpeg,image/png,image/gif,audio/mpeg,audio/wav,text/plain').split(','),
    tempDir: process.env.TEMP_DIR || '/tmp',
  },
  processing: {
    enableImageProcessing: process.env.ENABLE_IMAGE_PROCESSING === 'true',
    enableAudioProcessing: process.env.ENABLE_AUDIO_PROCESSING === 'true',
    enableTextProcessing: process.env.ENABLE_TEXT_PROCESSING === 'true',
    batchSize: parseInt(process.env.BATCH_SIZE || '5'),
    cacheTtl: parseInt(process.env.CACHE_TTL || '3600'),
  },
};

// Initialize services
const db = new MultiModalDatabase(config.database);
const redis = new Redis(config.redis);
const processor = new MultiModalProcessor(config);

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.storage.maxFileSize,
  },
  fileFilter: (req, file, cb) => {
    if (config.storage.allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${file.mimetype} not allowed`));
    }
  },
});

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(pinoHttp({ logger: log as any }));

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    modelsLoaded: processor['isModelsLoaded']
  });
});

// Upload and process files
app.post('/upload/image', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided' });
    }

    const content = req.file.buffer.toString('base64');
    const item = await processor.createMultiModalItem(
      'image',
      content,
      {
        size: req.file.size,
        originalName: req.file.originalname,
      },
      req.file.originalname
    );

    const savedItem = await db.createItem(item);
    res.json(savedItem);
  } catch (error) {
    log.error({ error }, 'Failed to process image');
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/upload/audio', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file provided' });
    }

    const content = req.file.buffer.toString('base64');
    const item = await processor.createMultiModalItem(
      'audio',
      content,
      {
        size: req.file.size,
        originalName: req.file.originalname,
      },
      req.file.originalname
    );

    const savedItem = await db.createItem(item);
    res.json(savedItem);
  } catch (error) {
    log.error({ error }, 'Failed to process audio');
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/upload/text', async (req, res) => {
  try {
    const { text, metadata = {} } = req.body;
    
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'text is required and must be a string' });
    }

    const item = await processor.createMultiModalItem(
      'text',
      text,
      metadata
    );

    const savedItem = await db.createItem(item);
    res.json(savedItem);
  } catch (error) {
    log.error({ error }, 'Failed to process text');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Batch upload
app.post('/upload/batch', upload.array('files', 10), async (req, res) => {
  try {
    if (!req.files || !Array.isArray(req.files)) {
      return res.status(400).json({ error: 'No files provided' });
    }

    const items = req.files.map(file => ({
      type: file.mimetype.startsWith('image/') ? 'image' as const :
            file.mimetype.startsWith('audio/') ? 'audio' as const : 'text' as const,
      content: file.buffer.toString('base64'),
      metadata: {
        size: file.size,
        originalName: file.originalname,
      },
      filename: file.originalname,
    }));

    const processedItems = await processor.batchProcess(items);
    const savedItems = await Promise.all(
      processedItems.map(item => db.createItem(item))
    );

    res.json({
      items: savedItems,
      metadata: {
        totalItems: savedItems.length,
        processingTime: Date.now() - Date.now(), // This would be calculated properly
      },
    });
  } catch (error) {
    log.error({ error }, 'Failed to batch process files');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Search endpoints
app.post('/search', async (req, res) => {
  try {
    const { query, types, limit, threshold, includeEmbeddings, filters } = req.body;
    
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'query is required and must be a string' });
    }

    const startTime = Date.now();
    
    // Check cache first
    const cacheKey = `search:${Buffer.from(query).toString('base64')}:${JSON.stringify({ types, limit, threshold })}`;
    const cached = await redis.get(cacheKey);
    
    if (cached) {
      const data = JSON.parse(cached);
      return res.json({
        ...data,
        metadata: {
          ...data.metadata,
          cacheHit: true,
          queryTime: Date.now() - startTime,
        },
      });
    }

    const items = await db.searchItems(query, types, limit || 10, threshold || 0.7);
    
    const response = {
      items: includeEmbeddings ? items : items.map(item => ({ ...item, embedding: [] })),
      totalCount: items.length,
      hasMore: items.length === (limit || 10),
      metadata: {
        queryTime: Date.now() - startTime,
        cacheHit: false,
        processingTime: 0,
      },
    };

    // Cache the response
    await redis.setex(cacheKey, config.processing.cacheTtl, JSON.stringify(response));

    res.json(response);
  } catch (error) {
    log.error({ error }, 'Failed to search items');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get items by type
app.get('/items/:type', async (req, res) => {
  try {
    const { type } = req.params;
    const { limit = 50, offset = 0 } = req.query;
    
    if (!['text', 'image', 'audio'].includes(type)) {
      return res.status(400).json({ error: 'Invalid type. Must be text, image, or audio' });
    }

    const items = await db.getItemsByType(type, parseInt(limit as string), parseInt(offset as string));
    res.json(items);
  } catch (error) {
    log.error({ error }, 'Failed to get items by type');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get specific item
app.get('/items/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const item = await db.getItem(id);
    
    if (!item) {
      return res.status(404).json({ error: 'Item not found' });
    }

    res.json(item);
  } catch (error) {
    log.error({ error }, 'Failed to get item');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update item
app.put('/items/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    await db.updateItem(id, updates);
    res.json({ success: true });
  } catch (error) {
    log.error({ error }, 'Failed to update item');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete item
app.delete('/items/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await db.deleteItem(id);
    res.json({ success: true });
  } catch (error) {
    log.error({ error }, 'Failed to delete item');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get statistics
app.get('/stats', async (req, res) => {
  try {
    const stats = await db.getStats();
    res.json(stats);
  } catch (error) {
    log.error({ error }, 'Failed to get stats');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Configuration endpoint
app.get('/config', (req, res) => {
  res.json({
    storage: config.storage,
    processing: config.processing,
  });
});

// Error handling middleware
app.use((error: any, req: any, res: any, next: any) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large' });
    }
  }
  
  log.error({ error, req: { url: req.url, method: req.method } }, 'Unhandled error');
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Initialize and start server
async function start() {
  try {
    await db.initialize();
    await processor.initialize();
    log.info('Multi-modal context handler initialized');
    
    const PORT = process.env.PORT || 3003;
    app.listen(PORT, () => {
      log.info({ port: PORT }, 'Multi-Modal Context Handler started');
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
