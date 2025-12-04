#!/bin/bash

# D3x Local Development Script
# Runs local blockchain networks, deploys contracts, and starts frontend

set -e

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}=== D3X LOCAL DEVELOPMENT SETUP ===${NC}\n"

# Check prerequisites
echo -e "${YELLOW}Checking prerequisites...${NC}"
command -v node >/dev/null 2>&1 || { echo -e "${RED}Error: Node.js is required${NC}" >&2; exit 1; }
command -v npm >/dev/null 2>&1 || { echo -e "${RED}Error: npm is required${NC}" >&2; exit 1; }

# Create .env files if they don't exist
echo -e "${YELLOW}Setting up environment files...${NC}"
if [ ! -f "contracts/ethereum/.env" ]; then
    echo "Creating contracts/ethereum/.env..."
    cat > contracts/ethereum/.env << EOF
PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
EOF
fi

if [ ! -f "frontend/.env.local" ]; then
    echo "Creating frontend/.env.local..."
    cat > frontend/.env.local << EOF
NEXT_PUBLIC_ETH_RPC_URL=http://localhost:8545
NEXT_PUBLIC_SOLANA_RPC_URL=http://localhost:8899
NEXT_PUBLIC_CHAIN_ID=1337
EOF
fi

# Install dependencies
echo -e "\n${YELLOW}Installing dependencies...${NC}"
if [ ! -d "contracts/ethereum/node_modules" ] || [ ! -d "contracts/ethereum/node_modules/@nomicfoundation/hardhat-ethers" ]; then
    echo "Installing Ethereum contract dependencies..."
    cd contracts/ethereum
    npm install
    cd ../..
else
    echo "Checking Ethereum dependencies..."
    cd contracts/ethereum
    npm install
    cd ../..
fi

# Always ensure frontend dependencies are installed and up to date
echo "Installing/updating frontend dependencies..."

# Install React in root for workspace compatibility
if [ ! -d "node_modules/react" ]; then
    echo "Installing React in root for workspace compatibility..."
    npm install react@^18.2.0 react-dom@^18.2.0 --legacy-peer-deps --save
fi

cd frontend
if [ ! -d "node_modules" ] || [ ! -d "node_modules/react" ]; then
    echo "Installing frontend dependencies..."
    npm install --legacy-peer-deps
else
    echo "Checking frontend dependencies..."
    npm install --legacy-peer-deps --prefer-offline
fi
cd ..

# Start Hardhat node in background
echo -e "\n${YELLOW}Starting Hardhat local node...${NC}"
cd contracts/ethereum
npx hardhat node > ../../hardhat.log 2>&1 &
HARDHAT_PID=$!
cd ../..
sleep 5

# Find the actual Hardhat node process (child of npx)
HARDHAT_NODE_PID=$(pgrep -P $HARDHAT_PID 2>/dev/null || pgrep -f "hardhat node" | grep -v grep | head -1)
if [ -z "$HARDHAT_NODE_PID" ]; then
    # Fallback: find by port or process name
    HARDHAT_NODE_PID=$(lsof -ti:8545 2>/dev/null | head -1 || echo "$HARDHAT_PID")
fi

