const hre = require("hardhat");

/**
 * Fund a wallet with ETH for gas fees
 * Usage: npx hardhat run scripts/fund-wallet.js --network localhost
 */
async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const FEE_RECIPIENT = process.env.FEE_RECIPIENT || "0x6bc6b8b030243e923107370dced0b89862910266";
  
  console.log("Funding wallet:", FEE_RECIPIENT);
  console.log("From:", deployer.address);
  
  const deployerBalance = await deployer.provider.getBalance(deployer.address);
  console.log("Deployer balance:", hre.ethers.formatEther(deployerBalance), "ETH");
  
  // Send 100 ETH to fee recipient for gas
  const amount = hre.ethers.parseEther("100");
  const tx = await deployer.sendTransaction({
    to: FEE_RECIPIENT,
    value: amount,
  });
  
  await tx.wait();
  console.log(`✓ Sent 100 ETH to ${FEE_RECIPIENT}`);
  
  const recipientBalance = await deployer.provider.getBalance(FEE_RECIPIENT);
  console.log("Recipient balance:", hre.ethers.formatEther(recipientBalance), "ETH");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

