import { Pool, PoolClient } from 'pg';
import { ContextSession, ContextMessage, ContextSummary } from './types.js';

export class DatabaseManager {
  private pool: Pool;

  constructor(config: {
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
  }) {
    this.pool = new Pool({
      host: config.host,
      port: config.port,
      database: config.database,
      user: config.username,
      password: config.password,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });
  }

  async initialize(): Promise<void> {
    const client = await this.pool.connect();
    try {
      // Enable pgvector extension
      await client.query('CREATE EXTENSION IF NOT EXISTS vector;');

      // Create sessions table
      await client.query(`
        CREATE TABLE IF NOT EXISTS context_sessions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id VARCHAR(255) NOT NULL,
          title VARCHAR(500) NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          metadata JSONB DEFAULT '{}',
          is_active BOOLEAN DEFAULT true
        );
      `);

      // Create messages table with vector support
      await client.query(`
        CREATE TABLE IF NOT EXISTS context_messages (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          session_id UUID NOT NULL REFERENCES context_sessions(id) ON DELETE CASCADE,
          role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
          content TEXT NOT NULL,
          timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          metadata JSONB DEFAULT '{}',
          embedding VECTOR(1536),
          importance FLOAT DEFAULT 0.5,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
      `);

      // Create summaries table
      await client.query(`
        CREATE TABLE IF NOT EXISTS context_summaries (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          session_id UUID NOT NULL REFERENCES context_sessions(id) ON DELETE CASCADE,
          message_ids UUID[] NOT NULL,
          summary TEXT NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          embedding VECTOR(1536),
          compression_ratio FLOAT NOT NULL,
          metadata JSONB DEFAULT '{}'
        );
      `);

      // Create indexes for performance
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_context_sessions_user_id ON context_sessions(user_id);
        CREATE INDEX IF NOT EXISTS idx_context_sessions_created_at ON context_sessions(created_at);
        CREATE INDEX IF NOT EXISTS idx_context_messages_session_id ON context_messages(session_id);
        CREATE INDEX IF NOT EXISTS idx_context_messages_timestamp ON context_messages(timestamp);
        CREATE INDEX IF NOT EXISTS idx_context_messages_importance ON context_messages(importance);
        CREATE INDEX IF NOT EXISTS idx_context_summaries_session_id ON context_summaries(session_id);
        CREATE INDEX IF NOT EXISTS idx_context_summaries_created_at ON context_summaries(created_at);
      `);

      // Create vector indexes for similarity search
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_context_messages_embedding ON context_messages 
        USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
      `);

      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_context_summaries_embedding ON context_summaries 
        USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
      `);

    } finally {
      client.release();
    }
  }

  async createSession(session: Omit<ContextSession, 'id' | 'createdAt' | 'updatedAt'>): Promise<ContextSession> {
    const client = await this.pool.connect();
    try {
      const result = await client.query(`
        INSERT INTO context_sessions (user_id, title, metadata, is_active)
        VALUES ($1, $2, $3, $4)
        RETURNING id, created_at, updated_at
      `, [session.userId, session.title, JSON.stringify(session.metadata), session.isActive]);

      return {
        id: result.rows[0].id,
        userId: session.userId,
        title: session.title,
        createdAt: result.rows[0].created_at,
        updatedAt: result.rows[0].updated_at,
        metadata: session.metadata,
        isActive: session.isActive,
      };
    } finally {
      client.release();
    }
  }

  async createMessage(message: Omit<ContextMessage, 'id' | 'timestamp'>): Promise<ContextMessage> {
    const client = await this.pool.connect();
    try {
      const result = await client.query(`
        INSERT INTO context_messages (session_id, role, content, metadata, embedding, importance)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, timestamp
      `, [
        message.sessionId,
        message.role,
        message.content,
        JSON.stringify(message.metadata),
        message.embedding ? `[${message.embedding.join(',')}]` : null,
        message.importance
      ]);

      return {
        id: result.rows[0].id,
        sessionId: message.sessionId,
        role: message.role,
        content: message.content,
        timestamp: result.rows[0].timestamp,
        metadata: message.metadata,
        embedding: message.embedding,
        importance: message.importance,
      };
    } finally {
      client.release();
    }
  }

  async createSummary(summary: Omit<ContextSummary, 'id' | 'createdAt'>): Promise<ContextSummary> {
    const client = await this.pool.connect();
    try {
      const result = await client.query(`
        INSERT INTO context_summaries (session_id, message_ids, summary, embedding, compression_ratio, metadata)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, created_at
      `, [
        summary.sessionId,
        summary.messageIds,
        summary.summary,
        summary.embedding ? `[${summary.embedding.join(',')}]` : null,
        summary.compressionRatio,
        JSON.stringify(summary.metadata)
      ]);

      return {
        id: result.rows[0].id,
        sessionId: summary.sessionId,
        messageIds: summary.messageIds,
        summary: summary.summary,
        createdAt: result.rows[0].created_at,
        embedding: summary.embedding,
        compressionRatio: summary.compressionRatio,
        metadata: summary.metadata,
      };
    } finally {
      client.release();
    }
  }

  async getSession(sessionId: string): Promise<ContextSession | null> {
    const client = await this.pool.connect();
    try {
      const result = await client.query(`
        SELECT * FROM context_sessions WHERE id = $1
      `, [sessionId]);

      if (result.rows.length === 0) return null;

      const row = result.rows[0];
      return {
        id: row.id,
        userId: row.user_id,
        title: row.title,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        metadata: row.metadata,
        isActive: row.is_active,
      };
    } finally {
      client.release();
    }
  }

  async getSessionsByUser(userId: string, limit = 50, offset = 0): Promise<ContextSession[]> {
    const client = await this.pool.connect();
    try {
      const result = await client.query(`
        SELECT * FROM context_sessions 
        WHERE user_id = $1 
        ORDER BY updated_at DESC 
        LIMIT $2 OFFSET $3
      `, [userId, limit, offset]);

      return result.rows.map(row => ({
        id: row.id,
        userId: row.user_id,
        title: row.title,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        metadata: row.metadata,
        isActive: row.is_active,
      }));
    } finally {
      client.release();
    }
  }

  async getMessages(sessionId: string, limit = 100, offset = 0): Promise<ContextMessage[]> {
    const client = await this.pool.connect();
    try {
      const result = await client.query(`
        SELECT * FROM context_messages 
        WHERE session_id = $1 
        ORDER BY timestamp ASC 
        LIMIT $2 OFFSET $3
      `, [sessionId, limit, offset]);

      return result.rows.map(row => ({
        id: row.id,
        sessionId: row.session_id,
        role: row.role,
        content: row.content,
        timestamp: row.timestamp,
        metadata: row.metadata,
        embedding: row.embedding ? JSON.parse(`[${row.embedding}]`) : undefined,
        importance: row.importance,
      }));
    } finally {
      client.release();
    }
  }

  async searchMessages(
    sessionId: string,
    query: string,
    limit = 10,
    threshold = 0.7
  ): Promise<ContextMessage[]> {
    const client = await this.pool.connect();
    try {
      // This would require a proper embedding search
      // For now, we'll do a text search
      const result = await client.query(`
        SELECT * FROM context_messages 
        WHERE session_id = $1 
        AND content ILIKE $2
        ORDER BY importance DESC, timestamp DESC 
        LIMIT $3
      `, [sessionId, `%${query}%`, limit]);

      return result.rows.map(row => ({
        id: row.id,
        sessionId: row.session_id,
        role: row.role,
        content: row.content,
        timestamp: row.timestamp,
        metadata: row.metadata,
        embedding: row.embedding ? JSON.parse(`[${row.embedding}]`) : undefined,
        importance: row.importance,
      }));
    } finally {
      client.release();
    }
  }

  async getSummaries(sessionId: string, limit = 10): Promise<ContextSummary[]> {
    const client = await this.pool.connect();
    try {
      const result = await client.query(`
        SELECT * FROM context_summaries 
        WHERE session_id = $1 
        ORDER BY created_at DESC 
        LIMIT $2
      `, [sessionId, limit]);

      return result.rows.map(row => ({
        id: row.id,
        sessionId: row.session_id,
        messageIds: row.message_ids,
        summary: row.summary,
        createdAt: row.created_at,
        embedding: row.embedding ? JSON.parse(`[${row.embedding}]`) : undefined,
        compressionRatio: row.compression_ratio,
        metadata: row.metadata,
      }));
    } finally {
      client.release();
    }
  }

  async updateSession(sessionId: string, updates: Partial<ContextSession>): Promise<void> {
    const client = await this.pool.connect();
    try {
      const fields = [];
      const values = [];
      let paramCount = 1;

      if (updates.title) {
        fields.push(`title = $${paramCount++}`);
        values.push(updates.title);
      }
      if (updates.metadata) {
        fields.push(`metadata = $${paramCount++}`);
        values.push(JSON.stringify(updates.metadata));
      }
      if (updates.isActive !== undefined) {
        fields.push(`is_active = $${paramCount++}`);
        values.push(updates.isActive);
      }

      if (fields.length === 0) return;

      fields.push(`updated_at = NOW()`);
      values.push(sessionId);

      await client.query(`
        UPDATE context_sessions 
        SET ${fields.join(', ')} 
        WHERE id = $${paramCount}
      `, values);
    } finally {
      client.release();
    }
  }

  async deleteSession(sessionId: string): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query(`
        DELETE FROM context_sessions WHERE id = $1
      `, [sessionId]);
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
