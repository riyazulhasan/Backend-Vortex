#!/usr/bin/env node

// Simple test script to start auth service and check for errors
const { spawn } = require('child_process');
const path = require('path');

console.log('🧪 Testing Auth Service Startup');
console.log('================================');

const authServicePath = path.join(__dirname, 'auth-service');

console.log('📁 Auth service path:', authServicePath);

// Try to start the auth service
const child = spawn('node', ['dist/index.js'], {
  cwd: authServicePath,
  stdio: 'pipe'
});

child.stdout.on('data', (data) => {
  console.log('📤 STDOUT:', data.toString());
});

child.stderr.on('data', (data) => {
  console.log('❌ STDERR:', data.toString());
});

child.on('close', (code) => {
  console.log(`🔚 Process exited with code ${code}`);
});

child.on('error', (error) => {
  console.log('💥 Process error:', error);
});

// Wait 10 seconds then kill the process
setTimeout(() => {
  console.log('⏰ Killing process after 10 seconds');
  child.kill();
}, 10000);
