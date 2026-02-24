import hre from "hardhat";
import { formatEther } from "viem";

/**
 * Deploy PrivacyTokenBridge Contract
 * 
 * Usage:
 *   npx hardhat run scripts/deploy-bridge.ts --network <network-name>
 */

async function main() {
    console.log("🚀 Starting PrivacyTokenBridge deployment...\n");

    const [deployer] = await hre.viem.getWalletClients();
    const publicClient = await hre.viem.getPublicClient();

    console.log("📋 Deployment Configuration:");
    console.log("━".repeat(50));
    console.log(`Network:        ${hre.network.name}`);
    console.log(`Deployer:       ${deployer.account.address}`);

    const balance = await publicClient.getBalance({
        address: deployer.account.address
    });
    console.log(`💰 Deployer Balance: ${formatEther(balance)} ETH\n`);

    // Deploy Bridge
    console.log("📝 Deploying PrivacyTokenBridge...");

    const bridge = await hre.viem.deployContract("PrivacyTokenBridge", []); // No constructor args

    console.log(`✅ PrivacyTokenBridge deployed to: ${bridge.address}\n`);

    console.log("⏳ Waiting for confirmations...");
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Save deployment info
    const deploymentInfo = {
        network: hre.network.name,
        contractAddress: bridge.address,
        deployer: deployer.account.address,
        deploymentTime: new Date().toISOString(),
    };

    console.log("\n💾 Deployment Info:");
    console.log(JSON.stringify(deploymentInfo, null, 2));

    console.log("\n✨ Bridge deployment completed!");

    if (hre.network.name !== "hardhat" && hre.network.name !== "hardhatMainnet") {
        console.log(`\n• Verify on Etherscan:`);
        console.log(`  npx hardhat verify --network ${hre.network.name} ${bridge.address}`);
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ Deployment failed:", error);
        process.exit(1);
    });
