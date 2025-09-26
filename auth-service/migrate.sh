#!/bin/bash

echo "🗄️  VORTEX Database Migration Script"
echo "===================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Database configuration
DB_HOST="127.0.0.1"
DB_PORT="5432"
DB_NAME="vortex_db"
DB_USER="riyazul"
DB_PASSWORD="qazplmq1w2e3r4"
SCHEMA_FILE="schema.sql"

echo -e "\n${BLUE}Step 1: Check Database Connection${NC}"
echo "----------------------------------"

# Test database connection
if PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -U $DB_USER -d $DB_NAME -c "SELECT 1;" > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Database connection successful${NC}"
else
    echo -e "${RED}❌ Database connection failed${NC}"
    echo "Please ensure PostgreSQL is running and the database exists"
    exit 1
fi

echo -e "\n${BLUE}Step 2: Run Schema Migration${NC}"
echo "-------------------------------"

# Run the schema migration
if PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f $SCHEMA_FILE; then
    echo -e "${GREEN}✅ Schema migration completed successfully${NC}"
else
    echo -e "${RED}❌ Schema migration failed${NC}"
    exit 1
fi

echo -e "\n${BLUE}Step 3: Verify Tables Created${NC}"
echo "-------------------------------"

# List all tables
echo "Tables in database:"
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -U $DB_USER -d $DB_NAME -c "\dt"

echo -e "\n${BLUE}Step 4: Test Table Structure${NC}"
echo "-------------------------------"

# Test each table
TABLES=("users" "refresh_tokens" "user_sessions" "organizations" "user_roles")

for table in "${TABLES[@]}"; do
    if PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -U $DB_USER -d $DB_NAME -c "SELECT COUNT(*) FROM $table;" > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Table '$table' is accessible${NC}"
    else
        echo -e "${RED}❌ Table '$table' is not accessible${NC}"
    fi
done

echo -e "\n${GREEN}🎉 Database Migration Complete!${NC}"
echo "================================="
echo -e "\n${YELLOW}Summary:${NC}"
echo "- Database: $DB_NAME"
echo "- Host: $DB_HOST:$DB_PORT"
echo "- User: $DB_USER"
echo "- Tables created: ${#TABLES[@]}"
echo -e "\n${YELLOW}Next Steps:${NC}"
echo "1. Restart your auth service"
echo "2. Test user registration"
echo "3. Test user login"
