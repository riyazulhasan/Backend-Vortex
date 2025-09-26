import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pino from 'pino';
import pinoHttp from 'pino-http';
import { SemanticChunker } from './semantic-chunker.js';
import { SemanticChunkerConfig } from './types.js';

const log = pino({ level: 'info' });
const app = express();

// Configuration
const config: SemanticChunkerConfig = {
  model: {
    name: process.env.MODEL_NAME || 'Xenova/all-MiniLM-L6-v2',
    dimension: parseInt(process.env.MODEL_DIMENSION || '384'),
    maxSequenceLength: parseInt(process.env.MAX_SEQUENCE_LENGTH || '512'),
  },
  chunking: {
    maxChunkSize: parseInt(process.env.MAX_CHUNK_SIZE || '1000'),
    minChunkSize: parseInt(process.env.MIN_CHUNK_SIZE || '100'),
    overlapSize: parseInt(process.env.OVERLAP_SIZE || '50'),
    similarityThreshold: parseFloat(process.env.SIMILARITY_THRESHOLD || '0.7'),
    enableTopicDetection: process.env.ENABLE_TOPIC_DETECTION === 'true',
    enableBoundaryDetection: process.env.ENABLE_BOUNDARY_DETECTION === 'true',
    batchSize: parseInt(process.env.BATCH_SIZE || '10'),
  },
  cache: {
    enabled: process.env.CACHE_ENABLED === 'true',
    ttl: parseInt(process.env.CACHE_TTL || '3600'),
    maxSize: parseInt(process.env.CACHE_MAX_SIZE || '1000'),
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD,
  },
};

// Initialize semantic chunker
const chunker = new SemanticChunker(config);

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(pinoHttp({ logger: log as any }));

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    modelLoaded: chunker['isModelLoaded']
  });
});

// Chunking endpoint
app.post('/chunk', async (req, res) => {
  try {
    const { text, options } = req.body;
    
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'text is required and must be a string' });
    }

    const result = await chunker.chunkText({ text, options });
    res.json(result);
  } catch (error) {
    log.error({ error }, 'Failed to chunk text');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Batch chunking endpoint
app.post('/chunk/batch', async (req, res) => {
  try {
    const { texts, options } = req.body;
    
    if (!Array.isArray(texts)) {
      return res.status(400).json({ error: 'texts must be an array' });
    }

    const results = await Promise.all(
      texts.map(text => chunker.chunkText({ text, options }))
    );
    
    res.json({
      results,
      metadata: {
        totalTexts: texts.length,
        totalChunks: results.reduce((acc, result) => acc + result.chunks.length, 0),
        averageProcessingTime: results.reduce((acc, result) => acc + result.metadata.processingTime, 0) / results.length,
      },
    });
  } catch (error) {
    log.error({ error }, 'Failed to batch chunk texts');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Configuration endpoint
app.get('/config', (req, res) => {
  res.json(config);
});

app.put('/config', (req, res) => {
  try {
    const updates = req.body;
    
    if (updates.model) {
      Object.assign(config.model, updates.model);
    }
    if (updates.chunking) {
      Object.assign(config.chunking, updates.chunking);
    }
    if (updates.cache) {
      Object.assign(config.cache, updates.cache);
    }
    
    res.json({ success: true, config });
  } catch (error) {
    log.error({ error }, 'Failed to update config');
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

// Initialize and start server
async function start() {
  try {
    await chunker.initialize();
    log.info('Semantic chunker initialized');
    
    const PORT = process.env.PORT || 3002;
    app.listen(PORT, () => {
      log.info({ port: PORT }, 'Semantic Chunker service started');
    });
  } catch (error) {
    log.error({ error }, 'Failed to start server');
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  log.info('SIGTERM received, shutting down gracefully');
  await chunker.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  log.info('SIGINT received, shutting down gracefully');
  await chunker.close();
  process.exit(0);
});

start();
