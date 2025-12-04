import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";
import { D3xLp } from "../target/types/d3x_lp";

async function main() {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.D3xLp as Program<D3xLp>;
  const admin = provider.wallet;

  // Token addresses - update these with actual token mint addresses
  const TOKEN_A = new PublicKey("11111111111111111111111111111111"); // Replace with actual token A
  const TOKEN_B = new PublicKey("11111111111111111111111111111111"); // Replace with actual token B

  console.log("Deploying D3x LP Program...");
  console.log("Admin:", admin.publicKey.toString());
  console.log("Token A:", TOKEN_A.toString());
  console.log("Token B:", TOKEN_B.toString());

  // Derive LP PDA
  const [lpPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("lp")],
    program.programId
  );

  console.log("LP PDA:", lpPda.toString());

  // Initialize the LP program
  try {
    const tx = await program.methods
      .initialize(TOKEN_A, TOKEN_B)
      .accounts({
        lp: lpPda,
        admin: admin.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    console.log("Initialization transaction:", tx);
    console.log("LP program initialized successfully!");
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

