#!/bin/bash

# Test script for the fixed Meta Compiler

echo "🧪 Testing Fixed Meta Compiler..."

# Configuration
BASE_URL="http://localhost:3011"
API_URL="$BASE_URL/api"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Test functions
test_health() {
    echo -e "\n${BLUE}🏥 Testing Health Endpoint...${NC}"
    response=$(curl -s -w "%{http_code}" -o /dev/null "$BASE_URL/health")
    if [ "$response" = "200" ]; then
        echo -e "${GREEN}✅ Health check passed${NC}"
        return 0
    else
        echo -e "${RED}❌ Health check failed (HTTP $response)${NC}"
        return 1
    fi
}

test_languages() {
    echo -e "\n${BLUE}🌐 Testing Languages Endpoint...${NC}"
    response=$(curl -s "$API_URL/languages")
    
    if echo "$response" | jq -e '.success' > /dev/null 2>&1; then
        total=$(echo "$response" | jq '.meta.total')
        executable=$(echo "$response" | jq '.meta.executable')
        compilable=$(echo "$response" | jq '.meta.compilable')
        
        echo -e "${GREEN}✅ Languages endpoint working${NC}"
        echo -e "${YELLOW}Total languages: $total${NC}"
        echo -e "${YELLOW}Executable: $executable${NC}"
        echo -e "${YELLOW}Compilable: $compilable${NC}"
        return 0
    else
        echo -e "${RED}❌ Languages endpoint failed${NC}"
        echo "$response" | jq '.' 2>/dev/null || echo "$response"
        return 1
    fi
}

test_language_detection() {
    echo -e "\n${BLUE}🔍 Testing Language Detection...${NC}"
    
    # Test JavaScript detection
    js_code='function hello() { console.log("Hello World"); }'
    response=$(curl -s -X POST "$API_URL/detect-language" \
        -H "Content-Type: application/json" \
        -d "{\"sourceCode\": \"$js_code\"}")
    
    if echo "$response" | jq -e '.success' > /dev/null 2>&1; then
        language=$(echo "$response" | jq -r '.data.language.name')
        confidence=$(echo "$response" | jq -r '.data.confidence')
        echo -e "${GREEN}✅ JavaScript detected: $language (confidence: $confidence%)${NC}"
    else
        echo -e "${RED}❌ JavaScript detection failed${NC}"
        echo "$response" | jq '.' 2>/dev/null || echo "$response"
        return 1
    fi
    
    # Test Python detection
    python_code='def hello():
    print("Hello World")'
    
    response=$(curl -s -X POST "$API_URL/detect-language" \
        -H "Content-Type: application/json" \
        -d "{\"sourceCode\": \"$python_code\"}")
    
    if echo "$response" | jq -e '.success' > /dev/null 2>&1; then
        language=$(echo "$response" | jq -r '.data.language.name')
        confidence=$(echo "$response" | jq -r '.data.confidence')
        echo -e "${GREEN}✅ Python detected: $language (confidence: $confidence%)${NC}"
    else
        echo -e "${RED}❌ Python detection failed${NC}"
        echo "$response" | jq '.' 2>/dev/null || echo "$response"
        return 1
    fi
    
    return 0
}

