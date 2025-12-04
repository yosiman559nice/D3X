#!/bin/bash

# D3x Deployment Script
# Deploys contracts to both Ethereum and Solana networks

set -e

echo "=== D3X DEPLOYMENT SCRIPT ==="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check prerequisites
echo "Checking prerequisites..."
command -v node >/dev/null 2>&1 || { echo -e "${RED}Error: Node.js is required${NC}" >&2; exit 1; }
command -v npm >/dev/null 2>&1 || { echo -e "${RED}Error: npm is required${NC}" >&2; exit 1; }

# Deploy Ethereum contracts
echo -e "${YELLOW}Deploying Ethereum contracts...${NC}"
cd contracts/ethereum
if [ ! -d "node_modules" ]; then
    echo "Installing Ethereum dependencies..."
    npm install
fi

# Check for .env file
if [ ! -f ".env" ]; then
    echo -e "${YELLOW}Warning: .env file not found. Creating template...${NC}"
    cat > .env << EOF
PRIVATE_KEY=your_private_key_here
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/your_key
MAINNET_RPC_URL=https://mainnet.infura.io/v3/your_key
ETHERSCAN_API_KEY=your_etherscan_key
EOF
    echo -e "${RED}Please configure .env file before deploying${NC}"
    exit 1
fi

echo "Compiling contracts..."
npx hardhat compile

echo "Deploying to network: ${NETWORK:-localhost}"
npx hardhat run scripts/deploy.js --network ${NETWORK:-localhost}

cd ../..

# Deploy Solana programs
echo -e "${YELLOW}Deploying Solana programs...${NC}"
cd contracts/solana

if ! command -v anchor >/dev/null 2>&1; then
    echo -e "${YELLOW}Anchor CLI not found. Installing...${NC}"
    cargo install --git https://github.com/coral-xyz/anchor avm --locked --force
    avm install latest
    avm use latest
fi

echo "Building Solana programs..."
anchor build

echo "Deploying to cluster: ${CLUSTER:-localnet}"
anchor deploy --cluster ${CLUSTER:-localnet}

cd ../..

echo -e "${GREEN}=== DEPLOYMENT COMPLETE ===${NC}"
echo ""
echo "Next steps:"
echo "1. Update frontend/.env with contract addresses"
echo "2. Test the deployment"
echo "3. Verify contracts on block explorers"

