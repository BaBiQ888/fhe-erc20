// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import "../ConfidentialERC20.sol";
import "../../interfaces/token/IConfidentialERC20Mintable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title   ConfidentialERC20Mintable
 * @notice  Extension of ConfidentialERC20 that allows minting by authorized addresses
 * @dev     Typically used with a bridge contract that needs to mint tokens
 */
abstract contract ConfidentialERC20Mintable is
    ConfidentialERC20,
    IConfidentialERC20Mintable,
    Ownable
{
    /// @notice Address authorized to mint tokens (e.g., bridge contract)
    address public minter;

    /// @notice Emitted when minter address is updated
    event MinterUpdated(address indexed oldMinter, address indexed newMinter);

    /**
     * @dev Modifier to restrict function access to minter only
     */
    modifier onlyMinter() {
        require(msg.sender == minter, "Only minter can call");
        _;
    }

    /**
     * @param minter_ Address authorized to mint tokens
     */
    constructor(address minter_) Ownable(msg.sender) {
        require(minter_ != address(0), "Minter cannot be zero address");
        minter = minter_;
    }

    function mint(address to, uint256 amount) external virtual onlyMinter {
        require(to != address(0), "Cannot mint to zero address");

        if (tokenType == TokenType.Standard) {
            _mint(to, amount);
        } else if (tokenType == TokenType.FHE_Pub_TotalSupply) {
            _mintPubFromPlaintext(to, amount);
        } else {
            revert("Plaintext mint not supported in Private mode");
        }
    }

    function mint(address to, euint64 amount) external virtual onlyMinter {
        require(to != address(0), "Cannot mint to zero address");
        require(
            tokenType == TokenType.FHE_Pri_TotalSupply,
            "Encrypted mint only for Private mode"
        );
        _mintEncryptedFromPlaintext(to, amount);
    }

    function updateMinter(address newMinter) external virtual onlyOwner {
        _updateMinter(newMinter);
    }

    /**
     * @notice Updates the minter address
     * @dev Can be overridden to add access control (e.g., onlyOwner)
     * @param newMinter New minter address
     */
    function _updateMinter(address newMinter) private {
        require(newMinter != address(0), "Minter cannot be zero address");
        address oldMinter = minter;
        minter = newMinter;
        emit MinterUpdated(oldMinter, newMinter);
    }
}
