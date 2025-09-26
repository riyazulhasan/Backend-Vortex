#!/usr/bin/env tsx

import { Pool } from 'pg';
import { CFG } from '../src/config.js';
import fs from 'node:fs';
import path from 'node:path';

const pg = new Pool({ 
  connectionString: CFG.PG_URL || 'postgres://user:pass@localhost:5432/memory'
});

async function runMigration() {
  console.log('🚀 Starting MCP Hub Database Migration...');
  
  try {
    // Test connection
    await pg.query('SELECT NOW()');
    console.log('✅ Connected to PostgreSQL');

    // Create extensions
    await pg.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    await pg.query('CREATE EXTENSION IF NOT EXISTS "pgvector"');
    console.log('✅ Extensions created');

    // Create mcp_servers table
    await pg.query(`
      CREATE TABLE IF NOT EXISTS mcp_servers (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        server_id TEXT NOT NULL UNIQUE,
        url TEXT NOT NULL,
        auth_header TEXT,
        tools_allow TEXT[] DEFAULT '{}',
        tools_deny TEXT[] DEFAULT '{}',
        status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'error')),
        last_heartbeat TIMESTAMP WITH TIME ZONE,
        error_count INTEGER DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
    console.log('✅ MCP servers table created');

    // Create mcp_tools table
    await pg.query(`
      CREATE TABLE IF NOT EXISTS mcp_tools (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        server_id UUID REFERENCES mcp_servers(id) ON DELETE CASCADE,
        tool_name TEXT NOT NULL,
        description TEXT,
        parameters JSONB,
        status TEXT DEFAULT 'available' CHECK (status IN ('available', 'unavailable', 'deprecated')),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        UNIQUE(server_id, tool_name)
      )
    `);
    console.log('✅ MCP tools table created');

    // Create tool_executions table
    await pg.query(`
      CREATE TABLE IF NOT EXISTS tool_executions (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        tool_id UUID REFERENCES mcp_tools(id) ON DELETE CASCADE,
        server_id UUID REFERENCES mcp_servers(id) ON DELETE CASCADE,
        request_id TEXT,
        parameters JSONB,
        result JSONB,
        execution_time_ms INTEGER,
        status TEXT DEFAULT 'success' CHECK (status IN ('success', 'error', 'timeout', 'circuit_open')),
        error_message TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
    console.log('✅ Tool executions table created');

    // Create circuit_breakers table
    await pg.query(`
      CREATE TABLE IF NOT EXISTS circuit_breakers (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        server_id UUID REFERENCES mcp_servers(id) ON DELETE CASCADE,
        state TEXT DEFAULT 'closed' CHECK (state IN ('closed', 'open', 'half_open')),
        failure_count INTEGER DEFAULT 0,
        last_failure_time TIMESTAMP WITH TIME ZONE,
        next_attempt_time TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        UNIQUE(server_id)
      )
    `);
    console.log('✅ Circuit breakers table created');

    // Create handoffs table (from distributed memory mesh)
    await pg.query(`
      CREATE TABLE IF NOT EXISTS handoffs (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        agent_id TEXT NOT NULL,
        task_completed TEXT NOT NULL,
        context_tags TEXT[] DEFAULT '{}',
        decisions_made TEXT[] DEFAULT '{}',
        next_dependencies TEXT[] DEFAULT '{}',
        code_artifacts TEXT[] DEFAULT '{}',
        knowledge_updates TEXT,
        timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        version TEXT DEFAULT '1.0.0',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
    console.log('✅ Handoffs table created');

    // Create agent_sessions table
    await pg.query(`
      CREATE TABLE IF NOT EXISTS agent_sessions (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        session_id TEXT NOT NULL UNIQUE,
        agent_id TEXT NOT NULL,
        status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'completed')),
        context JSONB DEFAULT '{}',
        tools_used TEXT[] DEFAULT '{}',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
    console.log('✅ Agent sessions table created');

    // Create tool_usage_stats table
    await pg.query(`
      CREATE TABLE IF NOT EXISTS tool_usage_stats (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        tool_name TEXT NOT NULL,
        server_id UUID REFERENCES mcp_servers(id) ON DELETE CASCADE,
        usage_count INTEGER DEFAULT 0,
        success_count INTEGER DEFAULT 0,
        error_count INTEGER DEFAULT 0,
        avg_execution_time_ms FLOAT DEFAULT 0,
        last_used TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        UNIQUE(tool_name, server_id)
      )
    `);
    console.log('✅ Tool usage stats table created');

    // Create indexes for performance
    await pg.query('CREATE INDEX IF NOT EXISTS idx_mcp_servers_server_id ON mcp_servers(server_id)');
    await pg.query('CREATE INDEX IF NOT EXISTS idx_mcp_servers_status ON mcp_servers(status)');
    await pg.query('CREATE INDEX IF NOT EXISTS idx_mcp_tools_server_id ON mcp_tools(server_id)');
    await pg.query('CREATE INDEX IF NOT EXISTS idx_mcp_tools_tool_name ON mcp_tools(tool_name)');
    await pg.query('CREATE INDEX IF NOT EXISTS idx_tool_executions_tool_id ON tool_executions(tool_id)');
    await pg.query('CREATE INDEX IF NOT EXISTS idx_tool_executions_server_id ON tool_executions(server_id)');
    await pg.query('CREATE INDEX IF NOT EXISTS idx_tool_executions_created_at ON tool_executions(created_at)');
    await pg.query('CREATE INDEX IF NOT EXISTS idx_circuit_breakers_server_id ON circuit_breakers(server_id)');
    await pg.query('CREATE INDEX IF NOT EXISTS idx_circuit_breakers_state ON circuit_breakers(state)');
    await pg.query('CREATE INDEX IF NOT EXISTS idx_handoffs_agent_id ON handoffs(agent_id)');
    await pg.query('CREATE INDEX IF NOT EXISTS idx_handoffs_timestamp ON handoffs(timestamp)');
    await pg.query('CREATE INDEX IF NOT EXISTS idx_agent_sessions_session_id ON agent_sessions(session_id)');
    await pg.query('CREATE INDEX IF NOT EXISTS idx_agent_sessions_agent_id ON agent_sessions(agent_id)');
    await pg.query('CREATE INDEX IF NOT EXISTS idx_tool_usage_stats_tool_name ON tool_usage_stats(tool_name)');
    console.log('✅ Indexes created');

    // Create vector embeddings table for semantic search
    await pg.query(`
      CREATE TABLE IF NOT EXISTS embeddings (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        content TEXT NOT NULL,
        embedding VECTOR(1536),
        content_type TEXT NOT NULL,
        metadata JSONB DEFAULT '{}',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
    console.log('✅ Embeddings table created');

    // Create vector index for similarity search
    await pg.query(`
      CREATE INDEX IF NOT EXISTS idx_embeddings_vector 
      ON embeddings USING ivfflat (embedding vector_cosine_ops) 
      WITH (lists = 100)
    `);
    console.log('✅ Vector index created');

    console.log('🎉 MCP Hub Database migration completed successfully!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await pg.end();
  }
}

// Run migration if this script is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runMigration();
}

export { runMigration };