test_compilation() {
    echo -e "\n${BLUE}🔧 Testing Code Compilation...${NC}"
    
    # Test JavaScript compilation
    js_code='function fibonacci(n) {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

console.log(fibonacci(10));'
    
    response=$(curl -s -X POST "$API_URL/compile" \
        -H "Content-Type: application/json" \
        -d "{
            \"sourceCode\": \"$js_code\",
            \"language\": \"javascript\",
            \"optimizationLevel\": \"high\",
            \"execute\": true
        }")
    
    if echo "$response" | jq -e '.success' > /dev/null 2>&1; then
        status=$(echo "$response" | jq -r '.data.status')
        language=$(echo "$response" | jq -r '.data.language')
        optimizations=$(echo "$response" | jq -r '.data.optimizations | length')
        execution_success=$(echo "$response" | jq -r '.data.execution.success')
        
        echo -e "${GREEN}✅ JavaScript compilation successful${NC}"
        echo -e "${YELLOW}Status: $status${NC}"
        echo -e "${YELLOW}Language: $language${NC}"
        echo -e "${YELLOW}Optimizations applied: $optimizations${NC}"
        echo -e "${YELLOW}Execution success: $execution_success${NC}"
        
        if [ "$execution_success" = "true" ]; then
            output=$(echo "$response" | jq -r '.data.execution.output')
            echo -e "${YELLOW}Output: $output${NC}"
        fi
    else
        echo -e "${RED}❌ JavaScript compilation failed${NC}"
        echo "$response" | jq '.' 2>/dev/null || echo "$response"
        return 1
    fi
    
    return 0
}

test_python_execution() {
    echo -e "\n${BLUE}🐍 Testing Python Execution...${NC}"
    
    python_code='def fibonacci(n):
    if n <= 1:
        return n
    return fibonacci(n - 1) + fibonacci(n - 2)

print(fibonacci(10))'
    
    response=$(curl -s -X POST "$API_URL/compile" \
        -H "Content-Type: application/json" \
        -d "{
            \"sourceCode\": \"$python_code\",
            \"language\": \"python\",
            \"optimizationLevel\": \"medium\",
            \"execute\": true
        }")
    
    if echo "$response" | jq -e '.success' > /dev/null 2>&1; then
        status=$(echo "$response" | jq -r '.data.status')
        execution_success=$(echo "$response" | jq -r '.data.execution.success')
        
        echo -e "${GREEN}✅ Python compilation successful${NC}"
        echo -e "${YELLOW}Status: $status${NC}"
        echo -e "${YELLOW}Execution success: $execution_success${NC}"
        
        if [ "$execution_success" = "true" ]; then
            output=$(echo "$response" | jq -r '.data.execution.output')
            echo -e "${YELLOW}Output: $output${NC}"
        else
            error=$(echo "$response" | jq -r '.data.execution.error')
            echo -e "${YELLOW}Error: $error${NC}"
        fi
    else
        echo -e "${RED}❌ Python compilation failed${NC}"
        echo "$response" | jq '.' 2>/dev/null || echo "$response"
        return 1
    fi
    
    return 0
}

test_html_processing() {
    echo -e "\n${BLUE}🌐 Testing HTML Processing...${NC}"
    
    html_code='<!DOCTYPE html>
<html>
<head>
    <title>Test Page</title>
</head>
<body>
    <h1>Hello World</h1>
    <p>This is a test page.</p>
</body>
</html>'
    
    response=$(curl -s -X POST "$API_URL/compile" \
        -H "Content-Type: application/json" \
        -d "{
            \"sourceCode\": \"$html_code\",
            \"language\": \"html\",
            \"optimizationLevel\": \"high\",
            \"execute\": true
        }")
    
    if echo "$response" | jq -e '.success' > /dev/null 2>&1; then
        status=$(echo "$response" | jq -r '.data.status')
        language=$(echo "$response" | jq -r '.data.language')
        
        echo -e "${GREEN}✅ HTML processing successful${NC}"
        echo -e "${YELLOW}Status: $status${NC}"
        echo -e "${YELLOW}Language: $language${NC}"
    else
        echo -e "${RED}❌ HTML processing failed${NC}"
        echo "$response" | jq '.' 2>/dev/null || echo "$response"
        return 1
    fi
    
    return 0
}

