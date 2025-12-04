'use client';

import { useState, useEffect } from 'react';
import { useEthereumWallet } from '@/hooks/useEthereumWallet';
import { ethers } from 'ethers';
import { getAllTrades, Trade } from '@/utils/tradeHistory';
import dynamic from 'next/dynamic';

// Dynamically import recharts
const LineChart = dynamic(() => import('recharts').then(mod => mod.LineChart), { ssr: false });
const Line = dynamic(() => import('recharts').then(mod => mod.Line), { ssr: false });
const XAxis = dynamic(() => import('recharts').then(mod => mod.XAxis), { ssr: false });
const YAxis = dynamic(() => import('recharts').then(mod => mod.YAxis), { ssr: false });
const CartesianGrid = dynamic(() => import('recharts').then(mod => mod.CartesianGrid), { ssr: false });
const Tooltip = dynamic(() => import('recharts').then(mod => mod.Tooltip), { ssr: false });
const ResponsiveContainer = dynamic(() => import('recharts').then(mod => mod.ResponsiveContainer), { ssr: false });

const LP_ABI = [
  'function tokenA() view returns (address)',
  'function tokenB() view returns (address)',
  'function getReserves() view returns (uint256, uint256)',
  'function totalSupply() view returns (uint256)',
  'function lpFeeBps() view returns (uint256)',
  'function creator() view returns (address)',
  'function totalFeesCollected() view returns (uint256)',
  'function getAccumulatedFees(address) view returns (uint256)',
];

const ERC20_ABI = [
  'function symbol() view returns (string)',
  'function name() view returns (string)',
];

interface LPDetailViewProps {
  poolAddress: string;
  onClose: () => void;
}

