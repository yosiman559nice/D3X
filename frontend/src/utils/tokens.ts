import { loadDeploymentAddresses } from './loadDeployments';

export interface Token {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
}

// Load tokens from deployment config or environment
export function getAvailableTokens(): Token[] {
  const tokens: Token[] = [];
  
  // Load from multiple sources
  const deployments = loadDeploymentAddresses();
  
  const tokenA = deployments.tokenA;
  const tokenB = deployments.tokenB;
  
  if (tokenA && tokenA !== '0x0000000000000000000000000000000000000000') {
    tokens.push({
      address: tokenA,
      symbol: 'TKA',
      name: 'Token A',
      decimals: 18,
    });
  }
  
  if (tokenB && tokenB !== '0x0000000000000000000000000000000000000000') {
    tokens.push({
      address: tokenB,
      symbol: 'TKB',
      name: 'Token B',
      decimals: 18,
    });
  }
  
  // Add ETH as native token (always available)
  tokens.push({
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'ETH',
    name: 'Ethereum',
    decimals: 18,
  });
  
  return tokens;
}

export function getTokenByAddress(address: string): Token | null {
  return getAvailableTokens().find(t => t.address.toLowerCase() === address.toLowerCase()) || null;
}

