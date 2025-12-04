'use client';

export function NetworkHelper() {
  const addNetwork = async () => {
    if (typeof window === 'undefined' || !window.ethereum) {
      alert('MetaMask is not installed');
      return;
    }

    try {
      await window.ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [{
          chainId: '0x539', // 1337 in hex
          chainName: 'Hardhat Local',
          nativeCurrency: {
            name: 'ETH',
            symbol: 'ETH',
            decimals: 18,
          },
          rpcUrls: ['http://localhost:8545'],
          blockExplorerUrls: null,
        }],
      });
      alert('Network added! Now switch to it in MetaMask.');
    } catch (error: any) {
      if (error.code === 4001) {
        alert('Network addition was rejected.');
      } else {
        alert(`Error: ${error.message}`);
      }
    }
  };

  return (
    <div className="pixel-card bg-black text-white text-xs p-3 mb-2">
      <div className="font-bold mb-1">NETWORK SETUP</div>
      <div className="mb-2">Make sure MetaMask is on Hardhat Local network</div>
      <button onClick={addNetwork} className="pixel-button text-xs py-1 px-2">
        ADD NETWORK
      </button>
    </div>
  );
}

declare global {
  interface Window {
    ethereum?: any;
  }
}

