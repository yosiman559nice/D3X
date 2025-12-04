import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";
import { D3xSwap } from "../target/types/d3x_swap";

// Fee recipient wallet address
const FEE_RECIPIENT = new PublicKey("GfYJZY9YMmusWCa3nEkpbmPCysz7JHxC62D74UJ8h4uL");

async function main() {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.D3xSwap as Program<D3xSwap>;
  const admin = provider.wallet;

  console.log("Deploying D3x Swap Program...");
  console.log("Admin:", admin.publicKey.toString());
  console.log("Fee Recipient:", FEE_RECIPIENT.toString());

  // Derive swap PDA
  const [swapPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("swap")],
    program.programId
  );

  console.log("Swap PDA:", swapPda.toString());

  // Initialize the swap program
  try {
    const tx = await program.methods
      .initialize(FEE_RECIPIENT)
      .accounts({
        swap: swapPda,
        admin: admin.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    console.log("Initialization transaction:", tx);
    console.log("Swap program initialized successfully!");
    console.log("Fee recipient:", FEE_RECIPIENT.toString());
    console.log("Fee rate: 0.4% (40 BPS)");
  } catch (error) {
    console.error("Error initializing:", error);
    throw error;
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

