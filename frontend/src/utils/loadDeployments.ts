// Utility to load deployment addresses dynamically
// This helps when deployments.json hasn't been updated yet

export interface DeploymentInfo {
  tokenA?: string;
  tokenB?: string;
  swap?: string;
  lp?: string;
}

export function loadDeploymentAddresses(): DeploymentInfo {
  const info: DeploymentInfo = {};
  
  // Try to load from deployments.json
  try {
    const deployments = require('@/config/deployments.json');
    if (deployments.tokenA && deployments.tokenA !== '0x0000000000000000000000000000000000000000') {
      info.tokenA = deployments.tokenA;
    }
    if (deployments.tokenB && deployments.tokenB !== '0x0000000000000000000000000000000000000000') {
      info.tokenB = deployments.tokenB;
    }
    if (deployments.swap && deployments.swap !== '0x0000000000000000000000000000000000000000') {
      info.swap = deployments.swap;
    }
    if (deployments.lp && deployments.lp !== '0x0000000000000000000000000000000000000000') {
      info.lp = deployments.lp;
    }
  } catch (e) {
    console.log('Could not load deployments.json');
  }
  
  // Fallback to environment variables
  if (typeof window !== 'undefined') {
    if (!info.tokenA) info.tokenA = process.env.NEXT_PUBLIC_TOKEN_A_ADDRESS;
    if (!info.tokenB) info.tokenB = process.env.NEXT_PUBLIC_TOKEN_B_ADDRESS;
    if (!info.swap) info.swap = process.env.NEXT_PUBLIC_ETH_SWAP_ADDRESS;
    if (!info.lp) info.lp = process.env.NEXT_PUBLIC_ETH_LP_ADDRESS;
  }
  
  return info;
}

