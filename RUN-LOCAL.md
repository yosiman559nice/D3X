# 🚀 Run D3x Locally - Quick Command

## One-Line Command

```bash
./scripts/run-local.sh
```

That's it! The script will:
- ✅ Install all dependencies
- ✅ Start Hardhat blockchain (localhost:8545)
- ✅ Deploy test tokens (Token A & Token B)
- ✅ Deploy Swap & LP contracts
- ✅ Add initial liquidity (1000 tokens each)
- ✅ Start frontend (localhost:3000)
- ✅ Configure everything automatically

## What You Get

After running the script:

1. **Frontend**: http://localhost:3000
2. **Hardhat Node**: http://localhost:8545
3. **Test Tokens**: Automatically deployed
4. **Initial Liquidity**: 1000 tokens of each in swap contract

## Connect MetaMask

1. Open MetaMask
2. Add Network:
   - Network Name: `Hardhat Local`
   - RPC URL: `http://localhost:8545`
   - Chain ID: `1337`
   - Currency: `ETH`

3. Import Test Account:
   - Private Key: `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80`
   - This account has 10,000 ETH

4. Add Test Tokens:
   - After deployment, copy Token A and Token B addresses from terminal
   - In MetaMask: Assets → Import tokens → Paste address

## Test the DEX

1. **Swap Tokens**:
   - Go to SWAP tab
   - Enter Token A address
   - Enter Token B address  
   - Enter amount (e.g., "100")
   - Click SWAP

2. **Create LP**:
   - Go to CREATE LP tab
   - Enter token addresses
   - Enter amounts
   - Click ADD LIQUIDITY

3. **Check Admin Panel**:
   - View stats, transactions, and logs

4. **Debug Console**:
   - See all transactions and errors

## Stop Everything

Press `Ctrl+C` in the terminal where you ran the script.

## Troubleshooting

**Port in use?**
```bash
# Kill processes
lsof -ti:8545 | xargs kill -9  # Hardhat
lsof -ti:3000 | xargs kill -9   # Frontend
```

**Contracts not deploying?**
- Make sure Hardhat node is running
- Check terminal for errors
- Verify you have ETH in deployer account

**Frontend not loading?**
- Wait 10-15 seconds after script starts
- Check browser console
- Verify contract addresses in frontend/.env.local

## Manual Steps (If Script Fails)

```bash
# Terminal 1: Start Hardhat
cd contracts/ethereum
npm install
npx hardhat node

# Terminal 2: Deploy
cd contracts/ethereum
FEE_RECIPIENT=0x6bc6b8b030243e923107370dced0b89862910266 npx hardhat run scripts/deploy.js --network localhost

# Terminal 3: Frontend
cd frontend
npm install
npm run dev
```

## Contract Addresses

After deployment, addresses are saved to:
- `frontend/src/config/deployments.json`
- Also printed in terminal

Use these addresses in MetaMask to import test tokens!

