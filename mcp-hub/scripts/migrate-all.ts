#!/usr/bin/env tsx

import { runMigration } from './migrate.js';
import { initRedis } from './init-redis.js';
import { initNeo4j } from './init-neo4j.js';
import { initWeaviate } from './init-weaviate.js';

async function migrateAll() {
  console.log('🚀 Starting Complete Database Migration for MCP Hub...');
  console.log('====================================================');
  
  try {
    // Run PostgreSQL migration
    console.log('\n📊 Step 1: PostgreSQL Migration');
    console.log('--------------------------------');
    await runMigration();
    
    // Wait a moment between migrations
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Initialize Redis
    console.log('\n🔴 Step 2: Redis Initialization');
    console.log('--------------------------------');
    await initRedis();
    
    // Wait a moment between migrations
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Initialize Neo4j
    console.log('\n🕸️  Step 3: Neo4j Initialization');
    console.log('--------------------------------');
    await initNeo4j();
    
    // Wait a moment between migrations
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Initialize Weaviate
    console.log('\n🔍 Step 4: Weaviate Initialization');
    console.log('-----------------------------------');
    await initWeaviate();
    
    console.log('\n🎉 All database migrations completed successfully!');
    console.log('====================================================');
    console.log('✅ PostgreSQL: Schema and tables created');
    console.log('✅ Redis: Keys and data structures initialized');
    console.log('✅ Neo4j: Graph schema and relationships created');
    console.log('✅ Weaviate: Vector schemas and sample data created');
    console.log('\n🚀 MCP Hub is ready to run!');
    
  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    process.exit(1);
  }
}

// Run migration if this script is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  migrateAll();
}

export { migrateAll };
