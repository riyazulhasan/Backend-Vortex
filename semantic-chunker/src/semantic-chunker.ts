import { pipeline } from '@xenova/transformers';
import Redis from 'ioredis';
import { Chunk, ChunkingRequest, ChunkingResponse, SemanticChunkerConfig } from './types.js';
import { v4 as uuidv4 } from 'uuid';

export class SemanticChunker {
  private model: any;
  private redis: Redis;
  private config: SemanticChunkerConfig;
  private isModelLoaded = false;

  constructor(config: SemanticChunkerConfig) {
    this.config = config;
    this.redis = new Redis(config.redis);
  }

  async initialize(): Promise<void> {
    try {
      // Load the sentence transformer model
      this.model = await pipeline('feature-extraction', this.config.model.name);
      this.isModelLoaded = true;
      console.log('Semantic chunker model loaded successfully');
    } catch (error) {
      console.error('Failed to load semantic chunker model:', error);
      throw error;
    }
  }

  async chunkText(request: ChunkingRequest): Promise<ChunkingResponse> {
    const startTime = Date.now();
    
    // Check cache first
    if (this.config.cache.enabled) {
      const cacheKey = this.getCacheKey(request);
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        const data = JSON.parse(cached);
        return {
          ...data,
          metadata: {
            ...data.metadata,
            cacheHit: true,
            processingTime: Date.now() - startTime,
          },
        };
      }
    }

    const options = {
      maxChunkSize: request.options?.maxChunkSize || this.config.chunking.maxChunkSize,
      minChunkSize: request.options?.minChunkSize || this.config.chunking.minChunkSize,
      overlapSize: request.options?.overlapSize || this.config.chunking.overlapSize,
      similarityThreshold: request.options?.similarityThreshold || this.config.chunking.similarityThreshold,
      enableTopicDetection: request.options?.enableTopicDetection ?? this.config.chunking.enableTopicDetection,
      enableBoundaryDetection: request.options?.enableBoundaryDetection ?? this.config.chunking.enableBoundaryDetection,
      batchSize: request.options?.batchSize || this.config.chunking.batchSize,
    };

    const chunks = await this.performChunking(request.text, options);
    
    const response: ChunkingResponse = {
      chunks,
      metadata: {
        totalChunks: chunks.length,
        averageChunkSize: chunks.reduce((acc, chunk) => acc + chunk.content.length, 0) / chunks.length,
        processingTime: Date.now() - startTime,
        cacheHit: false,
        boundaryDetectionUsed: options.enableBoundaryDetection,
        topicDetectionUsed: options.enableTopicDetection,
      },
    };

    // Cache the response
    if (this.config.cache.enabled) {
      const cacheKey = this.getCacheKey(request);
      await this.redis.setex(cacheKey, this.config.cache.ttl, JSON.stringify(response));
    }

