// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import "@fhevm/solidity/lib/FHE.sol";

interface IConfidentialERC20Mintable {
    /**
     * @notice Mints new tokens to an account
     * @dev Only callable by the minter address
     * @param to Address to mint tokens to
     * @param amount Amount to mint (plaintext)
     */
    function mint(address to, uint256 amount) external;

    /**
     * @notice Mints new tokens to an account (encrypted amount)
     * @param to Address to mint tokens to
     * @param amount Encrypted amount to mint
     */
    function mint(address to, euint64 amount) external;
}
