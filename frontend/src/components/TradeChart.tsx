'use client';

import { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { getAllTrades, Trade } from '@/utils/tradeHistory';

interface ChartData {
  time: string;
  volume: number;
  count: number;
}

export function TradeChart() {
  const [chartData, setChartData] = useState<ChartData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadChartData();
    const interval = setInterval(loadChartData, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const loadChartData = async () => {
    try {
      const trades = await getAllTrades(100);
      
      // Group trades by hour
      const hourlyData: { [key: string]: { volume: number; count: number } } = {};
      
      trades.forEach(trade => {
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
          time: time.split(' ')[1] || time, // Just show hour
          volume: data.volume,
          count: data.count,
        }))
        .sort((a, b) => a.time.localeCompare(b.time))
        .slice(-24); // Last 24 hours

      setChartData(data);
    } catch (error) {
      console.error('Error loading chart data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-black text-white p-4 border-2 border-black text-xs text-center">
        Loading chart data...
      </div>
    );
  }

  if (chartData.length === 0) {
    return (
      <div className="bg-black text-white p-4 border-2 border-black text-xs text-center">
        No trade data available yet
      </div>
    );
  }

  return (
    <div className="bg-black text-white border-2 border-black p-3">
      <h4 className="text-xs font-bold mb-2">TRADE VOLUME (24H)</h4>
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
      <div className="text-[9px] text-gray-400 mt-2 text-center">
        Total trades: {chartData.reduce((sum, d) => sum + d.count, 0)}
      </div>
    </div>
  );
}

