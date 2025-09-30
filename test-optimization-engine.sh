#!/bin/bash

# Test script for Vortex Input/Output Optimization Engine

echo "🧪 Testing Vortex Input/Output Optimization Engine..."

# Configuration
BASE_URL="http://localhost:3010"
API_URL="$BASE_URL/api/v1"
DOCS_URL="$BASE_URL/api-docs"
HEALTH_URL="$BASE_URL/health"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Test functions
test_health() {
    echo -e "\n${BLUE}🏥 Testing Health Endpoint...${NC}"
    response=$(curl -s -w "%{http_code}" -o /dev/null "$HEALTH_URL")
    if [ "$response" = "200" ]; then
        echo -e "${GREEN}✅ Health check passed${NC}"
        return 0
    else
        echo -e "${RED}❌ Health check failed (HTTP $response)${NC}"
        return 1
    fi
}

test_docs() {
    echo -e "\n${BLUE}📚 Testing API Documentation...${NC}"
    response=$(curl -s -w "%{http_code}" -o /dev/null "$DOCS_URL")
    if [ "$response" = "200" ]; then
        echo -e "${GREEN}✅ API documentation accessible${NC}"
        return 0
    else
        echo -e "${RED}❌ API documentation not accessible (HTTP $response)${NC}"
        return 1
    fi
}

test_optimization() {
    echo -e "\n${BLUE}🚀 Testing Optimization Endpoint...${NC}"
    
    # Create a test JWT token (in production, this would come from auth service)
    # For testing purposes, we'll use a simple token
    JWT_TOKEN="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6InRlc3QtdXNlciIsImVtYWlsIjoidGVzdEBleGFtcGxlLmNvbSIsInJvbGUiOiJ1c2VyIiwiaWF0IjoxNjQwOTk1MjAwfQ.test-token"
    
    # Test data
    test_data='{
        "data": {
            "name": "  JOHN DOE  ",
            "email": "JOHN@EXAMPLE.COM",
            "age": 30,
            "tags": ["TAG1", "tag2", "TAG1", "tag3"]
        },
        "config": {
            "type": "input",
            "strategy": ["normalization", "deduplication", "validation"],
            "securityLevel": "medium",
            "maxProcessingTime": 5000,
            "enableCaching": true,
            "enableCompression": true,
            "enableValidation": true
        },
        "metadata": {
            "requestId": "test-request-'$(date +%s)'",
            "timestamp": '$(date +%s000)',
            "source": "test-script"
        }
    }'
    
    response=$(curl -s -w "%{http_code}" -X POST "$API_URL/optimize" \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $JWT_TOKEN" \
        -d "$test_data")
    
    http_code="${response: -3}"
    body="${response%???}"
    
    if [ "$http_code" = "200" ]; then
        echo -e "${GREEN}✅ Optimization request successful${NC}"
        echo -e "${YELLOW}Response:${NC}"
        echo "$body" | jq '.' 2>/dev/null || echo "$body"
        return 0
    else
        echo -e "${RED}❌ Optimization request failed (HTTP $http_code)${NC}"
        echo -e "${YELLOW}Response:${NC}"
        echo "$body" | jq '.' 2>/dev/null || echo "$body"
        return 1
    fi
}

test_validation() {
    echo -e "\n${BLUE}🔍 Testing Validation Endpoint...${NC}"
    
    JWT_TOKEN="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6InRlc3QtdXNlciIsImVtYWlsIjoidGVzdEBleGFtcGxlLmNvbSIsInJvbGUiOiJ1c2VyIiwiaWF0IjoxNjQwOTk1MjAwfQ.test-token"
    
    test_data='{
        "data": {
            "query": "SELECT * FROM users WHERE id = 1",
            "name": "John Doe",
            "email": "john@example.com"
        },
        "config": {
            "securityLevel": "high"
        }
    }'
    
    response=$(curl -s -w "%{http_code}" -X POST "$API_URL/validate" \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $JWT_TOKEN" \
        -d "$test_data")
    
    http_code="${response: -3}"
    body="${response%???}"
    
    if [ "$http_code" = "200" ]; then
        echo -e "${GREEN}✅ Validation request successful${NC}"
        echo -e "${YELLOW}Response:${NC}"
        echo "$body" | jq '.' 2>/dev/null || echo "$body"
        return 0
    else
        echo -e "${RED}❌ Validation request failed (HTTP $http_code)${NC}"
        echo -e "${YELLOW}Response:${NC}"
        echo "$body" | jq '.' 2>/dev/null || echo "$body"
        return 1
    fi
}

test_metrics() {
    echo -e "\n${BLUE}📊 Testing Metrics Endpoint...${NC}"
    
    JWT_TOKEN="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6InRlc3QtdXNlciIsImVtYWlsIjoidGVzdEBleGFtcGxlLmNvbSIsInJvbGUiOiJ1c2VyIiwiaWF0IjoxNjQwOTk1MjAwfQ.test-token"
    
    response=$(curl -s -w "%{http_code}" -X GET "$API_URL/metrics" \
        -H "Authorization: Bearer $JWT_TOKEN")
    
    http_code="${response: -3}"
    body="${response%???}"
    
    if [ "$http_code" = "200" ]; then
        echo -e "${GREEN}✅ Metrics request successful${NC}"
        echo -e "${YELLOW}Response:${NC}"
        echo "$body" | jq '.' 2>/dev/null || echo "$body"
        return 0
    else
        echo -e "${RED}❌ Metrics request failed (HTTP $http_code)${NC}"
        echo -e "${YELLOW}Response:${NC}"
        echo "$body" | jq '.' 2>/dev/null || echo "$body"
        return 1
    fi
}

# Main test execution
echo -e "${BLUE}🔧 Starting optimization engine tests...${NC}"
echo -e "${YELLOW}Base URL: $BASE_URL${NC}"
echo -e "${YELLOW}API URL: $API_URL${NC}"
echo -e "${YELLOW}Documentation: $DOCS_URL${NC}"

# Check if jq is installed
if ! command -v jq &> /dev/null; then
    echo -e "${YELLOW}⚠️  jq is not installed. JSON responses will not be formatted.${NC}"
fi

# Run tests
passed=0
total=0

test_health && ((passed++)) || true
((total++))

test_docs && ((passed++)) || true
((total++))

test_optimization && ((passed++)) || true
((total++))

test_validation && ((passed++)) || true
((total++))

test_metrics && ((passed++)) || true
((total++))

# Summary
echo -e "\n${BLUE}📋 Test Summary${NC}"
echo -e "${GREEN}Passed: $passed/$total${NC}"

if [ $passed -eq $total ]; then
    echo -e "${GREEN}🎉 All tests passed!${NC}"
    echo -e "${BLUE}🌐 You can now access:${NC}"
    echo -e "   • API Documentation: $DOCS_URL"
    echo -e "   • Health Check: $HEALTH_URL"
    echo -e "   • API Endpoints: $API_URL"
    exit 0
else
    echo -e "${RED}❌ Some tests failed. Please check the logs above.${NC}"
    exit 1
fi
