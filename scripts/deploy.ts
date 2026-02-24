import hre from "hardhat";
import { parseEther, formatEther } from "viem";

/**
 * Deploy ARBToken Contract
 * 
 * This script deploys the ARBToken contract with configurable parameters.
 * 
 * Usage:
 *   npx hardhat run scripts/deploy.ts --network <network-name>
 * 
 * Environment Variables (optional):
 *   - TOKEN_TYPE: 0 (Standard), 1 (FHE_Pub_TotalSupply), 2 (FHE_Pri_TotalSupply)
 *   - MINTER_ADDRESS: Address authorized to mint (defaults to deployer)
 *   - INITIAL_SUPPLY: Initial supply in whole tokens (only for Standard mode)
 */

async function main() {
    console.log("🚀 Starting ARBToken deployment...\n");

    // Get deployment parameters from environment or use defaults
    const tokenTypeStr = process.env.TOKEN_TYPE || "1"; // Default to FHE_Pub_TotalSupply
    const tokenType = parseInt(tokenTypeStr);
    const initialSupplyStr = process.env.INITIAL_SUPPLY || "0";

    // Validate token type
    if (tokenType < 0 || tokenType > 2) {
        throw new Error("Invalid TOKEN_TYPE. Must be 0 (Standard), 1 (FHE_Pub_TotalSupply), or 2 (FHE_Pri_TotalSupply)");
    }

    const tokenTypeName = ["Standard", "FHE_Pub_TotalSupply", "FHE_Pri_TotalSupply"][tokenType];

    // Get deployer
    const [deployer] = await hre.viem.getWalletClients();
    const publicClient = await hre.viem.getPublicClient();

    console.log("📋 Deployment Configuration:");
    console.log("━".repeat(50));
    console.log(`Network:        ${hre.network.name}`);
    console.log(`Deployer:       ${deployer.account.address}`);
    console.log(`Token Type:     ${tokenTypeName} (${tokenType})`);

    // Get minter address (defaults to deployer if not specified)
    const minterAddress = (process.env.MINTER_ADDRESS || deployer.account.address) as `0x${string}`;
    console.log(`Minter:         ${minterAddress}`);

    // Get deployer balance
    const balance = await publicClient.getBalance({
        address: deployer.account.address
    });
    console.log(`💰 Deployer Balance: ${formatEther(balance)} ETH\n`);

    // Deploy ARBToken
    console.log("📝 Deploying ARBToken contract...");

    const arbToken = await hre.viem.deployContract("ARBToken", [
        tokenType,
        minterAddress,
    ]);

    console.log(`✅ ARBToken deployed to: ${arbToken.address}\n`);

    // Wait for a few confirmations (optional)
    console.log("⏳ Waiting for confirmations...");
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Verify deployment by reading token info
    console.log("🔍 Verifying deployment...");
    const name = await arbToken.read.name();
    const symbol = await arbToken.read.symbol();
    const decimals = await arbToken.read.decimals();
    const totalSupply = await arbToken.read.totalSupply() as bigint;
    const owner = await arbToken.read.owner();
    const minter = await arbToken.read.minter();

    console.log("\n📊 Token Information:");
    console.log("━".repeat(50));
    console.log(`Name:           ${name}`);
    console.log(`Symbol:         ${symbol}`);
    console.log(`Decimals:       ${decimals}`);
    console.log(`Token Type:     ${tokenTypeName}`);
    console.log(`Owner:          ${owner}`);
    console.log(`Minter:         ${minter}`);

    if (tokenType === 0) {
        console.log(`Total Supply:   ${formatEther(totalSupply)} ARB`);
    } else if (tokenType === 1) {
        console.log(`Total Supply:   ${totalSupply} (public)`);
    } else {
        console.log(`Total Supply:   Encrypted (handle: ${totalSupply})`);
    }
    console.log("━".repeat(50));

    // Save deployment info
    const deploymentInfo = {
        network: hre.network.name,
        contractAddress: arbToken.address,
        deployer: deployer.account.address,
        tokenType: tokenTypeName,
        name,
        symbol,
        decimals,
        owner,
        minter,
        totalSupply: totalSupply.toString(),
        deploymentTime: new Date().toISOString(),
    };

    console.log("\n💾 Deployment Info:");
    console.log(JSON.stringify(deploymentInfo, null, 2));

    console.log("\n✨ Deployment completed successfully!");

    // Print useful next steps
    console.log("\n📝 Next Steps:");
    console.log("━".repeat(50));

    if (tokenType === 0) {
        console.log("• Standard Mode: Token is ready to use");
        console.log(`• Transfer tokens: arbToken.transfer(recipient, amount)`);
    } else {
        console.log("• FHE Mode: Use encrypted operations");
        console.log(`• Mint tokens: arbToken.mint(recipient, amount)`);
        console.log(`• Transfer tokens: arbToken.transfer(recipient, encryptedAmount, proof)`);
    }

    if (hre.network.name !== "hardhat" && hre.network.name !== "hardhatMainnet") {
        console.log(`• Verify on Etherscan:`);
        console.log(`  npx hardhat verify --network ${hre.network.name} ${arbToken.address} ${tokenType} ${minterAddress}`);
    }
    console.log("━".repeat(50));

    return arbToken.address;
}

// Execute deployment
main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ Deployment failed:", error);
        process.exit(1);
    });