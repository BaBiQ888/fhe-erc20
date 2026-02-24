// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import "../ConfidentialERC20.sol";
import "../extensions/ConfidentialERC20Mintable.sol";
import "../extensions/ConfidentialERC20Burnable.sol";
import "@fhevm/solidity/lib/FHE.sol";

/**
 * @title ARBToken
 * @notice ARB Token with FHE privacy features
 * @dev Combines ConfidentialERC20 with Mintable and Burnable extensions
 *
 * Token Details:
 * - Name: Arbitrum Token
 * - Symbol: ARB
 * - Decimals: 6 (FHE Mode) / 18 (Standard Mode)
 * - Supports three modes:
 *   - Standard: Regular ERC20 token
 *   - FHE_Pub_TotalSupply: FHE with public total supply
 *   - FHE_Pri_TotalSupply: FHE with private total supply
 */
contract ARBToken is ConfidentialERC20Mintable, ConfidentialERC20Burnable {
    /**
     * @notice Initialize ARB Token
     * @param tokenType_ The mode of the token (Standard/FHE_Pub_TotalSupply/FHE_Pri_TotalSupply)
     * @param minter_ Address authorized to mint tokens
     */
    constructor(
        TokenType tokenType_,
        address minter_
    )
        ConfidentialERC20("Arbitrum Token", "ARB", tokenType_)
        ConfidentialERC20Mintable(minter_)
    {}

    /**
     * @notice Get token information
     * @return name Token name
     * @return symbol Token symbol
     * @return decimals Token decimals
     * @return mode Token type/mode
     */
    function getTokenInfo()
        external
        view
        returns (string memory, string memory, uint8, TokenType)
    {
        return (name(), symbol(), decimals(), tokenType);
    }
}
