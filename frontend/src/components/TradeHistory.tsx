'use client';

import { useState, useEffect } from 'react';
import { getAllTrades, Trade } from '@/utils/tradeHistory';
import { getTokenByAddress, getAvailableTokens } from '@/utils/tokens';

export function TradeHistory() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTrades();
    // Refresh every 5 seconds
    const interval = setInterval(loadTrades, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadTrades = async () => {
    try {
      const allTrades = await getAllTrades(50);
      setTrades(allTrades);
    } catch (error) {
      console.error('Error loading trades:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatAddress = (address: string) => {
    if (!address) return 'N/A';
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const getTokenSymbol = (address: string, fallback: string) => {
    if (!address || address === '0x0000000000000000000000000000000000000000') {
      return 'ETH';
    }
    const token = getTokenByAddress(address);
    return token?.symbol || fallback || 'TKN';
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (seconds < 60) return `${seconds}s ago`;
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return date.toLocaleDateString();
  };

  if (loading && trades.length === 0) {
    return (
      <div className="mt-4">
        <h3 className="text-sm font-bold mb-2">TRADE HISTORY</h3>
        <div className="bg-black text-white p-4 border-2 border-black text-xs">
          Loading trades...
        </div>
      </div>
    );
  }

  if (trades.length === 0) {
    return (
      <div className="mt-4">
        <h3 className="text-sm font-bold mb-2">TRADE HISTORY</h3>
        <div className="bg-black text-white p-4 border-2 border-black text-xs text-center">
          No trades yet. Be the first to swap!
        </div>
      </div>
    );
  }

  return (
    <div className="mt-6 border-t-2 border-black pt-4">
      <h3 className="text-sm font-bold mb-2">TRADE HISTORY</h3>
      <div className="bg-black text-white border-2 border-black max-h-80 overflow-y-auto pixel-scroll">
        <table className="w-full text-[10px]">
          <thead className="bg-gray-900 sticky top-0 z-10">
            <tr>
              <th className="p-2 text-left border-b-2 border-gray-700">Time</th>
              <th className="p-2 text-left border-b-2 border-gray-700">From</th>
              <th className="p-2 text-left border-b-2 border-gray-700">To</th>
              <th className="p-2 text-right border-b-2 border-gray-700">Amount In</th>
              <th className="p-2 text-right border-b-2 border-gray-700">Amount Out</th>
              <th className="p-2 text-left border-b-2 border-gray-700">TX</th>
            </tr>
          </thead>
          <tbody>
            {trades.map((trade) => (
              <tr key={trade.id} className="border-b border-gray-800 hover:bg-gray-900 transition-colors">
                <td className="p-2 text-gray-400">{formatTime(trade.timestamp)}</td>
                <td className="p-2">
                  <div className="font-bold">{getTokenSymbol(trade.tokenIn, trade.tokenInSymbol)}</div>
                  <div className="text-[9px] text-gray-500">{formatAddress(trade.tokenIn)}</div>
                </td>
                <td className="p-2">
                  <div className="font-bold">{getTokenSymbol(trade.tokenOut, trade.tokenOutSymbol)}</div>
                  <div className="text-[9px] text-gray-500">{formatAddress(trade.tokenOut)}</div>
                </td>
                <td className="p-2 text-right">
                  <div className="font-bold">{parseFloat(trade.amountIn).toFixed(4)}</div>
                </td>
                <td className="p-2 text-right">
                  <div className="font-bold text-green-400">{parseFloat(trade.amountOut).toFixed(4)}</div>
                </td>
                <td className="p-2">
                  <div className="text-blue-400 text-[9px] break-all">
                    {formatAddress(trade.txHash)}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {trades.length > 0 && (
        <div className="text-[9px] text-gray-500 mt-2 text-center">
          Showing {trades.length} most recent trades
        </div>
      )}
    </div>
  );
}

