/**
 * RPC Helper utilities for better error handling
 */

export async function checkRPCConnection(rpcUrl: string): Promise<boolean> {
  try {
    const response = await fetch(rpcUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'eth_blockNumber',
        params: [],
        id: 1,
      }),
    });

    if (!response.ok) {
      return false;
    }

    const data = await response.json();
    return data && data.result !== undefined;
  } catch (error) {
    console.error('RPC connection check failed:', error);
    return false;
  }
}

export function handleRPCError(error: any): string {
  if (error?.code === -32700) {
    return 'JSON-RPC parse error: The RPC endpoint may not be ready. Please wait a moment and try again.';
  }
  if (error?.code === -32603) {
    return 'Internal JSON-RPC error: The blockchain node may be experiencing issues.';
  }
  if (error?.code === 'NETWORK_ERROR') {
    return 'Network error: Cannot connect to the blockchain. Make sure Hardhat node is running.';
  }
  if (error?.message?.includes('fetch')) {
    return 'Connection error: Cannot reach the RPC endpoint. Check if the node is running on the correct port.';
  }
  return error?.message || 'Unknown RPC error occurred';
}

