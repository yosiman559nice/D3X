'use client';

import { useState, useEffect } from 'react';
import { useChainStore } from '@/store/chainStore';
import { useEthereumWallet } from '@/hooks/useEthereumWallet';
import { useWallet } from '@solana/wallet-adapter-react';
import { ethers } from 'ethers';
import { useDebugStore } from '@/store/debugStore';
import { TokenSelect } from './TokenSelect';
import { getTokenByAddress } from '@/utils/tokens';
import { loadDeploymentAddresses } from '@/utils/loadDeployments';
import { LPListView } from './LPListView';
import { TradeChart } from './TradeChart';
import { saveLPPool, getLPPoolByTokens } from '@/utils/lpFactory';
import confetti from 'canvas-confetti';

const LP_ABI = [
  'function addLiquidity(uint256 amountA, uint256 amountB, uint256 minLP)',
  'function calculateLP(uint256 amountA, uint256 amountB) view returns (uint256)',
  'function getReserves() view returns (uint256, uint256)',
  'function totalSupply() view returns (uint256)',
  'function tokenA() view returns (address)',
  'function tokenB() view returns (address)',
  'function setLpFee(uint256 _feeBps)',
  'function lpFeeBps() view returns (uint256)',
  'function creator() view returns (address)',
  'function collectFees(address token)',
  'function getAccumulatedFees(address token) view returns (uint256)',
];

const ERC20_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
];

