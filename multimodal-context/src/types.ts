export interface MultiModalItem {
  id: string;
  type: 'text' | 'image' | 'audio';
  content: string; // Base64 encoded for binary data
  metadata: {
    filename?: string;
    mimeType: string;
    size: number;
    dimensions?: {
      width: number;
      height: number;
    };
    duration?: number; // for audio
    transcription?: string; // for audio
    description?: string; // for images
  };
  embedding: number[];
  createdAt: Date;
  updatedAt: Date;
}

export interface MultiModalQuery {
  query: string;
  types?: ('text' | 'image' | 'audio')[];
  limit?: number;
  threshold?: number;
  includeEmbeddings?: boolean;
  filters?: {
    dateRange?: {
      start: Date;
      end: Date;
    };
    mimeTypes?: string[];
    minSize?: number;
    maxSize?: number;
  };
}

export interface MultiModalResponse {
  items: MultiModalItem[];
  totalCount: number;
  hasMore: boolean;
  metadata: {
    queryTime: number;
    cacheHit: boolean;
    processingTime: number;
  };
}

export interface ImageProcessingResult {
  description: string;
  embedding: number[];
  metadata: {
    width: number;
    height: number;
    format: string;
    size: number;
  };
}

export interface AudioProcessingResult {
  transcription: string;
  embedding: number[];
  metadata: {
    duration: number;
    format: string;
    size: number;
    language?: string;
  };
}

export interface TextProcessingResult {
  embedding: number[];
  metadata: {
    length: number;
    wordCount: number;
    language?: string;
  };
}

export interface MultiModalConfig {
  database: {
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
  };
  redis: {
    host: string;
    port: number;
    password?: string;
  };
  openai?: {
    apiKey: string;
    visionModel: string;
    audioModel: string;
    embeddingModel: string;
  };
  storage: {
    maxFileSize: number;
    allowedMimeTypes: string[];
    tempDir: string;
  };
  processing: {
    enableImageProcessing: boolean;
    enableAudioProcessing: boolean;
    enableTextProcessing: boolean;
    batchSize: number;
    cacheTtl: number;
  };
}
