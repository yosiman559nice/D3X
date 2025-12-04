'use client';

import { useState, useEffect } from 'react';
import { getAvailableTokens, Token } from '@/utils/tokens';

interface TokenSelectProps {
  value: string;
  onChange: (address: string) => void;
  label: string;
  excludeAddress?: string;
  balance?: string;
  showBalance?: boolean;
}

export function TokenSelect({ value, onChange, label, excludeAddress, balance, showBalance = false }: TokenSelectProps) {
  const [tokens, setTokens] = useState<Token[]>([]);

  useEffect(() => {
    // Load tokens on client side only to avoid hydration mismatch
    const availableTokens = getAvailableTokens().filter(t => {
      // Filter out excluded address, but handle case-insensitive comparison
      if (!excludeAddress) return true;
      return t.address.toLowerCase() !== excludeAddress.toLowerCase();
    });
    setTokens(availableTokens);
  }, [excludeAddress]);

  return (
    <div>
      <div className="flex items-center justify-between mb-0.5">
        <label className="block text-xs font-bold">{label}</label>
        {showBalance && balance !== undefined && (
          <span className="text-[10px] text-gray-400">
            Bal: {parseFloat(balance || '0').toFixed(4)}
          </span>
        )}
      </div>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pixel-select text-xs py-1.5 px-2 w-full"
      >
        <option value="">Select token...</option>
        {tokens.map((token) => (
          <option key={token.address} value={token.address}>
            {token.symbol} - {token.name}
          </option>
        ))}
      </select>
      {value && (
        <div className="text-[10px] text-gray-400 mt-0.5 break-all">
          {value.slice(0, 10)}...{value.slice(-8)}
        </div>
      )}
      {tokens.length === 0 && (
        <div className="text-[10px] text-red-400 mt-0.5">
          No tokens available. Check deployment.
        </div>
      )}
    </div>
  );
}

