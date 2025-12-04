'use client';

import { useState, useEffect } from 'react';
import { useChainStore } from '@/store/chainStore';
import { useEthereumWallet } from '@/hooks/useEthereumWallet';
import { useWallet } from '@solana/wallet-adapter-react';
import { ethers } from 'ethers';
import { Connection, PublicKey } from '@solana/web3.js';
import { useDebugStore } from '@/store/debugStore';
import { TokenSelect } from './TokenSelect';
import { getTokenByAddress } from '@/utils/tokens';
import { saveTrade } from '@/utils/tradeHistory';
import confetti from 'canvas-confetti';

// Ensure confetti is available
if (typeof window !== 'undefined') {
  // @ts-ignore
  window.confetti = confetti;
}

// Contract ABIs (simplified - in production, load from artifacts)
const SWAP_ABI = [
  'function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 minAmountOut)',
  'function getQuote(address tokenIn, address tokenOut, uint256 amountIn) view returns (uint256)',
  'function getReserves(address token) view returns (uint256)',
];

const ERC20_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
];

const LP_ABI = [
  'function tokenA() view returns (address)',
  'function tokenB() view returns (address)',
  'function getReserves() view returns (uint256, uint256)',
];

// Helper function to calculate price impact color (green to bright red)
function getPriceImpactColor(priceImpact: number): string {
  if (priceImpact <= 1) {
    return '#00ff00'; // Bright green
  } else if (priceImpact >= 60) {
    return '#ff0000'; // Bright red
  }
  
  // Interpolate from green to red
  const ratio = (priceImpact - 1) / (60 - 1); // 0 to 1
  const red = Math.floor(255 * ratio);
  const green = Math.floor(255 * (1 - ratio));
  return `rgb(${red}, ${green}, 0)`;
}

