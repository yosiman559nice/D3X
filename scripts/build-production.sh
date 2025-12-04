#!/bin/bash

# Production Build Script for D3x
# This script builds the frontend for production deployment

set -e

echo "🚀 Building D3x for Production..."

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check if .env.production exists
if [ ! -f "frontend/.env.production" ]; then
    echo -e "${YELLOW}Warning: .env.production not found${NC}"
    echo "Creating from example..."
    cp frontend/.env.production.example frontend/.env.production
    echo -e "${YELLOW}Please update frontend/.env.production with your production values${NC}"
fi

# Build frontend
echo -e "\n${GREEN}Building frontend...${NC}"
cd frontend
npm install --production=false
npm run build

echo -e "\n${GREEN}✅ Build complete!${NC}"
echo -e "\n${YELLOW}Next steps:${NC}"
echo "1. Review the build output in frontend/.next"
echo "2. Test locally: cd frontend && npm run start"
echo "3. Deploy to your hosting provider"
echo "4. See DEPLOY.md for deployment instructions"
