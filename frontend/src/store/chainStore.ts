'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface ChainState {
  chain: 'ethereum' | 'solana';
  setChain: (chain: 'ethereum' | 'solana') => void;
}

export const useChainStore = create<ChainState>()(
  persist(
    (set) => ({
      chain: 'ethereum',
      setChain: (chain) => set({ chain }),
    }),
    {
      name: 'd3x-chain-storage',
    }
  )
);

