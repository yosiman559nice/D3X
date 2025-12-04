'use client';

import { useState, useEffect } from 'react';
import { useEthereumWallet } from '@/hooks/useEthereumWallet';
import { ethers } from 'ethers';
import { useDebugStore } from '@/store/debugStore';
import { getTokenByAddress } from '@/utils/tokens';
import { getAllLPPools } from '@/utils/lpFactory';
import { LPDetailView } from './LPDetailView';

const LP_ABI = [
  'function tokenA() view returns (address)',
  'function tokenB() view returns (address)',
  'function getReserves() view returns (uint256, uint256)',
  'function totalSupply() view returns (uint256)',
  'function lpFeeBps() view returns (uint256)',
  'function creator() view returns (address)',
];

const ERC20_ABI = [
  'function symbol() view returns (string)',
  'function name() view returns (string)',
];

interface LPPool {
  address: string;
  tokenA: string;
  tokenB: string;
  tokenASymbol: string;
  tokenBSymbol: string;
  reserveA: string;
  reserveB: string;
  totalSupply: string;
  ratio: string;
  tvl: string;
  lpFee: string;
  creator: string;
}

export function LPListView() {
  const { signer, isConnected } = useEthereumWallet();
  const { addLog } = useDebugStore();
  const [pools, setPools] = useState<LPPool[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedPool, setSelectedPool] = useState<string | null>(null);

  useEffect(() => {
    if (isConnected && signer) {
      loadPools();
      const interval = setInterval(loadPools, 15000);
      return () => clearInterval(interval);
    }
  }, [isConnected, signer]);

  const loadPools = async () => {
    if (!signer) return;

    setLoading(true);
    try {
      const savedPools = await getAllLPPools();
      const defaultLpAddress = process.env.NEXT_PUBLIC_ETH_LP_ADDRESS || '';
      const allPools: LPPool[] = [];
      
      if (defaultLpAddress && defaultLpAddress !== '0x0000000000000000000000000000000000000000') {
        try {
          const lpContract = new ethers.Contract(defaultLpAddress, LP_ABI, signer);
          
          // Try to get token addresses first (these should always work if contract exists)
          let tokenAAddr = '0x0000000000000000000000000000000000000000';
          let tokenBAddr = '0x0000000000000000000000000000000000000000';
          let reserveA = 0n;
          let reserveB = 0n;
          let totalSupply = 0n;
          let lpFeeBps = 0n;
          let creator = '0x0000000000000000000000000000000000000000';
          
          try {
            [tokenAAddr, tokenBAddr] = await Promise.all([
              lpContract.tokenA(),
              lpContract.tokenB(),
            ]);
          } catch (e) {
            console.error('Error getting token addresses:', e);
          }
          
          // Try to get reserves and other data (might fail if contract not initialized)
          try {
            [reserveA, reserveB] = await lpContract.getReserves();
          } catch (e) {
            console.log('Reserves not available (pool might be empty):', e);
            reserveA = 0n;
            reserveB = 0n;
          }
          
          try {
            totalSupply = await lpContract.totalSupply();
          } catch (e) {
            totalSupply = 0n;
          }
          
          try {
            lpFeeBps = await lpContract.lpFeeBps();
          } catch (e) {
            lpFeeBps = 0n;
          }
          
          try {
            creator = await lpContract.creator();
          } catch (e) {
            creator = '0x0000000000000000000000000000000000000000';
          }
          
          // Show pool even if it has 0 liquidity (so users can add liquidity)
          let tokenASymbol = 'TKA';
          let tokenBSymbol = 'TKB';
          
          try {
            if (tokenAAddr !== '0x0000000000000000000000000000000000000000') {
              const tokenAContract = new ethers.Contract(tokenAAddr, ERC20_ABI, signer);
              tokenASymbol = await tokenAContract.symbol();
            } else {
              tokenASymbol = 'ETH';
            }
          } catch (e) {
            const token = getTokenByAddress(tokenAAddr);
            tokenASymbol = token?.symbol || 'TKA';
          }

          try {
            if (tokenBAddr !== '0x0000000000000000000000000000000000000000') {
              const tokenBContract = new ethers.Contract(tokenBAddr, ERC20_ABI, signer);
              tokenBSymbol = await tokenBContract.symbol();
            } else {
              tokenBSymbol = 'ETH';
            }
          } catch (e) {
            const token = getTokenByAddress(tokenBAddr);
            tokenBSymbol = token?.symbol || 'TKB';
          }

          const reserveAFormatted = ethers.formatEther(reserveA);
          const reserveBFormatted = ethers.formatEther(reserveB);
          const totalSupplyFormatted = ethers.formatEther(totalSupply);
          const tvl = (parseFloat(reserveAFormatted) + parseFloat(reserveBFormatted)).toFixed(2);
          const ratio = parseFloat(reserveAFormatted) > 0 
            ? (parseFloat(reserveBFormatted) / parseFloat(reserveAFormatted)).toFixed(4)
            : '0';

          allPools.push({
            address: defaultLpAddress,
            tokenA: tokenAAddr,
            tokenB: tokenBAddr,
            tokenASymbol,
            tokenBSymbol,
            reserveA: reserveAFormatted,
            reserveB: reserveBFormatted,
            totalSupply: totalSupplyFormatted,
            ratio,
            tvl,
            lpFee: (parseInt(lpFeeBps.toString()) / 100).toFixed(2),
            creator,
          });
        } catch (error) {
          console.error('Error loading default LP:', error);
          // Still try to add pool with minimal data if contract exists
          addLog('INFO', `Could not fully load LP pool ${defaultLpAddress}, but it may exist`);
        }
      }
      
      for (const savedPool of savedPools) {
        try {
          const exists = allPools.find(p => p.address.toLowerCase() === savedPool.address.toLowerCase());
          if (exists) continue;
          
          const lpContract = new ethers.Contract(savedPool.address, LP_ABI, signer);
          const [reserves, totalSupply, lpFeeBps, creator] = await Promise.all([
            lpContract.getReserves(),
            lpContract.totalSupply(),
            lpContract.lpFeeBps(),
            lpContract.creator(),
          ]);
          
          const [reserveA, reserveB] = reserves;
          
          // Show pool even if it has 0 liquidity
          const reserveAFormatted = ethers.formatEther(reserveA);
          const reserveBFormatted = ethers.formatEther(reserveB);
          const totalSupplyFormatted = ethers.formatEther(totalSupply);
          const tvl = (parseFloat(reserveAFormatted) + parseFloat(reserveBFormatted)).toFixed(2);
          const ratio = parseFloat(reserveAFormatted) > 0 
            ? (parseFloat(reserveBFormatted) / parseFloat(reserveAFormatted)).toFixed(4)
            : '0';
          
          allPools.push({
            address: savedPool.address,
            tokenA: savedPool.tokenA,
            tokenB: savedPool.tokenB,
            tokenASymbol: savedPool.tokenASymbol,
            tokenBSymbol: savedPool.tokenBSymbol,
            reserveA: reserveAFormatted,
            reserveB: reserveBFormatted,
            totalSupply: totalSupplyFormatted,
            ratio,
            tvl,
            lpFee: (parseInt(lpFeeBps.toString()) / 100).toFixed(2),
            creator,
          });
        } catch (error) {
          console.error(`Error loading pool ${savedPool.address}:`, error);
        }
      }

      setPools(allPools);
    } catch (error: any) {
      console.error('Error loading pools:', error);
      addLog('ERROR', `Failed to load LP pools: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  if (!isConnected) {
    return (
      <div className="bg-black text-white p-8 border-2 border-black text-center">
        <div className="text-sm mb-2">Connect wallet to view liquidity pools</div>
      </div>
    );
  }

  if (loading && pools.length === 0) {
    return (
      <div className="bg-black text-white p-8 border-2 border-black text-center">
        <div className="text-sm pixel-blink">Loading pools...</div>
      </div>
    );
  }

  // Show message if no pools, but still try to show default LP even if empty
  if (pools.length === 0 && !loading) {
    const defaultLpAddress = process.env.NEXT_PUBLIC_ETH_LP_ADDRESS || '';
    if (defaultLpAddress && defaultLpAddress !== '0x0000000000000000000000000000000000000000') {
      // Try to load default LP one more time
      loadPools();
      return (
        <div className="bg-black text-white p-8 border-2 border-black text-center">
          <div className="text-sm mb-4 pixel-blink">Loading pools...</div>
        </div>
      );
    }
    return (
      <div className="bg-black text-white p-8 border-2 border-black text-center">
        <div className="text-sm mb-4">No liquidity pools found</div>
        <div className="text-xs text-gray-400">Create the first pool to get started!</div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {pools.map((pool) => (
          <div
            key={pool.address}
            onClick={() => setSelectedPool(pool.address)}
            className="bg-black text-white border-2 border-black p-4 cursor-pointer hover:bg-gray-900 transition-all hover:border-white pixel-pulse"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="text-lg font-bold">
                {pool.tokenASymbol} / {pool.tokenBSymbol}
              </div>
              <div className="text-xs text-gray-400">
                TVL: ${pool.tvl}
              </div>
            </div>
            
            <div className="grid grid-cols-4 gap-3 text-[10px]">
              <div>
                <div className="text-gray-400 mb-0.5">Reserve {pool.tokenASymbol}</div>
                <div className="font-bold">{parseFloat(pool.reserveA).toFixed(2)}</div>
              </div>
              <div>
                <div className="text-gray-400 mb-0.5">Reserve {pool.tokenBSymbol}</div>
                <div className="font-bold">{parseFloat(pool.reserveB).toFixed(2)}</div>
              </div>
              <div>
                <div className="text-gray-400 mb-0.5">LP Fee</div>
                <div className="font-bold">{pool.lpFee}%</div>
              </div>
              <div>
                <div className="text-gray-400 mb-0.5">Total Supply</div>
                <div className="font-bold">{parseFloat(pool.totalSupply).toFixed(2)}</div>
              </div>
            </div>
            
            <div className="mt-2 text-[9px] text-gray-500">
              {pool.address.slice(0, 10)}...{pool.address.slice(-8)}
            </div>
          </div>
        ))}
      </div>

      {selectedPool && (
        <LPDetailView
          poolAddress={selectedPool}
          onClose={() => setSelectedPool(null)}
        />
      )}
    </>
  );
}