export function LPPanel() {
  const { chain } = useChainStore();
  const { signer, isConnected: ethConnected } = useEthereumWallet();
  const { publicKey: solAddress } = useWallet();
  const { addLog } = useDebugStore();
  const [view, setView] = useState<'list' | 'create'>('list');

  const [tokenA, setTokenA] = useState('');
  const [tokenB, setTokenB] = useState('');
  const [amountA, setAmountA] = useState('');
  const [amountB, setAmountB] = useState('');
  const [slippage, setSlippage] = useState('1');
  const [lpEstimate, setLpEstimate] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [poolInfo, setPoolInfo] = useState<{
    reserveA: string;
    reserveB: string;
    totalSupply: string;
    ratio: string;
  } | null>(null);
  const [balanceA, setBalanceA] = useState<string>('0');
  const [balanceB, setBalanceB] = useState<string>('0');
  const [hasLiquidity, setHasLiquidity] = useState(false);
  const [lpFee, setLpFee] = useState<string>('0'); // LP fee in basis points

  const isConnected = chain === 'ethereum' ? ethConnected : solAddress !== null;

  // Auto-load tokens from deployment or environment
  useEffect(() => {
    const deployments = loadDeploymentAddresses();
    
    if (deployments.tokenA && deployments.tokenA !== '0x0000000000000000000000000000000000000000' && !tokenA) {
      setTokenA(deployments.tokenA);
    }
    
    if (deployments.tokenB && deployments.tokenB !== '0x0000000000000000000000000000000000000000' && !tokenB) {
      setTokenB(deployments.tokenB);
    }
  }, []);

  // Fetch balances whenever tokens change or wallet connects
  useEffect(() => {
    if (isConnected && signer) {
      fetchBalances();
    } else {
      // Reset balances when disconnected
      setBalanceA('0');
      setBalanceB('0');
    }
  }, [tokenA, tokenB, isConnected, signer]);
  
  // Fetch pool info when both tokens are selected
  useEffect(() => {
    if (tokenA && tokenB && isConnected && signer) {
      fetchPoolInfo();
      fetchLpFee();
    }
  }, [tokenA, tokenB, isConnected, signer]);

  const fetchLpFee = async () => {
    if (!signer || !tokenA || !tokenB) return;
    
    try {
      const lpAddress = process.env.NEXT_PUBLIC_ETH_LP_ADDRESS || '';
      if (!lpAddress) return;
      
      const lpContract = new ethers.Contract(lpAddress, LP_ABI, signer);
      const feeBps = await lpContract.lpFeeBps();
      setLpFee(feeBps.toString());
    } catch (error) {
      console.error('Error fetching LP fee:', error);
    }
  };

  const fetchPoolInfo = async () => {
    if (!signer || !tokenA || !tokenB) return;
    
    try {
      const lpAddress = process.env.NEXT_PUBLIC_ETH_LP_ADDRESS || '';
      if (!lpAddress) return;
      
      const lpContract = new ethers.Contract(lpAddress, LP_ABI, signer);
      const userAddress = await signer.getAddress();
      const [reserveA, reserveB] = await lpContract.getReserves();
      const totalSupply = await lpContract.totalSupply();
      const creator = await lpContract.creator();
      
      const reserveAFormatted = ethers.formatEther(reserveA);
      const reserveBFormatted = ethers.formatEther(reserveB);
      const totalSupplyFormatted = ethers.formatEther(totalSupply);
      
      const hasLiq = parseFloat(reserveAFormatted) > 0 && parseFloat(reserveBFormatted) > 0;
      setHasLiquidity(hasLiq);
      
      // Check if user is the creator
      setIsCreator(creator.toLowerCase() === userAddress.toLowerCase());
      
      const ratio = parseFloat(reserveAFormatted) > 0 
        ? (parseFloat(reserveBFormatted) / parseFloat(reserveAFormatted)).toFixed(4)
        : '0';
      
      setPoolInfo({
        reserveA: reserveAFormatted,
        reserveB: reserveBFormatted,
        totalSupply: totalSupplyFormatted,
        ratio,
      });
    } catch (error: any) {
      console.error('Error fetching pool info:', error);
      setHasLiquidity(false);
      setIsCreator(false);
    }
  };

  const fetchBalances = async () => {
    if (!signer) {
      setBalanceA('0');
      setBalanceB('0');
      return;
    }
    
    try {
      const userAddress = await signer.getAddress();
      
      // Get balance for tokenA (if selected)
      if (tokenA) {
        try {
          if (tokenA === '0x0000000000000000000000000000000000000000') {
            const balance = await signer.provider.getBalance(userAddress);
            setBalanceA(ethers.formatEther(balance));
          } else {
            const tokenContract = new ethers.Contract(tokenA, ERC20_ABI, signer);
            const balance = await tokenContract.balanceOf(userAddress);
            setBalanceA(ethers.formatEther(balance));
          }
        } catch (error: any) {
          console.error('Error fetching tokenA balance:', error);
          setBalanceA('0');
        }
      } else {
        setBalanceA('0');
      }
      
      // Get balance for tokenB (if selected)
      if (tokenB) {
        try {
          if (tokenB === '0x0000000000000000000000000000000000000000') {
            const balance = await signer.provider.getBalance(userAddress);
            setBalanceB(ethers.formatEther(balance));
          } else {
            const tokenContract = new ethers.Contract(tokenB, ERC20_ABI, signer);
            const balance = await tokenContract.balanceOf(userAddress);
            setBalanceB(ethers.formatEther(balance));
          }
        } catch (error: any) {
          console.error('Error fetching tokenB balance:', error);
          setBalanceB('0');
        }
      } else {
        setBalanceB('0');
      }
    } catch (error: any) {
      console.error('Error fetching balances:', error);
      setBalanceA('0');
      setBalanceB('0');
    }
  };

  const createTestLP = async () => {
    if (!signer) {
      addLog('ERROR', 'Wallet not connected');
      return;
    }
    
    try {
      setLoading(true);
      
      // Get token addresses - prioritize state, then deployment, then env
      let tokenAAddr = tokenA;
      let tokenBAddr = tokenB;
      
      // If not in state, try loading from all sources
      if (!tokenAAddr || tokenAAddr === '0x0000000000000000000000000000000000000000') {
        const deployments = loadDeploymentAddresses();
        tokenAAddr = deployments.tokenA || '';
      }
      
      if (!tokenBAddr || tokenBAddr === '0x0000000000000000000000000000000000000000') {
        const deployments = loadDeploymentAddresses();
        tokenBAddr = deployments.tokenB || '';
      }
      
      if (!tokenAAddr || tokenAAddr === '0x0000000000000000000000000000000000000000') {
        addLog('ERROR', 'Token A address not found. Please select Token A from dropdown.');
        alert('Please select Token A from the dropdown first.');
        return;
      }
      
      if (!tokenBAddr || tokenBAddr === '0x0000000000000000000000000000000000000000') {
        addLog('ERROR', 'Token B address not found. Please select Token B from dropdown.');
        alert('Please select Token B from the dropdown first.');
        return;
      }
      
      // Set token addresses in state if not already set
      if (!tokenA || tokenA !== tokenAAddr) {
        setTokenA(tokenAAddr);
      }
      if (!tokenB || tokenB !== tokenBAddr) {
        setTokenB(tokenBAddr);
      }
      
      // Wait a moment for state to update
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const lpAddress = process.env.NEXT_PUBLIC_ETH_LP_ADDRESS || '';
      if (!lpAddress || lpAddress === '0x0000000000000000000000000000000000000000') {
        addLog('ERROR', 'LP contract address not configured');
        return;
      }

      // Set test amounts (100 of each)
      const testAmount = '100';
      setAmountA(testAmount);
      setAmountB(testAmount);
      
      const lpContract = new ethers.Contract(lpAddress, LP_ABI, signer);
      const amountAWei = ethers.parseEther(testAmount);
      const amountBWei = ethers.parseEther(testAmount);
      const userAddress = await signer.getAddress();
      
      addLog('INFO', `Preparing to create LP with ${tokenAAddr.slice(0, 10)}... and ${tokenBAddr.slice(0, 10)}...`);
      
      // Approve tokens if needed (only for ERC20, not ETH)
      if (tokenAAddr !== '0x0000000000000000000000000000000000000000') {
        try {
          const tokenAContract = new ethers.Contract(tokenAAddr, ERC20_ABI, signer);
          const allowance = await tokenAContract.allowance(userAddress, lpAddress);
          if (allowance < amountAWei) {
            addLog('INFO', 'Approving Token A...');
            const approveTx = await tokenAContract.approve(lpAddress, amountAWei);
            await approveTx.wait();
            addLog('SUCCESS', 'Token A approved');
          }
        } catch (error: any) {
          addLog('ERROR', `Token A approval failed: ${error.message}`);
          throw error;
        }
      }
      
      if (tokenBAddr !== '0x0000000000000000000000000000000000000000') {
        try {
          const tokenBContract = new ethers.Contract(tokenBAddr, ERC20_ABI, signer);
          const allowance = await tokenBContract.allowance(userAddress, lpAddress);
          if (allowance < amountBWei) {
            addLog('INFO', 'Approving Token B...');
            const approveTx = await tokenBContract.approve(lpAddress, amountBWei);
            await approveTx.wait();
            addLog('SUCCESS', 'Token B approved');
          }
        } catch (error: any) {
          addLog('ERROR', `Token B approval failed: ${error.message}`);
          throw error;
        }
      }
      
      // Calculate LP first to check if it will work
      try {
        const lpWei = await lpContract.calculateLP(amountAWei, amountBWei);
        addLog('INFO', `Estimated LP tokens: ${ethers.formatEther(lpWei)}`);
      } catch (error: any) {
        addLog('ERROR', `LP calculation failed: ${error.message}`);
        throw error;
      }
      
      // Verify we have the correct token addresses
      addLog('INFO', `Token A: ${tokenAAddr.slice(0, 10)}...`);
      addLog('INFO', `Token B: ${tokenBAddr.slice(0, 10)}...`);
      addLog('INFO', `LP Contract: ${lpAddress.slice(0, 10)}...`);
      
      // Check if LP contract is initialized with these tokens
      try {
        const lpTokenA = await lpContract.tokenA();
        const lpTokenB = await lpContract.tokenB();
        
        addLog('INFO', `LP Contract configured for: ${lpTokenA.slice(0, 10)}... and ${lpTokenB.slice(0, 10)}...`);
        
        // Check if tokens match (order might be different)
        const tokensMatch = 
          (lpTokenA.toLowerCase() === tokenAAddr.toLowerCase() && lpTokenB.toLowerCase() === tokenBAddr.toLowerCase()) ||
          (lpTokenA.toLowerCase() === tokenBAddr.toLowerCase() && lpTokenB.toLowerCase() === tokenAAddr.toLowerCase());
        
        if (!tokensMatch) {
          const errorMsg = `LP contract is configured for different tokens.\n\nLP Contract: ${lpTokenA.slice(0, 10)}... and ${lpTokenB.slice(0, 10)}...\nSelected: ${tokenAAddr.slice(0, 10)}... and ${tokenBAddr.slice(0, 10)}...\n\nPlease select the correct tokens or the LP contract needs to be redeployed.`;
          addLog('ERROR', errorMsg);
          alert(errorMsg);
          return;
        }
      } catch (error: any) {
        addLog('INFO', `Could not verify LP contract tokens: ${error.message}`);
        // Continue anyway - might be a read error
      }
      
      // Check user balances before proceeding
      let userBalanceA = 0n;
      let userBalanceB = 0n;
      
      if (tokenAAddr === '0x0000000000000000000000000000000000000000') {
        userBalanceA = await signer.provider.getBalance(userAddress);
      } else {
        const tokenAContract = new ethers.Contract(tokenAAddr, ERC20_ABI, signer);
        userBalanceA = await tokenAContract.balanceOf(userAddress);
      }
      
      if (tokenBAddr === '0x0000000000000000000000000000000000000000') {
        userBalanceB = await signer.provider.getBalance(userAddress);
      } else {
        const tokenBContract = new ethers.Contract(tokenBAddr, ERC20_ABI, signer);
        userBalanceB = await tokenBContract.balanceOf(userAddress);
      }
      
      if (userBalanceA < amountAWei) {
        addLog('ERROR', `Insufficient Token A balance. Have: ${ethers.formatEther(userBalanceA)}, Need: ${testAmount}`);
        alert(`Insufficient Token A balance. You have ${ethers.formatEther(userBalanceA)}, but need ${testAmount}.`);
        return;
      }
      
      if (userBalanceB < amountBWei) {
        addLog('ERROR', `Insufficient Token B balance. Have: ${ethers.formatEther(userBalanceB)}, Need: ${testAmount}`);
        alert(`Insufficient Token B balance. You have ${ethers.formatEther(userBalanceB)}, but need ${testAmount}.`);
        return;
      }
      
      // Add liquidity
      addLog('INFO', `Creating test LP: ${testAmount} + ${testAmount}`);
      try {
        // Estimate gas first
        let gasEstimate;
        try {
          gasEstimate = await lpContract.addLiquidity.estimateGas(amountAWei, amountBWei, 0n);
          addLog('INFO', `Estimated gas: ${gasEstimate.toString()}`);
        } catch (estimateError: any) {
          addLog('INFO', `Gas estimation failed: ${estimateError.message}`);
          gasEstimate = 500000n; // Use default
        }
        
        const tx = await lpContract.addLiquidity(amountAWei, amountBWei, 0n, {
          gasLimit: gasEstimate * 120n / 100n, // Add 20% buffer
        });
        setTxHash(tx.hash);
        addLog('INFO', `Transaction sent: ${tx.hash}`);
        
        const receipt = await tx.wait();
        addLog('SUCCESS', `Test LP created in block ${receipt.blockNumber}`);
      } catch (txError: any) {
        // Try to get more detailed error
        let errorMsg = 'Unknown error';
        if (txError?.reason) {
          errorMsg = txError.reason;
        } else if (txError?.data) {
          errorMsg = `Transaction reverted: ${txError.data}`;
        } else if (txError?.message) {
          errorMsg = txError.message;
        }
        
        addLog('ERROR', `Create test LP failed: ${errorMsg}`);
        console.error('Full error:', txError);
        alert(`Failed to create LP:\n\n${errorMsg}\n\nCheck console for details.`);
        throw txError;
      }
      
      // Refresh pool info and balances
      await fetchPoolInfo();
      await fetchBalances();
    } catch (error: any) {
      const errorMsg = error?.reason || error?.message || 'Unknown error';
      addLog('ERROR', `Create test LP failed: ${errorMsg}`);
      console.error('Full error:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateLP = async () => {
    if (!amountA || !amountB || !tokenA || !tokenB || !isConnected) {
      setLpEstimate(null);
      return;
    }

    try {
      if (chain === 'ethereum' && signer) {
        const lpAddress = process.env.NEXT_PUBLIC_ETH_LP_ADDRESS || '';
        if (!lpAddress) {
          addLog('ERROR', 'LP contract address not configured');
          return;
        }

        const lpContract = new ethers.Contract(lpAddress, LP_ABI, signer);
        const amountAWei = ethers.parseEther(amountA);
        const amountBWei = ethers.parseEther(amountB);
        const lpWei = await lpContract.calculateLP(amountAWei, amountBWei);
        setLpEstimate(ethers.formatEther(lpWei));
        addLog('INFO', `Estimated LP tokens: ${ethers.formatEther(lpWei)}`);
      } else if (chain === 'solana') {
        addLog('INFO', 'Solana LP calculation (implement with program)');
      }
    } catch (error: any) {
      addLog('ERROR', `LP calculation error: ${error.message}`);
      setLpEstimate(null);
    }
  };

  const handleAddLiquidity = async () => {
    if (!isConnected || !amountA || !amountB || !tokenA || !tokenB) {
      addLog('ERROR', 'Missing required LP parameters');
      return;
    }

    setLoading(true);
    setTxHash(null);

    try {
      if (chain === 'ethereum' && signer) {
        const lpAddress = process.env.NEXT_PUBLIC_ETH_LP_ADDRESS || '';
        const lpContract = new ethers.Contract(lpAddress, LP_ABI, signer);
        const userAddress = await signer.getAddress();

        const amountAWei = ethers.parseEther(amountA);
        const amountBWei = ethers.parseEther(amountB);
        const slippageBps = parseInt(slippage) * 100;
        const minLP = lpEstimate 
          ? BigInt(ethers.parseEther(lpEstimate).toString()) * BigInt(10000 - slippageBps) / BigInt(10000)
          : 0n;

        // Approve tokens if needed with better feedback
        if (tokenA !== '0x0000000000000000000000000000000000000000') {
          const tokenAContract = new ethers.Contract(tokenA, ERC20_ABI, signer);
          const allowance = await tokenAContract.allowance(userAddress, lpAddress);
          if (allowance < amountAWei) {
            addLog('INFO', `Approving token A... (need ${ethers.formatEther(amountAWei)}, have ${ethers.formatEther(allowance)})`);
            const approveTx = await tokenAContract.approve(lpAddress, amountAWei);
            addLog('INFO', `Token A approval tx: ${approveTx.hash}`);
            const approveReceipt = await approveTx.wait();
            addLog('SUCCESS', `Token A approved in block ${approveReceipt.blockNumber}`);
            // Wait a bit for state to update
            await new Promise(resolve => setTimeout(resolve, 1000));
          } else {
            addLog('INFO', `Token A already approved (${ethers.formatEther(allowance)})`);
          }
        }
        
        if (tokenB !== '0x0000000000000000000000000000000000000000') {
          const tokenBContract = new ethers.Contract(tokenB, ERC20_ABI, signer);
          const allowance = await tokenBContract.allowance(userAddress, lpAddress);
          if (allowance < amountBWei) {
            addLog('INFO', `Approving token B... (need ${ethers.formatEther(amountBWei)}, have ${ethers.formatEther(allowance)})`);
            const approveTx = await tokenBContract.approve(lpAddress, amountBWei);
            addLog('INFO', `Token B approval tx: ${approveTx.hash}`);
            const approveReceipt = await approveTx.wait();
            addLog('SUCCESS', `Token B approved in block ${approveReceipt.blockNumber}`);
            // Wait a bit for state to update
            await new Promise(resolve => setTimeout(resolve, 1000));
          } else {
            addLog('INFO', `Token B already approved (${ethers.formatEther(allowance)})`);
          }
        }

        addLog('INFO', `Adding liquidity: ${amountA} ${getTokenByAddress(tokenA)?.symbol || 'TKA'} + ${amountB} ${getTokenByAddress(tokenB)?.symbol || 'TKB'}`);
        addLog('INFO', `Expected LP tokens: ${lpEstimate}`);
        
        // Verify LP contract has correct tokens
        try {
          const [lpTokenA, lpTokenB] = await Promise.all([
            lpContract.tokenA(),
            lpContract.tokenB(),
          ]);
          
          const tokensMatch = 
            (lpTokenA.toLowerCase() === tokenA.toLowerCase() && lpTokenB.toLowerCase() === tokenB.toLowerCase()) ||
            (lpTokenA.toLowerCase() === tokenB.toLowerCase() && lpTokenB.toLowerCase() === tokenA.toLowerCase());
          
          if (!tokensMatch) {
            throw new Error(`LP contract tokens don't match selected tokens. LP: ${lpTokenA.slice(0, 10)}.../${lpTokenB.slice(0, 10)}..., Selected: ${tokenA.slice(0, 10)}.../${tokenB.slice(0, 10)}...`);
          }
        } catch (error: any) {
          addLog('ERROR', `Token verification failed: ${error.message}`);
          throw error;
        }
        
        // Estimate gas first to catch errors early
        try {
          const gasEstimate = await lpContract.addLiquidity.estimateGas(amountAWei, amountBWei, minLP);
          addLog('INFO', `Gas estimate: ${gasEstimate.toString()}`);
        } catch (error: any) {
          const errorMsg = error?.reason || error?.message || 'Unknown error';
          addLog('ERROR', `Gas estimation failed: ${errorMsg}`);
          throw new Error(`Cannot add liquidity: ${errorMsg}. Check: 1) Token balances, 2) LP contract configuration, 3) Token addresses match.`);
        }
        
        const tx = await lpContract.addLiquidity(amountAWei, amountBWei, minLP, {
          gasLimit: 500000, // Set explicit gas limit
        });
        addLog('INFO', `Transaction sent: ${tx.hash}`);
        setTxHash(tx.hash);
        
        addLog('INFO', 'Waiting for confirmation...');
        const receipt = await tx.wait();
        addLog('SUCCESS', `✓ Liquidity added in block ${receipt.blockNumber}`);
        addLog('SUCCESS', `Pool created successfully!`);
        
        // Save pool to factory (for tracking)
        try {
          const tokenAInfo = getTokenByAddress(tokenA);
          const tokenBInfo = getTokenByAddress(tokenB);
          
          await saveLPPool({
            id: `${lpAddress}-${Date.now()}`,
            address: lpAddress,
            tokenA,
            tokenB,
            tokenASymbol: tokenAInfo?.symbol || 'TKA',
            tokenBSymbol: tokenBInfo?.symbol || 'TKB',
            createdAt: Date.now(),
            creator: userAddress,
          });
        } catch (error) {
          console.error('Error saving LP pool:', error);
        }
        
        // Confetti celebration
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#FFFFFF', '#000000'],
        });
        
        // Additional burst
        setTimeout(() => {
          confetti({
            particleCount: 50,
            angle: 60,
            spread: 55,
            origin: { x: 0 },
            colors: ['#FFFFFF', '#000000'],
          });
          confetti({
            particleCount: 50,
            angle: 120,
            spread: 55,
            origin: { x: 1 },
            colors: ['#FFFFFF', '#000000'],
          });
        }, 250);
        
        // Refresh pool info and balances
        await fetchPoolInfo();
        await fetchBalances();
        
        // Clear form after success
        setAmountA('');
        setAmountB('');
        setLpEstimate(null);
      } else if (chain === 'solana') {
        addLog('INFO', 'Solana add liquidity (implement with program)');
      }
    } catch (error: any) {
      addLog('ERROR', `Add liquidity failed: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  if (view === 'list') {
    return (
      <div>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold">LIQUIDITY POOLS</h2>
          <button
            onClick={() => setView('create')}
            className="pixel-button text-xs py-2 px-4"
          >
            + CREATE POOL
          </button>
        </div>
        <LPListView />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold">CREATE LIQUIDITY POOL</h2>
        <button
          onClick={() => setView('list')}
          className="pixel-button text-xs py-2 px-4"
        >
          ← BACK TO POOLS
        </button>
      </div>

      {/* Pool Info */}
      {poolInfo && hasLiquidity && (
        <div className="bg-black text-white mb-2 py-1.5 px-2 border-2 border-black">
          <div className="text-xs font-bold mb-1">POOL INFO</div>
          <div className="text-[10px] space-y-0.5">
            <div className="flex justify-between">
              <span className="text-gray-400">Reserve A:</span>
              <span>{parseFloat(poolInfo.reserveA).toFixed(4)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Reserve B:</span>
              <span>{parseFloat(poolInfo.reserveB).toFixed(4)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Ratio (B/A):</span>
              <span>{poolInfo.ratio}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Total LP:</span>
              <span>{parseFloat(poolInfo.totalSupply).toFixed(4)}</span>
            </div>
          </div>
        </div>
      )}

      {/* LP Fee Setting (only for pool creator) */}
      {hasLiquidity && isCreator && (
        <div className="bg-black text-white mb-2 py-1.5 px-2 border-2 border-black">
          <div className="text-[10px] space-y-1">
            <div className="flex justify-between items-center">
              <span className="text-gray-400">LP Fee:</span>
              <div className="flex gap-2 items-center">
                <input
                  type="number"
                  value={parseInt(lpFee) / 100}
                  onChange={(e) => {
                    const feePercent = parseFloat(e.target.value);
                    if (feePercent >= 0 && feePercent <= 1) {
                      setLpFee((feePercent * 100).toString());
                    }
                  }}
                  min="0"
                  max="1"
                  step="0.01"
                  className="pixel-input text-xs py-1 px-2 w-16"
                  placeholder="0.00"
                />
                <span className="text-[9px]">%</span>
                <button
                  onClick={async () => {
                    if (!signer) return;
                    try {
                      setLoading(true);
                      const lpAddress = process.env.NEXT_PUBLIC_ETH_LP_ADDRESS || '';
                      const lpContract = new ethers.Contract(lpAddress, LP_ABI, signer);
                      const feeBps = BigInt(Math.floor(parseFloat(lpFee)));
                      const tx = await lpContract.setLpFee(feeBps);
                      await tx.wait();
                      addLog('SUCCESS', `LP fee set to ${parseFloat(lpFee) / 100}%`);
                    } catch (error: any) {
                      addLog('ERROR', `Failed to set LP fee: ${error.message}`);
                    } finally {
                      setLoading(false);
                    }
                  }}
                  className="pixel-button text-[9px] py-0.5 px-2"
                  disabled={loading}
                >
                  SET
                </button>
              </div>
            </div>
            <div className="text-[9px] text-gray-500">
              Max 1%. Your 0.4% swap fee is separate.
            </div>
          </div>
        </div>
      )}

      {!hasLiquidity && (
        <div className="bg-black text-white mb-2 py-1.5 px-2 border-2 border-black">
          <div className="text-xs mb-1">No liquidity pool found for this pair</div>
          <div className="text-[10px] text-gray-400">
            Add liquidity to create a new pool or select different tokens
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 mb-2">
        <TokenSelect
          value={tokenA}
          onChange={setTokenA}
          label="TOKEN A"
          excludeAddress={tokenB}
          balance={balanceA}
          showBalance={true}
        />
        <TokenSelect
          value={tokenB}
          onChange={setTokenB}
          label="TOKEN B"
          excludeAddress={tokenA}
          balance={balanceB}
          showBalance={true}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 mb-2">
        <div>
          <label className="block text-xs font-bold mb-1">AMOUNT A</label>
          <input
            type="text"
            value={amountA}
            onChange={(e) => setAmountA(e.target.value)}
            onBlur={calculateLP}
            placeholder="0.0"
            className={`pixel-input text-sm py-2 px-3 ${amountA && parseFloat(amountA) > 0 ? 'amount-disco' : ''}`}
            style={{ color: '#000000' }}
          />
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">AMOUNT B</label>
          <input
            type="text"
            value={amountB}
            onChange={(e) => setAmountB(e.target.value)}
            onBlur={calculateLP}
            placeholder="0.0"
            className={`pixel-input text-sm py-2 px-3 ${amountB && parseFloat(amountB) > 0 ? 'amount-disco' : ''}`}
            style={{ color: '#000000' }}
          />
        </div>
      </div>

      {/* LP Fee Setting (only for pool creator) */}
      {hasLiquidity && (
        <div className="bg-black text-white mb-2 py-1.5 px-2 border-2 border-black">
          <div className="text-[10px] space-y-1">
            <div className="flex justify-between items-center">
              <span className="text-gray-400">LP Fee:</span>
              <div className="flex gap-2 items-center">
                <input
                  type="number"
                  value={parseInt(lpFee) / 100}
                  onChange={(e) => {
                    const feePercent = parseFloat(e.target.value);
                    if (feePercent >= 0 && feePercent <= 1) {
                      setLpFee((feePercent * 100).toString());
                    }
                  }}
                  min="0"
                  max="1"
                  step="0.01"
                  className="pixel-input text-xs py-1 px-2 w-20"
                  placeholder="0.00"
                />
                <span className="text-[9px]">%</span>
                <button
                  onClick={async () => {
                    if (!signer) return;
                    try {
                      const lpAddress = process.env.NEXT_PUBLIC_ETH_LP_ADDRESS || '';
                      const lpContract = new ethers.Contract(lpAddress, LP_ABI, signer);
                      const feeBps = BigInt(Math.floor(parseFloat(lpFee)));
                      const tx = await lpContract.setLpFee(feeBps);
                      await tx.wait();
                      addLog('SUCCESS', `LP fee set to ${parseFloat(lpFee) / 100}%`);
                    } catch (error: any) {
                      addLog('ERROR', `Failed to set LP fee: ${error.message}`);
                    }
                  }}
                  className="pixel-button text-[9px] py-0.5 px-2"
                >
                  SET
                </button>
              </div>
            </div>
            <div className="text-[9px] text-gray-500">
              Max 1%. Your 0.4% swap fee is separate.
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 mb-2">
        <div className="col-span-2">
          {lpEstimate && (
            <div className="bg-black text-white py-1.5 px-2 border-2 border-black">
              <div className="text-xs">
                <span className="font-bold">LP: </span>
                <span>{parseFloat(lpEstimate).toFixed(6)}</span>
                <span className="text-gray-400 ml-1 text-[10px]">(min: {(parseFloat(lpEstimate) * (1 - parseFloat(slippage) / 100)).toFixed(6)})</span>
              </div>
            </div>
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
            className="pixel-input text-sm py-2 px-3"
            style={{ color: '#000000' }}
          />
        </div>
      </div>

      {txHash && (
        <div className="bg-black text-white mb-2 py-1.5 px-2 border-2 border-black">
          <div className="text-xs break-all">
            <span className="font-bold">TX: </span>
            <span className="text-[10px]">{txHash.slice(0, 16)}...</span>
          </div>
        </div>
      )}

      <button
        onClick={handleAddLiquidity}
        disabled={!isConnected || loading || !lpEstimate}
        className="pixel-button w-full text-xs py-2 mt-1"
      >
        {loading ? 'ADDING...' : 'ADD LIQUIDITY'}
      </button>

    </div>
  );
}

