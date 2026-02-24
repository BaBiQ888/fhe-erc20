import hre from "hardhat";
import { parseUnits, formatUnits, getAddress } from "viem";

/**
 * Interact with deployed ARBToken
 * 
 * This script demonstrates various interactions with the ARBToken contract.
 * 
 * Usage:
 *   1. Set CONTRACT_ADDRESS environment variable
 *   2. Run: npx hardhat run scripts/interact.ts --network <network-name>
 * 
 * Environment Variables:
 *   - CONTRACT_ADDRESS: Address of deployed ARBToken
 *   - RECIPIENT_ADDRESS: Address to send tokens to (optional)
 *   - AMOUNT: Amount to transfer (optional)
 */

async function main() {
    console.log("🔗 Starting ARBToken interaction...\n");

    // Get contract address from environment
    const contractAddress = process.env.CONTRACT_ADDRESS;
    if (!contractAddress) {
        throw new Error("CONTRACT_ADDRESS environment variable not set");
    }

    console.log(`📍 Contract Address: ${contractAddress}\n`);

    // Get wallet clients
    const [signer] = await hre.viem.getWalletClients();
    const publicClient = await hre.viem.getPublicClient();

    console.log(`👤 Signer Address: ${signer.account.address}\n`);

    // Get contract instance
    const arbToken = await hre.viem.getContractAt(
        "ARBToken",
        contractAddress as `0x${string}`
    );

    // ============================================================
    //                    READ CONTRACT INFO
    // ============================================================

    console.log("📊 Reading Token Information...");
    console.log("━".repeat(60));

    const [name, symbol, decimals, tokenType] = await arbToken.read.getTokenInfo() as [string, string, number, number];
    const owner = await arbToken.read.owner() as `0x${string}`;
    const minter = await arbToken.read.minter() as `0x${string}`;
    const totalSupply = await arbToken.read.totalSupply() as bigint;

    const tokenTypeName = ["Standard", "FHE_Pub_TotalSupply", "FHE_Pri_TotalSupply"][Number(tokenType)];

    console.log(`Name:           ${name}`);
    console.log(`Symbol:         ${symbol}`);
    console.log(`Decimals:       ${decimals}`);
    console.log(`Token Type:     ${tokenTypeName}`);
    console.log(`Owner:          ${owner}`);
    console.log(`Minter:         ${minter}`);

    if (Number(tokenType) === 0) {
        // Standard mode
        console.log(`Total Supply:   ${formatUnits(totalSupply, Number(decimals))} ${symbol}`);
    } else if (Number(tokenType) === 1) {
        // FHE_Pub mode
        console.log(`Total Supply:   ${formatUnits(totalSupply, Number(decimals))} ${symbol} (public)`);
    } else {
        // FHE_Pri mode
        console.log(`Total Supply:   Encrypted (handle: ${totalSupply})`);
    }

    console.log("━".repeat(60));
    console.log();

    // Check signer's balance
    const signerBalance = await arbToken.read.balanceOf([signer.account.address]) as bigint;

    if (Number(tokenType) === 0) {
        console.log(`💰 Your Balance: ${formatUnits(signerBalance, Number(decimals))} ${symbol}\n`);
    } else {
        console.log(`💰 Your Balance: Encrypted (handle: ${signerBalance})\n`);
    }

    // ============================================================
    //                    EXAMPLE OPERATIONS
    // ============================================================

    console.log("📝 Available Operations:");
    console.log("━".repeat(60));

    // Check if signer is the minter
    const isMinter = getAddress(signer.account.address) === getAddress(minter);
    const isOwner = getAddress(signer.account.address) === getAddress(owner);

    console.log(`✓ You are${isMinter ? "" : " NOT"} the minter`);
    console.log(`✓ You are${isOwner ? "" : " NOT"} the owner`);
    console.log();

    // Example operations based on mode
    if (Number(tokenType) === 0) {
        // Standard Mode
        console.log("Standard Mode Operations:");
        console.log("1. Transfer:     arbToken.write.transfer([recipient, amount])");
        console.log("2. Approve:      arbToken.write.approve([spender, amount])");
        console.log("3. TransferFrom: arbToken.write.transferFrom([from, to, amount])");

        if (isMinter) {
            console.log("4. Mint:         arbToken.write.mint([recipient, amount])");
        }

        console.log("5. Burn:         arbToken.write.burn([amount])");
        console.log("6. BurnFrom:     arbToken.write.burnFrom([from, amount])");
    } else if (Number(tokenType) === 1) {
        // FHE Public Mode
        console.log("FHE Public Mode Operations:");

        if (isMinter) {
            console.log("1. Mint (plaintext): arbToken.write.mint([recipient, amount])");
        }

        console.log("2. Transfer (encrypted): arbToken.write.transfer([to, encryptedAmount, proof])");
        console.log("3. Approve (encrypted):  arbToken.write.approve([spender, encryptedAmount, proof])");
        console.log("4. Burn (plaintext):     arbToken.write.burn([amount])");
    } else {
        // FHE Private Mode
        console.log("FHE Private Mode Operations:");

        if (isMinter) {
            console.log("1. Mint (encrypted): arbToken.write.mint([recipient, encryptedAmount])");
        }

        console.log("2. Transfer (encrypted):        arbToken.write.transfer([to, encryptedAmount, proof])");
        console.log("3. Approve (encrypted):         arbToken.write.approve([spender, encryptedAmount, proof])");
        console.log("4. Request TotalSupply Access:  arbToken.write.requestTotalSupplyAccess()");
    }

    console.log("━".repeat(60));
    console.log();

    // ============================================================
    //                    EXECUTE OPERATION (OPTIONAL)
    // ============================================================

    const recipientAddress = process.env.RECIPIENT_ADDRESS;
    const amount = process.env.AMOUNT;

    if (recipientAddress && amount && Number(tokenType) === 0) {
        // Only demonstrate standard transfer
        console.log("🚀 Executing Transfer...");
        console.log("━".repeat(60));

        const transferAmount = parseUnits(amount, Number(decimals));
        console.log(`Recipient: ${recipientAddress}`);
        console.log(`Amount:    ${amount} ${symbol}`);
        console.log();

        try {
            const hash = await arbToken.write.transfer([
                recipientAddress as `0x${string}`,
                transferAmount,
            ]);

            console.log(`✅ Transaction sent: ${hash}`);
            console.log("⏳ Waiting for confirmation...");

            const receipt = await publicClient.waitForTransactionReceipt({ hash });

            console.log(`✅ Transaction confirmed in block ${receipt.blockNumber}`);
            console.log(`Gas used: ${receipt.gasUsed}`);

            // Check new balances
            const newSignerBalance = await arbToken.read.balanceOf([signer.account.address]) as bigint;
            const recipientBalance = await arbToken.read.balanceOf([recipientAddress as `0x${string}`]) as bigint;

            console.log();
            console.log("📊 Updated Balances:");
            console.log(`Your balance:      ${formatUnits(newSignerBalance, Number(decimals))} ${symbol}`);
            console.log(`Recipient balance: ${formatUnits(recipientBalance, Number(decimals))} ${symbol}`);
        } catch (error: any) {
            console.error("❌ Transfer failed:", error.message);
        }

        console.log("━".repeat(60));
    }

    console.log("\n✨ Interaction completed!");
}

// Execute interaction
main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ Interaction failed:", error);
        process.exit(1);
    });