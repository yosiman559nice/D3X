const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);
  console.log("Account balance:", (await deployer.provider.getBalance(deployer.address)).toString());

  // Deploy mock ERC20 tokens for testing (remove in production)
  const TokenFactory = await hre.ethers.getContractFactory("MockERC20");
  const tokenA = await TokenFactory.deploy("Token A", "TKA", hre.ethers.parseEther("1000000"));
  await tokenA.waitForDeployment();
  console.log("Token A deployed to:", await tokenA.getAddress());

  const tokenB = await TokenFactory.deploy("Token B", "TKB", hre.ethers.parseEther("1000000"));
  await tokenB.waitForDeployment();
  console.log("Token B deployed to:", await tokenB.getAddress());

  // Fee recipient address (0.4% of all swaps go here)
  const FEE_RECIPIENT = process.env.FEE_RECIPIENT || "0x6bc6b8b030243e923107370dced0b89862910266";
  console.log("Fee recipient:", FEE_RECIPIENT);

  // Deploy D3xLP first (needed for swap contract)
  const LPFactory = await hre.ethers.getContractFactory("D3xLP");
  const lp = await LPFactory.deploy(
    await tokenA.getAddress(),
    await tokenB.getAddress(),
    "D3x LP Token",
    "D3X-LP"
  );
  await lp.waitForDeployment();
  console.log("D3xLP deployed to:", await lp.getAddress());

  // Deploy D3xSwap with LP contract address
  const SwapFactory = await hre.ethers.getContractFactory("D3xSwap");
  const swap = await SwapFactory.deploy(FEE_RECIPIENT, await lp.getAddress());
  await swap.waitForDeployment();
  console.log("D3xSwap deployed to:", await swap.getAddress());
  console.log("Fee recipient set to:", FEE_RECIPIENT);
  console.log("LP contract linked to:", await lp.getAddress());
  
  // Approve swap contract to transfer tokens from LP
  console.log("\nApproving swap contract to use LP reserves...");
  await lp.approveSwapContract(await swap.getAddress());
  console.log("✓ Swap contract approved to transfer tokens from LP");

  // Fund fee recipient with ETH for gas
  console.log("\nFunding fee recipient with ETH for gas...");
  const ethAmount = hre.ethers.parseEther("100");
  const fundTx = await deployer.sendTransaction({
    to: FEE_RECIPIENT,
    value: ethAmount,
  });
  await fundTx.wait();
  const recipientBalance = await deployer.provider.getBalance(FEE_RECIPIENT);
  console.log(`✓ Sent 100 ETH to ${FEE_RECIPIENT}`);
  console.log(`  Balance: ${hre.ethers.formatEther(recipientBalance)} ETH`);

  // Mint tokens to fee recipient (user's wallet) for testing
  console.log("\nMinting test tokens to fee recipient...");
  const testTokenAmount = hre.ethers.parseEther("10000"); // 10,000 tokens each
  await tokenA.mint(FEE_RECIPIENT, testTokenAmount);
  await tokenB.mint(FEE_RECIPIENT, testTokenAmount);
  console.log(`✓ Minted 10,000 Token A and 10,000 Token B to ${FEE_RECIPIENT}`);
  console.log("  Note: LP pool starts empty - add liquidity manually through the UI");

  // Save deployment addresses
  const deploymentInfo = {
    network: hre.network.name,
    deployer: deployer.address,
    feeRecipient: FEE_RECIPIENT,
    tokenA: await tokenA.getAddress(),
    tokenB: await tokenB.getAddress(),
    swap: await swap.getAddress(),
    lp: await lp.getAddress(),
    timestamp: new Date().toISOString(),
  };

  console.log("\n=== Deployment Summary ===");
  console.log(JSON.stringify(deploymentInfo, null, 2));

  // Write to file for frontend use
  const fs = require("fs");
  const path = require("path");
  const deploymentPath = path.join(__dirname, "../..", "frontend", "src", "config", "deployments.json");
  fs.mkdirSync(path.dirname(deploymentPath), { recursive: true });
  fs.writeFileSync(deploymentPath, JSON.stringify(deploymentInfo, null, 2));
  console.log("\nDeployment info saved to:", deploymentPath);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

