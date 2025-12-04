# Quick Start Guide - Local Development

## One-Command Setup

Run the local development script:

```bash
chmod +x scripts/run-local.sh
./scripts/run-local.sh
```

This will:
1. ✅ Install all dependencies
2. ✅ Start Hardhat local blockchain
3. ✅ Deploy test tokens and contracts
4. ✅ Start Solana validator (if installed)
5. ✅ Start Next.js frontend
6. ✅ Configure everything automatically

## Manual Setup (Alternative)

If you prefer to run things separately:

### 1. Start Hardhat Node
```bash
cd contracts/ethereum
npm install
npx hardhat node
# Keep this terminal open
```

### 2. Deploy Contracts (New Terminal)
```bash
cd contracts/ethereum
FEE_RECIPIENT=0x6bc6b8b030243e923107370dced0b89862910266 npx hardhat run scripts/deploy.js --network localhost
```

Copy the contract addresses from the output.

### 3. Configure Frontend
```bash
cd frontend
npm install
```

Create `frontend/.env.local`:
```env
NEXT_PUBLIC_ETH_RPC_URL=http://localhost:8545
NEXT_PUBLIC_SOLANA_RPC_URL=http://localhost:8899
NEXT_PUBLIC_CHAIN_ID=1337
NEXT_PUBLIC_ETH_SWAP_ADDRESS=<from deployment output>
NEXT_PUBLIC_ETH_LP_ADDRESS=<from deployment output>
NEXT_PUBLIC_TOKEN_A_ADDRESS=<from deployment output>
NEXT_PUBLIC_TOKEN_B_ADDRESS=<from deployment output>
```

### 4. Start Frontend
```bash
cd frontend
npm run dev
```

## Testing the DEX

### 1. Connect Wallet
- Open http://localhost:3000
- Click "CONNECT WALLET" (Ethereum tab)
- Use MetaMask with Hardhat network:
  - Network Name: Hardhat
  - RPC URL: http://localhost:8545
  - Chain ID: 1337
  - Currency: ETH

### 2. Import Test Account to MetaMask
Use this private key (from Hardhat default accounts):
```
0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

This account has 10,000 ETH for testing.

### 3. Get Test Tokens
The deployment script creates mock tokens automatically. You can:
- Check token balances in MetaMask (add custom token)
- Use the contract addresses from deployment output

### 4. Test Swap
1. Go to SWAP tab
2. Enter Token A address (from deployment)
3. Enter Token B address (from deployment)
4. Enter amount to swap
5. Click SWAP

### 5. Test LP Creation
1. Go to CREATE LP tab
2. Enter Token A and Token B addresses
3. Enter amounts for both tokens
4. Click ADD LIQUIDITY

## Troubleshooting

### Port Already in Use
```bash
# Kill process on port 8545 (Hardhat)
lsof -ti:8545 | xargs kill -9

# Kill process on port 3000 (Frontend)
lsof -ti:3000 | xargs kill -9

# Kill process on port 8899 (Solana)
lsof -ti:8899 | xargs kill -9
```

### Contracts Not Deploying
- Make sure Hardhat node is running
- Check that you have ETH in the deployer account
- Verify .env file has correct private key

### Frontend Not Connecting
- Verify contract addresses in .env.local
- Check browser console for errors
- Make sure MetaMask is connected to localhost:8545

### Solana Not Working
- Install Solana CLI: https://docs.solana.com/cli/install-solana-cli-tools
- Or skip Solana for now and test Ethereum only

## Next Steps

Once everything is running:
1. ✅ Test swap functionality
2. ✅ Test LP creation
3. ✅ Check admin panel
4. ✅ Review debug console
5. ✅ Test with different amounts
6. ✅ Verify fees are collected correctly

