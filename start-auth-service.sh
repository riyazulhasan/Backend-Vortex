#!/bin/bash

echo "🚀 Starting VORTEX Auth Service"
echo "=============================="

cd auth-service

echo "📁 Current directory: $(pwd)"
echo "📦 Checking dependencies..."

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "❌ node_modules not found. Installing dependencies..."
    npm install
else
    echo "✅ node_modules found"
fi

echo ""
echo "🔧 Building auth service..."
# Try to build the service
if command -v npx &> /dev/null; then
    npx tsc
    echo "✅ Build completed"
else
    echo "⚠️  npx not available, trying alternative build method..."
    # Try using the full path to tsc
    if [ -f "../unified-plugin-host/node_modules/.bin/tsc" ]; then
        ../unified-plugin-host/node_modules/.bin/tsc
        echo "✅ Build completed with alternative method"
    else
        echo "❌ Could not find TypeScript compiler"
        exit 1
    fi
fi

echo ""
echo "🚀 Starting auth service on port 3009..."

# Try different methods to start the service
if command -v npx &> /dev/null; then
    echo "📡 Using npx to start service..."
    npx tsx src/index.ts &
elif [ -f "../unified-plugin-host/node_modules/.bin/tsx" ]; then
    echo "📡 Using alternative tsx path..."
    ../unified-plugin-host/node_modules/.bin/tsx src/index.ts &
else
    echo "❌ Could not find tsx runner"
    exit 1
fi

# Wait a moment for the service to start
sleep 3

echo ""
echo "🧪 Testing auth service..."
if curl -s http://localhost:3009/health > /dev/null; then
    echo "✅ Auth service is running on http://localhost:3009"
    echo "✅ Health endpoint accessible"
else
    echo "❌ Auth service failed to start or is not accessible"
    echo "🔍 Check the logs above for any error messages"
fi

echo ""
echo "📊 Service Status:"
echo "=================="
echo "Auth Service: http://localhost:3009"
echo "Health Check: http://localhost:3009/health"
echo "Login Endpoint: http://localhost:3009/login"

echo ""
echo "🛑 To stop the service, press Ctrl+C or run:"
echo "   pkill -f 'tsx src/index.ts'"
