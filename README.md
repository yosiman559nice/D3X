# D3x - Decentralized Exchange

A production-ready decentralized exchange supporting Ethereum and Solana with SWAP and Liquidity Pool creation features.

## 🎮 Design Philosophy
- **8-bit Aesthetic**: Black and white pixel art design
- **Minimal UI**: Clean, focused user experience
- **Multi-chain**: Native support for Ethereum and Solana

## 🚀 Deployment

Ready for production deployment! See [DEPLOY.md](./DEPLOY.md) for complete deployment instructions.

**Quick Deploy to Vercel:**
```bash
cd frontend
npm install -g vercel
vercel
```

## 📋 Progress Tracker

### Phase 1: Project Setup ✅ COMPLETE
- [x] Project structure initialization
- [x] Configuration files (package.json, tsconfig, etc.)
- [x] Git ignore and ESLint setup
- [x] Workspace configuration

### Phase 2: Smart Contracts ✅ COMPLETE
- [x] Ethereum Swap Contract (D3xSwap.sol) - **0.4% fee**
- [x] Ethereum LP Contract (D3xLP.sol)
- [x] Solana Swap Program (d3x-swap) - **0.4% fee**
- [x] Solana LP Program (d3x-lp)
- [x] Contract deployment scripts
- [x] Basic test suite for Ethereum
- [ ] Full test coverage (in progress)

### Phase 3: Frontend Development ✅ COMPLETE
- [x] 8-bit black/white pixel art design system
- [x] Next.js 14 with TypeScript setup
- [x] Wallet connection (MetaMask for ETH, Phantom/Solflare for Solana)
- [x] SWAP interface with quote calculation
- [x] LP creation interface
- [x] Chain switching (Ethereum ↔ Solana)
- [x] Responsive pixel-art UI components

### Phase 4: Admin & Monitoring ✅ COMPLETE
- [x] Admin panel with stats dashboard
- [x] Transaction monitoring and logs
- [x] Debug console with filtering
- [x] Real-time activity tracking
- [x] Admin actions (pause, withdraw fees)
- [x] Connection status monitoring

### Phase 5: Production Readiness ✅ COMPLETE
- [x] Production build configuration
- [x] Deployment scripts (deploy-all.sh, build-production.sh)
- [x] Environment variable management
- [x] Deployment documentation (DEPLOYMENT.md)
- [x] Error handling and logging
- [ ] Security audit (recommended before mainnet)
- [ ] Load testing (recommended)

## 🚀 Quick Start

### Run Locally (Easiest Way)

**One command to run everything:**
```bash
./scripts/run-local.sh
```

This will:
- Start local blockchain (Hardhat)
- Deploy test tokens and contracts
- Add initial liquidity
- Start frontend at http://localhost:3000

See [RUN-LOCAL.md](./RUN-LOCAL.md) for detailed instructions.

### Prerequisites
- Node.js 18+
- MetaMask (for Ethereum testing)
- Rust & Anchor CLI (for Solana - optional for local testing)

### Manual Installation
```bash
npm install
cd contracts/ethereum && npm install
cd frontend && npm install
```

### Manual Development
```bash
# Terminal 1: Start Hardhat
cd contracts/ethereum
npx hardhat node

# Terminal 2: Deploy contracts
cd contracts/ethereum
FEE_RECIPIENT=0x6bc6b8b030243e923107370dced0b89862910266 npx hardhat run scripts/deploy.js --network localhost

# Terminal 3: Start frontend
cd frontend
npm run dev
```

## 📁 Project Structure
```
D3x/
├── frontend/          # Next.js frontend
├── contracts/
│   ├── ethereum/      # Solidity contracts
│   └── solana/        # Anchor programs
├── admin/             # Admin panel
└── docs/              # Documentation
```

## 🔧 Tech Stack
- **Frontend**: Next.js 14, TypeScript, Tailwind CSS, Zustand
- **Ethereum**: Hardhat, ethers.js v6, Solidity 0.8.20, OpenZeppelin
- **Solana**: Anchor 0.29.0, @solana/web3.js, Wallet Adapter
- **Styling**: Custom 8-bit pixel art CSS with pixel borders and shadows
- **State Management**: Zustand for client state
- **Build**: Standalone Next.js output for easy deployment

## 💰 Fee Structure
- **Swap Fee**: 0.4% (40 basis points) - Collected to fee recipient wallet
- **Ethereum Fee Recipient**: `0x6bc6b8b030243e923107370dced0b89862910266`
- **Solana Fee Recipient**: `GfYJZY9YMmusWCa3nEkpbmPCysz7JHxC62D74UJ8h4uL`
- **LP Fees**: No fees on liquidity provision/removal (standard AMM model)

## 🛡️ Security Features
- ReentrancyGuard on all swap operations
- Slippage protection on all swaps
- Input validation and bounds checking
- SafeERC20 for token transfers
- Admin access controls
- Emergency withdrawal functions
- **⚠️ Security audit recommended before mainnet deployment**

## 🚨 Important Notes
- **Fee Rate**: 0.4% (40 BPS) on all swaps - fees go to configured fee recipient
- **Test First**: Always test on testnets (Sepolia/Devnet) before mainnet
- **Private Keys**: Never commit private keys or secrets to repository
- **Contract Verification**: Verify contracts on block explorers after deployment

## 📝 License
MIT

