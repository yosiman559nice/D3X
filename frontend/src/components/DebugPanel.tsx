'use client';

import { useDebugStore } from '@/store/debugStore';
import { useState } from 'react';

export function DebugPanel() {
  const { logs, clearLogs, addLog } = useDebugStore();
  const [filter, setFilter] = useState<'ALL' | 'INFO' | 'ERROR' | 'SUCCESS'>('ALL');

  const filteredLogs = logs.filter(log => 
    filter === 'ALL' || log.level === filter
  );

  const exportLogs = () => {
    const logText = logs.map(log => 
      `[${log.timestamp}] [${log.level}] ${log.message}`
    ).join('\n');
    
    const blob = new Blob([logText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `d3x-debug-${Date.now()}.log`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">DEBUG CONSOLE</h2>
        <div className="flex gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as any)}
            className="pixel-select"
          >
            <option value="ALL">ALL</option>
            <option value="INFO">INFO</option>
            <option value="ERROR">ERROR</option>
            <option value="SUCCESS">SUCCESS</option>
          </select>
          <button onClick={clearLogs} className="pixel-button text-sm">
            CLEAR
          </button>
          <button onClick={exportLogs} className="pixel-button text-sm">
            EXPORT
          </button>
        </div>
      </div>

      <div className="pixel-card bg-black text-white font-mono text-sm">
        <div className="space-y-1 max-h-96 overflow-y-auto">
          {filteredLogs.length === 0 ? (
            <div className="text-gray-400">No logs to display</div>
          ) : (
            filteredLogs.map((log, index) => (
              <div key={index} className="border-b border-white border-opacity-10 pb-1">
                <span className={`font-bold ${
                  log.level === 'ERROR' ? 'text-red-400' :
                  log.level === 'SUCCESS' ? 'text-green-400' :
                  'text-blue-400'
                }`}>
                  [{log.level}]
                </span>
                <span className="ml-2">{log.message}</span>
                <div className="text-xs text-gray-500 mt-1">{log.timestamp}</div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="pixel-card">
        <div className="font-bold mb-2">SYSTEM INFO</div>
        <div className="text-sm space-y-1">
          <div>Total Logs: {logs.length}</div>
          <div>Filtered: {filteredLogs.length}</div>
          <div>User Agent: {typeof window !== 'undefined' ? window.navigator.userAgent.slice(0, 50) + '...' : 'N/A'}</div>
          <div>Timestamp: {new Date().toISOString()}</div>
        </div>
      </div>
    </div>
  );
}

