# Troubleshooting Guide

## JSON-RPC Parse Error

**Error**: `{"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Parse error: Unexpected end of JSON input"}}`

### Causes
1. Hardhat node not fully ready when frontend tries to connect
2. RPC endpoint returning empty/incomplete response
3. Network timing issues

### Solutions

#### 1. Wait for Node to be Ready
The script now includes better readiness checks, but if you see this error:

```bash
# Check if Hardhat is running
curl -X POST http://localhost:8545 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'
```

Should return: `{"jsonrpc":"2.0","id":1,"result":"0x..."}`

#### 2. Restart Everything
```bash
# Kill existing processes
lsof -ti:8545 | xargs kill -9
lsof -ti:3000 | xargs kill -9

# Restart
./scripts/run-local.sh
```

#### 3. Check Hardhat Logs
```bash
tail -f hardhat.log
```

Look for errors or warnings.

#### 4. Manual Start (If Script Fails)
```bash
# Terminal 1: Start Hardhat
cd contracts/ethereum
npx hardhat node

# Wait until you see "Started HTTP and WebSocket JSON-RPC server"
# Then in Terminal 2:
FEE_RECIPIENT=0x6bc6b8b030243e923107370dced0b89862910266 npx hardhat run scripts/deploy.js --network localhost

# Terminal 3: Start frontend
cd frontend
npm run dev
```

#### 5. Clear Cache and Rebuild
```bash
cd contracts/ethereum
npx hardhat clean
npx hardhat compile
```

## Other Common Errors

### "Contract address not configured"
- Check `frontend/.env.local` has contract addresses
- Verify deployment completed successfully
- Check `frontend/src/config/deployments.json`

### "MetaMask not installed"
- Install MetaMask browser extension
- Refresh the page after installation

### "Insufficient funds"
- Use the test account with 10,000 ETH
- Private key: `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80`

### "Network error"
- Verify Hardhat is running on port 8545
- Check MetaMask is connected to localhost:8545
- Chain ID should be 1337

## Debug Steps

1. **Check all services are running**:
   ```bash
   # Hardhat
   curl http://localhost:8545
   
   # Frontend
   curl http://localhost:3000
   ```

2. **Check browser console** for detailed errors

3. **Check debug panel** in the frontend for transaction logs

4. **Verify contract addresses** match in:
   - Deployment output
   - `frontend/.env.local`
   - `frontend/src/config/deployments.json`

## Still Having Issues?

1. Check all logs:
   - `hardhat.log` - Hardhat node logs
   - `frontend.log` - Frontend logs
   - Browser console - Client-side errors

2. Verify Node.js version (should be 18 or 20):
   ```bash
   node --version
   ```

3. Reinstall dependencies:
   ```bash
   cd contracts/ethereum && rm -rf node_modules && npm install
   cd ../../frontend && rm -rf node_modules && npm install
   ```

