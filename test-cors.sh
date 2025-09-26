#!/bin/bash

echo "🧪 Testing CORS Configuration"
echo "============================"

echo ""
echo "🔍 Testing Auth Service Health Endpoint:"
echo "========================================"

# Test localhost first
echo "📡 Testing localhost:3009..."
curl -I http://localhost:3009/health 2>/dev/null || echo "❌ localhost:3009 not accessible"

echo ""
echo "📡 Testing 192.168.1.60:3009..."
curl -I http://192.168.1.60:3009/health 2>/dev/null || echo "❌ 192.168.1.60:3009 not accessible"

echo ""
echo "🔍 Testing CORS Preflight Request:"
echo "=================================="

# Test CORS preflight request
echo "📡 Testing OPTIONS request to login endpoint..."
curl -X OPTIONS \
  -H "Origin: http://192.168.1.60:3004" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type" \
  -v http://192.168.1.60:3009/login 2>&1 | head -20

echo ""
echo "🔍 Testing Actual Login Request:"
echo "==============================="

# Test actual login request
echo "📡 Testing POST request to login endpoint..."
curl -X POST \
  -H "Content-Type: application/json" \
  -H "Origin: http://192.168.1.60:3004" \
  -d '{"email":"test@example.com","password":"test123"}' \
  -v http://192.168.1.60:3009/login 2>&1 | head -20

echo ""
echo "🔍 Checking Running Services:"
echo "============================="

# Check what services are running
echo "📊 Services running on common ports:"
ss -tlnp | grep -E ':(3000|3001|3002|3003|3004|3005|3006|3007|3008|3009|3010|3011|8080|8081|8090)' || echo "❌ No services found on common ports"

echo ""
echo "🎯 Summary:"
echo "==========="
echo "If you see connection refused errors, the auth service is not running."
echo "If you see CORS errors, the service is running but CORS is misconfigured."
echo "If you see successful responses, everything is working correctly."
