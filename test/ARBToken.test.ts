import { expect } from "chai";
import hre from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";
import { parseEther, parseUnits, getAddress } from "viem";

/**
 * ARBToken Test Suite
 * 
 * This test suite covers:
 * 1. Standard Mode (TokenType.Standard)
 * 2. FHE Mode with Public Total Supply (TokenType.FHE_Pub_TotalSupply)
 * 3. FHE Mode with Private Total Supply (TokenType.FHE_Pri_TotalSupply)
 * 
 * Each mode tests:
 * - Deployment
 * - Minting
 * - Transfers
 * - Allowances
 * - Burning
 * - Access control
 */

describe("ARBToken", function () {
    // Token types
    const TokenType = {
        Standard: 0,
        FHE_Pub_TotalSupply: 1,
        FHE_Pri_TotalSupply: 2,
    };

    /**
     * Fixture for Standard Mode ARBToken
     */
    async function deployStandardARBToken() {
        const [owner, minter, user1, user2] = await hre.viem.getWalletClients();
        const publicClient = await hre.viem.getPublicClient();

        const initialSupply = parseEther("1000000"); // 1M ARB

        const arbToken = await hre.viem.deployContract("ARBToken", [
            TokenType.Standard,
            minter.account.address,
            initialSupply,
        ]);

        return {
            arbToken,
            owner,
            minter,
            user1,
            user2,
            publicClient,
            initialSupply,
        };
    }

    /**
     * Fixture for FHE Mode with Public Total Supply
     */
    async function deployFHEPubARBToken() {
        const [owner, minter, user1, user2] = await hre.viem.getWalletClients();
        const publicClient = await hre.viem.getPublicClient();

        const arbToken = await hre.viem.deployContract("ARBToken", [
            TokenType.FHE_Pub_TotalSupply,
            minter.account.address,
            0n, // No initial supply in FHE mode
        ]);

        return {
            arbToken,
            owner,
            minter,
            user1,
            user2,
            publicClient,
        };
    }

    /**
     * Fixture for FHE Mode with Private Total Supply
     */
    async function deployFHEPriARBToken() {
        const [owner, minter, user1, user2] = await hre.viem.getWalletClients();
        const publicClient = await hre.viem.getPublicClient();

        const arbToken = await hre.viem.deployContract("ARBToken", [
            TokenType.FHE_Pri_TotalSupply,
            minter.account.address,
            0n, // No initial supply in FHE mode
        ]);

        return {
            arbToken,
            owner,
            minter,
            user1,
            user2,
            publicClient,
        };
    }

    // ============================================================
    //                    DEPLOYMENT TESTS
    // ============================================================

    describe("Deployment", function () {
        it("Should deploy Standard mode with correct parameters", async function () {
            const { arbToken, owner, minter, initialSupply } = await loadFixture(
                deployStandardARBToken
            );

            expect(await arbToken.read.name()).to.equal("Arbitrum Token");
            expect(await arbToken.read.symbol()).to.equal("ARB");
            expect(await arbToken.read.decimals()).to.equal(18);
            expect(await arbToken.read.tokenType()).to.equal(TokenType.Standard);
            expect(await arbToken.read.owner()).to.equal(
                getAddress(owner.account.address)
            );
            expect(await arbToken.read.minter()).to.equal(
                getAddress(minter.account.address)
            );
            expect(await arbToken.read.totalSupply()).to.equal(initialSupply);
        });

        it("Should deploy FHE_Pub mode with correct parameters", async function () {
            const { arbToken, owner, minter } = await loadFixture(
                deployFHEPubARBToken
            );

            expect(await arbToken.read.name()).to.equal("Arbitrum Token");
            expect(await arbToken.read.symbol()).to.equal("ARB");
            expect(await arbToken.read.decimals()).to.equal(6); // FHE mode uses 6 decimals
            expect(await arbToken.read.tokenType()).to.equal(
                TokenType.FHE_Pub_TotalSupply
            );
            expect(await arbToken.read.owner()).to.equal(
                getAddress(owner.account.address)
            );
            expect(await arbToken.read.minter()).to.equal(
                getAddress(minter.account.address)
            );
            expect(await arbToken.read.totalSupply()).to.equal(0n);
        });

        it("Should deploy FHE_Pri mode with correct parameters", async function () {
            const { arbToken, owner, minter } = await loadFixture(
                deployFHEPriARBToken
            );

            expect(await arbToken.read.name()).to.equal("Arbitrum Token");
            expect(await arbToken.read.symbol()).to.equal("ARB");
            expect(await arbToken.read.decimals()).to.equal(6); // FHE mode uses 6 decimals
            expect(await arbToken.read.tokenType()).to.equal(
                TokenType.FHE_Pri_TotalSupply
            );
            expect(await arbToken.read.owner()).to.equal(
                getAddress(owner.account.address)
            );
            expect(await arbToken.read.minter()).to.equal(
                getAddress(minter.account.address)
            );
            // In private mode, totalSupply returns encrypted handle
            const totalSupplyHandle = await arbToken.read.totalSupply();
            expect(totalSupplyHandle).to.be.a("bigint");
        });

        it("Should revert if deploying FHE mode with initial supply", async function () {
            const [owner, minter] = await hre.viem.getWalletClients();

            await expect(
                hre.viem.deployContract("ARBToken", [
                    TokenType.FHE_Pub_TotalSupply,
                    minter.account.address,
                    parseEther("1000"),
                ])
            ).to.be.rejectedWith("FHE mode: Use mint() function for initial supply");
        });

        it("Should revert if minter is zero address", async function () {
            await expect(
                hre.viem.deployContract("ARBToken", [
                    TokenType.Standard,
                    "0x0000000000000000000000000000000000000000",
                    parseEther("1000"),
                ])
            ).to.be.rejectedWith("Minter cannot be zero address");
        });
    });

    // ============================================================
    //                    STANDARD MODE TESTS
    // ============================================================

    describe("Standard Mode", function () {
        describe("Transfers", function () {
            it("Should transfer tokens between accounts", async function () {
                const { arbToken, owner, user1 } = await loadFixture(
                    deployStandardARBToken
                );

                const transferAmount = parseEther("100");

                await arbToken.write.transfer([user1.account.address, transferAmount]);

                expect(
                    await arbToken.read.balanceOf([user1.account.address])
                ).to.equal(transferAmount);
            });

            it("Should emit Transfer event", async function () {
                const { arbToken, owner, user1, publicClient } = await loadFixture(
                    deployStandardARBToken
                );

                const transferAmount = parseEther("100");

                const hash = await arbToken.write.transfer([
                    user1.account.address,
                    transferAmount,
                ]);

                const receipt = await publicClient.waitForTransactionReceipt({ hash });

                // Check that Transfer event was emitted
                expect(receipt.logs.length).to.be.greaterThan(0);
            });

            it("Should fail if sender has insufficient balance", async function () {
                const { arbToken, user1, user2 } = await loadFixture(
                    deployStandardARBToken
                );

                const transferAmount = parseEther("100");

                await expect(
                    arbToken.write.transfer([user2.account.address, transferAmount], {
                        account: user1.account,
                    })
                ).to.be.rejected;
            });
        });

        describe("Allowances", function () {
            it("Should approve and transferFrom", async function () {
                const { arbToken, owner, user1, user2 } = await loadFixture(
                    deployStandardARBToken
                );

                const approveAmount = parseEther("100");
                const transferAmount = parseEther("50");

                // Owner approves user1
                await arbToken.write.approve([user1.account.address, approveAmount]);

                // Check allowance
                expect(
                    await arbToken.read.allowance([
                        owner.account.address,
                        user1.account.address,
                    ])
                ).to.equal(approveAmount);

                // user1 transfers from owner to user2
                await arbToken.write.transferFrom(
                    [owner.account.address, user2.account.address, transferAmount],
                    { account: user1.account }
                );

                expect(
                    await arbToken.read.balanceOf([user2.account.address])
                ).to.equal(transferAmount);

                // Check remaining allowance
                expect(
                    await arbToken.read.allowance([
                        owner.account.address,
                        user1.account.address,
                    ])
                ).to.equal(approveAmount - transferAmount);
            });
        });

        describe("Minting", function () {
            it("Should allow minter to mint tokens", async function () {
                const { arbToken, minter, user1, initialSupply } = await loadFixture(
                    deployStandardARBToken
                );

                const mintAmount = parseEther("1000");

                await arbToken.write.mint([user1.account.address, mintAmount], {
                    account: minter.account,
                });

                expect(
                    await arbToken.read.balanceOf([user1.account.address])
                ).to.equal(mintAmount);
                expect(await arbToken.read.totalSupply()).to.equal(
                    initialSupply + mintAmount
                );
            });

            it("Should prevent non-minter from minting", async function () {
                const { arbToken, user1, user2 } = await loadFixture(
                    deployStandardARBToken
                );

                const mintAmount = parseEther("1000");

                await expect(
                    arbToken.write.mint([user2.account.address, mintAmount], {
                        account: user1.account,
                    })
                ).to.be.rejectedWith("Only minter can call");
            });
        });

        describe("Burning", function () {
            it("Should allow burning own tokens", async function () {
                const { arbToken, owner, initialSupply } = await loadFixture(
                    deployStandardARBToken
                );

                const burnAmount = parseEther("1000");

                await arbToken.write.burn([burnAmount]);

                expect(
                    await arbToken.read.balanceOf([owner.account.address])
                ).to.equal(initialSupply - burnAmount);
                expect(await arbToken.read.totalSupply()).to.equal(
                    initialSupply - burnAmount
                );
            });

            it("Should allow burning from another account with allowance", async function () {
                const { arbToken, owner, user1 } = await loadFixture(
                    deployStandardARBToken
                );

                const approveAmount = parseEther("1000");
                const burnAmount = parseEther("500");

                // Owner approves user1
                await arbToken.write.approve([user1.account.address, approveAmount]);

                // user1 burns from owner
                await arbToken.write.burnFrom(
                    [owner.account.address, burnAmount],
                    { account: user1.account }
                );

                const initialSupply = parseEther("1000000");
                expect(
                    await arbToken.read.balanceOf([owner.account.address])
                ).to.equal(initialSupply - burnAmount);
            });
        });

        describe("Access Control", function () {
            it("Should allow owner to update minter", async function () {
                const { arbToken, owner, user1 } = await loadFixture(
                    deployStandardARBToken
                );

                await arbToken.write.updateMinter([user1.account.address]);

                expect(await arbToken.read.minter()).to.equal(
                    getAddress(user1.account.address)
                );
            });

            it("Should prevent non-owner from updating minter", async function () {
                const { arbToken, user1, user2 } = await loadFixture(
                    deployStandardARBToken
                );

                await expect(
                    arbToken.write.updateMinter([user2.account.address], {
                        account: user1.account,
                    })
                ).to.be.rejected;
            });
        });
    });

    // ============================================================
    //                FHE PUBLIC MODE TESTS (Basic)
    // ============================================================

    describe("FHE Public Total Supply Mode", function () {
        it("Should allow minter to mint with plaintext amount", async function () {
            const { arbToken, minter, user1 } = await loadFixture(
                deployFHEPubARBToken
            );

            const mintAmount = parseUnits("1000", 6); // 6 decimals for FHE mode

            await arbToken.write.mint([user1.account.address, mintAmount], {
                account: minter.account,
            });

            // Balance returns encrypted handle
            const balanceHandle = await arbToken.read.balanceOf([
                user1.account.address,
            ]);
            expect(balanceHandle).to.be.a("bigint");

            // Total supply is public
            expect(await arbToken.read.totalSupply()).to.equal(mintAmount);
        });

        it("Should allow burning with plaintext amount", async function () {
            const { arbToken, minter, user1 } = await loadFixture(
                deployFHEPubARBToken
            );

            const mintAmount = parseUnits("1000", 6);
            const burnAmount = parseUnits("100", 6);

            // Mint first
            await arbToken.write.mint([user1.account.address, mintAmount], {
                account: minter.account,
            });

            // Burn
            await arbToken.write.burn([burnAmount], {
                account: user1.account,
            });

            // Check total supply decreased
            expect(await arbToken.read.totalSupply()).to.equal(
                mintAmount - burnAmount
            );
        });

        it("Should revert standard transfer in FHE mode", async function () {
            const { arbToken, user1, user2 } = await loadFixture(
                deployFHEPubARBToken
            );

            const transferAmount = parseUnits("100", 6);

            await expect(
                arbToken.write.transfer([user2.account.address, transferAmount], {
                    account: user1.account,
                })
            ).to.be.rejectedWith("FHE Mode: Use encrypted transfer");
        });

        it("Should revert standard approve in FHE mode", async function () {
            const { arbToken, user1, user2 } = await loadFixture(
                deployFHEPubARBToken
            );

            const approveAmount = parseUnits("100", 6);

            await expect(
                arbToken.write.approve([user2.account.address, approveAmount], {
                    account: user1.account,
                })
            ).to.be.rejectedWith("FHE Mode: Use encrypted approve");
        });
    });

    // ============================================================
    //            FHE PRIVATE MODE TESTS (Basic)
    // ============================================================

    describe("FHE Private Total Supply Mode", function () {
        it("Should deploy with encrypted total supply", async function () {
            const { arbToken } = await loadFixture(deployFHEPriARBToken);

            // Total supply returns encrypted handle
            const totalSupplyHandle = await arbToken.read.totalSupply();
            expect(totalSupplyHandle).to.be.a("bigint");
            expect(totalSupplyHandle).to.not.equal(0n); // Should be a valid handle
        });

        it("Should revert plaintext mint in private mode", async function () {
            const { arbToken, minter, user1 } = await loadFixture(
                deployFHEPriARBToken
            );

            const mintAmount = parseUnits("1000", 6);

            await expect(
                arbToken.write.mint([user1.account.address, mintAmount], {
                    account: minter.account,
                })
            ).to.be.rejectedWith("Plaintext mint not supported in Private mode");
        });

        it("Should revert plaintext burn in private mode", async function () {
            const { arbToken, user1 } = await loadFixture(deployFHEPriARBToken);

            const burnAmount = parseUnits("100", 6);

            await expect(
                arbToken.write.burn([burnAmount], {
                    account: user1.account,
                })
            ).to.be.rejectedWith("Plaintext burn not supported in Private mode");
        });

        it("Should allow requesting total supply access", async function () {
            const { arbToken, user1 } = await loadFixture(deployFHEPriARBToken);

            // This should not revert
            await arbToken.write.requestTotalSupplyAccess([], {
                account: user1.account,
            });
        });
    });

    // ============================================================
    //                    UTILITY TESTS
    // ============================================================

    describe("Token Info", function () {
        it("Should return correct token info for Standard mode", async function () {
            const { arbToken } = await loadFixture(deployStandardARBToken);

            const info = (await arbToken.read.getTokenInfo()) as [string, string, number, number];

            expect(info[0]).to.equal("Arbitrum Token"); // name
            expect(info[1]).to.equal("ARB");           // symbol
            expect(info[2]).to.equal(18);              // decimals
            expect(info[3]).to.equal(TokenType.Standard); // tokenType
        });

        it("Should return correct token info for FHE_Pub mode", async function () {
            const { arbToken } = await loadFixture(deployFHEPubARBToken);

            const info = (await arbToken.read.getTokenInfo()) as [string, string, number, number];

            expect(info[0]).to.equal("Arbitrum Token");
            expect(info[1]).to.equal("ARB");
            expect(info[2]).to.equal(6); // FHE uses 6 decimals
            expect(info[3]).to.equal(TokenType.FHE_Pub_TotalSupply);
        });

        it("Should return correct token info for FHE_Pri mode", async function () {
            const { arbToken } = await loadFixture(deployFHEPriARBToken);

            const info = (await arbToken.read.getTokenInfo()) as [string, string, number, number];

            expect(info[0]).to.equal("Arbitrum Token");
            expect(info[1]).to.equal("ARB");
            expect(info[2]).to.equal(6);
            expect(info[3]).to.equal(TokenType.FHE_Pri_TotalSupply);
        });
    });
});