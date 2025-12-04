'use client';

import { useState } from 'react';
import { useChainStore } from '@/store/chainStore';

interface SideMenuProps {
  activeTab: 'swap' | 'lp' | 'admin' | 'debug';
  onTabChange: (tab: 'swap' | 'lp' | 'admin' | 'debug') => void;
}

export function SideMenu({ activeTab, onTabChange }: SideMenuProps) {
  const [isOpen, setIsOpen] = useState(true);
  const { chain, setChain } = useChainStore();

  const menuItems = [
    { id: 'swap' as const, label: 'SWAP' },
    { id: 'lp' as const, label: 'LIQUIDITY POOLS' },
    { id: 'admin' as const, label: 'ADMIN' },
    { id: 'debug' as const, label: 'DEBUG' },
  ];

  return (
    <div className={`fixed left-0 top-0 h-screen bg-black border-r-4 border-white z-40 transition-all duration-300 ${isOpen ? 'w-64' : 'w-12'}`}>
      {/* Toggle Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="absolute -right-4 top-4 bg-white text-black border-4 border-black pixel-button text-xs flex items-center justify-center"
        style={{ width: '32px', height: '32px' }}
      >
        {isOpen ? '◄' : '►'}
      </button>

      {isOpen && (
        <div className="p-4 pt-20">
          {/* D3X Logo */}
          <div className="mb-6 pb-4 border-b-2 border-white">
            <h1 className="text-3xl font-bold text-white">D3X</h1>
          </div>

          {/* Network Picker */}
          <div className="mb-4 pb-4 border-b-2 border-white">
            <div className="flex gap-2">
              <button
                onClick={() => setChain('ethereum')}
                className={`flex-1 pixel-button text-xs py-2 relative ${
                  chain === 'ethereum' ? 'bg-white text-black network-glow' : 'bg-black text-white border-white'
                }`}
              >
                ETH
              </button>
              <button
                onClick={() => setChain('solana')}
                className={`flex-1 pixel-button text-xs py-2 relative ${
                  chain === 'solana' ? 'bg-white text-black network-glow' : 'bg-black text-white border-white'
                }`}
              >
                SOL
              </button>
            </div>
          </div>

          {/* Menu Items */}
          <div className="space-y-2">
            {menuItems.map((item) => (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`w-full pixel-button text-left text-xs py-3 px-4 ${
                  activeTab === item.id ? 'bg-white text-black' : 'bg-black text-white border-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

