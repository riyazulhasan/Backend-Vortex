import { Pool, PoolClient } from 'pg';
import { MultiModalItem } from './types.js';

export class MultiModalDatabase {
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

      // Create multimodal_items table
      await client.query(`
        CREATE TABLE IF NOT EXISTS multimodal_items (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          type VARCHAR(20) NOT NULL CHECK (type IN ('text', 'image', 'audio')),
          content TEXT NOT NULL,
          metadata JSONB DEFAULT '{}',
          embedding VECTOR(1536),
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
      `);

      // Create indexes for performance
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_multimodal_items_type ON multimodal_items(type);
        CREATE INDEX IF NOT EXISTS idx_multimodal_items_created_at ON multimodal_items(created_at);
        CREATE INDEX IF NOT EXISTS idx_multimodal_items_metadata ON multimodal_items USING GIN(metadata);
      `);

      // Create vector index for similarity search
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_multimodal_items_embedding ON multimodal_items 
        USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
      `);

    } finally {
      client.release();
    }
  }

  async createItem(item: Omit<MultiModalItem, 'id' | 'createdAt' | 'updatedAt'>): Promise<MultiModalItem> {
    const client = await this.pool.connect();
    try {
      const result = await client.query(`
        INSERT INTO multimodal_items (type, content, metadata, embedding)
        VALUES ($1, $2, $3, $4)
        RETURNING id, created_at, updated_at
      `, [
        item.type,
        item.content,
        JSON.stringify(item.metadata),
        `[${item.embedding.join(',')}]`
      ]);

      return {
        id: result.rows[0].id,
        type: item.type,
        content: item.content,
        metadata: item.metadata,
        embedding: item.embedding,
        createdAt: result.rows[0].created_at,
        updatedAt: result.rows[0].updated_at,
      };
    } finally {
      client.release();
    }
  }

  async getItem(itemId: string): Promise<MultiModalItem | null> {
    const client = await this.pool.connect();
    try {
      const result = await client.query(`
        SELECT * FROM multimodal_items WHERE id = $1
      `, [itemId]);

      if (result.rows.length === 0) return null;

      const row = result.rows[0];
      return {
        id: row.id,
        type: row.type,
        content: row.content,
        metadata: row.metadata,
        embedding: row.embedding ? JSON.parse(`[${row.embedding}]`) : [],
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    } finally {
      client.release();
    }
  }

  async searchItems(
    query: string,
    types?: string[],
    limit = 10,
    threshold = 0.7
  ): Promise<MultiModalItem[]> {
    const client = await this.pool.connect();
    try {
      let whereClause = 'WHERE 1=1';
      const params: any[] = [];
      let paramCount = 1;

      if (types && types.length > 0) {
        whereClause += ` AND type = ANY($${paramCount++})`;
        params.push(types);
      }

      // For now, do text search - in production, use vector similarity search
      whereClause += ` AND content ILIKE $${paramCount++}`;
      params.push(`%${query}%`);

      const result = await client.query(`
        SELECT * FROM multimodal_items 
        ${whereClause}
        ORDER BY created_at DESC 
        LIMIT $${paramCount}
      `, [...params, limit]);

      return result.rows.map(row => ({
        id: row.id,
        type: row.type,
        content: row.content,
        metadata: row.metadata,
        embedding: row.embedding ? JSON.parse(`[${row.embedding}]`) : [],
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));
    } finally {
      client.release();
    }
  }

  async getItemsByType(type: string, limit = 50, offset = 0): Promise<MultiModalItem[]> {
    const client = await this.pool.connect();
    try {
      const result = await client.query(`
        SELECT * FROM multimodal_items 
        WHERE type = $1 
        ORDER BY created_at DESC 
        LIMIT $2 OFFSET $3
      `, [type, limit, offset]);

      return result.rows.map(row => ({
        id: row.id,
        type: row.type,
        content: row.content,
        metadata: row.metadata,
        embedding: row.embedding ? JSON.parse(`[${row.embedding}]`) : [],
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));
    } finally {
      client.release();
    }
  }

  async updateItem(itemId: string, updates: Partial<MultiModalItem>): Promise<void> {
    const client = await this.pool.connect();
    try {
      const fields = [];
      const values = [];
      let paramCount = 1;

      if (updates.content) {
        fields.push(`content = $${paramCount++}`);
        values.push(updates.content);
      }
      if (updates.metadata) {
        fields.push(`metadata = $${paramCount++}`);
        values.push(JSON.stringify(updates.metadata));
      }
      if (updates.embedding) {
        fields.push(`embedding = $${paramCount++}`);
        values.push(`[${updates.embedding.join(',')}]`);
      }

      if (fields.length === 0) return;

      fields.push(`updated_at = NOW()`);
      values.push(itemId);

      await client.query(`
        UPDATE multimodal_items 
        SET ${fields.join(', ')} 
        WHERE id = $${paramCount}
      `, values);
    } finally {
      client.release();
    }
  }

  async deleteItem(itemId: string): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query(`
        DELETE FROM multimodal_items WHERE id = $1
      `, [itemId]);
    } finally {
      client.release();
    }
  }

  async getStats(): Promise<{
    totalItems: number;
    itemsByType: Record<string, number>;
    totalSize: number;
    averageEmbeddingDimension: number;
  }> {
    const client = await this.pool.connect();
    try {
      const result = await client.query(`
        SELECT 
          COUNT(*) as total_items,
          type,
          SUM((metadata->>'size')::int) as total_size
        FROM multimodal_items 
        GROUP BY type
      `);

      const stats = {
        totalItems: 0,
        itemsByType: {} as Record<string, number>,
        totalSize: 0,
        averageEmbeddingDimension: 1536, // Default for OpenAI embeddings
      };

      for (const row of result.rows) {
        stats.totalItems += parseInt(row.total_items);
        stats.itemsByType[row.type] = parseInt(row.total_items);
        stats.totalSize += parseInt(row.total_size) || 0;
      }

      return stats;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
