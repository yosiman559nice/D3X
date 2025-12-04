// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title D3xLP
 * @dev Liquidity Pool contract for D3x DEX
 * @notice Manages LP token minting/burning and liquidity provision
 */
contract D3xLP is ERC20, Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public tokenA;
    IERC20 public tokenB;

    uint256 public reserveA;
    uint256 public reserveB;

    // LP Fee management (in basis points, 100 = 1%)
    uint256 public lpFeeBps = 0; // Default 0%, creator can set up to 1% (100 bps)
    uint256 public constant MAX_LP_FEE_BPS = 100; // 1% max
    address public creator; // LP pool creator
    uint256 public totalFeesCollected; // Total fees collected for this pool

    // Events
    event LiquidityAdded(
        address indexed provider,
        uint256 amountA,
        uint256 amountB,
        uint256 lpTokens
    );
    event LiquidityRemoved(
        address indexed provider,
        uint256 amountA,
        uint256 amountB,
        uint256 lpTokens
    );
    event FeeCollected(
        address indexed token,
        uint256 amount,
        address indexed recipient
    );
    event FeeSet(uint256 newFeeBps);

    // Admin tracking
    mapping(address => bool) public admins;
    uint256 public totalLPs;
    uint256 public totalLiquidity;

    modifier onlyAdmin() {
        require(admins[msg.sender] || msg.sender == owner(), "D3xLP: Not admin");
        _;
    }

    constructor(
        address _tokenA,
        address _tokenB,
        string memory name,
        string memory symbol
    ) ERC20(name, symbol) Ownable(msg.sender) {
        require(_tokenA != address(0) && _tokenB != address(0), "D3xLP: Invalid tokens");
        require(_tokenA != _tokenB, "D3xLP: Same token");
        tokenA = IERC20(_tokenA);
        tokenB = IERC20(_tokenB);
        creator = msg.sender; // First liquidity provider is the creator
        admins[msg.sender] = true;
    }

    /**
     * @dev Add liquidity to the pool
     * @param amountA Amount of token A to add
     * @param amountB Amount of token B to add
     * @param minLP Minimum LP tokens to receive (slippage protection)
     */
    function addLiquidity(
        uint256 amountA,
        uint256 amountB,
        uint256 minLP
    ) external nonReentrant {
        require(amountA > 0 && amountB > 0, "D3xLP: Invalid amounts");

        uint256 lpAmount;
        if (totalSupply() == 0) {
            // First liquidity provision
            lpAmount = sqrt(amountA * amountB);
        } else {
            // Calculate LP tokens based on proportional share
            uint256 lpFromA = (totalSupply() * amountA) / reserveA;
            uint256 lpFromB = (totalSupply() * amountB) / reserveB;
            lpAmount = lpFromA < lpFromB ? lpFromA : lpFromB;
        }

        require(lpAmount >= minLP, "D3xLP: Slippage too high");
        require(lpAmount > 0, "D3xLP: Insufficient LP");

        // Transfer tokens from user
        tokenA.safeTransferFrom(msg.sender, address(this), amountA);
        tokenB.safeTransferFrom(msg.sender, address(this), amountB);

        // Update reserves
        reserveA += amountA;
        reserveB += amountB;

        // Mint LP tokens
        _mint(msg.sender, lpAmount);

        // Set creator on first liquidity provision
        if (totalSupply() == lpAmount) {
            creator = msg.sender;
        }

        totalLPs++;
        totalLiquidity += amountA + amountB;

        emit LiquidityAdded(msg.sender, amountA, amountB, lpAmount);
    }

    /**
     * @dev Remove liquidity from the pool
     * @param lpAmount Amount of LP tokens to burn
     * @param minAmountA Minimum amount of token A to receive
     * @param minAmountB Minimum amount of token B to receive
     */
    function removeLiquidity(
        uint256 lpAmount,
        uint256 minAmountA,
        uint256 minAmountB
    ) external nonReentrant {
        require(lpAmount > 0, "D3xLP: Invalid amount");
        require(balanceOf(msg.sender) >= lpAmount, "D3xLP: Insufficient LP");

        // Calculate proportional amounts
        uint256 amountA = (reserveA * lpAmount) / totalSupply();
        uint256 amountB = (reserveB * lpAmount) / totalSupply();

        require(amountA >= minAmountA && amountB >= minAmountB, "D3xLP: Slippage too high");

        // Burn LP tokens
        _burn(msg.sender, lpAmount);

        // Update reserves
        reserveA -= amountA;
        reserveB -= amountB;

        // Transfer tokens to user
        tokenA.safeTransfer(msg.sender, amountA);
        tokenB.safeTransfer(msg.sender, amountB);

        totalLiquidity -= (amountA + amountB);

        emit LiquidityRemoved(msg.sender, amountA, amountB, lpAmount);
    }

    /**
     * @dev Get current reserves
     */
    function getReserves() external view returns (uint256 _reserveA, uint256 _reserveB) {
        return (reserveA, reserveB);
    }

    /**
     * @dev Calculate LP tokens for given amounts
     */
    function calculateLP(uint256 amountA, uint256 amountB) external view returns (uint256) {
        if (totalSupply() == 0) {
            return sqrt(amountA * amountB);
        }
        uint256 lpFromA = (totalSupply() * amountA) / reserveA;
        uint256 lpFromB = (totalSupply() * amountB) / reserveB;
        return lpFromA < lpFromB ? lpFromA : lpFromB;
    }

    // Admin functions
    function addAdmin(address admin) external onlyOwner {
        require(admin != address(0), "D3xLP: Invalid address");
        admins[admin] = true;
    }

    function removeAdmin(address admin) external onlyOwner {
        admins[admin] = false;
    }

    function syncReserves() external {
        // Allow anyone to sync reserves (needed for swap contract)
        reserveA = tokenA.balanceOf(address(this));
        reserveB = tokenB.balanceOf(address(this));
    }
    
    /**
     * @dev Approve swap contract to transfer tokens (for swaps)
     * @notice Should be called once after swap contract deployment
     */
    function approveSwapContract(address swapContract) external onlyOwner {
        require(swapContract != address(0), "D3xLP: Invalid swap contract");
        tokenA.approve(swapContract, type(uint256).max);
        tokenB.approve(swapContract, type(uint256).max);
    }

    /**
     * @dev Set LP fee (only creator can set, max 1%)
     */
    function setLpFee(uint256 _feeBps) external {
        require(msg.sender == creator, "D3xLP: Only creator can set fee");
        require(_feeBps <= MAX_LP_FEE_BPS, "D3xLP: Fee too high");
        lpFeeBps = _feeBps;
        emit FeeSet(_feeBps);
    }

    /**
     * @dev Collect fees (only creator can collect)
     * @param token Token to collect fees for
     */
    function collectFees(address token) external nonReentrant {
        require(msg.sender == creator, "D3xLP: Only creator can collect fees");
        require(token == address(tokenA) || token == address(tokenB), "D3xLP: Invalid token");
        
        IERC20 tokenContract = IERC20(token);
        uint256 balance = tokenContract.balanceOf(address(this));
        uint256 reserves = token == address(tokenA) ? reserveA : reserveB;
        uint256 available = balance > reserves ? balance - reserves : 0;
        
        if (available > 0) {
            tokenContract.safeTransfer(creator, available);
            totalFeesCollected += available;
            emit FeeCollected(token, available, creator);
        }
    }

    /**
     * @dev Get accumulated fees for a token
     */
    function getAccumulatedFees(address token) external view returns (uint256) {
        require(token == address(tokenA) || token == address(tokenB), "D3xLP: Invalid token");
        IERC20 tokenContract = IERC20(token);
        uint256 balance = tokenContract.balanceOf(address(this));
        uint256 reserves = token == address(tokenA) ? reserveA : reserveB;
        return balance > reserves ? balance - reserves : 0;
    }

    // View functions for admin panel
    function getStats() external view returns (uint256 lps, uint256 liquidity) {
        return (totalLPs, totalLiquidity);
    }

    // Internal: Square root calculation
    function sqrt(uint256 x) internal pure returns (uint256) {
        if (x == 0) return 0;
        uint256 z = (x + 1) / 2;
        uint256 y = x;
        while (z < y) {
            y = z;
            z = (x / z + z) / 2;
        }
        return y;
    }
}

