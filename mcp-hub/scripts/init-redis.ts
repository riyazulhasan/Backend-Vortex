#!/usr/bin/env tsx

import Redis from 'ioredis';
import { CFG } from '../src/config.js';

const redis = new Redis(CFG.REDIS_URL || 'redis://localhost:6379');

async function initRedis() {
  console.log('🚀 Initializing Redis for MCP Hub...');
  
  try {
    // Test connection
    await redis.ping();
    console.log('✅ Connected to Redis');

    // Initialize Redis keys and data structures
    
    // MCP server registry
    await redis.hset('mcp:servers', {});
    await redis.hset('mcp:servers:status', {});
    console.log('✅ MCP server registry initialized');

    // Tool registry
    await redis.hset('mcp:tools', {});
    await redis.hset('mcp:tools:by_server', {});
    console.log('✅ Tool registry initialized');

    // Circuit breaker states
    await redis.hset('mcp:circuit_breakers', {});
    console.log('✅ Circuit breaker states initialized');

    // Rate limiting buckets
    await redis.hset('mcp:rate_limits', {});
    console.log('✅ Rate limiting buckets initialized');

    // Agent sessions
    await redis.hset('mcp:sessions', {});
    console.log('✅ Agent sessions initialized');

    // Tool execution queue
    await redis.del('mcp:queue:tool_executions');
    console.log('✅ Tool execution queue initialized');

    // Tool usage statistics
    await redis.hset('mcp:stats:usage', {});
    await redis.hset('mcp:stats:performance', {});
    console.log('✅ Tool usage statistics initialized');

    // WebSocket connections
    await redis.hset('mcp:connections', {});
    console.log('✅ WebSocket connections initialized');

    // Heartbeat tracking
    await redis.hset('mcp:heartbeats', {});
    console.log('✅ Heartbeat tracking initialized');

    // Tool discovery cache
    await redis.hset('mcp:discovery:cache', {});
    console.log('✅ Tool discovery cache initialized');

    // Agent handoffs
    await redis.hset('mcp:handoffs', {});
    console.log('✅ Agent handoffs initialized');

    // Error tracking
    await redis.hset('mcp:errors', {});
    console.log('✅ Error tracking initialized');

    // Health check data
    await redis.hset('mcp:health', {
      'status': 'healthy',
      'last_check': new Date().toISOString(),
      'version': '1.0.0',
      'active_servers': '0',
      'active_tools': '0'
    });
    console.log('✅ Health check data initialized');

    // Set TTL for temporary data
    await redis.expire('mcp:queue:tool_executions', 3600); // 1 hour
    await redis.expire('mcp:heartbeats', 300); // 5 minutes
    await redis.expire('mcp:discovery:cache', 1800); // 30 minutes
    console.log('✅ TTL settings applied');

    console.log('🎉 Redis initialization completed successfully!');
    
  } catch (error) {
    console.error('❌ Redis initialization failed:', error);
    process.exit(1);
  } finally {
    await redis.disconnect();
  }
}

// Run initialization if this script is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  initRedis();
}

export { initRedis };
