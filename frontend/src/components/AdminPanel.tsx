'use client';

import { useState, useEffect } from 'react';
import { useChainStore } from '@/store/chainStore';
import { useEthereumWallet } from '@/hooks/useEthereumWallet';
import { useWallet } from '@solana/wallet-adapter-react';
import { ethers } from 'ethers';
import { useDebugStore } from '@/store/debugStore';

const ADMIN_ABI = [
  'function getStats() view returns (uint256, uint256)',
  'function getReserves(address token) view returns (uint256)',
  'function totalSwaps() view returns (uint256)',
  'function totalVolume() view returns (uint256)',
];

export function AdminPanel() {
  const { chain } = useChainStore();
  const { signer, isConnected: ethConnected, address: ethAddress } = useEthereumWallet();
  const { publicKey: solAddress } = useWallet();
  const { logs } = useDebugStore();

  const [stats, setStats] = useState<any>(null);
  const [reserves, setReserves] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [refreshInterval, setRefreshInterval] = useState<NodeJS.Timeout | null>(null);

  const isConnected = chain === 'ethereum' ? ethConnected : solAddress !== null;
  const isAdmin = true; // In production, check admin status from contract

  useEffect(() => {
    if (isConnected && isAdmin) {
      fetchStats();
      const interval = setInterval(fetchStats, 10000); // Refresh every 10s
      setRefreshInterval(interval);
    }

    return () => {
      if (refreshInterval) {
        clearInterval(refreshInterval);
      }
    };
  }, [chain, isConnected, isAdmin]);

  const fetchStats = async () => {
    if (!isConnected) return;

    setLoading(true);
    try {
      if (chain === 'ethereum' && signer) {
        const swapAddress = process.env.NEXT_PUBLIC_ETH_SWAP_ADDRESS || '';
        const swapContract = new ethers.Contract(swapAddress, ADMIN_ABI, signer);

        const [swaps, volume] = await swapContract.getStats();
        setStats({
          totalSwaps: swaps.toString(),
          totalVolume: ethers.formatEther(volume),
        });
      } else if (chain === 'solana') {
        // Solana stats
        setStats({
          totalSwaps: 'N/A',
          totalVolume: 'N/A',
        });
      }
    } catch (error: any) {
      console.error('Error fetching stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEmergencyPause = async () => {
    if (!confirm('Are you sure you want to pause the contract?')) return;
    // Implement pause functionality
    alert('Pause functionality to be implemented');
  };

  const handleWithdrawFees = async () => {
    if (!confirm('Withdraw collected fees?')) return;
    // Implement fee withdrawal
    alert('Fee withdrawal to be implemented');
  };

  if (!isAdmin) {
    return (
      <div className="pixel-card bg-black text-white">
        <div className="font-bold text-xl">ACCESS DENIED</div>
        <div className="mt-2">You are not authorized to access the admin panel.</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold mb-4">ADMIN PANEL</h2>

      {/* Stats Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="pixel-card bg-black text-white">
          <div className="text-sm font-bold mb-2">TOTAL SWAPS</div>
          <div className="text-3xl font-bold">{stats?.totalSwaps || '0'}</div>
        </div>

        <div className="pixel-card bg-black text-white">
          <div className="text-sm font-bold mb-2">TOTAL VOLUME</div>
          <div className="text-3xl font-bold">{stats?.totalVolume || '0'}</div>
        </div>
      </div>

      {/* Admin Actions */}
      <div className="space-y-4">
        <h3 className="text-xl font-bold">ADMIN ACTIONS</h3>

        <div className="flex gap-4 flex-wrap">
          <button
            onClick={fetchStats}
            disabled={loading}
            className="pixel-button"
          >
            {loading ? 'REFRESHING...' : 'REFRESH STATS'}
          </button>

          <button
            onClick={handleEmergencyPause}
            className="pixel-button bg-black text-white"
          >
            EMERGENCY PAUSE
          </button>

          <button
            onClick={handleWithdrawFees}
            className="pixel-button bg-black text-white"
          >
            WITHDRAW FEES
          </button>
        </div>
      </div>

      {/* Recent Activity Logs */}
      <div className="pixel-card bg-black text-white">
        <h3 className="text-xl font-bold mb-4">RECENT ACTIVITY</h3>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {logs.slice(-20).map((log, index) => (
            <div key={index} className="text-sm border-b border-white border-opacity-20 pb-2">
              <span className="font-bold">[{log.level}]</span> {log.message}
              <div className="text-xs text-gray-400">{log.timestamp}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Connection Status */}
      <div className="pixel-card">
        <div className="font-bold mb-2">CONNECTION STATUS</div>
        <div className="text-sm">
          Chain: {chain.toUpperCase()}<br />
          Address: {chain === 'ethereum' ? ethAddress?.slice(0, 10) + '...' : solAddress?.toString().slice(0, 10) + '...'}
        </div>
      </div>
    </div>
  );
}

