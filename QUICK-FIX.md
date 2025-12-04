# Quick Fix - Script Exiting Issue

## Problem
The script was starting services but then immediately exiting.

## Fixes Applied

### 1. Better Address Parsing
- Fixed Token A/B address extraction from deployment output
- Now properly extracts addresses from "deployed to: 0x..." format

### 2. Process Monitoring
- Added verification that processes are actually running
- Script now checks if Hardhat and Frontend are alive before continuing
- Shows error messages if processes die

### 3. Keep Script Running
- Changed from simple `wait` to a monitoring loop
- Script now continuously monitors processes
- Will detect if any service stops unexpectedly

## How It Works Now

1. Script starts Hardhat node in background
2. Waits for JSON-RPC to be ready
3. Deploys contracts
4. Starts frontend in background
5. Verifies both processes are running
6. Enters monitoring loop (keeps script alive)
7. Monitors processes every 5 seconds
8. Exits gracefully on Ctrl+C

## Run Again

```bash
./scripts/run-local.sh
```

The script should now:
- ✅ Stay running
- ✅ Show correct contract addresses
- ✅ Monitor services
- ✅ Exit cleanly on Ctrl+C

## If It Still Exits

Check the logs:
```bash
# Hardhat logs
tail -f hardhat.log

# Frontend logs  
tail -f frontend.log
```

Look for error messages that might cause processes to exit.

