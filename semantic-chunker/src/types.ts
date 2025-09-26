export interface Chunk {
  id: string;
  content: string;
  startIndex: number;
  endIndex: number;
  embedding: number[];
  metadata: {
    topic: string;
    importance: number;
    boundaryScore: number;
    sentenceCount: number;
    wordCount: number;
    characterCount: number;
  };
}

export interface ChunkingRequest {
  text: string;
  options?: {
    maxChunkSize?: number;
    minChunkSize?: number;
    overlapSize?: number;
    similarityThreshold?: number;
    enableTopicDetection?: boolean;
    enableBoundaryDetection?: boolean;
    batchSize?: number;
  };
}

export interface ChunkingResponse {
  chunks: Chunk[];
  metadata: {
    totalChunks: number;
    averageChunkSize: number;
    processingTime: number;
    cacheHit: boolean;
    boundaryDetectionUsed: boolean;
    topicDetectionUsed: boolean;
  };
}

export interface SemanticChunkerConfig {
  model: {
    name: string;
    dimension: number;
    maxSequenceLength: number;
  };
  chunking: {
    maxChunkSize: number;
    minChunkSize: number;
    overlapSize: number;
    similarityThreshold: number;
    enableTopicDetection: boolean;
    enableBoundaryDetection: boolean;
    batchSize: number;
  };
  cache: {
    enabled: boolean;
    ttl: number;
    maxSize: number;
  };
  redis: {
    host: string;
    port: number;
    password?: string;
  };
}
