#!/usr/bin/env tsx

import neo4j from 'neo4j-driver';
import { CFG } from '../src/config.js';

const driver = neo4j.driver(
  CFG.NEO4J_URL || 'neo4j://localhost:7687',
  neo4j.auth.basic(
    CFG.NEO4J_USER || 'neo4j',
    CFG.NEO4J_PASS || 'pass'
  )
);

async function initNeo4j() {
  console.log('🚀 Initializing Neo4j for MCP Hub...');
  
  const session = driver.session();
  
  try {
    // Test connection
    await session.run('RETURN 1');
    console.log('✅ Connected to Neo4j');

    // Create constraints and indexes
    
    // MCP Server nodes
    await session.run(`
      CREATE CONSTRAINT mcp_server_id_unique IF NOT EXISTS 
      FOR (s:MCPServer) REQUIRE s.id IS UNIQUE
    `);
    console.log('✅ MCP Server constraint created');

    // Tool nodes
    await session.run(`
      CREATE CONSTRAINT tool_id_unique IF NOT EXISTS 
      FOR (t:Tool) REQUIRE t.id IS UNIQUE
    `);
    console.log('✅ Tool constraint created');

    // Agent nodes
    await session.run(`
      CREATE CONSTRAINT agent_id_unique IF NOT EXISTS 
      FOR (a:Agent) REQUIRE a.id IS UNIQUE
    `);
    console.log('✅ Agent constraint created');

    // Session nodes
    await session.run(`
      CREATE CONSTRAINT session_id_unique IF NOT EXISTS 
      FOR (s:Session) REQUIRE s.id IS UNIQUE
    `);
    console.log('✅ Session constraint created');

    // Create indexes for performance
    await session.run(`
      CREATE INDEX mcp_server_url_index IF NOT EXISTS 
      FOR (s:MCPServer) ON (s.url)
    `);
    console.log('✅ MCP Server URL index created');

    await session.run(`
      CREATE INDEX tool_name_index IF NOT EXISTS 
      FOR (t:Tool) ON (t.name)
    `);
    console.log('✅ Tool name index created');

    await session.run(`
      CREATE INDEX tool_server_index IF NOT EXISTS 
      FOR (t:Tool) ON (t.server_id)
    `);
    console.log('✅ Tool server index created');

    await session.run(`
      CREATE INDEX agent_type_index IF NOT EXISTS 
      FOR (a:Agent) ON (a.type)
    `);
    console.log('✅ Agent type index created');

    // Create initial graph structure
    
    // Create MCP server types
    await session.run(`
      MERGE (s1:MCPServer {id: 'github', url: 'wss://mcp.your-gh-server/ws'})
      SET s1.name = 'GitHub MCP Server',
          s1.status = 'active',
          s1.created_at = datetime(),
          s1.tools_allow = ['github.*']
    `);
    
    await session.run(`
      MERGE (s2:MCPServer {id: 'slack', url: 'wss://mcp.your-slack-server/ws'})
      SET s2.name = 'Slack MCP Server',
          s2.status = 'active',
          s2.created_at = datetime(),
          s2.tools_allow = ['slack.*']
    `);
    console.log('✅ MCP servers created');

    // Create tool categories
    await session.run(`
      MERGE (c1:Category {name: 'github'})
      SET c1.description = 'GitHub integration tools',
          c1.created_at = datetime()
    `);
    
    await session.run(`
      MERGE (c2:Category {name: 'slack'})
      SET c2.description = 'Slack integration tools',
          c2.created_at = datetime()
    `);
    
    await session.run(`
      MERGE (c3:Category {name: 'general'})
      SET c3.description = 'General purpose tools',
          c3.created_at = datetime()
    `);
    console.log('✅ Tool categories created');

    // Create agent types
    await session.run(`
      MERGE (a1:Agent {id: 'mcp_agent', type: 'mcp_coordinator'})
      SET a1.name = 'MCP Coordinator Agent',
          a1.status = 'active',
          a1.created_at = datetime()
    `);
    
    await session.run(`
      MERGE (a2:Agent {id: 'tool_agent', type: 'tool_executor'})
      SET a2.name = 'Tool Executor Agent',
          a2.status = 'active',
          a2.created_at = datetime()
    `);
    
    await session.run(`
      MERGE (a3:Agent {id: 'discovery_agent', type: 'tool_discovery'})
      SET a3.name = 'Tool Discovery Agent',
          a3.status = 'active',
          a3.created_at = datetime()
    `);
    console.log('✅ Agent types created');

    // Create relationships
    await session.run(`
      MATCH (s:MCPServer)
      MATCH (c:Category)
      WHERE s.id STARTS WITH c.name
      MERGE (s)-[:HAS_CATEGORY]->(c)
    `);
    console.log('✅ Server-Category relationships created');

    await session.run(`
      MATCH (a1:Agent {id: 'mcp_agent'})
      MATCH (a2:Agent {id: 'tool_agent'})
      MERGE (a1)-[:COORDINATES]->(a2)
    `);
    
    await session.run(`
      MATCH (a2:Agent {id: 'tool_agent'})
      MATCH (a3:Agent {id: 'discovery_agent'})
      MERGE (a2)-[:USES]->(a3)
    `);
    console.log('✅ Agent relationships created');

    // Create tool capabilities
    await session.run(`
      MERGE (cap1:Capability {name: 'read'})
      SET cap1.description = 'Read operations',
          cap1.created_at = datetime()
    `);
    
    await session.run(`
      MERGE (cap2:Capability {name: 'write'})
      SET cap2.description = 'Write operations',
          cap2.created_at = datetime()
    `);
    
    await session.run(`
      MERGE (cap3:Capability {name: 'execute'})
      SET cap3.description = 'Execute operations',
          cap3.created_at = datetime()
    `);
    console.log('✅ Tool capabilities created');

    // Create capability-category relationships
    await session.run(`
      MATCH (c:Category), (cap:Capability)
      MERGE (c)-[:SUPPORTS]->(cap)
    `);
    console.log('✅ Category-Capability relationships created');

    console.log('🎉 Neo4j initialization completed successfully!');
    
  } catch (error) {
    console.error('❌ Neo4j initialization failed:', error);
    process.exit(1);
  } finally {
    await session.close();
    await driver.close();
  }
}

// Run initialization if this script is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  initNeo4j();
}

export { initNeo4j };
