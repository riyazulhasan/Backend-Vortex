#!/bin/bash

echo "🛑 Stopping All VORTEX Backend Services"
echo "======================================"

# Function to stop services by port
stop_service_by_port() {
    local port=$1
    local service_name=$2
    
    echo "🔄 Stopping $service_name on port $port..."
    
    # Find and kill processes on the port
    local pids=$(lsof -ti:$port 2>/dev/null)
    
    if [ -n "$pids" ]; then
        echo "   Found processes: $pids"
        kill $pids 2>/dev/null
        sleep 2
        
        # Force kill if still running
        local remaining_pids=$(lsof -ti:$port 2>/dev/null)
        if [ -n "$remaining_pids" ]; then
            echo "   Force killing remaining processes: $remaining_pids"
            kill -9 $remaining_pids 2>/dev/null
        fi
        
        echo "   ✅ $service_name stopped"
    else
        echo "   ℹ️  No processes found on port $port"
    fi
}

# Stop services by port
stop_service_by_port "3009" "Auth Service"
stop_service_by_port "3001" "Context Engine"
stop_service_by_port "3002" "Semantic Chunker"
stop_service_by_port "3003" "Multimodal Context"
stop_service_by_port "3004" "Meta Integration OS"
stop_service_by_port "3005" "Super Agent Orchestrator"
stop_service_by_port "3006" "Router System"
stop_service_by_port "3007" "RAG Engine"
stop_service_by_port "3008" "UI/UX Engine"
stop_service_by_port "3010" "Prompt Engine"
stop_service_by_port "3011" "Meta Compiler"
stop_service_by_port "8090" "MCP Hub"
stop_service_by_port "8081" "Unified Plugin Host"

echo ""
echo "🎉 All services stopped!"
echo ""
echo "📝 Logs are still available in the 'logs' directory"
