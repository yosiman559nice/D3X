'use client';

import { useState, useEffect } from 'react';
import { Header } from '@/components/Header';
import { SwapPanel } from '@/components/SwapPanel';
import { LPPanel } from '@/components/LPPanel';
import { AdminPanel } from '@/components/AdminPanel';
import { DebugPanel } from '@/components/DebugPanel';
import { SideMenu } from '@/components/SideMenu';
import { TradeHistorySection } from '@/components/TradeHistorySection';
import { Loader } from '@/components/Loader';
import { useChainStore } from '@/store/chainStore';
import { useEthereumWallet } from '@/hooks/useEthereumWallet';
import { useWallet } from '@solana/wallet-adapter-react';
import { ethers } from 'ethers';

export default function Home() {
  const [activeTab, setActiveTab] = useState<'swap' | 'lp' | 'admin' | 'debug'>('swap');
  const [isLoading, setIsLoading] = useState(true);
  const { chain } = useChainStore();
  const { isConnected: ethConnected, checkConnection: checkEthConnection } = useEthereumWallet();
  const { connected: solConnected } = useWallet();
  
  const isWalletConnected = chain === 'ethereum' ? ethConnected : solConnected;

  // Initial load: show loader for 2.5 seconds and poll wallet status
  useEffect(() => {
    let pollInterval: NodeJS.Timeout;
    let loadTimeout: NodeJS.Timeout;
    let mounted = true;
    
    const pollWalletStatus = async () => {
      if (!mounted) return;
      
      if (chain === 'ethereum') {
        // Try to check connection
        if (typeof window !== 'undefined' && window.ethereum) {
          try {
            const provider = new ethers.BrowserProvider(window.ethereum);
            const accounts = await provider.listAccounts();
            if (accounts.length > 0 && !ethConnected) {
              // Wallet is connected but state not updated yet
              // Trigger checkConnection to update state
              if (checkEthConnection) {
                checkEthConnection();
              }
            }
          } catch (error) {
            // Silently fail - wallet might not be ready yet
          }
        }
      }
      // For Solana, the useWallet hook handles it automatically
    };

    // Poll wallet status every 200ms during the 2.5 second load
    pollInterval = setInterval(pollWalletStatus, 200);

    // Hide loader after 2.5 seconds
    loadTimeout = setTimeout(() => {
      if (mounted) {
        setIsLoading(false);
      }
      clearInterval(pollInterval);
    }, 2500);

    return () => {
      mounted = false;
      clearInterval(pollInterval);
      clearTimeout(loadTimeout);
    };
  }, []); // Empty dependency array - only run once on mount

  // Show loader during initial 2.5 second load
  if (isLoading) {
    return <Loader />;
  }

  return (
    <main className="min-h-screen bg-black text-white relative">
      <Header />
      <SideMenu activeTab={activeTab} onTabChange={setActiveTab} />
      
      {/* Wallet Connection Overlay - only show after loader if still not connected */}
      {!isWalletConnected && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-white text-black border-4 border-black p-8 max-w-md text-center">
            <div className="text-2xl font-bold mb-4">WALLET NOT CONNECTED</div>
            <div className="text-sm mb-6">
              Please connect your wallet to use D3X or refresh the page.
            </div>
            <button
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.location.reload();
                }
              }}
              className="pixel-button px-6 py-3"
            >
              REFRESH PAGE
            </button>
          </div>
        </div>
      )}

      {/* Blur overlay when wallet not connected */}
      <div className={`transition-all duration-300 ${!isWalletConnected ? 'blur-sm pointer-events-none' : ''}`}>
        <div className="flex justify-center">
          <div className="w-full max-w-4xl px-8 py-8">
            {/* Tab Content - No scrollable container, scroll through background */}
            <div>
              {activeTab === 'swap' && (
                <>
                  <SwapPanel />
                  <TradeHistorySection />
                </>
              )}
              {activeTab === 'lp' && <LPPanel />}
              {activeTab === 'admin' && <AdminPanel />}
              {activeTab === 'debug' && <DebugPanel />}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

