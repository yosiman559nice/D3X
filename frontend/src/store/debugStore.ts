'use client';

import { create } from 'zustand';

interface LogEntry {
  level: 'INFO' | 'ERROR' | 'SUCCESS';
  message: string;
  timestamp: string;
}

interface DebugState {
  logs: LogEntry[];
  addLog: (level: 'INFO' | 'ERROR' | 'SUCCESS', message: string) => void;
  clearLogs: () => void;
}

export const useDebugStore = create<DebugState>((set) => ({
  logs: [],
  addLog: (level, message) => {
    const log: LogEntry = {
      level,
      message,
      timestamp: new Date().toISOString(),
    };
    set((state) => ({
      logs: [...state.logs, log].slice(-1000), // Keep last 1000 logs
    }));
    // Also log to console
    console[level === 'ERROR' ? 'error' : level === 'SUCCESS' ? 'log' : 'info'](
      `[D3X] [${level}] ${message}`
    );
  },
  clearLogs: () => set({ logs: [] }),
}));

