#!/usr/bin/env tsx

import weaviate from 'weaviate-ts-client';
import { CFG } from '../src/config.js';

const client = weaviate.client({
  scheme: 'http',
  host: CFG.WEAVIATE_HOST?.replace('http://', '') || 'localhost:8080',
});

async function initWeaviate() {
  console.log('🚀 Initializing Weaviate for MCP Hub...');
  
  try {
    // Test connection
    await client.misc.liveChecker().do();
    console.log('✅ Connected to Weaviate');

    // Create schemas for different data types
    
    // MCP Server embeddings schema
    const serverSchema = {
      class: 'MCPServer',
      description: 'MCP Server information and embeddings',
      vectorizer: 'text2vec-openai',
      moduleConfig: {
        'text2vec-openai': {
          model: 'ada',
          modelVersion: '002',
          type: 'text'
        }
      },
      properties: [
        {
          name: 'server_id',
          dataType: ['text'],
          description: 'Server ID'
        },
        {
          name: 'name',
          dataType: ['text'],
          description: 'Server name'
        },
        {
          name: 'url',
          dataType: ['text'],
          description: 'Server URL'
        },
        {
          name: 'description',
          dataType: ['text'],
          description: 'Server description'
        },
        {
          name: 'status',
          dataType: ['text'],
          description: 'Server status'
        },
        {
          name: 'tools_allow',
          dataType: ['text[]'],
          description: 'Allowed tools'
        },
        {
          name: 'tools_deny',
          dataType: ['text[]'],
          description: 'Denied tools'
        },
        {
          name: 'created_at',
          dataType: ['date'],
          description: 'Creation timestamp'
        }
      ]
    };

    // Check if schema exists and create if not
    try {
      await client.schema.getter().withClassName('MCPServer').do();
      console.log('✅ MCPServer schema already exists');
    } catch (error) {
      await client.schema.classCreator().withClass(serverSchema).do();
      console.log('✅ MCPServer schema created');
    }

    // Tool embeddings schema
    const toolSchema = {
      class: 'Tool',
      description: 'Tool information and embeddings',
      vectorizer: 'text2vec-openai',
      moduleConfig: {
        'text2vec-openai': {
          model: 'ada',
          modelVersion: '002',
          type: 'text'
        }
      },
      properties: [
        {
          name: 'tool_name',
          dataType: ['text'],
          description: 'Tool name'
        },
        {
          name: 'server_id',
          dataType: ['text'],
          description: 'Server ID'
        },
        {
          name: 'description',
          dataType: ['text'],
          description: 'Tool description'
        },
        {
          name: 'parameters',
          dataType: ['text'],
          description: 'Tool parameters JSON'
        },
        {
          name: 'category',
          dataType: ['text'],
          description: 'Tool category'
        },
        {
          name: 'status',
          dataType: ['text'],
          description: 'Tool status'
        },
        {
          name: 'usage_count',
          dataType: ['int'],
          description: 'Usage count'
        },
        {
          name: 'created_at',
          dataType: ['date'],
          description: 'Creation timestamp'
        }
      ]
    };

    try {
      await client.schema.getter().withClassName('Tool').do();
      console.log('✅ Tool schema already exists');
    } catch (error) {
      await client.schema.classCreator().withClass(toolSchema).do();
      console.log('✅ Tool schema created');
    }

    // Agent session embeddings schema
    const sessionSchema = {
      class: 'AgentSession',
      description: 'Agent session information and embeddings',
      vectorizer: 'text2vec-openai',
      moduleConfig: {
        'text2vec-openai': {
          model: 'ada',
          modelVersion: '002',
          type: 'text'
        }
      },
      properties: [
        {
          name: 'session_id',
          dataType: ['text'],
          description: 'Session ID'
        },
        {
          name: 'agent_id',
          dataType: ['text'],
          description: 'Agent ID'
        },
        {
          name: 'status',
          dataType: ['text'],
          description: 'Session status'
        },
        {
          name: 'context',
          dataType: ['text'],
          description: 'Session context JSON'
        },
        {
          name: 'tools_used',
          dataType: ['text[]'],
          description: 'Tools used in session'
        },
        {
          name: 'created_at',
          dataType: ['date'],
          description: 'Creation timestamp'
        }
      ]
    };

    try {
      await client.schema.getter().withClassName('AgentSession').do();
      console.log('✅ AgentSession schema already exists');
    } catch (error) {
      await client.schema.classCreator().withClass(sessionSchema).do();
      console.log('✅ AgentSession schema created');
    }

    // Tool execution embeddings schema
    const executionSchema = {
      class: 'ToolExecution',
      description: 'Tool execution logs and embeddings',
      vectorizer: 'text2vec-openai',
      moduleConfig: {
        'text2vec-openai': {
          model: 'ada',
          modelVersion: '002',
          type: 'text'
        }
      },
      properties: [
        {
          name: 'tool_name',
          dataType: ['text'],
          description: 'Tool name'
        },
        {
          name: 'server_id',
          dataType: ['text'],
          description: 'Server ID'
        },
        {
          name: 'parameters',
          dataType: ['text'],
          description: 'Execution parameters'
        },
        {
          name: 'result',
          dataType: ['text'],
          description: 'Execution result'
        },
        {
          name: 'status',
          dataType: ['text'],
          description: 'Execution status'
        },
        {
          name: 'error_message',
          dataType: ['text'],
          description: 'Error message if any'
        },
        {
          name: 'execution_time_ms',
          dataType: ['int'],
          description: 'Execution time in milliseconds'
        },
        {
          name: 'created_at',
          dataType: ['date'],
          description: 'Creation timestamp'
        }
      ]
    };

    try {
      await client.schema.getter().withClassName('ToolExecution').do();
      console.log('✅ ToolExecution schema already exists');
    } catch (error) {
      await client.schema.classCreator().withClass(executionSchema).do();
      console.log('✅ ToolExecution schema created');
    }

    // Create some sample data
    const sampleServer = {
      server_id: 'github',
      name: 'GitHub MCP Server',
      url: 'wss://mcp.your-gh-server/ws',
      description: 'GitHub integration MCP server',
      status: 'active',
      tools_allow: ['github.*'],
      tools_deny: [],
      created_at: new Date().toISOString()
    };

    try {
      await client.data.creator()
        .withClassName('MCPServer')
        .withProperties(sampleServer)
        .do();
      console.log('✅ Sample server data created');
    } catch (error) {
      console.log('ℹ️  Sample server data may already exist');
    }

    const sampleTool = {
      tool_name: 'github.create_issue',
      server_id: 'github',
      description: 'Create a new GitHub issue',
      parameters: JSON.stringify({
        title: { type: 'string', required: true },
        body: { type: 'string', required: false },
        labels: { type: 'array', required: false }
      }),
      category: 'github',
      status: 'available',
      usage_count: 0,
      created_at: new Date().toISOString()
    };

    try {
      await client.data.creator()
        .withClassName('Tool')
        .withProperties(sampleTool)
        .do();
      console.log('✅ Sample tool data created');
    } catch (error) {
      console.log('ℹ️  Sample tool data may already exist');
    }

    console.log('🎉 Weaviate initialization completed successfully!');
    
  } catch (error) {
    console.error('❌ Weaviate initialization failed:', error);
    process.exit(1);
  }
}

// Run initialization if this script is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  initWeaviate();
}

export { initWeaviate };
