// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import "@fhevm/solidity/lib/FHE.sol";

/**
 * @title IConfidentialERC20
 * @notice Interface for the ConfidentialERC20 token standard
 * @dev This interface defines the standard functions for a confidential ERC20 token
 *      using Fully Homomorphic Encryption (FHE)
 */
interface IConfidentialERC20 {
    /**
     * @notice Returns the name of the token
     */
    function name() external view returns (string memory);

    /**
     * @notice Returns the symbol of the token
     */
    function symbol() external view returns (string memory);

    /**
     * @notice Returns the number of decimals
     */
    function decimals() external view returns (uint8);

    /**
     * @notice Returns the total supply (handle as uint256)
     */
    function totalSupply() external view returns (uint256);

    /**
     * @notice Returns the encrypted balance of an account (handle as uint256)
     * @param account Address to query
     * @return Encrypted balance handle as uint256
     */
    function balanceOf(address account) external view returns (uint256);

    /**
     * @notice Returns the encrypted allowance (handle as uint256)
     * @param owner Address of the token owner
     * @param spender Address of the spender
     * @return Encrypted allowance handle as uint256
     */
    function allowance(
        address owner,
        address spender
    ) external view returns (uint256);

    /**
     * @notice Approves a spender to spend encrypted amount
     * @param spender Address of the spender
     * @param encryptedAmount External encrypted amount
     * @param inputProof Proof for encrypted input
     * @return True if successful
     */
    function approve(
        address spender,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external returns (bool);

    /**
     * @notice Transfers encrypted amount to recipient
     * @param to Recipient address
     * @param encryptedAmount External encrypted amount
     * @param inputProof Proof for encrypted input
     * @return True if successful
     */
    function transfer(
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external returns (bool);

    /**
     * @notice Transfers encrypted amount from one address to another
     * @param from Sender address
     * @param to Recipient address
     * @param encryptedAmount External encrypted amount
     * @param inputProof Proof for encrypted input
     * @return True if successful
     */
    function transferFrom(
        address from,
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external returns (bool);

    function requestTotalSupplyAccess() external;
}