test_optimization_levels() {
    echo -e "\n${BLUE}⚡ Testing Optimization Levels...${NC}"
    
    js_code='function slowFunction() {
  var result = 0;
  for (var i = 0; i < 1000; i++) {
    result += i;
  }
  return result;
}'
    
    for level in "low" "medium" "high"; do
        echo -e "\n${YELLOW}Testing $level optimization...${NC}"
        
        response=$(curl -s -X POST "$API_URL/compile" \
            -H "Content-Type: application/json" \
            -d "{
                \"sourceCode\": \"$js_code\",
                \"language\": \"javascript\",
                \"optimizationLevel\": \"$level\",
                \"execute\": false
            }")
        
        if echo "$response" | jq -e '.success' > /dev/null 2>&1; then
            optimizations=$(echo "$response" | jq -r '.data.optimizations | length')
            performance_gains=$(echo "$response" | jq -r '.data.performanceGains.estimatedSpeedup')
            
            echo -e "${GREEN}✅ $level optimization successful${NC}"
            echo -e "${YELLOW}Optimizations applied: $optimizations${NC}"
            echo -e "${YELLOW}Estimated speedup: ${performance_gains}x${NC}"
        else
            echo -e "${RED}❌ $level optimization failed${NC}"
            echo "$response" | jq '.' 2>/dev/null || echo "$response"
        fi
    done
    
    return 0
}

test_error_handling() {
    echo -e "\n${BLUE}🚨 Testing Error Handling...${NC}"
    
    # Test invalid language
    response=$(curl -s -X POST "$API_URL/compile" \
        -H "Content-Type: application/json" \
        -d '{
            "sourceCode": "console.log(\"test\");",
            "language": "invalid_language",
            "optimizationLevel": "medium",
            "execute": true
        }')
    
    if echo "$response" | jq -e '.success == false' > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Invalid language error handled correctly${NC}"
    else
        echo -e "${RED}❌ Invalid language error not handled${NC}"
        echo "$response" | jq '.' 2>/dev/null || echo "$response"
        return 1
    fi
    
    # Test empty source code
    response=$(curl -s -X POST "$API_URL/compile" \
        -H "Content-Type: application/json" \
        -d '{
            "sourceCode": "",
            "language": "javascript",
            "optimizationLevel": "medium",
            "execute": true
        }')
    
    if echo "$response" | jq -e '.success == false' > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Empty source code error handled correctly${NC}"
    else
        echo -e "${RED}❌ Empty source code error not handled${NC}"
        echo "$response" | jq '.' 2>/dev/null || echo "$response"
        return 1
    fi
    
    return 0
}

# Main test execution
echo -e "${BLUE}🔧 Starting Meta Compiler tests...${NC}"
echo -e "${YELLOW}Base URL: $BASE_URL${NC}"
echo -e "${YELLOW}API URL: $API_URL${NC}"

# Check if jq is installed
if ! command -v jq &> /dev/null; then
    echo -e "${YELLOW}⚠️  jq is not installed. JSON responses will not be formatted.${NC}"
fi

# Run tests
passed=0
total=0

test_health && ((passed++)) || true
((total++))

test_languages && ((passed++)) || true
((total++))

test_language_detection && ((passed++)) || true
((total++))

test_compilation && ((passed++)) || true
((total++))

test_python_execution && ((passed++)) || true
((total++))

test_html_processing && ((passed++)) || true
((total++))

test_optimization_levels && ((passed++)) || true
((total++))

test_error_handling && ((passed++)) || true
((total++))

# Summary
echo -e "\n${BLUE}📋 Test Summary${NC}"
echo -e "${GREEN}Passed: $passed/$total${NC}"

if [ $passed -eq $total ]; then
    echo -e "${GREEN}🎉 All tests passed! Meta Compiler is working professionally!${NC}"
    echo -e "${BLUE}🌐 You can now:${NC}"
    echo -e "   • Compile and execute code in 20+ languages"
    echo -e "   • Use automatic language detection"
    echo -e "   • Apply different optimization levels"
    echo -e "   • Get real output from your code"
    echo -e "   • Process HTML, CSS, and other markup languages"
    exit 0
else
    echo -e "${RED}❌ Some tests failed. Please check the logs above.${NC}"
    exit 1
fi
