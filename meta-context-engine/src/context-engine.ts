import { DatabaseManager } from './database.js';
import { ContextSession, ContextMessage, ContextSummary, ContextQuery, ContextResponse, RollingSummaryConfig } from './types.js';
import Redis from 'ioredis';
import OpenAI from 'openai';

export class MetaContextEngine {
  private db: DatabaseManager;
  private redis: Redis;
  private openai?: OpenAI;

  constructor(
    db: DatabaseManager,
    redis: Redis,
    openaiApiKey?: string
  ) {
    this.db = db;
    this.redis = redis;
    if (openaiApiKey) {
      this.openai = new OpenAI({ apiKey: openaiApiKey });
    }
  }

  async createSession(userId: string, title: string, metadata: Record<string, any> = {}): Promise<ContextSession> {
    const session = await this.db.createSession({
      userId,
      title,
      metadata,
      isActive: true,
    });

    // Cache session info
    await this.redis.setex(`session:${session.id}`, 3600, JSON.stringify(session));
    
    return session;
  }

  async addMessage(
    sessionId: string,
    role: 'user' | 'assistant' | 'system',
    content: string,
    metadata: Record<string, any> = {},
    importance = 0.5
  ): Promise<ContextMessage> {
    // Generate embedding if OpenAI is available
    let embedding: number[] | undefined;
    if (this.openai) {
      try {
        const response = await this.openai.embeddings.create({
          model: 'text-embedding-3-small',
          input: content,
        });
        embedding = response.data[0].embedding;
      } catch (error) {
        console.warn('Failed to generate embedding:', error);
      }
    }

    const message = await this.db.createMessage({
      sessionId,
      role,
      content,
      metadata,
      embedding,
      importance,
    });

    // Invalidate session cache
    await this.redis.del(`session:${sessionId}`);
    
    // Check if we need to create a rolling summary
    await this.checkAndCreateRollingSummary(sessionId);

    return message;
  }

  async getContext(query: ContextQuery): Promise<ContextResponse> {
    const startTime = Date.now();
    
    // Try to get from cache first
    const cacheKey = `context:${query.sessionId}:${Buffer.from(query.query).toString('base64')}`;
    const cached = await this.redis.get(cacheKey);
    
    if (cached) {
      const data = JSON.parse(cached);
      return {
        ...data,
        metadata: {
          ...data.metadata,
          cacheHit: true,
          queryTime: Date.now() - startTime,
        },
      };
    }

    // Get messages and summaries
    const [messages, summaries] = await Promise.all([
      this.db.getMessages(query.sessionId, query.limit || 100),
      this.db.getSummaries(query.sessionId, 5),
    ]);

    // Apply filters
    let filteredMessages = messages;
    if (query.filters) {
      if (query.filters.role) {
        filteredMessages = filteredMessages.filter(m => m.role === query.filters!.role);
      }
      if (query.filters.importanceThreshold) {
        filteredMessages = filteredMessages.filter(m => m.importance >= query.filters!.importanceThreshold!);
      }
      if (query.filters.dateRange) {
        filteredMessages = filteredMessages.filter(m => 
          m.timestamp >= query.filters!.dateRange!.start && 
          m.timestamp <= query.filters!.dateRange!.end
        );
      }
    }

    // If query is provided, do semantic search
    if (query.query) {
      const searchResults = await this.db.searchMessages(query.sessionId, query.query, query.limit || 10);
      filteredMessages = searchResults;
    }

    const response: ContextResponse = {
      messages: filteredMessages,
      summaries,
      totalCount: filteredMessages.length,
      hasMore: filteredMessages.length === (query.limit || 100),
      metadata: {
        queryTime: Date.now() - startTime,
        cacheHit: false,
        compressionRatio: summaries.length > 0 ? 
          summaries.reduce((acc, s) => acc + s.compressionRatio, 0) / summaries.length : 1,
      },
    };

    // Cache the response for 5 minutes
    await this.redis.setex(cacheKey, 300, JSON.stringify(response));

    return response;
  }

  async getSession(sessionId: string): Promise<ContextSession | null> {
    // Try cache first
    const cached = await this.redis.get(`session:${sessionId}`);
    if (cached) {
      return JSON.parse(cached);
    }

    const session = await this.db.getSession(sessionId);
    if (session) {
      await this.redis.setex(`session:${sessionId}`, 3600, JSON.stringify(session));
    }
    
    return session;
  }

