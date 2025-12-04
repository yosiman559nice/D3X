'use client';

import { useState, useEffect } from 'react';
import { useChainStore } from '@/store/chainStore';
import { useEthereumWallet } from '@/hooks/useEthereumWallet';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { useDebugStore } from '@/store/debugStore';
import { NetworkHelper } from './NetworkHelper';

export function Header() {
  const { chain } = useChainStore();
  const { connect: connectEth, disconnect: disconnectEth, address: ethAddress, isConnected: ethConnected } = useEthereumWallet();
  const { publicKey: solAddress, disconnect: disconnectSol, connected: solConnected } = useWallet();
  const { addLog } = useDebugStore();
  const [error, setError] = useState<string | null>(null);
  const [hasMetaMask, setHasMetaMask] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setHasMetaMask(!!window.ethereum);
    }
  }, []);


  return (
    <header className="border-b-4 border-black bg-white text-black">
      <div className="container mx-auto px-4 py-4 flex items-center justify-end flex-wrap gap-4">
        <div className="flex items-center gap-4">
          {chain === 'ethereum' ? (
            <>
              {ethConnected ? (
                <div className="flex items-center gap-4">
                  <div className="pixel-card text-sm">
                    {ethAddress?.slice(0, 6)}...{ethAddress?.slice(-4)}
                  </div>
                  <button onClick={disconnectEth} className="pixel-button text-sm">
                    DISCONNECT
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 flex-wrap">
                  {!hasMetaMask ? (
                    <div className="pixel-card bg-black text-white text-xs">
                      <div className="font-bold mb-1">MetaMask Not Found</div>
                      <div>Install MetaMask extension to connect</div>
                      <a 
                        href="https://metamask.io" 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="underline text-blue-400"
                      >
                        Get MetaMask
                      </a>
                    </div>
                  ) : (
                    <>
                      <NetworkHelper />
                      <button 
                        onClick={async () => {
                          setError(null);
                          try {
                            await connectEth();
                            addLog('SUCCESS', 'Wallet connected successfully');
                          } catch (err: any) {
                            const errorMsg = err?.message || 'Failed to connect wallet';
                            setError(errorMsg);
                            addLog('ERROR', `Wallet connection failed: ${errorMsg}`);
                            
                            // Only show alert for critical errors, not for user rejections
                            if (!errorMsg.includes('rejected') && !errorMsg.includes('Connection rejected')) {
                              alert(`Connection Error:\n\n${errorMsg}\n\nTips:\n- Make sure Hardhat node is running\n- Switch to Hardhat Local network (Chain ID: 1337)\n- Make sure MetaMask is unlocked`);
                            }
                          }
                        }} 
                        className="pixel-button text-sm"
                      >
                        CONNECT WALLET
                      </button>
                      {error && (
                        <div className="pixel-card bg-black text-white text-xs max-w-xs">
                          <div className="font-bold">Error:</div>
                          <div className="text-[10px]">{error}</div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="wallet-adapter-button-trigger">
              <WalletMultiButton />
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

