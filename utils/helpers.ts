import { formatUnits, parseUnits } from "viem";

/**
 * Utility functions for ARBToken operations
 */

/**
 * Token Type enum
 */
export const TokenType = {
    Standard: 0,
    FHE_Pub_TotalSupply: 1,
    FHE_Pri_TotalSupply: 2,
} as const;

/**
 * Get token type name
 */
export function getTokenTypeName(tokenType: number): string {
    const names = ["Standard", "FHE_Pub_TotalSupply", "FHE_Pri_TotalSupply"];
    return names[tokenType] || "Unknown";
}

/**
 * Format token amount based on token type
 */
export function formatTokenAmount(
    amount: bigint,
    tokenType: number
): string {
    const decimals = tokenType === TokenType.Standard ? 18 : 6;
    return formatUnits(amount, decimals);
}

/**
 * Parse token amount based on token type
 */
export function parseTokenAmount(
    amount: string,
    tokenType: number
): bigint {
    const decimals = tokenType === TokenType.Standard ? 18 : 6;
    return parseUnits(amount, decimals);
}

/**
 * Validate Ethereum address
 */
export function isValidAddress(address: string): boolean {
    return /^0x[a-fA-F0-9]{40}$/.test(address);
}

/**
 * Validate token type
 */
export function isValidTokenType(tokenType: number): boolean {
    return tokenType >= 0 && tokenType <= 2;
}

/**
 * Get decimals for token type
 */
export function getDecimals(tokenType: number): number {
    return tokenType === TokenType.Standard ? 18 : 6;
}

/**
 * Format balance display
 */
export function formatBalanceDisplay(
    balance: bigint,
    tokenType: number,
    symbol: string = "ARB"
): string {
    if (tokenType === TokenType.Standard || tokenType === TokenType.FHE_Pub_TotalSupply) {
        const formatted = formatTokenAmount(balance, tokenType);
        return `${formatted} ${symbol}`;
    } else {
        // FHE Private mode - balance is encrypted
        return `Encrypted (handle: ${balance})`;
    }
}

/**
 * Wait for transaction confirmation with retry
 */
export async function waitForTransaction(
    publicClient: any,
    hash: `0x${string}`,
    confirmations: number = 1,
    timeout: number = 60000
): Promise<any> {
    try {
        const receipt = await publicClient.waitForTransactionReceipt({
            hash,
            confirmations,
            timeout,
        });
        return receipt;
    } catch (error: any) {
        throw new Error(`Transaction failed: ${error.message}`);
    }
}

/**
 * Get gas price with buffer
 */
export async function getGasPriceWithBuffer(
    publicClient: any,
    bufferPercent: number = 10
): Promise<bigint> {
    const gasPrice = await publicClient.getGasPrice();
    const buffer = (gasPrice * BigInt(bufferPercent)) / 100n;
    return gasPrice + buffer;
}

/**
 * Estimate gas with buffer
 */
export async function estimateGasWithBuffer(
    publicClient: any,
    transaction: any,
    bufferPercent: number = 20
): Promise<bigint> {
    const estimatedGas = await publicClient.estimateGas(transaction);
    const buffer = (estimatedGas * BigInt(bufferPercent)) / 100n;
    return estimatedGas + buffer;
}

/**
 * Pretty print transaction receipt
 */
export function printReceipt(receipt: any, tokenType: number): void {
    console.log("\n📄 Transaction Receipt:");
    console.log("━".repeat(60));
    console.log(`Block Number:   ${receipt.blockNumber}`);
    console.log(`Block Hash:     ${receipt.blockHash}`);
    console.log(`Transaction:    ${receipt.transactionHash}`);
    console.log(`Gas Used:       ${receipt.gasUsed}`);
    console.log(`Status:         ${receipt.status === "success" ? "✅ Success" : "❌ Failed"}`);

    if (receipt.logs && receipt.logs.length > 0) {
        console.log(`Events:         ${receipt.logs.length} event(s) emitted`);
    }

    console.log("━".repeat(60));
}

/**
 * Convert wei to ETH
 */
export function weiToEth(wei: bigint): string {
    return formatUnits(wei, 18);
}

/**
 * Convert ETH to wei
 */
export function ethToWei(eth: string): bigint {
    return parseUnits(eth, 18);
}

/**
 * Chunk array into smaller arrays
 */
export function chunkArray<T>(array: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
        chunks.push(array.slice(i, i + size));
    }
    return chunks;
}

/**
 * Sleep utility
 */
export function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retry function with exponential backoff
 */
export async function retry<T>(
    fn: () => Promise<T>,
    retries: number = 3,
    delay: number = 1000
): Promise<T> {
    try {
        return await fn();
    } catch (error) {
        if (retries === 0) throw error;
        await sleep(delay);
        return retry(fn, retries - 1, delay * 2);
    }
}

/**
 * Create deployment summary
 */
export interface DeploymentSummary {
    network: string;
    contractAddress: string;
    deployer: string;
    tokenType: string;
    name: string;
    symbol: string;
    decimals: number;
    owner: string;
    minter: string;
    totalSupply: string;
    deploymentTime: string;
    blockNumber?: bigint;
    transactionHash?: string;
}

export function createDeploymentSummary(
    network: string,
    contractAddress: string,
    deployer: string,
    tokenInfo: any,
    receipt?: any
): DeploymentSummary {
    return {
        network,
        contractAddress,
        deployer,
        tokenType: getTokenTypeName(Number(tokenInfo.tokenType)),
        name: tokenInfo.name,
        symbol: tokenInfo.symbol,
        decimals: Number(tokenInfo.decimals),
        owner: tokenInfo.owner,
        minter: tokenInfo.minter,
        totalSupply: tokenInfo.totalSupply.toString(),
        deploymentTime: new Date().toISOString(),
        blockNumber: receipt?.blockNumber,
        transactionHash: receipt?.transactionHash,
    };
}

/**
 * Save deployment info to file
 */
export async function saveDeploymentInfo(
    filename: string,
    info: DeploymentSummary
): Promise<void> {
    const fs = await import("fs");
    const path = await import("path");

    const deploymentsDir = path.join(process.cwd(), "deployments");

    // Create deployments directory if it doesn't exist
    if (!fs.existsSync(deploymentsDir)) {
        fs.mkdirSync(deploymentsDir, { recursive: true });
    }

    const filepath = path.join(deploymentsDir, filename);
    fs.writeFileSync(filepath, JSON.stringify(info, null, 2));

    console.log(`\n💾 Deployment info saved to: ${filepath}`);
}