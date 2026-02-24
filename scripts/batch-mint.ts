import hre from "hardhat";
import { parseUnits } from "viem";
import {
    sleep,
    waitForTransaction,
    TokenType,
} from "../utils/helpers";

/**
 * Batch Operations Script
 * 
 * This script demonstrates batch minting to multiple addresses.
 * Useful for airdrops or initial distribution.
 * 
 * Usage:
 *   CONTRACT_ADDRESS=0xYourContract \
 *   npx hardhat run scripts/batch-mint.ts --network sepolia
 */

interface MintRecipient {
    address: string;
    amount: string; // Amount in whole tokens
}

async function main() {
    console.log("🚀 Starting Batch Mint Operation...\n");

    // Get contract address from environment
    const contractAddress = process.env.CONTRACT_ADDRESS;
    if (!contractAddress) {
        throw new Error("CONTRACT_ADDRESS environment variable not set");
    }

    // Get wallet clients
    const [minter] = await hre.viem.getWalletClients();
    const publicClient = await hre.viem.getPublicClient();

    console.log(`📍 Contract Address: ${contractAddress}`);
    console.log(`👤 Minter Address:   ${minter.account.address}\n`);

    // Get contract instance
    const arbToken = await hre.viem.getContractAt(
        "ARBToken",
        contractAddress as `0x${string}`
    );

    // Get token info
    const [name, symbol, decimals, tokenType] = await arbToken.read.getTokenInfo() as [string, string, number, number]; const tokenTypeName = ["Standard", "FHE_Pub_TotalSupply", "FHE_Pri_TotalSupply"][Number(tokenType)];

    console.log("📊 Token Information:");
    console.log("━".repeat(60));
    console.log(`Name:        ${name}`);
    console.log(`Symbol:      ${symbol}`);
    console.log(`Decimals:    ${decimals}`);
    console.log(`Token Type:  ${tokenTypeName}`);
    console.log("━".repeat(60));
    console.log();

    // Check if caller is the minter
    const actualMinter = (await arbToken.read.minter()) as `0x${string}`;
    if (actualMinter.toLowerCase() !== minter.account.address.toLowerCase()) {
        throw new Error(`You are not the minter. Minter is: ${actualMinter}`);
    }

    // Validate token type (only Standard and FHE_Pub support plaintext minting)
    if (Number(tokenType) === TokenType.FHE_Pri_TotalSupply) {
        throw new Error("Plaintext batch minting not supported in FHE_Pri mode");
    }

    // ============================================================
    //                    DEFINE RECIPIENTS
    // ============================================================

    // Example recipients - replace with actual addresses
    const recipients: MintRecipient[] = [
        { address: "0x182d817073e9875ed0e0b851a05455415207d38b", amount: "1000" },
        { address: "0x18b0a8a36b1fc05e5e99c1af57d125fa4da97deb", amount: "2000" },
        { address: "0xe58bce1c0b1c594d27ff1c825fc15c475a080a8d", amount: "1500" },
    ];

    // Or load from file
    // const recipients = await loadRecipientsFromFile('recipients.json');

    console.log(`📝 Batch Mint Configuration:`);
    console.log(`Recipients:  ${recipients.length}`);
    console.log(`Batch Size:  ${recipients.length} (processing all at once)`);
    console.log();

    // Calculate total amount
    const totalAmount = recipients.reduce(
        (sum, r) => sum + BigInt(parseUnits(r.amount, Number(decimals))),
        0n
    );

    console.log(`💰 Total to Mint: ${totalAmount} (${Number(decimals)} decimals)\n`);

    // Confirm before proceeding
    console.log("⚠️  WARNING: This will execute real transactions!");
    console.log("Press Ctrl+C to cancel, or wait 5 seconds to continue...\n");
    await sleep(5000);

    // ============================================================
    //                    EXECUTE BATCH MINT
    // ============================================================

    console.log("🔄 Starting batch mint...\n");

    const results = [];
    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < recipients.length; i++) {
        const recipient = recipients[i];
        const amount = parseUnits(recipient.amount, Number(decimals));

        console.log(`[${i + 1}/${recipients.length}] Minting to ${recipient.address}...`);

        try {
            // Execute mint
            const hash = await arbToken.write.mint([
                recipient.address as `0x${string}`,
                amount,
            ]);

            console.log(`  📤 Transaction sent: ${hash}`);
            console.log(`  ⏳ Waiting for confirmation...`);

            // Wait for confirmation
            const receipt = await waitForTransaction(publicClient, hash);

            console.log(`  ✅ Confirmed in block ${receipt.blockNumber}`);
            console.log(`  ⛽ Gas used: ${receipt.gasUsed}\n`);

            results.push({
                recipient: recipient.address,
                amount: recipient.amount,
                hash,
                status: "success",
            });

            successCount++;

            // Add delay between transactions to avoid nonce issues
            if (i < recipients.length - 1) {
                await sleep(1000);
            }
        } catch (error: any) {
            console.log(`  ❌ Failed: ${error.message}\n`);

            results.push({
                recipient: recipient.address,
                amount: recipient.amount,
                error: error.message,
                status: "failed",
            });

            failCount++;
        }
    }

    // ============================================================
    //                    SUMMARY
    // ============================================================

    console.log("\n" + "=".repeat(60));
    console.log("📊 BATCH MINT SUMMARY");
    console.log("=".repeat(60));
    console.log(`Total Recipients:  ${recipients.length}`);
    console.log(`✅ Successful:     ${successCount}`);
    console.log(`❌ Failed:         ${failCount}`);
    console.log("=".repeat(60));

    // Print detailed results
    console.log("\n📋 Detailed Results:");
    console.log("━".repeat(60));

    results.forEach((result, index) => {
        console.log(`\n[${index + 1}] ${result.recipient}`);
        console.log(`    Amount:  ${result.amount} ${symbol}`);
        console.log(`    Status:  ${result.status}`);

        if (result.status === "success" && result.hash) {
            console.log(`    TX Hash: ${result.hash}`);
        } else if (result.status === "failed" && result.error) {
            console.log(`    Error:   ${result.error}`);
        }
    });

    console.log("\n" + "━".repeat(60));

    // Get updated total supply
    const newTotalSupply = await arbToken.read.totalSupply();
    console.log(`\n💰 Updated Total Supply: ${newTotalSupply}`);

    // Save results to file
    const fs = await import("fs");
    const path = await import("path");

    const resultsDir = path.join(process.cwd(), "batch-results");
    if (!fs.existsSync(resultsDir)) {
        fs.mkdirSync(resultsDir, { recursive: true });
    }

    const timestamp = new Date().toISOString().replace(/:/g, "-");
    const filename = `batch-mint-${timestamp}.json`;
    const filepath = path.join(resultsDir, filename);

    fs.writeFileSync(
        filepath,
        JSON.stringify(
            {
                network: hre.network.name,
                contractAddress,
                tokenSymbol: symbol,
                timestamp: new Date().toISOString(),
                totalRecipients: recipients.length,
                successful: successCount,
                failed: failCount,
                results,
            },
            null,
            2
        )
    );

    console.log(`\n💾 Results saved to: ${filepath}`);
    console.log("\n✨ Batch mint completed!");
}

/**
 * Load recipients from JSON file
 */
async function loadRecipientsFromFile(
    filename: string
): Promise<MintRecipient[]> {
    const fs = await import("fs");
    const path = await import("path");

    const filepath = path.join(process.cwd(), filename);
    const data = fs.readFileSync(filepath, "utf-8");
    return JSON.parse(data);
}

// Execute batch mint
main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ Batch mint failed:", error);
        process.exit(1);
    });