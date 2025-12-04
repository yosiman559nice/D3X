# D3x Deployment Guide

Complete guide for deploying D3x to production hosting.

## 🚀 Quick Deploy

### Option 1: Vercel (Recommended)

1. **Install Vercel CLI**:
   ```bash
   npm i -g vercel
   ```

2. **Deploy**:
   ```bash
   cd frontend
   vercel
   ```

3. **Set Environment Variables** in Vercel Dashboard:
   - `NEXT_PUBLIC_ETH_SWAP_ADDRESS`
   - `NEXT_PUBLIC_ETH_LP_ADDRESS`
   - `NEXT_PUBLIC_TOKEN_A_ADDRESS`
   - `NEXT_PUBLIC_TOKEN_B_ADDRESS`
   - `NEXT_PUBLIC_ETH_RPC_URL`
   - `NEXT_PUBLIC_SOLANA_RPC_URL`

### Option 2: Netlify

1. **Install Netlify CLI**:
   ```bash
   npm i -g netlify-cli
   ```

2. **Build**:
   ```bash
   cd frontend
   npm run build
   ```

3. **Deploy**:
   ```bash
   netlify deploy --prod --dir=.next
   ```

4. **Set Environment Variables** in Netlify Dashboard

### Option 3: Traditional Hosting (VPS/Server)

1. **Build for Production**:
   ```bash
   cd frontend
   npm run build
   npm run start
   ```

2. **Use PM2 for Process Management**:
   ```bash
   npm install -g pm2
   pm2 start npm --name "d3x-frontend" -- start
   pm2 save
   pm2 startup
   ```

3. **Configure Nginx** (example):
   ```nginx
   server {
       listen 80;
       server_name your-domain.com;

       location / {
           proxy_pass http://localhost:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```

## 📦 Build Commands

### Frontend
```bash
cd frontend
npm install
npm run build
npm run start
```

### Smart Contracts
```bash
# Ethereum
cd contracts/ethereum
npm install
npx hardhat compile
npx hardhat run scripts/deploy.js --network mainnet

# Solana
cd contracts/solana
anchor build
anchor deploy
```

## 🔐 Environment Variables

Create `.env.production` in `frontend/` directory:

```env
NEXT_PUBLIC_ETH_SWAP_ADDRESS=0x...
NEXT_PUBLIC_ETH_LP_ADDRESS=0x...
NEXT_PUBLIC_TOKEN_A_ADDRESS=0x...
NEXT_PUBLIC_TOKEN_B_ADDRESS=0x...
NEXT_PUBLIC_ETH_RPC_URL=https://mainnet.infura.io/v3/YOUR_KEY
NEXT_PUBLIC_SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
```

## ✅ Pre-Deployment Checklist

- [ ] All environment variables set
- [ ] Smart contracts deployed to mainnet
- [ ] Contract addresses updated in environment
- [ ] Frontend builds without errors
- [ ] All tests passing
- [ ] Security audit completed (recommended)
- [ ] Domain name configured
- [ ] SSL certificate installed
- [ ] Analytics configured (if needed)
- [ ] Error tracking set up (Sentry, etc.)

## 🐛 Troubleshooting

### Build Errors
- Check Node.js version (requires 18+)
- Clear `.next` folder and rebuild
- Check for missing environment variables

### Runtime Errors
- Verify all contract addresses are correct
- Check RPC endpoint is accessible
- Review browser console for errors

### Performance Issues
- Enable Next.js Image Optimization
- Use CDN for static assets
- Implement caching strategies

## 📊 Monitoring

After deployment, monitor:
- Transaction success rates
- Gas usage
- User activity
- Error rates
- API response times

## 🔄 Updates

To update the deployed application:
1. Pull latest changes
2. Run `npm run build`
3. Deploy new build
4. Clear CDN cache if applicable

