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
}

export function LPPoolsList() {
  const { signer, isConnected } = useEthereumWallet();
  const { addLog } = useDebugStore();
  const [pools, setPools] = useState<LPPool[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedPool, setSelectedPool] = useState<string | null>(null);

  useEffect(() => {
    if (isConnected && signer) {
      loadPools();
      // Refresh every 10 seconds
      const interval = setInterval(loadPools, 10000);
      return () => clearInterval(interval);
    }
  }, [isConnected, signer]);

  const loadPools = async () => {
    if (!signer) return;

    setLoading(true);
    try {
      // Load pools from factory (IndexedDB)
      const savedPools = await getAllLPPools();
      
      // Also check the default LP contract
      const defaultLpAddress = process.env.NEXT_PUBLIC_ETH_LP_ADDRESS || '';
      const allPools: LPPool[] = [];
      
      // Load default LP if exists
      if (defaultLpAddress && defaultLpAddress !== '0x0000000000000000000000000000000000000000') {
        try {
          const lpContract = new ethers.Contract(defaultLpAddress, LP_ABI, signer);
          const tokenAAddr = await lpContract.tokenA();
          const tokenBAddr = await lpContract.tokenB();
          const [reserveA, reserveB] = await lpContract.getReserves();
          const totalSupply = await lpContract.totalSupply();
          
          // Only add if it has liquidity
          if (reserveA > 0n || reserveB > 0n) {
            // Get token symbols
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
            
            // Calculate TVL (simplified - assumes 1:1 price)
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
            });
          }
        } catch (error) {
          console.error('Error loading default LP:', error);
        }
      }
      
      // Load saved pools from factory
      for (const savedPool of savedPools) {
        try {
          // Check if pool already loaded
          const exists = allPools.find(p => p.address.toLowerCase() === savedPool.address.toLowerCase());
          if (exists) continue;
          
          // Try to load pool data
          const lpContract = new ethers.Contract(savedPool.address, LP_ABI, signer);
          const [reserveA, reserveB] = await lpContract.getReserves();
          
          if (reserveA > 0n || reserveB > 0n) {
            const totalSupply = await lpContract.totalSupply();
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
            });
          }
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
      <div className="mt-4">
        <h3 className="text-sm font-bold mb-2">LIQUIDITY POOLS</h3>
        <div className="bg-black text-white p-4 border-2 border-black text-xs text-center">
          Connect wallet to view pools
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mt-4">
        <h3 className="text-sm font-bold mb-2">LIQUIDITY POOLS</h3>
        <div className="bg-black text-white p-4 border-2 border-black text-xs text-center">
          Loading pools...
        </div>
      </div>
    );
  }

  if (pools.length === 0) {
    return (
      <div className="mt-4">
        <h3 className="text-sm font-bold mb-2">LIQUIDITY POOLS</h3>
        <div className="bg-black text-white p-4 border-2 border-black text-xs text-center">
          No liquidity pools found
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <h3 className="text-sm font-bold mb-2">LIQUIDITY POOLS</h3>
      <div className="space-y-2">
        {pools.map((pool) => (
          <div 
            key={pool.address} 
            className="bg-black text-white border-2 border-black p-3 cursor-pointer hover:bg-gray-900 transition-colors pixel-pulse"
            onClick={() => setSelectedPool(pool.address)}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="text-xs font-bold">
                {pool.tokenASymbol} / {pool.tokenBSymbol}
              </div>
              <div className="text-[10px] text-gray-400">
                TVL: ${pool.tvl}
              </div>
            </div>
            <div className="text-[10px] space-y-1">
              <div className="flex justify-between">
                <span className="text-gray-400">Reserve {pool.tokenASymbol}:</span>
                <span>{parseFloat(pool.reserveA).toFixed(4)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Reserve {pool.tokenBSymbol}:</span>
                <span>{parseFloat(pool.reserveB).toFixed(4)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Ratio ({pool.tokenBSymbol}/{pool.tokenASymbol}):</span>
                <span>{pool.ratio}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Total LP Supply:</span>
                <span>{parseFloat(pool.totalSupply).toFixed(4)}</span>
              </div>
            </div>
            <div className="text-[9px] text-gray-500 mt-2 break-all">
              LP: {pool.address.slice(0, 10)}...{pool.address.slice(-8)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

