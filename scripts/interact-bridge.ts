import hre from "hardhat";
import { formatUnits, parseUnits, getAddress } from "viem";
import { waitForTransaction } from "../utils/helpers";

/**
 * Interact with PrivacyTokenBridge
 * 
 * Usage:
 *   BRIDGE_ADDRESS=0x... STANDARD_TOKEN=0x... FHE_TOKEN=0x... \
 *   npx hardhat run scripts/interact-bridge.ts --network <network-name>
 */

async function main() {
    console.log("🔗 Starting Bridge Interaction...\n");

    const bridgeAddress = process.env.BRIDGE_ADDRESS;
    const standardTokenAddress = process.env.STANDARD_TOKEN;
    const fheTokenAddress = process.env.FHE_TOKEN;

    if (!bridgeAddress) throw new Error("BRIDGE_ADDRESS env var not set");
    if (!standardTokenAddress) console.warn("⚠️ STANDARD_TOKEN env var not set (some ops may fail)");
    if (!fheTokenAddress) console.warn("⚠️ FHE_TOKEN env var not set (some ops may fail)");

    // Get wallet clients
    const [deployer] = await hre.viem.getWalletClients();
    const publicClient = await hre.viem.getPublicClient();

    console.log(`📍 Bridge Address:   ${bridgeAddress}`);
    console.log(`👤 Signer Address:   ${deployer.account.address}\n`);

    const bridge = await hre.viem.getContractAt(
        "PrivacyTokenBridge",
        bridgeAddress as `0x${string}`
    );

    // ============================================================
    //                    REGISTER PAIR
    // ============================================================

    if (standardTokenAddress && fheTokenAddress) {
        console.log("📝 Checking Token Pair Registration...");

        let isActive = false;
        try {
            isActive = await bridge.read.isTokenPairActive([standardTokenAddress as `0x${string}`]) as boolean;
        } catch (e) {
            // Might fail if not registered at all (depending on implementation specifics, but here it's a mapping so returns false)
        }

        if (!isActive) {
            console.log("   Pair not active. Registering...");
            try {
                const hash = await bridge.write.registerTokenPair([
                    standardTokenAddress as `0x${string}`,
                    fheTokenAddress as `0x${string}`
                ]);
                console.log(`   Tx Sent: ${hash}`);
                await waitForTransaction(publicClient, hash);
                console.log("   ✅ Pair Registered!");
            } catch (e: any) {
                console.error(`   ❌ Registration Failed: ${e.message}`);
            }
        } else {
            console.log("   ✅ Pair is already active.");
        }
    }
    console.log();

    // ============================================================
    //                    DEPOSIT (Standard -> FHE)
    // ============================================================

    // Only proceed if AMOUNT provided
    if (process.env.AMOUNT && standardTokenAddress) {
        const amountStr = process.env.AMOUNT;
        console.log(`💰 Attempting Deposit of ${amountStr} tokens...`);

        const standardToken = await hre.viem.getContractAt(
            "ERC20",
            standardTokenAddress as `0x${string}`
        );

        const decimals = await standardToken.read.decimals() as number;
        const amount = parseUnits(amountStr, decimals) as bigint;

        // Check allowance
        const allowance = await standardToken.read.allowance([
            deployer.account.address,
            bridgeAddress as `0x${string}`
        ]) as bigint;

        if (allowance < amount) {
            console.log("   Approving Bridge...");
            const hash = await standardToken.write.approve([
                bridgeAddress as `0x${string}`,
                amount
            ]);
            await waitForTransaction(publicClient, hash);
            console.log("   ✅ Approved!");
        }

        console.log("   Depositing...");
        try {
            const hash = await bridge.write.deposit([
                standardTokenAddress as `0x${string}`,
                amount
            ]);
            console.log(`   Tx Sent: ${hash}`);
            await waitForTransaction(publicClient, hash);
            console.log("   ✅ Deposit Successful!");
        } catch (e: any) {
            console.error(`   ❌ Deposit Failed: ${e.message}`);
        }
    }

    // ============================================================
    //                    WITHDRAW (FHE -> Standard)
    // ============================================================

    // Note: FHE Withdraw requires encrypted input. 
    // This script demonstrates the pattern but actual encrypted input generation 
    // requires FHEVM client-side library which runs in browser/node context with TFHE keys.
    // For simplicity, we will skip the encrypted withdraw call here as it requires complex setup 
    // (mocking encrypted input or using real TFHE instance).

    console.log("\n⚠️  Note: Withdraw requires FHE encrypted input generation.");
    console.log("   Use the frontend dApp to generate valid encrypted inputs for withdrawal.");

    // However, we can simulate the "Gateway" part of fulfilling a withdrawal 
    // if FULFILL_WITHDRAW_USER and FULFILL_AMOUNT are set.

    if (process.env.FULFILL_WITHDRAW_USER && process.env.FULFILL_AMOUNT && standardTokenAddress) {
        console.log("\n🔓 Simulating Gateway Withdrawal Fulfillment...");
        const user = process.env.FULFILL_WITHDRAW_USER;
        const amountStr = process.env.FULFILL_AMOUNT;

        // We need decimals again
        const standardToken = await hre.viem.getContractAt(
            "ERC20",
            standardTokenAddress as `0x${string}`
        );
        const decimals = await standardToken.read.decimals() as number;
        const amount = parseUnits(amountStr, decimals) as bigint;

        try {
            const hash = await bridge.write.fulfillWithdraw([
                user as `0x${string}`,
                standardTokenAddress as `0x${string}`,
                amount
            ]);
            console.log(`   Tx Sent: ${hash}`);
            await waitForTransaction(publicClient, hash);
            console.log("   ✅ Withdraw Fulfilled (Standard Tokens released)!");
        } catch (e: any) {
            console.error(`   ❌ Fulfill Failed: ${e.message}`);
        }
    }

    console.log("\n✨ Interaction Script Finished");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ Script failed:", error);
        process.exit(1);
    });
