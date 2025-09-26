#!/bin/bash

echo "🚀 Starting All VORTEX Backend Services"
echo "======================================"

# Function to start a service
start_service() {
    local service_name=$1
    local service_dir=$2
    local port=$3
    
    echo "📦 Starting $service_name on port $port..."
    
    if [ -d "$service_dir" ]; then
        cd "$service_dir"
        
        # Check if package.json exists
        if [ -f "package.json" ]; then
            # Install dependencies if node_modules doesn't exist
            if [ ! -d "node_modules" ]; then
                echo "   Installing dependencies for $service_name..."
                npm install
            fi
            
            # Build if dist doesn't exist or src is newer
            if [ ! -d "dist" ] || [ "src" -nt "dist" ]; then
                echo "   Building $service_name..."
                npm run build
            fi
            
            # Start the service
            echo "   Starting $service_name..."
            nohup npm start > "../logs/${service_name}.log" 2>&1 &
            echo "   ✅ $service_name started (PID: $!)"
        else
            echo "   ❌ No package.json found in $service_dir"
        fi
        
        cd ..
    else
        echo "   ❌ Directory $service_dir not found"
    fi
}

# Create logs directory
mkdir -p logs

# Start services in order
echo ""
echo "🔧 Starting Core Services..."

# 1. Auth Service (Port 3009)
start_service "auth-service" "auth-service" "3009"

# 2. Context Engine (Port 3001)
start_service "meta-context-engine" "meta-context-engine" "3001"

# 3. Semantic Chunker (Port 3002)
start_service "semantic-chunker" "semantic-chunker" "3002"

# 4. Multimodal Context (Port 3003)
start_service "multimodal-context" "multimodal-context" "3003"

# 5. Meta Integration OS (Port 3004)
start_service "meta-integration-os" "meta-integration-os" "3004"

# 6. Super Agent Orchestrator (Port 3005)
start_service "super-agent-orchestrator" "super-agent-orchestrator" "3005"

# 7. Router System (Port 3006)
start_service "router-system" "router-system" "3006"

# 8. RAG Engine (Port 3007)
start_service "rag-engine" "rag-engine" "3007"

# 9. UI/UX Engine (Port 3008)
start_service "ui-ux-engine" "ui-ux-engine" "3008"

# 10. Prompt Engine (Port 3010)
start_service "prompt-engine" "prompt-engine" "3010"

# 11. Meta Compiler (Port 3011)
start_service "meta-compiler" "meta-compiler" "3011"

# 12. MCP Hub (Port 8090)
start_service "mcp-hub" "mcp-hub" "8090"

# 13. Unified Plugin Host (Port 8081)
start_service "unified-plugin-host" "unified-plugin-host" "8081"

echo ""
echo "🎉 All services started!"
echo ""
echo "📊 Service Status:"
echo "=================="
echo "Auth Service:        http://localhost:3009"
echo "Context Engine:      http://localhost:3001"
echo "Semantic Chunker:    http://localhost:3002"
echo "Multimodal Context:  http://localhost:3003"
echo "Meta Integration OS: http://localhost:3004"
echo "Super Agent:         http://localhost:3005"
echo "Router System:       http://localhost:3006"
echo "RAG Engine:         http://localhost:3007"
echo "UI/UX Engine:       http://localhost:3008"
echo "Prompt Engine:      http://localhost:3010"
echo "Meta Compiler:      http://localhost:3011"
echo "MCP Hub:            http://localhost:8090"
echo "Plugin Host:        http://localhost:8081"
echo ""
echo "📝 Logs are available in the 'logs' directory"
echo "🛑 To stop all services, run: ./stop-all-services.sh"
