#!/bin/bash

echo "🚀 Testing Unified API Gateway on Port 8080"
echo "=========================================="

BASE_URL="http://192.168.1.60:8080"

echo ""
echo "✅ 1. Testing Plugin Host (Direct) - Should Work"
echo "GET $BASE_URL/monitor/overview"
curl -s "$BASE_URL/monitor/overview" | python3 -m json.tool | head -20

echo ""
echo "❌ 2. Testing Auth Service (Proxy) - Will Show Service Unavailable"
echo "POST $BASE_URL/login"
curl -s -X POST \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123"}' \
  "$BASE_URL/login"

echo ""
echo "❌ 3. Testing Context Engine (Proxy) - Will Show Service Unavailable"
echo "GET $BASE_URL/context/health"
curl -s "$BASE_URL/context/health"

echo ""
echo "❌ 4. Testing RAG Engine (Proxy) - Will Show Service Unavailable"
echo "GET $BASE_URL/rag/documents"
curl -s "$BASE_URL/rag/documents"

echo ""
echo "❌ 5. Testing Prompt Engine (Proxy) - Will Show Service Unavailable"
echo "GET $BASE_URL/prompt/metrics"
curl -s "$BASE_URL/prompt/metrics"

echo ""
echo "❌ 6. Testing Meta Compiler (Proxy) - Will Show Service Unavailable"
echo "GET $BASE_URL/compiler/stats"
curl -s "$BASE_URL/compiler/stats"

echo ""
echo "📊 Summary:"
echo "- Plugin Host (port 8080): ✅ Working"
echo "- Auth Service (port 3009): ❌ Not running"
echo "- Context Engine (port 3001): ❌ Not running"
echo "- RAG Engine (port 3007): ❌ Not running"
echo "- Prompt Engine (port 3010): ❌ Not running"
echo "- Meta Compiler (port 3011): ❌ Not running"
echo ""
echo "🔧 To start all services:"
echo "cd /home/riyazul/Desktop/projects/VORTEX/Backend-Vortex"
echo "./start-all-services.sh"
