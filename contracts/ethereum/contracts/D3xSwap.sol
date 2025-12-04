// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title D3xSwap
 * @dev Minimal DEX swap contract for Ethereum
 * @notice Supports token swaps with slippage protection
 */
contract D3xSwap is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    // Swap fee in basis points (100 = 1%)
    uint256 public constant SWAP_FEE_BPS = 40; // 0.4%
    uint256 public constant MAX_SLIPPAGE_BPS = 1000; // 10% max slippage

    // Events
    event Swap(
        address indexed user,
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        uint256 fee
    );

    event FeeCollected(address indexed token, uint256 amount);

    // Fee recipient address
    address public feeRecipient;
    
    // LP contract address (for using LP reserves)
    address public lpContract;

    // Admin actions tracking
    mapping(address => bool) public admins;
    uint256 public totalSwaps;
    uint256 public totalVolume;

    modifier onlyAdmin() {
        require(admins[msg.sender] || msg.sender == owner(), "D3xSwap: Not admin");
        _;
    }

    constructor(address _feeRecipient, address _lpContract) Ownable(msg.sender) {
        require(_feeRecipient != address(0), "D3xSwap: Invalid fee recipient");
        require(_lpContract != address(0), "D3xSwap: Invalid LP contract");
        feeRecipient = _feeRecipient;
        lpContract = _lpContract;
        admins[msg.sender] = true;
    }

    /**
     * @dev Execute a token swap
     * @param tokenIn Address of input token
     * @param tokenOut Address of output token
     * @param amountIn Amount of input token
     * @param minAmountOut Minimum amount of output token (slippage protection)
     */
    function swap(
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 minAmountOut
    ) external nonReentrant {
        require(tokenIn != address(0) && tokenOut != address(0), "D3xSwap: Invalid token");
        require(tokenIn != tokenOut, "D3xSwap: Same token");
        require(amountIn > 0, "D3xSwap: Invalid amount");
        require(minAmountOut > 0, "D3xSwap: Invalid min amount");

        IERC20 tokenInContract = IERC20(tokenIn);
        IERC20 tokenOutContract = IERC20(tokenOut);

        // Transfer input tokens from user to LP contract
        tokenInContract.safeTransferFrom(msg.sender, lpContract, amountIn);

        // Calculate swap amount using LP contract reserves
        uint256 amountOut = calculateSwapAmount(tokenIn, tokenOut, amountIn);
        require(amountOut >= minAmountOut, "D3xSwap: Slippage too high");

        // Calculate and deduct fee
        uint256 fee = (amountOut * SWAP_FEE_BPS) / 10000;
        uint256 amountOutAfterFee = amountOut - fee;

        // Transfer output tokens from LP contract to user
        require(
            tokenOutContract.balanceOf(lpContract) >= amountOutAfterFee + fee,
            "D3xSwap: Insufficient liquidity"
        );
        tokenOutContract.safeTransferFrom(lpContract, msg.sender, amountOutAfterFee);

        // Transfer fee from LP contract to fee recipient
        if (fee > 0) {
            tokenOutContract.safeTransferFrom(lpContract, feeRecipient, fee);
            emit FeeCollected(tokenOut, fee);
        }
        
        // Update LP reserves (sync after swap)
        ID3xLP(lpContract).syncReserves();

        totalSwaps++;
        totalVolume += amountIn;

        emit Swap(msg.sender, tokenIn, tokenOut, amountIn, amountOutAfterFee, fee);
    }

    /**
     * @dev Calculate swap amount using constant product formula
     * @notice Simplified AMM formula: x * y = k
     * @notice Uses LP contract reserves
     */
    function calculateSwapAmount(
        address tokenIn,
        address tokenOut,
        uint256 amountIn
    ) public view returns (uint256) {
        // Get reserves from LP contract
        (uint256 reserveA, uint256 reserveB) = ID3xLP(lpContract).getReserves();
        
        // Determine which reserve is which token
        address tokenA = ID3xLP(lpContract).tokenA();
        address tokenB = ID3xLP(lpContract).tokenB();
        
        uint256 reserveIn;
        uint256 reserveOut;
        
        if (tokenIn == tokenA && tokenOut == tokenB) {
            reserveIn = reserveA;
            reserveOut = reserveB;
        } else if (tokenIn == tokenB && tokenOut == tokenA) {
            reserveIn = reserveB;
            reserveOut = reserveA;
        } else {
            revert("D3xSwap: Token pair not in LP");
        }

        require(reserveIn > 0 && reserveOut > 0, "D3xSwap: Insufficient reserves");

        // Constant product formula: (x + dx) * (y - dy) = x * y
        // dy = (y * dx) / (x + dx)
        uint256 numerator = reserveOut * amountIn;
        uint256 denominator = reserveIn + amountIn;
        return numerator / denominator;
    }

    /**
     * @dev Get quote for swap
     */
    function getQuote(
        address tokenIn,
        address tokenOut,
        uint256 amountIn
    ) external view returns (uint256 amountOut) {
        return calculateSwapAmount(tokenIn, tokenOut, amountIn);
    }

    // Admin functions
    function setFeeRecipient(address _feeRecipient) external onlyAdmin {
        require(_feeRecipient != address(0), "D3xSwap: Invalid address");
        feeRecipient = _feeRecipient;
    }

    function addAdmin(address admin) external onlyOwner {
        require(admin != address(0), "D3xSwap: Invalid address");
        admins[admin] = true;
    }

    function removeAdmin(address admin) external onlyOwner {
        admins[admin] = false;
    }

    function emergencyWithdraw(address token, uint256 amount) external onlyOwner {
        IERC20(token).safeTransfer(owner(), amount);
    }

    // View functions for admin panel
    function getStats() external view returns (uint256 swaps, uint256 volume) {
        return (totalSwaps, totalVolume);
    }

    function getReserves(address token) external view returns (uint256) {
        (uint256 reserveA, uint256 reserveB) = ID3xLP(lpContract).getReserves();
        address tokenA = ID3xLP(lpContract).tokenA();
        address tokenB = ID3xLP(lpContract).tokenB();
        
        if (token == tokenA) {
            return reserveA;
        } else if (token == tokenB) {
            return reserveB;
        }
        return 0;
    }
    
    /**
     * @dev Set LP contract address (admin only)
     */
    function setLpContract(address _lpContract) external onlyAdmin {
        require(_lpContract != address(0), "D3xSwap: Invalid LP contract");
        lpContract = _lpContract;
    }
}

/**
 * @dev Interface for D3xLP contract
 */
interface ID3xLP {
    function getReserves() external view returns (uint256, uint256);
    function tokenA() external view returns (address);
    function tokenB() external view returns (address);
    function syncReserves() external;
}