export function LPDetailView({ poolAddress, onClose }: LPDetailViewProps) {
  const { signer, isConnected } = useEthereumWallet();
  const [poolData, setPoolData] = useState<any>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [chartData, setChartData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isConnected && signer) {
      const refreshData = async () => {
        await loadPoolData();
        // Wait a bit for poolData state to update
        setTimeout(() => {
          loadTrades();
        }, 500);
      };
      
      refreshData();
      
      // Auto-refresh every 10 seconds
      const interval = setInterval(() => {
        refreshData();
      }, 10000);
      
      return () => clearInterval(interval);
    }
  }, [poolAddress, isConnected, signer]);
  
  // Also refresh trades when poolData changes
  useEffect(() => {
    if (poolData) {
      loadTrades();
    }
  }, [poolData]);

  const loadPoolData = async () => {
    if (!signer) return;

    try {
      const lpContract = new ethers.Contract(poolAddress, LP_ABI, signer);
      const [tokenA, tokenB, reserves, totalSupply, lpFeeBps, creator, totalFees] = await Promise.all([
        lpContract.tokenA(),
        lpContract.tokenB(),
        lpContract.getReserves(),
        lpContract.totalSupply(),
        lpContract.lpFeeBps(),
        lpContract.creator(),
        lpContract.totalFeesCollected(),
      ]);

      // Get token symbols
      let tokenASymbol = 'TKA';
      let tokenBSymbol = 'TKB';
      try {
        if (tokenA !== '0x0000000000000000000000000000000000000000') {
          const tokenAContract = new ethers.Contract(tokenA, ERC20_ABI, signer);
          tokenASymbol = await tokenAContract.symbol();
        } else {
          tokenASymbol = 'ETH';
        }
      } catch (e) {
        tokenASymbol = 'TKA';
      }

      try {
        if (tokenB !== '0x0000000000000000000000000000000000000000') {
          const tokenBContract = new ethers.Contract(tokenB, ERC20_ABI, signer);
          tokenBSymbol = await tokenBContract.symbol();
        } else {
          tokenBSymbol = 'ETH';
        }
      } catch (e) {
        tokenBSymbol = 'TKB';
      }

      const [reserveA, reserveB] = reserves;
      const reserveAFormatted = ethers.formatEther(reserveA);
      const reserveBFormatted = ethers.formatEther(reserveB);
      const totalSupplyFormatted = ethers.formatEther(totalSupply);
      const tvl = (parseFloat(reserveAFormatted) + parseFloat(reserveBFormatted)).toFixed(2);
      const ratio = parseFloat(reserveAFormatted) > 0 
        ? (parseFloat(reserveBFormatted) / parseFloat(reserveAFormatted)).toFixed(4)
        : '0';

      // Get accumulated fees
      const feesA = await lpContract.getAccumulatedFees(tokenA);
      const feesB = await lpContract.getAccumulatedFees(tokenB);

      setPoolData({
        address: poolAddress,
        tokenA,
        tokenB,
        tokenASymbol,
        tokenBSymbol,
        reserveA: reserveAFormatted,
        reserveB: reserveBFormatted,
        totalSupply: totalSupplyFormatted,
        ratio,
        tvl,
        lpFeeBps: lpFeeBps.toString(),
        creator,
        totalFees: ethers.formatEther(totalFees),
        feesA: ethers.formatEther(feesA),
        feesB: ethers.formatEther(feesB),
      });
    } catch (error) {
      console.error('Error loading pool data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadTrades = async () => {
    if (!poolData || !poolAddress) return;
    
    try {
      const allTrades = await getAllTrades(100);
      // Filter trades for this pool's token pair
      const poolTrades = allTrades.filter(trade => 
        (trade.tokenIn.toLowerCase() === poolData.tokenA.toLowerCase() && 
         trade.tokenOut.toLowerCase() === poolData.tokenB.toLowerCase()) ||
        (trade.tokenIn.toLowerCase() === poolData.tokenB.toLowerCase() && 
         trade.tokenOut.toLowerCase() === poolData.tokenA.toLowerCase())
      );
      setTrades(poolTrades);

      // Prepare chart data
      const hourlyData: { [key: string]: { volume: number; count: number } } = {};
      poolTrades.forEach(trade => {
        const date = new Date(trade.timestamp);
        const hour = `${date.getHours()}:00`;
        const key = `${date.toDateString()} ${hour}`;
        
        if (!hourlyData[key]) {
          hourlyData[key] = { volume: 0, count: 0 };
        }
        
        hourlyData[key].volume += parseFloat(trade.amountIn);
        hourlyData[key].count += 1;
      });

      const data = Object.entries(hourlyData)
        .map(([time, data]) => ({
          time: time.split(' ')[1] || time,
          volume: data.volume,
          count: data.count,
        }))
        .sort((a, b) => a.time.localeCompare(b.time))
        .slice(-24);

      setChartData(data);
    } catch (error) {
      console.error('Error loading trades:', error);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
        <div className="bg-white text-black p-6 border-4 border-black">
          <div className="text-sm font-bold">Loading pool data...</div>
        </div>
      </div>
    );
  }

  if (!poolData) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 overflow-y-auto p-4">
      <div className="bg-white text-black border-4 border-black max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">
            {poolData.tokenASymbol} / {poolData.tokenBSymbol}
          </h2>
          <button
            onClick={onClose}
            className="pixel-button text-xs py-1 px-3"
          >
            CLOSE
          </button>
        </div>

        {/* Pool Stats */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-black text-white p-3 border-2 border-black">
            <div className="text-[10px] text-gray-400 mb-1">TVL</div>
            <div className="text-sm font-bold">${poolData.tvl}</div>
          </div>
          <div className="bg-black text-white p-3 border-2 border-black">
            <div className="text-[10px] text-gray-400 mb-1">LP Fee</div>
            <div className="text-sm font-bold">{(parseInt(poolData.lpFeeBps) / 100).toFixed(2)}%</div>
          </div>
          <div className="bg-black text-white p-3 border-2 border-black">
            <div className="text-[10px] text-gray-400 mb-1">Reserve {poolData.tokenASymbol}</div>
            <div className="text-sm font-bold">{parseFloat(poolData.reserveA).toFixed(4)}</div>
          </div>
          <div className="bg-black text-white p-3 border-2 border-black">
            <div className="text-[10px] text-gray-400 mb-1">Reserve {poolData.tokenBSymbol}</div>
            <div className="text-sm font-bold">{parseFloat(poolData.reserveB).toFixed(4)}</div>
          </div>
        </div>

        {/* Fee Info */}
        <div className="bg-black text-white p-3 border-2 border-black mb-4">
          <div className="text-xs font-bold mb-2">FEE INFORMATION</div>
          <div className="text-[10px] space-y-1">
            <div className="flex justify-between">
              <span className="text-gray-400">Total Fees Collected:</span>
              <span>{parseFloat(poolData.totalFees).toFixed(6)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Accumulated {poolData.tokenASymbol}:</span>
              <span>{parseFloat(poolData.feesA).toFixed(6)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Accumulated {poolData.tokenBSymbol}:</span>
              <span>{parseFloat(poolData.feesB).toFixed(6)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Creator:</span>
              <span className="text-[9px] break-all">{poolData.creator.slice(0, 10)}...{poolData.creator.slice(-8)}</span>
            </div>
          </div>
        </div>

        {/* Trading Chart */}
        {chartData.length > 0 && (
          <div className="bg-black text-white p-3 border-2 border-black mb-4">
            <h4 className="text-xs font-bold mb-2">TRADING VOLUME (24H)</h4>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                <XAxis 
                  dataKey="time" 
                  stroke="#fff"
                  style={{ fontSize: '10px' }}
                />
                <YAxis 
                  stroke="#fff"
                  style={{ fontSize: '10px' }}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#000', 
                    border: '2px solid #fff',
                    color: '#fff',
                    fontSize: '10px'
                  }}
                />
                <Line 
                  type="monotone" 
                  dataKey="volume" 
                  stroke="#fff" 
                  strokeWidth={2}
                  dot={{ fill: '#fff', r: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Recent Trades */}
        <div className="bg-black text-white border-2 border-black">
          <h4 className="text-xs font-bold p-2 border-b-2 border-gray-700">RECENT TRADES</h4>
          <div className="max-h-48 overflow-y-auto">
            {trades.length === 0 ? (
              <div className="p-4 text-center text-xs text-gray-400">No trades yet</div>
            ) : (
              <table className="w-full text-[10px]">
                <thead className="bg-gray-900 sticky top-0">
                  <tr>
                    <th className="p-2 text-left">Time</th>
                    <th className="p-2 text-left">From</th>
                    <th className="p-2 text-left">To</th>
                    <th className="p-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {trades.slice(0, 20).map((trade) => (
                    <tr key={trade.id} className="border-b border-gray-800">
                      <td className="p-2 text-gray-400">
                        {new Date(trade.timestamp).toLocaleTimeString()}
                      </td>
                      <td className="p-2">{trade.tokenInSymbol}</td>
                      <td className="p-2">{trade.tokenOutSymbol}</td>
                      <td className="p-2 text-right">{parseFloat(trade.amountIn).toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

