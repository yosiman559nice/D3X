'use client';

import { useState, useEffect } from 'react';
import { ethers } from 'ethers';

export function useEthereumWallet() {
  const [address, setAddress] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [signer, setSigner] = useState<ethers.JsonRpcSigner | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.ethereum) {
      checkConnection();
      window.ethereum.on('accountsChanged', handleAccountsChanged);
      window.ethereum.on('chainChanged', handleChainChanged);
    }

    return () => {
      if (window.ethereum) {
        window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
        window.ethereum.removeListener('chainChanged', handleChainChanged);
      }
    };
  }, []);

  const checkConnection = async () => {
    if (typeof window !== 'undefined' && window.ethereum) {
      try {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const accounts = await provider.listAccounts();
        if (accounts.length > 0) {
          const signer = await provider.getSigner();
          const address = await signer.getAddress();
          setAddress(address);
          setIsConnected(true);
          setProvider(provider);
          setSigner(signer);
        }
      } catch (error) {
        console.error('Error checking connection:', error);
      }
    }
  };

  const connect = async () => {
    if (typeof window === 'undefined') {
      throw new Error('This function must be called in the browser');
    }

    // Check if MetaMask is installed
    if (!window.ethereum) {
      const error = new Error('MetaMask is not installed. Please install MetaMask extension.');
      (error as any).code = 'NO_METAMASK';
      throw error;
    }

    // Get the correct MetaMask provider
    let ethereum = window.ethereum;
    if (window.ethereum.providers) {
      const metamask = window.ethereum.providers.find((p: any) => p.isMetaMask);
      if (metamask) {
        ethereum = metamask;
      }
    }

    try {
      const provider = new ethers.BrowserProvider(ethereum);
      
      // Check current network
      const network = await provider.getNetwork();
      const expectedChainId = BigInt(process.env.NEXT_PUBLIC_CHAIN_ID || '1337');
      
      // If not on local network, try to switch
      if (network.chainId !== expectedChainId) {
        try {
          await ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: `0x${expectedChainId.toString(16)}` }],
          });
          // Wait a bit for network switch
          await new Promise(resolve => setTimeout(resolve, 500));
        } catch (switchError: any) {
          // If network doesn't exist, add it
          if (switchError.code === 4902 || switchError.code === -32603) {
            try {
              await ethereum.request({
                method: 'wallet_addEthereumChain',
                params: [{
                  chainId: `0x${expectedChainId.toString(16)}`,
                  chainName: 'Hardhat Local',
                  nativeCurrency: {
                    name: 'ETH',
                    symbol: 'ETH',
                    decimals: 18,
                  },
                  rpcUrls: ['http://localhost:8545'],
                  blockExplorerUrls: null,
                }],
              });
              // Wait a bit for network addition
              await new Promise(resolve => setTimeout(resolve, 500));
            } catch (addError: any) {
              throw new Error(`Please add Hardhat Local network to MetaMask:\n\nNetwork Name: Hardhat Local\nRPC URL: http://localhost:8545\nChain ID: 1337\nCurrency: ETH`);
            }
          } else {
            throw new Error(`Please switch to Hardhat Local network in MetaMask (Chain ID: 1337)`);
          }
        }
      }

      // First, try to check if we can get accounts (this will tell us if MetaMask is unlocked)
      let accounts: string[] = [];
      try {
        accounts = await provider.send('eth_accounts', []);
      } catch (checkError: any) {
        console.log('eth_accounts check:', checkError);
        // If this fails, MetaMask might be locked, but we'll still try to request
      }

      // Request account access
      try {
        accounts = await provider.send('eth_requestAccounts', []);
        
        // If we get here but no accounts, MetaMask might be locked
        if (!accounts || accounts.length === 0) {
          throw new Error('No accounts found. Please make sure MetaMask is unlocked and has at least one account.');
        }
      } catch (requestError: any) {
        console.error('eth_requestAccounts error:', requestError);
        
        // Handle specific error codes
        if (requestError?.code === 4001) {
          throw new Error('Connection rejected. Please approve the connection request in MetaMask.');
        }
        
        // Check the actual error message more carefully
        const errorMsg = requestError?.message || '';
        const errorData = requestError?.data || {};
        
        // "No active wallet found" usually means network/RPC issue, not locked wallet
        if (errorMsg.includes('No active wallet') || errorData?.method === 'PUBLIC_requestAccounts') {
          throw new Error('Network connection issue. Please:\n1. Make sure Hardhat node is running on http://localhost:8545\n2. Switch MetaMask to "Hardhat Local" network (Chain ID: 1337)\n3. If network doesn\'t exist, add it manually');
        }
        
        // Only show "locked" error if we're certain that's the issue
        if (errorMsg.includes('locked') || errorMsg.includes('Please unlock')) {
          throw new Error('MetaMask appears to be locked. Please unlock MetaMask and try again.');
        }
        
        // For other errors, show the actual error or a generic message
        if (errorMsg.includes('rejected') || requestError?.code === 4001) {
          throw new Error('Connection was rejected. Please approve the connection in MetaMask.');
        }
        
        // Generic error with more context
        throw new Error(`Connection failed: ${errorMsg || 'Please check MetaMask and try again.'}`);
      }

      // Get signer and address
      const signer = await provider.getSigner();
      const address = await signer.getAddress();
      
      if (!address) {
        throw new Error('Failed to get wallet address. Please try again.');
      }
      
      setAddress(address);
      setIsConnected(true);
      setProvider(provider);
      setSigner(signer);
    } catch (error: any) {
      console.error('Error connecting wallet:', error);
      
      // Don't double-wrap errors that are already user-friendly
      if (error?.message && !error?.message.includes('Error:')) {
        throw error;
      }
      
      // Provide user-friendly error messages
      if (error?.code === 4001) {
        throw new Error('Connection rejected. Please approve the connection in MetaMask.');
      }
      
      // Re-throw if it's already a user-friendly error
      if (error?.message) {
        throw error;
      }
      
      throw new Error('Failed to connect wallet. Please make sure MetaMask is unlocked and try again.');
    }
  };

  const disconnect = () => {
    setAddress(null);
    setIsConnected(false);
    setProvider(null);
    setSigner(null);
  };

  const handleAccountsChanged = (accounts: string[]) => {
    if (accounts.length === 0) {
      disconnect();
    } else {
      checkConnection();
    }
  };

  const handleChainChanged = () => {
    checkConnection();
  };

  return {
    address,
    isConnected,
    provider,
    signer,
    connect,
    disconnect,
    checkConnection,
  };
}

declare global {
  interface Window {
    ethereum?: any;
  }
}

