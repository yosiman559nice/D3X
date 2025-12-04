# D3x Wallet Configuration

## Fee Recipient Wallets

All swap fees (0.4%) are automatically sent to these wallets:

### Ethereum
- **Address**: `0x6bc6b8b030243e923107370dced0b89862910266`
- **Network**: Ethereum Mainnet / Sepolia Testnet
- **Purpose**: Receives 0.4% fee from all Ethereum swaps
- **Configured in**: `contracts/ethereum/scripts/deploy.js`

### Solana
- **Address**: `GfYJZY9YMmusWCa3nEkpbmPCysz7JHxC62D74UJ8h4uL`
- **Network**: Solana Mainnet / Devnet
- **Purpose**: Receives 0.4% fee from all Solana swaps
- **Configured in**: `contracts/solana/scripts/deploy.ts`

## Fee Structure

- **Swap Fee**: 0.4% (40 basis points)
- **Fee Calculation**: Applied to output token amount
- **Distribution**: Automatic transfer to fee recipient on each swap
- **LP Operations**: No fees on liquidity provision or removal

## Verification

After deployment, verify fee recipient addresses:
- Ethereum: Check `feeRecipient` variable in deployed contract
- Solana: Check `fee_recipient` field in swap program account

## Security Notes

⚠️ **Important**: 
- These addresses are hardcoded in deployment scripts
- Verify addresses before deploying to mainnet
- Keep private keys secure and separate from fee recipient addresses
- Monitor fee accumulation regularly

