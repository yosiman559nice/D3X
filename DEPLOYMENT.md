# D3x Deployment Guide

## Pre-Deployment Checklist

### Smart Contracts
- [ ] Contracts compiled and tested
- [ ] Security audit completed (recommended)
- [ ] Contract addresses documented
- [x] Fee recipient wallet configured (0.4% fee)
  - Ethereum: `0x6bc6b8b030243e923107370dced0b89862910266`
  - Solana: `GfYJZY9YMmusWCa3nEkpbmPCysz7JHxC62D74UJ8h4uL`
- [ ] Admin addresses configured

### Frontend
- [ ] Environment variables configured
- [ ] Contract addresses updated
- [ ] RPC endpoints configured
- [ ] Build tested locally
- [ ] Production build successful

### Infrastructure
- [ ] Hosting platform selected (Vercel/Netlify/AWS)
- [ ] Domain configured
- [ ] SSL certificate ready
- [ ] Monitoring setup

## Deployment Steps

### 1. Deploy Smart Contracts

#### Ethereum
```bash
cd contracts/ethereum
npm install
npx hardhat compile
npx hardhat run scripts/deploy.js --network sepolia  # or mainnet
```

Save the deployed addresses:
- Swap Contract
- LP Contract
- Token Addresses (if using mock tokens)

#### Solana
```bash
cd contracts/solana
anchor build
anchor deploy --cluster devnet  # or mainnet-beta
```

Save the program IDs:
- Swap Program ID
- LP Program ID

### 2. Configure Frontend

Create `frontend/.env.production`:
```env
NEXT_PUBLIC_ETH_RPC_URL=https://mainnet.infura.io/v3/YOUR_KEY
NEXT_PUBLIC_SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
NEXT_PUBLIC_CHAIN_ID=1
NEXT_PUBLIC_ETH_SWAP_ADDRESS=0x...
NEXT_PUBLIC_ETH_LP_ADDRESS=0x...
NEXT_PUBLIC_SOLANA_SWAP_PROGRAM_ID=...
NEXT_PUBLIC_SOLANA_LP_PROGRAM_ID=...
```

### 3. Build Frontend

```bash
cd frontend
npm install
npm run build
```

### 4. Deploy to Hosting

#### Vercel
```bash
npm i -g vercel
vercel --prod
```

Or connect GitHub repository in Vercel dashboard.

#### Netlify
```bash
npm i -g netlify-cli
netlify deploy --prod
```

#### Manual (Static Export)
```bash
cd frontend
npm run build
# Upload .next folder to your hosting
```

### 5. Post-Deployment

- [ ] Verify contract addresses are correct
- [ ] Test wallet connections
- [ ] Test swap functionality
- [ ] Test LP creation
- [ ] Verify admin panel access
- [ ] Check debug console
- [ ] Monitor for errors

## Environment Variables

### Required
- `NEXT_PUBLIC_ETH_RPC_URL` - Ethereum RPC endpoint
- `NEXT_PUBLIC_SOLANA_RPC_URL` - Solana RPC endpoint
- `NEXT_PUBLIC_ETH_SWAP_ADDRESS` - Deployed swap contract
- `NEXT_PUBLIC_ETH_LP_ADDRESS` - Deployed LP contract

### Optional
- `NEXT_PUBLIC_CHAIN_ID` - Ethereum chain ID (default: 1)
- `NEXT_PUBLIC_SOLANA_SWAP_PROGRAM_ID` - Solana swap program
- `NEXT_PUBLIC_SOLANA_LP_PROGRAM_ID` - Solana LP program

## Security Notes

1. **Never commit private keys or secrets**
2. **Use environment variables for all sensitive data**
3. **Verify contract addresses before deployment**
4. **Test on testnets first**
5. **Enable rate limiting on admin endpoints**
6. **Monitor for suspicious activity**

## Monitoring

Set up monitoring for:
- Transaction failures
- High gas fees
- Unusual swap patterns
- Admin panel access
- Error rates

## Rollback Plan

If issues occur:
1. Pause contracts (if pause functionality implemented)
2. Update frontend to point to backup contracts
3. Redeploy frontend with fixes
4. Communicate with users

## Support

For issues:
1. Check debug console
2. Review transaction logs
3. Check contract events
4. Review admin panel stats