export function SwapPanel() {
  const { chain } = useChainStore();
  const { signer, isConnected: ethConnected } = useEthereumWallet();
  const { publicKey: solAddress, signTransaction } = useWallet();
  const { addLog } = useDebugStore();

  const [tokenIn, setTokenIn] = useState('');
  const [tokenOut, setTokenOut] = useState('');
  const [amountIn, setAmountIn] = useState('');
  const [slippage, setSlippage] = useState('1');
  const [quote, setQuote] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [tradeInfo, setTradeInfo] = useState<{
    priceImpact: number;
    fee: string;
    exchangeRate: string;
    reservesIn: string;
    reservesOut: string;
    hasNoReserves?: boolean;
  } | null>(null);
  const [balanceIn, setBalanceIn] = useState<string>('0');
  const [balanceOut, setBalanceOut] = useState<string>('0');
  const [shake, setShake] = useState(false);
  const [allowance, setAllowance] = useState<string>('0');
  const [approvalStatus, setApprovalStatus] = useState<'idle' | 'approving' | 'approved' | 'error'>('idle');

  const isConnected = chain === 'ethereum' ? ethConnected : solAddress !== null;

  // Trigger shake animation when tokens change
  useEffect(() => {
    if (tokenIn || tokenOut) {
      setShake(true);
      const timer = setTimeout(() => setShake(false), 300);
      return () => clearTimeout(timer);
    }
  }, [tokenIn, tokenOut]);

  useEffect(() => {
    if (isConnected && signer) {
      fetchBalances();
      fetchAllowance();
    } else {
      setAllowance('0');
      setApprovalStatus('idle');
    }
  }, [tokenIn, tokenOut, isConnected, signer, amountIn]);

  const fetchAllowance = async () => {
    if (!signer || !tokenIn || tokenIn === '0x0000000000000000000000000000000000000000') {
      setAllowance('0');
      return;
    }

    try {
      const swapAddress = process.env.NEXT_PUBLIC_ETH_SWAP_ADDRESS || '';
      if (!swapAddress) return;

      const userAddress = await signer.getAddress();
      const tokenContract = new ethers.Contract(tokenIn, ERC20_ABI, signer);
      const allowanceWei = await tokenContract.allowance(userAddress, swapAddress);
      setAllowance(ethers.formatEther(allowanceWei));
    } catch (error) {
      console.error('Error fetching allowance:', error);
      setAllowance('0');
    }
  };

  useEffect(() => {
    if (amountIn && tokenIn && tokenOut && isConnected) {
      fetchQuote();
    } else {
      setQuote(null);
      setTradeInfo(null);
    }
  }, [amountIn, tokenIn, tokenOut, chain, isConnected, signer]);

  useEffect(() => {
    if (quote && amountIn && tokenIn && tokenOut && isConnected && signer) {
      fetchTradeInfo();
    } else {
      setTradeInfo(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quote, amountIn, tokenIn, tokenOut, isConnected]);

  const fetchBalances = async () => {
    if (!signer) {
      setBalanceIn('0');
      setBalanceOut('0');
      return;
    }
    
    try {
      const userAddress = await signer.getAddress();
      
      // Get balance for tokenIn (if selected)
      if (tokenIn) {
        try {
          if (tokenIn === '0x0000000000000000000000000000000000000000') {
            const balance = await signer.provider.getBalance(userAddress);
            setBalanceIn(ethers.formatEther(balance));
          } else {
            const tokenContract = new ethers.Contract(tokenIn, ERC20_ABI, signer);
            const balance = await tokenContract.balanceOf(userAddress);
            const decimals = await tokenContract.decimals();
            setBalanceIn(ethers.formatUnits(balance, decimals));
          }
        } catch (error: any) {
          console.error('Error fetching tokenIn balance:', error);
          setBalanceIn('0');
        }
      } else {
        setBalanceIn('0');
      }
      
      // Get balance for tokenOut (if selected)
      if (tokenOut) {
        try {
          if (tokenOut === '0x0000000000000000000000000000000000000000') {
            const balance = await signer.provider.getBalance(userAddress);
            setBalanceOut(ethers.formatEther(balance));
          } else {
            const tokenContract = new ethers.Contract(tokenOut, ERC20_ABI, signer);
            const balance = await tokenContract.balanceOf(userAddress);
            const decimals = await tokenContract.decimals();
            setBalanceOut(ethers.formatUnits(balance, decimals));
          }
        } catch (error: any) {
          console.error('Error fetching tokenOut balance:', error);
          setBalanceOut('0');
        }
      } else {
        setBalanceOut('0');
      }
    } catch (error: any) {
      console.error('Error fetching balances:', error);
      setBalanceIn('0');
      setBalanceOut('0');
    }
  };

  const fetchTradeInfo = async () => {
    if (!signer || !tokenIn || !tokenOut || !amountIn || !quote) return;
    
    try {
      const lpAddress = process.env.NEXT_PUBLIC_ETH_LP_ADDRESS || '';
      if (!lpAddress || lpAddress === '0x0000000000000000000000000000000000000000') {
        setTradeInfo({
          priceImpact: 0,
          fee: '0',
          exchangeRate: '0',
          reservesIn: '0',
          reservesOut: '0',
          hasNoReserves: true,
        });
        return;
      }
      
      const lpContract = new ethers.Contract(lpAddress, LP_ABI, signer);
      
      // Get LP token addresses
      const [lpTokenA, lpTokenB] = await Promise.all([
        lpContract.tokenA(),
        lpContract.tokenB(),
      ]);
      
      // Normalize addresses for comparison (handle native ETH as 0x0000...)
      const normalizeAddress = (addr: string) => addr.toLowerCase();
      const tokenInNorm = normalizeAddress(tokenIn);
      const tokenOutNorm = normalizeAddress(tokenOut);
      const lpTokenANorm = normalizeAddress(lpTokenA);
      const lpTokenBNorm = normalizeAddress(lpTokenB);
      
      // Check if token pair matches LP (either order)
      const pairMatches = 
        (tokenInNorm === lpTokenANorm && tokenOutNorm === lpTokenBNorm) ||
        (tokenInNorm === lpTokenBNorm && tokenOutNorm === lpTokenANorm);
      
      if (!pairMatches) {
        // Token pair doesn't match LP - no liquidity for this pair
        setTradeInfo({
          priceImpact: 0,
          fee: '0',
          exchangeRate: '0',
          reservesIn: '0',
          reservesOut: '0',
          hasNoReserves: true,
        });
        return;
      }
      
      // Get reserves from LP contract
      const [reserveA, reserveB] = await lpContract.getReserves();
      
      // Determine which reserve corresponds to tokenIn and tokenOut
      let reserveIn: bigint;
      let reserveOut: bigint;
      
      if (tokenInNorm === lpTokenANorm) {
        // tokenIn is tokenA, tokenOut is tokenB
        reserveIn = reserveA;
        reserveOut = reserveB;
      } else {
        // tokenIn is tokenB, tokenOut is tokenA
        reserveIn = reserveB;
        reserveOut = reserveA;
      }
      
      const reserveInFormatted = ethers.formatEther(reserveIn);
      const reserveOutFormatted = ethers.formatEther(reserveOut);
      
      // Calculate exchange rate
      const amountInNum = parseFloat(amountIn);
      const quoteNum = parseFloat(quote);
      const exchangeRate = amountInNum > 0 ? (quoteNum / amountInNum).toFixed(6) : '0';
      
      // Check if reserves are zero
      const reserveInNum = parseFloat(reserveInFormatted);
      const reserveOutNum = parseFloat(reserveOutFormatted);
      const hasNoReserves = reserveInNum === 0 || reserveOutNum === 0;
      
      // Calculate price impact (simplified) and cap at 60%
      let priceImpactNum = 0;
      if (!hasNoReserves && reserveInNum > 0) {
        priceImpactNum = Math.min((amountInNum / reserveInNum) * 100, 60);
      }
      
      // Calculate fee (0.4%)
      const feeAmount = (quoteNum * 0.004).toFixed(6);
      
      setTradeInfo({
        priceImpact: parseFloat(priceImpactNum.toFixed(2)),
        fee: feeAmount,
        exchangeRate,
        reservesIn: reserveInFormatted,
        reservesOut: reserveOutFormatted,
        hasNoReserves,
      });
    } catch (error: any) {
      console.error('Error fetching trade info:', error);
      // Set error state on failure
      setTradeInfo({
        priceImpact: 0,
        fee: '0',
        exchangeRate: '0',
        reservesIn: '0',
        reservesOut: '0',
        hasNoReserves: true,
      });
    }
  };

  const fetchQuote = async () => {
    if (!amountIn || !tokenIn || !tokenOut) {
      setQuote(null);
      return;
    }

    // Validate amount
    const amountNum = parseFloat(amountIn);
    if (isNaN(amountNum) || amountNum <= 0) {
      setQuote(null);
      return;
    }

    try {
      if (chain === 'ethereum' && signer) {
        // Load contract address from config
        const swapAddress = process.env.NEXT_PUBLIC_ETH_SWAP_ADDRESS || '';
        if (!swapAddress || swapAddress === '0x0000000000000000000000000000000000000000') {
          setQuote(null);
          return;
        }

        // Add retry logic for RPC errors
        let retries = 2;
        let lastError;
        
        while (retries > 0) {
          try {
            const swapContract = new ethers.Contract(swapAddress, SWAP_ABI, signer);
            const amountInWei = ethers.parseEther(amountIn);
            const quoteWei = await swapContract.getQuote(tokenIn, tokenOut, amountInWei);
            const quoteFormatted = ethers.formatEther(quoteWei);
            setQuote(quoteFormatted);
            addLog('INFO', `Quote: ${quoteFormatted} tokens`);
            return;
          } catch (error: any) {
            lastError = error;
            // Don't retry on revert errors (likely no liquidity)
            if (error?.code === -32700 || error?.message?.includes('Parse error')) {
              retries--;
              if (retries > 0) {
                await new Promise(resolve => setTimeout(resolve, 500));
                continue;
              }
            } else if (error?.code === 'CALL_EXCEPTION' || error?.message?.includes('revert')) {
              // Contract reverted - likely no liquidity or invalid tokens
              setQuote(null);
              return;
            }
            throw error;
          }
        }
        
        if (lastError) {
          throw lastError;
        }
      } else if (chain === 'solana' && solAddress) {
        // Solana quote logic
        addLog('INFO', 'Solana quote calculation (implement with program)');
      }
    } catch (error: any) {
      // Don't log every quote error - only log if it's not a revert
      if (error?.code !== 'CALL_EXCEPTION' && !error?.message?.includes('revert')) {
        const errorMsg = error?.code === -32700 
          ? 'RPC not ready. Please wait a moment and try again.'
          : error?.message || 'Unknown error';
        addLog('ERROR', `Quote error: ${errorMsg}`);
      }
      setQuote(null);
    }
  };

  const handleApprove = async () => {
    if (!isConnected || !amountIn || !tokenIn) {
      addLog('ERROR', 'Missing required parameters for approval');
      return;
    }

    if (tokenIn === '0x0000000000000000000000000000000000000000') {
      addLog('INFO', 'ETH does not require approval');
      return;
    }

    setLoading(true);
    setApprovalStatus('approving');

    try {
      if (chain === 'ethereum' && signer) {
        const swapAddress = process.env.NEXT_PUBLIC_ETH_SWAP_ADDRESS || '';
        if (!swapAddress || swapAddress === '0x0000000000000000000000000000000000000000') {
          addLog('ERROR', 'Swap contract address not configured');
          return;
        }

        const userAddress = await signer.getAddress();
        const amountInWei = ethers.parseEther(amountIn);
        const tokenContract = new ethers.Contract(tokenIn, ERC20_ABI, signer);
        
        addLog('INFO', `Current allowance: ${ethers.formatEther(await tokenContract.allowance(userAddress, swapAddress))}, need: ${amountIn}`);
        addLog('INFO', 'Approving token for swap...');
        
        // Approve exact amount needed
        const approveTx = await tokenContract.approve(swapAddress, amountInWei);
        addLog('INFO', `Approval transaction: ${approveTx.hash}`);
        setTxHash(approveTx.hash);
        
        const approveReceipt = await approveTx.wait();
        addLog('SUCCESS', `Token approved in block ${approveReceipt.blockNumber}`);
        
        // Wait for state to update
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // Refresh allowance and verify
        await fetchAllowance();
        
        // Double-check allowance
        const updatedAllowance = await tokenContract.allowance(userAddress, swapAddress);
        const updatedAllowanceFormatted = ethers.formatEther(updatedAllowance);
        addLog('INFO', `Updated allowance: ${updatedAllowanceFormatted}`);
        
        if (updatedAllowance >= amountInWei) {
          setApprovalStatus('approved');
        } else {
          addLog('INFO', 'Allowance not fully updated yet. Please wait...');
          await new Promise(resolve => setTimeout(resolve, 3000));
          await fetchAllowance();
          setApprovalStatus('approved');
        }
      }
    } catch (error: any) {
      setApprovalStatus('error');
      const errorMsg = error?.reason || error?.message || 'Unknown error';
      addLog('ERROR', `Token approval failed: ${errorMsg}`);
      alert(`Approval failed:\n\n${errorMsg}`);
    } finally {
      setLoading(false);
      setTxHash(null);
    }
  };

  const handleSwap = async () => {
    if (!isConnected || !amountIn || !tokenIn || !tokenOut || !quote) {
      addLog('ERROR', 'Missing required swap parameters');
      return;
    }
    
    // Check if price impact is too high or no reserves
    if (tradeInfo && (tradeInfo.priceImpact >= 60 || tradeInfo.hasNoReserves)) {
      let errorMsg = '';
      if (tradeInfo.hasNoReserves) {
        if (tradeInfo.reservesIn === '0' && tradeInfo.reservesOut === '0') {
          errorMsg = 'Cannot swap: Pool is empty. No liquidity available for this trading pair. Please add liquidity to the pool first.';
        } else {
          errorMsg = 'Cannot swap: Insufficient liquidity in pool. Please add more liquidity or reduce swap amount.';
        }
      } else {
        errorMsg = 'Cannot swap: Price impact is too high (>=60%). Please reduce the swap amount.';
      }
      addLog('ERROR', errorMsg);
      alert(errorMsg);
      return;
    }

    // Check if approval is needed first
    if (tokenIn !== '0x0000000000000000000000000000000000000000') {
      const swapAddress = process.env.NEXT_PUBLIC_ETH_SWAP_ADDRESS || '';
      if (swapAddress && signer) {
        try {
          const userAddress = await signer.getAddress();
          const amountInWei = ethers.parseEther(amountIn);
          const tokenContract = new ethers.Contract(tokenIn, ERC20_ABI, signer);
          const currentAllowance = await tokenContract.allowance(userAddress, swapAddress);
          
          if (currentAllowance < amountInWei) {
            addLog('INFO', 'Approval needed. Please approve first.');
            setApprovalStatus('idle');
            return;
          }
        } catch (error) {
          console.error('Error checking allowance:', error);
        }
      }
    }

    setLoading(true);
    setTxHash(null);

    try {
      if (chain === 'ethereum' && signer) {
        const swapAddress = process.env.NEXT_PUBLIC_ETH_SWAP_ADDRESS || '';
        if (!swapAddress || swapAddress === '0x0000000000000000000000000000000000000000') {
          addLog('ERROR', 'Swap contract address not configured');
          return;
        }
        
        const swapContract = new ethers.Contract(swapAddress, SWAP_ABI, signer);
        const userAddress = await signer.getAddress();
        const amountInWei = ethers.parseEther(amountIn);
        const slippageBps = parseInt(slippage) * 100;
        
        // Properly convert quote string to BigInt via parseFloat
        const quoteNum = parseFloat(quote);
        if (isNaN(quoteNum) || quoteNum <= 0) {
          addLog('ERROR', 'Invalid quote value');
          return;
        }
        
        // Calculate min amount out with slippage
        const minAmountOutNum = quoteNum * (10000 - slippageBps) / 10000;
        const minAmountOutWei = ethers.parseEther(minAmountOutNum.toString());

        // Verify LP has liquidity before swapping (double-check)
        try {
          const lpAddress = process.env.NEXT_PUBLIC_ETH_LP_ADDRESS || '';
          if (lpAddress && lpAddress !== '0x0000000000000000000000000000000000000000') {
            const lpContract = new ethers.Contract(lpAddress, LP_ABI, signer);
            const [lpTokenA, lpTokenB] = await Promise.all([
              lpContract.tokenA(),
              lpContract.tokenB(),
            ]);
            const [reserveA, reserveB] = await lpContract.getReserves();
            
            // Check if pair matches
            const tokenInNorm = tokenIn.toLowerCase();
            const tokenOutNorm = tokenOut.toLowerCase();
            const lpTokenANorm = lpTokenA.toLowerCase();
            const lpTokenBNorm = lpTokenB.toLowerCase();
            
            const pairMatches = 
              (tokenInNorm === lpTokenANorm && tokenOutNorm === lpTokenBNorm) ||
              (tokenInNorm === lpTokenBNorm && tokenOutNorm === lpTokenANorm);
            
            if (!pairMatches) {
              addLog('ERROR', 'Trading pair does not match LP pool. No liquidity available for this pair.');
              alert('Trading pair does not match any available liquidity pool. Please select tokens that have a liquidity pool.');
              return;
            }
            
            // Determine which reserve is which
            let reserveIn: bigint;
            let reserveOut: bigint;
            if (tokenInNorm === lpTokenANorm) {
              reserveIn = reserveA;
              reserveOut = reserveB;
            } else {
              reserveIn = reserveB;
              reserveOut = reserveA;
            }
            
            addLog('INFO', `LP Reserves - In: ${ethers.formatEther(reserveIn)}, Out: ${ethers.formatEther(reserveOut)}`);
            
            if (reserveIn === 0n || reserveOut === 0n) {
              addLog('ERROR', 'LP pool has no liquidity');
              alert('Liquidity pool is empty. Please add liquidity to the pool first.');
              return;
            }
          }
        } catch (error: any) {
          addLog('ERROR', `Could not verify LP reserves: ${error.message}`);
          // Continue anyway - tradeInfo check should catch it
        }

        addLog('INFO', `Executing swap: ${amountIn} tokens`);
        addLog('INFO', `Min amount out: ${minAmountOutNum.toFixed(6)}`);
        
        // Verify user has enough tokens
        if (tokenIn !== '0x0000000000000000000000000000000000000000') {
          const tokenInContract = new ethers.Contract(tokenIn, ERC20_ABI, signer);
          const userBalance = await tokenInContract.balanceOf(userAddress);
          if (userBalance < amountInWei) {
            addLog('ERROR', `Insufficient balance. You have ${ethers.formatEther(userBalance)}, need ${amountIn}`);
            alert(`Insufficient token balance. You have ${ethers.formatEther(userBalance)}, need ${amountIn}`);
            return;
          }
        } else {
          const userBalance = await signer.provider.getBalance(userAddress);
          if (userBalance < amountInWei) {
            addLog('ERROR', `Insufficient ETH balance`);
            alert('Insufficient ETH balance');
            return;
          }
        }
        
        // Try to estimate gas first to get better error messages
        try {
          const gasEstimate = await swapContract.swap.estimateGas(tokenIn, tokenOut, amountInWei, minAmountOutWei);
          addLog('INFO', `Gas estimate: ${gasEstimate.toString()}`);
        } catch (estimateError: any) {
          const errorMsg = estimateError.reason || estimateError.message || 'Unknown error';
          addLog('ERROR', `Gas estimation failed: ${errorMsg}`);
          
          // More specific error messages
          if (errorMsg.includes('Slippage')) {
            addLog('ERROR', 'Slippage too high. Try increasing slippage tolerance.');
          } else if (errorMsg.includes('Insufficient')) {
            addLog('ERROR', 'Insufficient liquidity in swap contract.');
          } else if (errorMsg.includes('allowance')) {
            addLog('ERROR', 'Token allowance issue. Please approve again.');
          }
          
          throw estimateError;
        }
        
        addLog('INFO', 'Executing swap transaction...');
        const tx = await swapContract.swap(tokenIn, tokenOut, amountInWei, minAmountOutWei, {
          gasLimit: 500000,
        });
        addLog('INFO', `Transaction sent: ${tx.hash}`);
        setTxHash(tx.hash);

        const receipt = await tx.wait();
        addLog('SUCCESS', `Swap confirmed in block ${receipt.blockNumber}`);
        
        // Trigger confetti celebration (8-bit style - black and white)
        const duration = 2000;
        const animationEnd = Date.now() + duration;
        const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0, colors: ['#FFFFFF', '#000000'] };

        function randomInRange(min: number, max: number) {
          return Math.random() * (max - min) + min;
        }

        const interval: NodeJS.Timeout = setInterval(function() {
          const timeLeft = animationEnd - Date.now();

          if (timeLeft <= 0) {
            return clearInterval(interval);
          }

          const particleCount = 50 * (timeLeft / duration);
          confetti({
            ...defaults,
            particleCount,
            origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 }
          });
          confetti({
            ...defaults,
            particleCount,
            origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 }
          });
        }, 250);
        
        // Save trade to history (try to find LP pool for this pair)
        try {
          const tokenInInfo = getTokenByAddress(tokenIn);
          const tokenOutInfo = getTokenByAddress(tokenOut);
          
          // Try to find matching LP pool
          let lpAddress: string | undefined;
          try {
            const { getLPPoolByTokens } = await import('@/utils/lpFactory');
            const pool = await getLPPoolByTokens(tokenIn, tokenOut);
            lpAddress = pool?.address;
          } catch (e) {
            // Ignore if factory not available
          }
          
          await saveTrade({
            id: `${tx.hash}-${Date.now()}`,
            txHash: tx.hash,
            timestamp: Date.now(),
            tokenIn,
            tokenInSymbol: tokenInInfo?.symbol || 'TKN',
            tokenOut,
            tokenOutSymbol: tokenOutInfo?.symbol || 'TKN',
            amountIn,
            amountOut: minAmountOutNum.toString(),
            userAddress,
            chain: 'ethereum',
            lpAddress,
          });
        } catch (error) {
          console.error('Error saving trade:', error);
        }
        
        // Refresh balances and allowance after swap
        await fetchBalances();
        await fetchAllowance();
        setApprovalStatus('idle');
        
        // Clear amount after successful swap
        setAmountIn('');
        setQuote(null);
      } else if (chain === 'solana' && solAddress && signTransaction) {
        // Solana swap logic
        addLog('INFO', 'Solana swap (implement with program)');
      }
    } catch (error: any) {
      setApprovalStatus('idle');
      let errorMsg = 'Unknown error';
      
      if (error?.reason) {
        errorMsg = error.reason;
      } else if (error?.message) {
        errorMsg = error.message;
      } else if (error?.data) {
        // Try to decode error data
        errorMsg = `Contract error: ${error.data}`;
      }
      
      // Check for common errors
      if (errorMsg.includes('Slippage too high') || errorMsg.includes('Slippage')) {
        errorMsg = 'Slippage too high. Try increasing slippage tolerance.';
      } else if (errorMsg.includes('Insufficient liquidity') || errorMsg.includes('liquidity')) {
        errorMsg = 'Insufficient liquidity in swap contract.';
      } else if (errorMsg.includes('allowance') || errorMsg.includes('Allowance')) {
        errorMsg = 'Insufficient token allowance. Please approve again.';
      } else if (errorMsg.includes('missing revert data')) {
        errorMsg = 'Contract reverted. Check: 1) Sufficient liquidity, 2) Token balances, 3) Slippage tolerance.';
      }
      
      addLog('ERROR', `Swap failed: ${errorMsg}`);
      alert(`Swap failed:\n\n${errorMsg}\n\nCheck the debug panel for more details.`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={shake ? 'pixel-shake' : ''}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-bold">SWAP</h2>
        {quote && (
          <div className="text-[10px] text-gray-400 animate-pulse">
            ● LIVE
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 mb-2">
        <TokenSelect
          value={tokenIn}
          onChange={setTokenIn}
          label="FROM"
          excludeAddress={tokenOut}
          balance={balanceIn}
          showBalance={true}
        />
        <TokenSelect
          value={tokenOut}
          onChange={setTokenOut}
          label="TO"
          excludeAddress={tokenIn}
          balance={balanceOut}
          showBalance={true}
        />
      </div>

      <div className="grid grid-cols-3 gap-3 mb-3">
        <div className="col-span-2">
          <label className="block text-xs font-bold mb-1">AMOUNT</label>
          <input
            type="text"
            value={amountIn}
            onChange={(e) => setAmountIn(e.target.value)}
            placeholder="0.0"
            className={`pixel-input text-sm py-2.5 px-3 w-full ${amountIn && parseFloat(amountIn) > 0 ? 'amount-disco' : ''}`}
            style={{ color: '#000000' }}
          />
          {amountIn && balanceIn && parseFloat(amountIn) > parseFloat(balanceIn) && (
            <div className="text-[9px] text-red-400 mt-0.5">Insufficient balance</div>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">SLIP%</label>
          <input
            type="number"
            value={slippage}
            onChange={(e) => setSlippage(e.target.value)}
            min="0.1"
            max="10"
            step="0.1"
            className="pixel-input text-sm py-2.5 px-3 w-full"
            style={{ color: '#000000' }}
          />
        </div>
      </div>

      {quote && (
        <div className="bg-black text-white mb-4 py-3 px-3 border-2 border-black space-y-2 relative overflow-hidden pixel-pulse">
          {/* Animated background effect */}
          <div className="absolute inset-0 opacity-5 pointer-events-none">
            <div className="absolute top-0 left-0 w-full h-full pixel-grid"></div>
          </div>
          
          <div className="relative z-10">
            <div className="text-base mb-3 flex items-baseline gap-2">
              <span className="font-bold text-xl">OUT: </span>
              <span className="text-xl">{parseFloat(quote).toFixed(6)}</span>
              <span className="text-gray-400 ml-2 text-xs">(min: {(parseFloat(quote) * (1 - parseFloat(slippage) / 100)).toFixed(6)})</span>
            </div>
            
            {tradeInfo && (
              <div className="text-[10px] space-y-2 border-t-2 border-gray-700 pt-3 mt-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-gray-900 p-2 border-2 border-gray-800 hover:border-white transition-colors">
                    <div className="text-gray-400 mb-1 text-[9px]">EXCHANGE RATE</div>
                    <div className="font-bold text-sm">1 = {tradeInfo.exchangeRate}</div>
                  </div>
                  <div className="bg-gray-900 p-2 border-2 border-gray-800 hover:border-white transition-colors">
                    <div className="text-gray-400 mb-1 text-[9px]">FEE (0.4%)</div>
                    <div className="font-bold text-sm">{tradeInfo.fee}</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className={`p-2 border-2 relative ${tradeInfo.priceImpact >= 60 || tradeInfo.hasNoReserves ? 'border-red-500 bg-red-900/20' : 'border-gray-800 bg-gray-900 hover:border-white'} transition-colors`}>
                    <div className="text-gray-400 mb-1 text-[9px]">PRICE IMPACT</div>
                    <div 
                      className={`font-bold text-sm price-impact-display ${tradeInfo.priceImpact >= 60 || tradeInfo.hasNoReserves ? 'price-impact-error' : ''}`}
                      style={{
                        color: getPriceImpactColor(tradeInfo.priceImpact),
                        transform: `scale(${1 + (tradeInfo.priceImpact / 60) * 0.1})`,
                        transition: 'all 0.3s ease',
                      }}
                    >
                      {tradeInfo.hasNoReserves 
                        ? (tradeInfo.reservesIn === '0' && tradeInfo.reservesOut === '0' 
                            ? 'EMPTY' 
                            : 'N/A')
                        : `${tradeInfo.priceImpact}%`}
                    </div>
                    {(tradeInfo.priceImpact >= 60 || tradeInfo.hasNoReserves) && (
                      <div className="price-impact-error-text text-[8px] mt-1">
                        {tradeInfo.hasNoReserves 
                          ? (tradeInfo.reservesIn === '0' && tradeInfo.reservesOut === '0' 
                              ? '⚠ EMPTY POOL' 
                              : '⚠ NO LIQUIDITY')
                          : '⚠ TOO HIGH'}
                      </div>
                    )}
                  </div>
                  <div className="bg-gray-900 p-2 border-2 border-gray-800 hover:border-white transition-colors">
                    <div className="text-gray-400 mb-1 text-[9px]">POOL SIZE</div>
                    <div className="font-bold text-xs">
                      {parseFloat(tradeInfo.reservesIn).toFixed(2)} / {parseFloat(tradeInfo.reservesOut).toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Approval Status */}
      {tokenIn && tokenIn !== '0x0000000000000000000000000000000000000000' && amountIn && (
        <div className="bg-black text-white mb-2 py-1.5 px-2 border-2 border-black">
          <div className="text-[10px] space-y-0.5">
            <div className="flex justify-between">
              <span className="text-gray-400">Allowance:</span>
              <span className={parseFloat(allowance) >= parseFloat(amountIn) ? 'text-green-400' : 'text-yellow-400'}>
                {parseFloat(allowance).toFixed(4)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Status:</span>
              <span className={
                approvalStatus === 'approved' ? 'text-green-400' :
                approvalStatus === 'approving' ? 'text-yellow-400' :
                approvalStatus === 'error' ? 'text-red-400' :
                'text-gray-400'
              }>
                {approvalStatus === 'approved' ? '✓ Approved' :
                 approvalStatus === 'approving' ? '⏳ Approving...' :
                 approvalStatus === 'error' ? '✗ Error' :
                 parseFloat(allowance) >= parseFloat(amountIn) ? '✓ Ready' : '⚠ Needs Approval'}
              </span>
            </div>
          </div>
        </div>
      )}

      {txHash && (
        <div className="bg-black text-white mb-2 py-1.5 px-2 border-2 border-black">
          <div className="text-xs break-all">
            <span className="font-bold">TX: </span>
            <span className="text-[10px]">{txHash.slice(0, 16)}...</span>
          </div>
        </div>
      )}

      {/* Approval Button (shown when needed) */}
      {tokenIn && tokenIn !== '0x0000000000000000000000000000000000000000' && 
       amountIn && parseFloat(allowance) < parseFloat(amountIn) && 
       approvalStatus !== 'approved' && (
        <button
          onClick={handleApprove}
          disabled={!isConnected || loading || approvalStatus === 'approving'}
          className="pixel-button w-full text-xs py-2 mb-2 bg-yellow-500 text-black"
        >
          {loading && approvalStatus === 'approving' ? 'APPROVING...' : 'APPROVE TOKEN'}
        </button>
      )}

      {/* Swap Button */}
      <button
        onClick={handleSwap}
        disabled={
          !isConnected || 
          loading || 
          !quote ||
          (tradeInfo && (tradeInfo.priceImpact >= 60 || tradeInfo.hasNoReserves)) ||
          (tokenIn !== '0x0000000000000000000000000000000000000000' && 
           parseFloat(allowance) < parseFloat(amountIn || '0'))
        }
        className={`pixel-button w-full text-xs py-3 mt-2 font-bold ${quote ? 'pixel-glow' : ''}`}
      >
        {loading && approvalStatus !== 'approving' ? 'SWAPPING...' : 'SWAP'}
      </button>

    </div>
  );
}

