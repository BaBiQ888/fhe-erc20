// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import "../ConfidentialERC20.sol";
import "../../interfaces/token/IConfidentialERC20Burnable.sol";

/**
 * @title   ConfidentialERC20Burnable
 * @notice  Extension of ConfidentialERC20 that allows burning tokens
 * @dev     Supports both self-burning and burning from another address with allowance
 */
abstract contract ConfidentialERC20Burnable is
    ConfidentialERC20,
    IConfidentialERC20Burnable
{
    /**
     * @notice Burns tokens from the caller's balance (Standard Mode)
     * @param amount Amount to burn
     */
    function burn(uint256 amount) public virtual {
        if (tokenType == TokenType.Standard) {
            _burn(msg.sender, amount);
        } else if (tokenType == TokenType.FHE_Pub_TotalSupply) {
            _burnPubFromPlaintext(msg.sender, amount);
        } else {
            revert("Plaintext burn not supported in Private mode");
        }
    }

    /**
     * @notice Burns tokens from a specified address (Standard Mode)
     * @param from Address to burn tokens from
     * @param amount Amount to burn
     */
    function burnFrom(address from, uint256 amount) public virtual {
        if (tokenType == TokenType.Standard) {
            _spendAllowance(from, msg.sender, amount);
            _burn(from, amount);
        } else if (tokenType == TokenType.FHE_Pub_TotalSupply) {
            // Need to handle encrypted allowance for public amount
            uint64 amount64 = uint64(amount);
            require(amount <= type(uint64).max, "Amount exceeds uint64");

            _spendAllowanceEncrypted(from, msg.sender, amount64);
            _burnPubFromPlaintext(from, amount);
        } else {
            revert("Plaintext burn not supported in Private mode");
        }
    }

    /**
     * @notice Burns encrypted tokens from the caller's balance (FHE Mode)
     * @param amount Encrypted amount to burn
     */
    function burn(euint64 amount) public virtual {
        require(
            tokenType == TokenType.FHE_Pri_TotalSupply,
            "Encrypted burn only for Private mode"
        );
        _isSenderAllowedForAmount(amount);
        _burnEncrypted(msg.sender, amount);
    }

    /**
     * @notice Burns encrypted tokens from a specified address (FHE Mode)
     * @dev Requires allowance from the token owner
     * @param from Address to burn tokens from
     * @param amount Encrypted amount to burn
     */
    function burnFrom(address from, euint64 amount) public virtual {
        require(
            tokenType == TokenType.FHE_Pri_TotalSupply,
            "Encrypted burn only for Private mode"
        );
        _isSenderAllowedForAmount(amount);

        // Update allowance (similar to transferFrom)
        ebool isTransferable = _updateAllowanceEncrypted(
            from,
            msg.sender,
            amount
        );

        // Burn tokens conditionally based on allowance check
        _burnConditional(from, amount, isTransferable);
    }
}
