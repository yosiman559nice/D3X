const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("D3xSwap", function () {
  let swap, tokenA, tokenB, owner, user1;

  beforeEach(async function () {
    [owner, user1] = await ethers.getSigners();

    // Deploy mock tokens
    const TokenFactory = await ethers.getContractFactory("MockERC20");
    tokenA = await TokenFactory.deploy("Token A", "TKA", ethers.parseEther("1000000"));
    tokenB = await TokenFactory.deploy("Token B", "TKB", ethers.parseEther("1000000"));

    // Deploy swap contract
    const SwapFactory = await ethers.getContractFactory("D3xSwap");
    swap = await SwapFactory.deploy(owner.address);

    // Add initial liquidity
    await tokenA.transfer(swap.target, ethers.parseEther("1000"));
    await tokenB.transfer(swap.target, ethers.parseEther("1000"));
  });

  describe("Swap", function () {
    it("Should execute swap successfully", async function () {
      const amountIn = ethers.parseEther("100");
      await tokenA.approve(swap.target, amountIn);

      const quote = await swap.getQuote(tokenA.target, tokenB.target, amountIn);
      expect(quote).to.be.gt(0);

      await expect(swap.swap(tokenA.target, tokenB.target, amountIn, quote * 95n / 100n))
        .to.emit(swap, "Swap");
    });

    it("Should revert on insufficient liquidity", async function () {
      const amountIn = ethers.parseEther("10000");
      await tokenA.approve(swap.target, amountIn);

      await expect(
        swap.swap(tokenA.target, tokenB.target, amountIn, 0)
      ).to.be.revertedWith("D3xSwap: Insufficient liquidity");
    });

    it("Should revert on high slippage", async function () {
      const amountIn = ethers.parseEther("100");
      await tokenA.approve(swap.target, amountIn);

      const quote = await swap.getQuote(tokenA.target, tokenB.target, amountIn);
      const minAmountOut = quote * 2n; // Unrealistic minimum

      await expect(
        swap.swap(tokenA.target, tokenB.target, amountIn, minAmountOut)
      ).to.be.revertedWith("D3xSwap: Slippage too high");
    });
  });

  describe("Admin functions", function () {
    it("Should allow owner to set fee recipient", async function () {
      await swap.setFeeRecipient(user1.address);
      expect(await swap.feeRecipient()).to.equal(user1.address);
    });

    it("Should allow owner to add admin", async function () {
      await swap.addAdmin(user1.address);
      expect(await swap.admins(user1.address)).to.be.true;
    });
  });
});

