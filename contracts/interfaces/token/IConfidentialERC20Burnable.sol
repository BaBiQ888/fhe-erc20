// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import "@fhevm/solidity/lib/FHE.sol";

interface IConfidentialERC20Burnable {
    /**
     * @notice Burns encrypted tokens from the caller's balance
     * @param amount Encrypted amount to burn
     */
    function burn(euint64 amount) external;

    /**
     * @notice Burns tokens from the caller's balance
     * @param amount Amount to burn
     */
    function burn(uint256 amount) external;

    /**
     * @notice Burns encrypted tokens from a specified address
     * @dev Requires allowance from the token owner
     * @param from Address to burn tokens from
     * @param amount Encrypted amount to burn
     */
    function burnFrom(address from, euint64 amount) external;

    /**
     * @notice Burns tokens from a specified address
     * @param from Address to burn tokens from
     * @param amount Amount to burn
     */
    function burnFrom(address from, uint256 amount) external;
}