    return response;
  }

  private async performChunking(
    text: string,
    options: {
      maxChunkSize: number;
      minChunkSize: number;
      overlapSize: number;
      similarityThreshold: number;
      enableTopicDetection: boolean;
      enableBoundaryDetection: boolean;
      batchSize: number;
    }
  ): Promise<Chunk[]> {
    if (!this.isModelLoaded) {
      throw new Error('Model not loaded');
    }

    // Split text into sentences
    const sentences = this.splitIntoSentences(text);
    
    if (sentences.length === 0) {
      return [];
    }

    // Generate embeddings for sentences
    const embeddings = await this.generateEmbeddings(sentences, options.batchSize);
    
    // Detect topic boundaries if enabled
    let boundaries: number[] = [];
    if (options.enableTopicDetection) {
      boundaries = this.detectTopicBoundaries(embeddings, options.similarityThreshold);
    }

    // Create chunks based on boundaries and size constraints
    const chunks = this.createChunks(text, sentences, embeddings, boundaries, options);
    
    return chunks;
  }

  private splitIntoSentences(text: string): string[] {
    // Simple sentence splitting - in production, use a more sophisticated approach
    const sentences = text
      .split(/[.!?]+/)
      .map(s => s.trim())
      .filter(s => s.length > 0);
    
    return sentences;
  }

  private async generateEmbeddings(sentences: string[], batchSize: number): Promise<number[][]> {
    const embeddings: number[][] = [];
    
    for (let i = 0; i < sentences.length; i += batchSize) {
      const batch = sentences.slice(i, i + batchSize);
      try {
        const result = await this.model(batch, { pooling: 'mean', normalize: true });
        const batchEmbeddings = Array.from(result.data).map((embedding: any) => 
          Array.from(embedding)
        );
        embeddings.push(...batchEmbeddings);
      } catch (error) {
        console.error('Error generating embeddings for batch:', error);
        // Fallback to zero embeddings
        const zeroEmbedding = new Array(this.config.model.dimension).fill(0);
        embeddings.push(...batch.map(() => zeroEmbedding));
      }
    }
    
    return embeddings;
  }

  private detectTopicBoundaries(embeddings: number[][], threshold: number): number[] {
    const boundaries: number[] = [];
    
    for (let i = 1; i < embeddings.length; i++) {
      const similarity = this.cosineSimilarity(embeddings[i - 1], embeddings[i]);
      if (similarity < threshold) {
        boundaries.push(i);
      }
    }
    
    return boundaries;
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) return 0;
    
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    
    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  private createChunks(
    text: string,
    sentences: string[],
    embeddings: number[][],
    boundaries: number[],
    options: {
      maxChunkSize: number;
      minChunkSize: number;
      overlapSize: number;
    }
  ): Chunk[] {
    const chunks: Chunk[] = [];
    let currentChunk = '';
    let currentStartIndex = 0;
    let currentSentences: string[] = [];
    let currentEmbeddings: number[][] = [];
    
    for (let i = 0; i < sentences.length; i++) {
      const sentence = sentences[i];
      const wouldExceedSize = currentChunk.length + sentence.length > options.maxChunkSize;
      const isBoundary = boundaries.includes(i);
      const hasMinSize = currentChunk.length >= options.minChunkSize;
      
      if ((wouldExceedSize || isBoundary) && hasMinSize) {
        // Create chunk
        const chunk = this.createChunk(
          text,
          currentChunk,
          currentStartIndex,
          currentSentences,
          currentEmbeddings
        );
        chunks.push(chunk);
        
        // Start new chunk with overlap
        const overlapText = this.getOverlapText(currentChunk, options.overlapSize);
        currentChunk = overlapText + sentence;
        currentStartIndex = text.indexOf(sentence, currentStartIndex);
        currentSentences = [sentence];
        currentEmbeddings = [embeddings[i]];
      } else {
        if (currentChunk === '') {
          currentStartIndex = text.indexOf(sentence);
        }
        currentChunk += (currentChunk ? ' ' : '') + sentence;
        currentSentences.push(sentence);
        currentEmbeddings.push(embeddings[i]);
      }
    }
    
    // Add final chunk if it has content
    if (currentChunk.trim().length > 0) {
      const chunk = this.createChunk(
        text,
        currentChunk,
        currentStartIndex,
        currentSentences,
        currentEmbeddings
      );
      chunks.push(chunk);
    }
    
    return chunks;
  }

  private createChunk(
    text: string,
    content: string,
    startIndex: number,
    sentences: string[],
    embeddings: number[][]
  ): Chunk {
    const endIndex = startIndex + content.length;
    const topic = this.detectTopic(sentences);
    const importance = this.calculateImportance(embeddings);
    const boundaryScore = this.calculateBoundaryScore(embeddings);
    
    // Calculate average embedding
    const avgEmbedding = this.calculateAverageEmbedding(embeddings);
    
    return {
      id: uuidv4(),
      content: content.trim(),
      startIndex,
      endIndex,
      embedding: avgEmbedding,
      metadata: {
        topic,
        importance,
        boundaryScore,
        sentenceCount: sentences.length,
        wordCount: content.split(/\s+/).length,
        characterCount: content.length,
      },
    };
  }

  private getOverlapText(text: string, overlapSize: number): string {
    if (overlapSize <= 0) return '';
    
    const words = text.split(/\s+/);
    if (words.length <= overlapSize) return text;
    
    return words.slice(-overlapSize).join(' ');
  }

  private detectTopic(sentences: string[]): string {
    // Simple topic detection based on common words
    // In production, use more sophisticated NLP techniques
    const commonWords = sentences.join(' ').toLowerCase()
      .split(/\s+/)
      .filter(word => word.length > 3)
      .reduce((acc, word) => {
        acc[word] = (acc[word] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
    
    const topWords = Object.entries(commonWords)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 3)
      .map(([word]) => word);
    
    return topWords.join(' ');
  }

  private calculateImportance(embeddings: number[][]): number {
    if (embeddings.length === 0) return 0;
    
    // Calculate variance in embeddings as a proxy for importance
    const avgEmbedding = this.calculateAverageEmbedding(embeddings);
    let variance = 0;
    
    for (const embedding of embeddings) {
      for (let i = 0; i < embedding.length; i++) {
        variance += Math.pow(embedding[i] - avgEmbedding[i], 2);
      }
    }
    
    return Math.min(variance / embeddings.length, 1);
  }

  private calculateBoundaryScore(embeddings: number[][]): number {
    if (embeddings.length < 2) return 0;
    
    let totalSimilarity = 0;
    for (let i = 1; i < embeddings.length; i++) {
      totalSimilarity += this.cosineSimilarity(embeddings[i - 1], embeddings[i]);
    }
    
    return 1 - (totalSimilarity / (embeddings.length - 1));
  }

  private calculateAverageEmbedding(embeddings: number[][]): number[] {
    if (embeddings.length === 0) return new Array(this.config.model.dimension).fill(0);
    
    const avg = new Array(embeddings[0].length).fill(0);
    for (const embedding of embeddings) {
      for (let i = 0; i < embedding.length; i++) {
        avg[i] += embedding[i];
      }
    }
    
    return avg.map(val => val / embeddings.length);
  }

  private getCacheKey(request: ChunkingRequest): string {
    const textHash = Buffer.from(request.text).toString('base64').slice(0, 32);
    const optionsHash = Buffer.from(JSON.stringify(request.options || {})).toString('base64').slice(0, 16);
    return `chunk:${textHash}:${optionsHash}`;
  }

  async close(): Promise<void> {
    await this.redis.quit();
  }
}