# Wait for Hardhat to be ready (check JSON-RPC endpoint)
echo "Waiting for Hardhat node to be ready..."
for i in {1..30}; do
    RESPONSE=$(curl -s -X POST http://localhost:8545 \
        -H "Content-Type: application/json" \
        -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' 2>/dev/null)
    if echo "$RESPONSE" | grep -q "result"; then
        echo -e "${GREEN}Hardhat node is ready!${NC}"
        break
    fi
    if [ $i -eq 30 ]; then
        echo -e "${RED}Hardhat node failed to start. Check hardhat.log for errors.${NC}"
        exit 1
    fi
    sleep 1
done

# Deploy contracts
echo -e "\n${YELLOW}Deploying contracts to local network...${NC}"
cd contracts/ethereum

# Wait a bit more to ensure node is fully ready
sleep 2

FEE_RECIPIENT=0x6bc6b8b030243e923107370dced0b89862910266 npx hardhat run scripts/deploy.js --network localhost
if [ $? -ne 0 ]; then
    echo -e "${RED}Contract deployment failed!${NC}"
    echo "Check the error above. Common issues:"
    echo "  - Hardhat node not ready"
    echo "  - Insufficient funds in deployer account"
    echo "  - Contract compilation errors"
    exit 1
fi

DEPLOY_OUTPUT=$(FEE_RECIPIENT=0x6bc6b8b030243e923107370dced0b89862910266 npx hardhat run scripts/deploy.js --network localhost 2>&1)
cd ../..

# Extract contract addresses from deployment (handle both formats)
SWAP_ADDRESS=$(echo "$DEPLOY_OUTPUT" | grep "D3xSwap deployed to:" | sed 's/.*deployed to: //' | tr -d '\n\r' || echo "")
LP_ADDRESS=$(echo "$DEPLOY_OUTPUT" | grep "D3xLP deployed to:" | sed 's/.*deployed to: //' | tr -d '\n\r' || echo "")
TOKEN_A_ADDRESS=$(echo "$DEPLOY_OUTPUT" | grep "Token A deployed to:" | sed 's/.*deployed to: //' | tr -d '\n\r' || echo "")
TOKEN_B_ADDRESS=$(echo "$DEPLOY_OUTPUT" | grep "Token B deployed to:" | sed 's/.*deployed to: //' | tr -d '\n\r' || echo "")

# Update frontend .env.local with contract addresses
if [ ! -z "$SWAP_ADDRESS" ] && [ ! -z "$LP_ADDRESS" ]; then
    echo -e "\n${YELLOW}Updating frontend environment with contract addresses...${NC}"
    cat >> frontend/.env.local << EOF

# Auto-generated from local deployment
NEXT_PUBLIC_ETH_SWAP_ADDRESS=$SWAP_ADDRESS
NEXT_PUBLIC_ETH_LP_ADDRESS=$LP_ADDRESS
NEXT_PUBLIC_TOKEN_A_ADDRESS=$TOKEN_A_ADDRESS
NEXT_PUBLIC_TOKEN_B_ADDRESS=$TOKEN_B_ADDRESS
EOF
    echo -e "${GREEN}Contract addresses updated!${NC}"
    echo "  Swap: $SWAP_ADDRESS"
    echo "  LP: $LP_ADDRESS"
    echo "  Token A: $TOKEN_A_ADDRESS"
    echo "  Token B: $TOKEN_B_ADDRESS"
fi

# Start Solana local validator (if solana CLI is available)
if command -v solana-test-validator >/dev/null 2>&1; then
    echo -e "\n${YELLOW}Starting Solana local validator...${NC}"
    solana-test-validator > solana.log 2>&1 &
    SOLANA_PID=$!
    sleep 3
    echo -e "${GREEN}Solana validator started!${NC}"
else
    echo -e "${YELLOW}Solana CLI not found. Skipping Solana local validator.${NC}"
    echo "  Install: https://docs.solana.com/cli/install-solana-cli-tools"
    SOLANA_PID=""
fi

# Kill any existing frontend process on port 3000
lsof -ti:3000 | xargs kill -9 2>/dev/null || true
sleep 1

# Start frontend
echo -e "\n${YELLOW}Starting frontend development server...${NC}"
cd frontend
npm run dev > ../frontend.log 2>&1 &
FRONTEND_PID=$!
cd ..

# Verify processes are running
sleep 3

# Check if Hardhat is responding on the port (more reliable than PID check)
HARDHAT_RUNNING=false
for i in {1..5}; do
    RESPONSE=$(curl -s -X POST http://localhost:8545 \
        -H "Content-Type: application/json" \
        -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' 2>/dev/null)
    if echo "$RESPONSE" | grep -q "result"; then
        HARDHAT_RUNNING=true
        break
    fi
    sleep 1
done

if [ "$HARDHAT_RUNNING" = false ]; then
    echo -e "${RED}Error: Hardhat node is not responding!${NC}"
    echo "Check hardhat.log for errors:"
    tail -20 hardhat.log
    exit 1
fi

if ! kill -0 $FRONTEND_PID 2>/dev/null; then
    echo -e "${RED}Error: Frontend process died!${NC}"
    echo "Check frontend.log for errors:"
    tail -20 frontend.log
    exit 1
fi

# Cleanup function
cleanup() {
    echo -e "\n${YELLOW}Shutting down services...${NC}"
    # Kill Hardhat processes
    pkill -f "hardhat node" 2>/dev/null || true
    kill $HARDHAT_PID 2>/dev/null || true
    if [ ! -z "$HARDHAT_NODE_PID" ]; then
        kill $HARDHAT_NODE_PID 2>/dev/null || true
    fi
    # Kill frontend
    kill $FRONTEND_PID 2>/dev/null || true
    pkill -f "next dev" 2>/dev/null || true
    # Kill Solana if running
    if [ ! -z "$SOLANA_PID" ]; then
        kill $SOLANA_PID 2>/dev/null || true
    fi
    echo -e "${GREEN}All services stopped.${NC}"
    exit 0
}

trap cleanup SIGINT SIGTERM

# Wait a bit for frontend to start
sleep 5

echo -e "\n${GREEN}=== D3X IS RUNNING LOCALLY ===${NC}\n"
echo -e "${BLUE}Services:${NC}"
echo "  • Hardhat Node: http://localhost:8545"
echo "  • Frontend: http://localhost:3000"
if [ ! -z "$SOLANA_PID" ]; then
    echo "  • Solana Validator: http://localhost:8899"
fi
echo ""
echo -e "${BLUE}Test Accounts (Hardhat):${NC}"
echo "  Account 1: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 (10000 ETH)"
echo "  Account 2: 0x70997970C51812dc3A010C7d01b50e0d17dc79C8 (10000 ETH)"
echo "  Private Key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
echo ""
echo -e "${BLUE}Contract Addresses:${NC}"
if [ ! -z "$SWAP_ADDRESS" ]; then
    echo "  Swap: $SWAP_ADDRESS"
fi
if [ ! -z "$LP_ADDRESS" ]; then
    echo "  LP: $LP_ADDRESS"
fi
if [ ! -z "$TOKEN_A_ADDRESS" ]; then
    echo "  Token A: $TOKEN_A_ADDRESS"
fi
if [ ! -z "$TOKEN_B_ADDRESS" ]; then
    echo "  Token B: $TOKEN_B_ADDRESS"
fi
echo ""
echo -e "${YELLOW}Press Ctrl+C to stop all services${NC}"
echo ""

# Keep script running and monitor processes
while true; do
    # Check if Hardhat is responding (more reliable than PID check)
    RESPONSE=$(curl -s -X POST http://localhost:8545 \
        -H "Content-Type: application/json" \
        -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' 2>/dev/null)
    if ! echo "$RESPONSE" | grep -q "result"; then
        echo -e "${RED}Hardhat node stopped responding!${NC}"
        cleanup
    fi
    
    # Check frontend process
    if ! kill -0 $FRONTEND_PID 2>/dev/null; then
        echo -e "${RED}Frontend stopped unexpectedly!${NC}"
        cleanup
    fi
    
    sleep 10
done