  async getSessionsByUser(userId: string, limit = 50, offset = 0): Promise<ContextSession[]> {
    return this.db.getSessionsByUser(userId, limit, offset);
  }

  async updateSession(sessionId: string, updates: Partial<ContextSession>): Promise<void> {
    await this.db.updateSession(sessionId, updates);
    await this.redis.del(`session:${sessionId}`);
  }

  async deleteSession(sessionId: string): Promise<void> {
    await this.db.deleteSession(sessionId);
    await this.redis.del(`session:${sessionId}`);
  }

  private async checkAndCreateRollingSummary(sessionId: string): Promise<void> {
    const messages = await this.db.getMessages(sessionId, 1000); // Get recent messages
    
    // Simple rolling summary logic - create summary every 20 messages
    if (messages.length > 0 && messages.length % 20 === 0) {
      await this.createRollingSummary(sessionId, messages.slice(-20));
    }
  }

  private async createRollingSummary(sessionId: string, messages: ContextMessage[]): Promise<void> {
    if (!this.openai || messages.length === 0) return;

    try {
      // Create a summary of the messages
      const content = messages.map(m => `${m.role}: ${m.content}`).join('\n');
      
      const response = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'Create a concise summary of the following conversation, focusing on key points and decisions made.',
          },
          {
            role: 'user',
            content,
          },
        ],
        max_tokens: 500,
        temperature: 0.3,
      });

      const summary = response.choices[0]?.message?.content;
      if (!summary) return;

      // Generate embedding for the summary
      let embedding: number[] | undefined;
      try {
        const embedResponse = await this.openai.embeddings.create({
          model: 'text-embedding-3-small',
          input: summary,
        });
        embedding = embedResponse.data[0].embedding;
      } catch (error) {
        console.warn('Failed to generate summary embedding:', error);
      }

      // Calculate compression ratio
      const originalLength = content.length;
      const summaryLength = summary.length;
      const compressionRatio = summaryLength / originalLength;

      await this.db.createSummary({
        sessionId,
        messageIds: messages.map(m => m.id),
        summary,
        embedding,
        compressionRatio,
        metadata: {
          type: 'rolling',
          messageCount: messages.length,
          createdAt: new Date().toISOString(),
        },
      });

    } catch (error) {
      console.error('Failed to create rolling summary:', error);
    }
  }

  async getCrossSessionContext(
    userId: string,
    query: string,
    limit = 10
  ): Promise<{ sessions: ContextSession[]; messages: ContextMessage[] }> {
    // Get all sessions for the user
    const sessions = await this.db.getSessionsByUser(userId, 100);
    
    // Search across all sessions
    const allMessages: ContextMessage[] = [];
    for (const session of sessions) {
      const messages = await this.db.searchMessages(session.id, query, 5);
      allMessages.push(...messages);
    }

    // Sort by importance and timestamp
    allMessages.sort((a, b) => {
      if (a.importance !== b.importance) {
        return b.importance - a.importance;
      }
      return b.timestamp.getTime() - a.timestamp.getTime();
    });

    return {
      sessions: sessions.slice(0, 10),
      messages: allMessages.slice(0, limit),
    };
  }

  async getMemoryVaultStats(userId: string): Promise<{
    totalSessions: number;
    totalMessages: number;
    totalSummaries: number;
    averageCompressionRatio: number;
    storageUsed: string;
  }> {
    const sessions = await this.db.getSessionsByUser(userId, 1000);
    let totalMessages = 0;
    let totalSummaries = 0;
    let totalCompressionRatio = 0;

    for (const session of sessions) {
      const [messages, summaries] = await Promise.all([
        this.db.getMessages(session.id, 1000),
        this.db.getSummaries(session.id, 100),
      ]);
      
      totalMessages += messages.length;
      totalSummaries += summaries.length;
      totalCompressionRatio += summaries.reduce((acc, s) => acc + s.compressionRatio, 0);
    }

    const averageCompressionRatio = totalSummaries > 0 ? totalCompressionRatio / totalSummaries : 1;
    
    // Estimate storage usage (rough calculation)
    const estimatedStorage = (totalMessages * 500 + totalSummaries * 200) / 1024 / 1024; // MB

    return {
      totalSessions: sessions.length,
      totalMessages,
      totalSummaries,
      averageCompressionRatio,
      storageUsed: `${estimatedStorage.toFixed(2)} MB`,
    };
  }
}
