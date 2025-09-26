#!/usr/bin/env node

const jwt = require('jsonwebtoken');
const axios = require('axios');

// Generate a test JWT token for admin access
const JWT_SECRET = 'your-jwt-secret';
const adminToken = jwt.sign(
  {
    sub: 'admin-user',
    email: 'admin@example.com',
    roles: ['uph-admin', 'sre', 'ops']
  },
  JWT_SECRET,
  { expiresIn: '1h' }
);

console.log('🔐 Generated Admin JWT Token:');
console.log(adminToken);
console.log('\n' + '='.repeat(80) + '\n');

// Test UPH Admin Endpoints
async function testUPHAdmin() {
  console.log('🏗️  UNIFIED PLUGIN HOST ADMIN TEST\n');
  
  const baseURL = 'http://localhost:8080';
  const headers = { 'Authorization': `Bearer ${adminToken}` };
  
  try {
    // 1. Health Check
    console.log('1. Health Check:');
    const health = await axios.get(`${baseURL}/healthz`);
    console.log('✅', health.data);
    console.log();
    
    // 2. List Plugins
    console.log('2. List Plugins:');
    try {
      const plugins = await axios.get(`${baseURL}/admin/plugins`, { headers });
      console.log('✅', JSON.stringify(plugins.data, null, 2));
    } catch (error) {
      console.log('❌', error.response?.data || error.message);
    }
    console.log();
    
    // 3. Get Policy
    console.log('3. Get Policy:');
    try {
      const policy = await axios.get(`${baseURL}/admin/policy`, { headers });
      console.log('✅', JSON.stringify(policy.data, null, 2));
    } catch (error) {
      console.log('❌', error.response?.data || error.message);
    }
    console.log();
    
    // 4. Get Audit Log
    console.log('4. Get Audit Log:');
    try {
      const audit = await axios.get(`${baseURL}/admin/audit`, { headers });
      console.log('✅', JSON.stringify(audit.data, null, 2));
    } catch (error) {
      console.log('❌', error.response?.data || error.message);
    }
    console.log();
    
  } catch (error) {
    console.log('❌ UPH Server not running:', error.message);
  }
}

// Test MCP Hub Admin Endpoints
async function testMCPAdmin() {
  console.log('🔌 MCP HUB ADMIN TEST\n');
  
  const baseURL = 'http://localhost:8090';
  
  try {
    // 1. Health Check
    console.log('1. Health Check:');
    const health = await axios.get(`${baseURL}/healthz`);
    console.log('✅', health.data);
    console.log();
    
    // 2. List Tools
    console.log('2. List Available Tools:');
    const tools = await axios.get(`${baseURL}/tools`);
    console.log('✅', JSON.stringify(tools.data, null, 2));
    console.log();
    
    // 3. Admin Reload
    console.log('3. Admin Reload (Hot-reload servers):');
    const reload = await axios.post(`${baseURL}/admin/reload`, []);
    console.log('✅', JSON.stringify(reload.data, null, 2));
    console.log();
    
    // 4. Test Tool Execution (will fail without real MCP servers)
    console.log('4. Test Tool Execution:');
    try {
      const execute = await axios.post(`${baseURL}/tools/execute`, {
        tool: 'test.tool',
        params: { test: 'value' }
      });
      console.log('✅', JSON.stringify(execute.data, null, 2));
    } catch (error) {
      console.log('⚠️  Expected error (no MCP servers):', error.response?.data?.error || error.message);
    }
    console.log();
    
  } catch (error) {
    console.log('❌ MCP Hub Server not running:', error.message);
  }
}

// Run tests
async function runTests() {
  console.log('🚀 ADMIN DASHBOARD DEMONSTRATION\n');
  console.log('Testing both UPH and MCP Hub admin functionality...\n');
  
  await testUPHAdmin();
  console.log('\n' + '='.repeat(80) + '\n');
  await testMCPAdmin();
  
  console.log('\n🎉 Admin demonstration complete!');
  console.log('\n📋 Available Admin Features:');
  console.log('   • Plugin management and A/B testing (UPH)');
  console.log('   • MCP server hot-reload and tool execution (MCP Hub)');
  console.log('   • Policy management and audit logging (UPH)');
  console.log('   • JWT authentication and rate limiting (Both)');
  console.log('\n📖 See admin-demo.md for detailed API documentation');
}

runTests().catch(console.error);
