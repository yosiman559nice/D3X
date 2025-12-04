const hre = require("hardhat");

/**
 * Setup script to mint test tokens to a user address
 * Run this after deploying contracts to give yourself test tokens
 */
async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Setting up test tokens with account:", deployer.address);

  // Load deployment info
  const fs = require("fs");
  const path = require("path");
  const deploymentPath = path.join(__dirname, "../..", "frontend", "src", "config", "deployments.json");
  
  if (!fs.existsSync(deploymentPath)) {
    console.error("Deployment file not found. Please deploy contracts first.");
    process.exit(1);
  }

  const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
  const tokenAAddress = deployment.tokenA;
  const tokenBAddress = deployment.tokenB;

  if (!tokenAAddress || !tokenBAddress) {
    console.error("Token addresses not found in deployment file.");
    process.exit(1);
  }

  // Get token contracts
  const TokenFactory = await hre.ethers.getContractFactory("MockERC20");
  const tokenA = TokenFactory.attach(tokenAAddress);
  const tokenB = TokenFactory.attach(tokenBAddress);

  // Amount to mint (1000 tokens)
  const amount = hre.ethers.parseEther("1000");

  // Mint tokens to deployer
  console.log("\nMinting test tokens...");
  const txA = await tokenA.mint(deployer.address, amount);
  await txA.wait();
  console.log(`✓ Minted 1000 Token A to ${deployer.address}`);

  const txB = await tokenB.mint(deployer.address, amount);
  await txB.wait();
  console.log(`✓ Minted 1000 Token B to ${deployer.address}`);

  // Check balances
  const balanceA = await tokenA.balanceOf(deployer.address);
  const balanceB = await tokenB.balanceOf(deployer.address);
  
  console.log("\n=== Token Balances ===");
  console.log(`Token A: ${hre.ethers.formatEther(balanceA)}`);
  console.log(`Token B: ${hre.ethers.formatEther(balanceB)}`);

  // Add initial liquidity to swap contract
  console.log("\nAdding initial liquidity to swap contract...");
  const swapAddress = deployment.swap;
  if (swapAddress) {
    const swapAmount = hre.ethers.parseEther("100");
    
    // Approve swap contract
    await tokenA.approve(swapAddress, swapAmount);
    await tokenB.approve(swapAddress, swapAmount);
    
    // Transfer tokens to swap contract (simulating initial liquidity)
    await tokenA.transfer(swapAddress, swapAmount);
    await tokenB.transfer(swapAddress, swapAmount);
    
    console.log(`✓ Added 100 Token A and 100 Token B to swap contract`);
    console.log(`  Swap contract: ${swapAddress}`);
  }

  console.log("\n=== Setup Complete ===");
  console.log("You can now:");
  console.log("1. Connect MetaMask with this account");
  console.log("2. Add tokens to MetaMask using addresses:");
  console.log(`   Token A: ${tokenAAddress}`);
  console.log(`   Token B: ${tokenBAddress}`);
  console.log("3. Start swapping!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

