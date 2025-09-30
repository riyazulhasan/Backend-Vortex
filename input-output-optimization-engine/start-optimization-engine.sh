#!/bin/bash

# Vortex Input/Output Optimization Engine Startup Script

echo "🚀 Starting Vortex Input/Output Optimization Engine..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18+ is required. Current version: $(node -v)"
    exit 1
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm first."
    exit 1
fi

# Create logs directory if it doesn't exist
mkdir -p logs

# Install dependencies if node_modules doesn't exist
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ Failed to install dependencies"
        exit 1
    fi
fi

# Build the application
echo "🔨 Building application..."
npm run build
if [ $? -ne 0 ]; then
    echo "❌ Build failed"
    exit 1
fi

# Set environment variables if .env doesn't exist
if [ ! -f ".env" ]; then
    echo "⚙️  Creating .env file from template..."
    cp env.example .env
    echo "📝 Please edit .env file with your configuration before running again."
    echo "   Important: Change JWT_SECRET to a secure value!"
    exit 1
fi

# Start the application
echo "🎯 Starting optimization engine..."
echo "📚 API Documentation: http://localhost:3001/api-docs"
echo "🏥 Health Check: http://localhost:3001/health"
echo "🔗 API Base URL: http://localhost:3001/api/v1"
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

npm start
