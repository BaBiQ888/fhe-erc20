// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import "@fhevm/solidity/lib/FHE.sol";
import "@fhevm/solidity/config/ZamaConfig.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {
    IERC20Errors
} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";
import {IConfidentialERC20} from "../interfaces/token/IConfidentialERC20.sol";
import {TFHEErrors} from "../utils/TFHEErrors.sol";

/**
 * @title   ConfidentialERC20
 * @notice  This contract implements a Dual Mode ERC20 token.
 *          Mode 1: "Standard" - Works exactly like a regular OpenZeppelin ERC20.
 *          Mode 2: "FHE" - Works as a privacy-preserving token using Zama's FHEVM.
 * @dev     Inherits OpenZeppelin ERC20 for full standard compliance.
 *          Inherits ZamaEthereumConfig for FHE capabilities.
 */
abstract contract ConfidentialERC20 is
    ZamaEthereumConfig,
    ERC20,
    IConfidentialERC20,
    TFHEErrors
{
    /// @notice Token Type Enum
    enum TokenType {
        Standard,
        FHE_Pub_TotalSupply,
        FHE_Pri_TotalSupply
    }

    /// @notice The mode of this token instance
    TokenType public immutable tokenType;

    /// @notice Default minimum balance required to view encrypted total supply (1 token with 6 decimals)
    uint64 public constant DEFAULT_MIN_BALANCE_TO_VIEW = 1 * 10 ** 6;

    /// @notice Total supply of the token
    uint256 internal _pubTotalSupply;

    /// @notice Encrypted total supply for complete privacy (FHE Mode only).
    euint64 internal _encTotalSupply;

    /// @notice FHE Mode: Mapping from `account` address to an encrypted `balance`.
    mapping(address => euint64) internal _encBalances;

    /// @notice FHE Mode: Mapping of the form mapping(account => mapping(spender => allowance)).
    mapping(address => mapping(address => euint64)) internal _encAllowances;

    /**
     * @param name_     Name of the token.
     * @param symbol_   Symbol.
     * @param type_     The mode of the token: 0 for Standard, 1 for FHE.
     */
    constructor(
        string memory name_,
        string memory symbol_,
        TokenType type_
    ) ERC20(name_, symbol_) {
        tokenType = type_;
    }

    // =============================================================
    //                      STANDARD ERC20 OVERRIDES
    // =============================================================

    /**
     * @notice Returns the name of the token.
     */
    function name()
        public
        view
        virtual
        override(ERC20, IConfidentialERC20)
        returns (string memory)
    {
        return super.name();
    }

    /**
     * @notice Returns the symbol of the token.
     */
    function symbol()
        public
        view
        virtual
        override(ERC20, IConfidentialERC20)
        returns (string memory)
    {
        return super.symbol();
    }

    /**
     * @notice Returns the number of decimals used to get its user representation.
     * @dev    Standard Mode: 18 (Default OZ). FHE Mode: 6 (FHE Best Practice).
     */
    function decimals()
        public
        view
        virtual
        override(ERC20, IConfidentialERC20)
        returns (uint8)
    {
        return tokenType == TokenType.Standard ? 18 : 6;
    }

    /**
     * @notice Returns the amount of tokens owned by `account`.
     * @dev    Standard Mode: Returns public balance.
     *         FHE Mode: Returns the handle of the encrypted balance (as uint256).
     */
    function balanceOf(
        address account
    )
        public
        view
        virtual
        override(ERC20, IConfidentialERC20)
        returns (uint256)
    {
        require(account != address(0), "Balance of zero address");
        if (tokenType == TokenType.Standard) {
            return super.balanceOf(account);
        } else {
            // euint64.unwrap returns bytes32, cast to uint256
            return uint256(euint64.unwrap(_encBalances[account]));
        }
    }

    /**
     * @notice Returns the remaining number of tokens that `spender` will be
     *         allowed to spend on behalf of `owner` through {transferFrom}.
     * @dev    Standard Mode: Returns public allowance.
     *         FHE Mode: Returns the handle of the encrypted allowance (as uint256).
     */
    function allowance(
        address owner,
        address spender
    )
        public
        view
        virtual
        override(ERC20, IConfidentialERC20)
        returns (uint256)
    {
        require(owner != address(0), "Allowance of zero address");
        require(spender != address(0), "Allowance of zero address");
        if (tokenType == TokenType.Standard) {
            return super.allowance(owner, spender);
        } else {
            return uint256(euint64.unwrap(_encAllowances[owner][spender]));
        }
    }

    /**
     * @notice Returns the amount of tokens in existence.
     * @dev    Standard Mode: Returns public total supply.
     *         FHE Mode: Returns the handle of the encrypted total supply (as uint256).
     */
    function totalSupply()
        public
        view
        virtual
        override(ERC20, IConfidentialERC20)
        returns (uint256)
    {
        if (tokenType == TokenType.FHE_Pub_TotalSupply) {
            return _pubTotalSupply;
        }
        if (tokenType == TokenType.FHE_Pri_TotalSupply) {
            return uint256(euint64.unwrap(_encTotalSupply));
        }
        return super.totalSupply();
    }

    /**
     * @notice Standard ERC20 transfer.
     * @dev    Standard Mode: Executes standard transfer.
     *         FHE Mode: REVERTS to prevent confusion. Use encrypted transfer instead.
     */
    function transfer(
        address to,
        uint256 value
    ) public virtual override returns (bool) {
        require(to != address(0), "Transfer to zero address");
        if (tokenType == TokenType.Standard) {
            return super.transfer(to, value);
        } else {
            revert("FHE Mode: Use encrypted transfer");
        }
    }

    /**
     * @notice Standard ERC20 allowance approval.
     * @dev    Standard Mode: Executes standard approval.
     *         FHE Mode: REVERTS. Use encrypted approval instead.
     */
    function approve(
        address spender,
        uint256 value
    ) public virtual override returns (bool) {
        require(spender != address(0), "Approve to zero address");
        if (tokenType == TokenType.Standard) {
            return super.approve(spender, value);
        } else {
            revert("FHE Mode: Use encrypted approve");
        }
    }

    /**
     * @notice Standard ERC20 transferFrom.
     * @dev    Standard Mode: Executes standard transferFrom.
     *         FHE Mode: REVERTS. Use encrypted transferFrom instead.
     */
    function transferFrom(
        address from,
        address to,
        uint256 value
    ) public virtual override returns (bool) {
        require(from != address(0), "Transfer from zero address");
        require(to != address(0), "Transfer to zero address");
        if (tokenType == TokenType.Standard) {
            return super.transferFrom(from, to, value);
        } else {
            revert("FHE Mode: Use encrypted transferFrom");
        }
    }

    // =============================================================
    //                      FHE SPECIFIC FUNCTIONS
    // =============================================================

    /**
     * @notice Approve a spender to spend encrypted amount (FHE Overload)
     */
    function approve(
        address spender,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) public virtual returns (bool) {
        require(spender != address(0), "Approve to zero address");
        require(
            tokenType != TokenType.Standard,
            "Standard Mode: Use standard approve"
        );
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        address owner = msg.sender;
        _approveEncrypted(owner, spender, amount);

        emit Approval(owner, spender, uint256(euint64.unwrap(amount)));
        return true;
    }

    /**
     * @notice Transfer encrypted amount to recipient (FHE Overload)
     */
    function transfer(
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) public virtual returns (bool) {
        require(to != address(0), "Transfer to zero address");
        require(
            tokenType != TokenType.Standard,
            "Standard Mode: Use standard transfer"
        );
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);

        /// @dev Make sure the owner has enough tokens.
        ebool canTransfer = FHE.le(amount, _encBalances[msg.sender]);
        _transferEncrypted(msg.sender, to, amount, canTransfer);
        return true;
    }

    /**
     * @notice Transfer encrypted amount from one address to another (FHE Overload)
     */
    function transferFrom(
        address from,
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) public virtual returns (bool) {
        require(to != address(0), "Transfer to zero address");
        require(from != address(0), "Transfer from zero address");
        require(
            tokenType != TokenType.Standard,
            "Standard Mode: Use standard transferFrom"
        );
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        address spender = msg.sender;
        ebool isTransferable = _updateAllowanceEncrypted(from, spender, amount);
        _transferEncrypted(from, to, amount, isTransferable);
        return true;
    }

    // =============================================================
    //                      FHE INTERNAL HELPERS
    // =============================================================

    function _approveEncrypted(
        address owner,
        address spender,
        euint64 amount
    ) internal virtual {
        if (owner == address(0)) {
            revert ERC20InvalidApprover(owner);
        }
        if (spender == address(0)) {
            revert ERC20InvalidSpender(spender);
        }

        _encAllowances[owner][spender] = amount;
        FHE.allowThis(amount);
        FHE.allow(amount, owner);
        FHE.allow(amount, spender);
    }

    function _mintPubFromPlaintext(
        address account,
        uint256 amount
    ) internal virtual {
        require(account != address(0), "Mint to the zero address");
        require(
            tokenType == TokenType.FHE_Pub_TotalSupply,
            "Invalid token type"
        );
        require(amount <= type(uint64).max, "Amount exceeds uint64");

        uint64 amount64 = uint64(amount);

        // Create encrypted amount
        euint64 encAmount = FHE.asEuint64(amount64);
        FHE.allowThis(encAmount);
        FHE.allow(encAmount, account);

        // Update encrypted balance - 直接使用 encAmount
        euint64 newBalanceAccount = FHE.add(_encBalances[account], encAmount);
        _encBalances[account] = newBalanceAccount;
        FHE.allowThis(newBalanceAccount);
        FHE.allow(newBalanceAccount, account);

        // Update encrypted total supply - 也可以使用 encAmount
        _encTotalSupply = FHE.add(_encTotalSupply, encAmount);
        FHE.allowThis(_encTotalSupply);

        _pubTotalSupply += amount;

        // Emit Transfer event with encrypted amount
        emit Transfer(address(0), account, uint256(euint64.unwrap(encAmount)));
    }

    /**
     * @dev Custom FHE minting from plaintext (e.g. from Bridge)
     */
    function _mintEncryptedFromPlaintext(
        address account,
        euint64 amount
    ) internal virtual {
        require(account != address(0), "Mint to the zero address");
        require(
            tokenType == TokenType.FHE_Pri_TotalSupply,
            "Invalid token type"
        );
        euint64 newBalanceAccount = FHE.add(_encBalances[account], amount);
        _encBalances[account] = newBalanceAccount;
        FHE.allowThis(newBalanceAccount);
        FHE.allow(newBalanceAccount, account);

        // Update encrypted total supply
        _encTotalSupply = FHE.add(_encTotalSupply, amount);
        FHE.allowThis(_encTotalSupply);

        // Helper for logic that relies on viewing plaintext Transfer event (if any)
        // We emit the custom FHE event
        emit Transfer(address(0), account, uint256(euint64.unwrap(amount)));
    }

    function _transferEncrypted(
        address from,
        address to,
        euint64 amount,
        ebool isTransferable
    ) internal virtual {
        if (from == address(0)) {
            revert ERC20InvalidSender(from);
        }
        if (to == address(0)) {
            revert ERC20InvalidReceiver(to);
        }

        euint64 transferValue = FHE.select(
            isTransferable,
            amount,
            FHE.asEuint64(0)
        );

        euint64 newBalanceTo = FHE.add(_encBalances[to], transferValue);
        _encBalances[to] = newBalanceTo;
        FHE.allowThis(newBalanceTo);
        FHE.allow(newBalanceTo, to);

        euint64 newBalanceFrom = FHE.sub(_encBalances[from], transferValue);
        _encBalances[from] = newBalanceFrom;
        FHE.allowThis(newBalanceFrom);
        FHE.allow(newBalanceFrom, from);

        emit Transfer(from, to, uint256(euint64.unwrap(transferValue)));
    }

    function _updateAllowanceEncrypted(
        address owner,
        address spender,
        euint64 amount
    ) internal virtual returns (ebool) {
        require(owner != address(0), "Approve from the zero address");
        require(spender != address(0), "Approve to the zero address");
        euint64 currentAllowance = _encAllowances[owner][spender];
        FHE.allowThis(currentAllowance);
        ebool allowedTransfer = FHE.le(amount, currentAllowance);
        ebool canTransfer = FHE.le(amount, _encBalances[owner]);
        ebool isTransferable = FHE.and(canTransfer, allowedTransfer);

        euint64 newAllowance = FHE.select(
            isTransferable,
            FHE.sub(currentAllowance, amount),
            currentAllowance
        );
        _approveEncrypted(owner, spender, newAllowance);

        return isTransferable;
    }

    /**
     * @dev Internal function to burn tokens from an account (FHE)
     */
    function _burnEncrypted(address from, euint64 amount) internal virtual {
        if (from == address(0)) {
            revert ERC20InvalidSender(from);
        }

        // Check if user has enough balance
        ebool canBurn = FHE.le(amount, _encBalances[from]);

        // Burn conditionally
        _burnConditional(from, amount, canBurn);
    }

    /**
     * @dev Internal function to conditionally burn tokens
     */
    function _burnConditional(
        address from,
        euint64 amount,
        ebool isBurnable
    ) internal virtual {
        require(from != address(0), "Burn from the zero address");
        // Select actual burn value: amount if burnable, 0 otherwise
        euint64 burnValue = FHE.select(isBurnable, amount, FHE.asEuint64(0));

        // Update balance
        euint64 newBalance = FHE.sub(_encBalances[from], burnValue);
        _encBalances[from] = newBalance;
        FHE.allowThis(newBalance);
        FHE.allow(newBalance, from);

        // Update encrypted total supply
        _encTotalSupply = FHE.sub(_encTotalSupply, burnValue);
        FHE.allowThis(_encTotalSupply);
        FHE.allow(_encTotalSupply, from);

        emit Transfer(from, address(0), uint256(euint64.unwrap(burnValue)));
    }

    function _burnPubFromPlaintext(
        address account,
        uint256 amount
    ) internal virtual {
        require(account != address(0), "Burn from the zero address");
        require(
            tokenType == TokenType.FHE_Pub_TotalSupply,
            "Invalid token type"
        );
        require(amount <= type(uint64).max, "Amount exceeds uint64");

        uint64 amount64 = uint64(amount);
        // Create encrypted amount
        euint64 encAmount = FHE.asEuint64(amount64);
        FHE.allowThis(encAmount);
        FHE.allow(encAmount, account); // 授权用户解密

        // Update encrypted balance (mixin scalar subtraction)
        euint64 newBalanceAccount = FHE.sub(_encBalances[account], encAmount);
        _encBalances[account] = newBalanceAccount;
        FHE.allowThis(newBalanceAccount);
        FHE.allow(newBalanceAccount, account);

        // Update encrypted total supply (mixin scalar subtraction)
        _encTotalSupply = FHE.sub(_encTotalSupply, encAmount);
        FHE.allowThis(_encTotalSupply);

        _pubTotalSupply -= amount;

        emit Transfer(account, address(0), uint256(euint64.unwrap(encAmount)));
    }

    // Helper for FHE Errors (from TFHEErrors)
    function _isSenderAllowedForAmount(euint64 amount) internal view virtual {
        if (!FHE.isSenderAllowed(amount)) {
            revert TFHESenderNotAllowed();
        }
    }

    // Helper to spend allowance in FHE mode (public amount)
    function _spendAllowanceEncrypted(
        address owner,
        address spender,
        uint64 amount
    ) internal virtual {
        require(owner != address(0), "Approve from the zero address");
        require(spender != address(0), "Approve to the zero address");
        euint64 currentAllowance = _encAllowances[owner][spender];
        euint64 newAllowance = FHE.sub(currentAllowance, amount);
        _approveEncrypted(owner, spender, newAllowance);
    }

    // 用户主动请求访问权限
    function requestTotalSupplyAccess() external {
        require(
            tokenType == TokenType.FHE_Pri_TotalSupply,
            "Only for private mode"
        );
        // 授权当前的totalSupply
        FHE.allow(_encTotalSupply, msg.sender);
    }
}
