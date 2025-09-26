export interface ContextSession {
  id: string;
  userId: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, any>;
  isActive: boolean;
}

export interface ContextMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  metadata: Record<string, any>;
  embedding?: number[];
  importance: number;
}

export interface ContextSummary {
  id: string;
  sessionId: string;
  messageIds: string[];
  summary: string;
  createdAt: Date;
  embedding?: number[];
  compressionRatio: number;
  metadata: Record<string, any>;
}

export interface ContextQuery {
  sessionId: string;
  query: string;
  limit?: number;
  includeEmbeddings?: boolean;
  filters?: {
    role?: string;
    dateRange?: {
      start: Date;
      end: Date;
    };
    importanceThreshold?: number;
  };
}

export interface ContextResponse {
  messages: ContextMessage[];
  summaries: ContextSummary[];
  totalCount: number;
  hasMore: boolean;
  metadata: {
    queryTime: number;
    cacheHit: boolean;
    compressionRatio: number;
  };
}

export interface RollingSummaryConfig {
  maxMessages: number;
  compressionRatio: number;
  importanceThreshold: number;
  enableCrossSession: boolean;
  summaryModel: string;
}

export interface MemoryVaultConfig {
  maxSessions: number;
  retentionDays: number;
  enableArchiving: boolean;
  compressionLevel: 'low' | 'medium' | 'high';
}

export interface ContextWindowConfig {
  maxTokens: number;
  overlapTokens: number;
  strategy: 'sliding' | 'fixed' | 'adaptive';
  enableSummarization: boolean;
}

export interface ContextEngineConfig {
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
    model: string;
  };
  rollingSummary: RollingSummaryConfig;
  memoryVault: MemoryVaultConfig;
  contextWindow: ContextWindowConfig;
}
