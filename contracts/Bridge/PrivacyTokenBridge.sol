// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@fhevm/solidity/lib/FHE.sol";
import "../interfaces/token/IConfidentialERC20.sol";
import "../interfaces/token/IConfidentialERC20Mintable.sol";
import "../interfaces/token/IConfidentialERC20Burnable.sol";

/**
 * @title   PrivacyTokenBridge
 * @notice  Bridge contract to convert standard ERC20 tokens to confidential FHE-ERC20 tokens
 * @dev     Locks standard tokens and mints equivalent FHE tokens, and vice versa
 */
contract PrivacyTokenBridge is Ownable, Pausable, ReentrancyGuard {
    /// @notice Token pair information
    struct TokenPair {
        address standardToken; // Standard ERC20 address
        address fheToken; // FHE-ERC20 address
        uint8 decimals; // Token decimals
        bool active; // Whether the pair is active
        uint256 totalLocked; // Total standard tokens locked in bridge
    }

    /// @notice Mapping from standard token to token pair
    mapping(address => TokenPair) public tokenPairsByStandard;

    /// @notice Mapping from FHE token to token pair
    mapping(address => TokenPair) public tokenPairsByFHE;

    /// @notice List of all registered token pairs (standard token addresses)
    address[] public allStandardTokenPairs;

    /// @notice List of all registered token pairs (FHE token addresses)
    address[] public allFHETokenPairs;

    /// @notice Emitted when a new token pair is registered
    event TokenPairRegistered(
        address indexed standardToken,
        address indexed fheToken,
        uint8 decimals
    );

    /// @notice Emitted when a token pair is deactivated
    event TokenPairDeactivated(address indexed standardToken);

    /// @notice Emitted when a token pair is reactivated
    event TokenPairReactivated(address indexed standardToken);

    /// @notice Emitted when user deposits standard tokens
    event Deposit(
        address indexed user,
        address indexed standardToken,
        address indexed fheToken,
        uint256 amount
    );

    /// @notice Emitted when user initiates withdrawal
    event WithdrawInitiated(
        address indexed user,
        address indexed fheToken,
        address indexed standardToken,
        euint64 encryptedAmount
    );

    /// @notice Emitted when withdrawal is completed
    event WithdrawCompleted(
        address indexed user,
        address indexed standardToken,
        uint256 amount
    );

    constructor() Ownable(msg.sender) {}

    /**
     * @notice Deposits standard ERC20 tokens and mints equivalent FHE tokens
     * @param standardToken Address of the standard ERC20 token
     * @param amount Amount to deposit (plaintext)
     */
    function deposit(
        address standardToken,
        uint256 amount
    ) external nonReentrant whenNotPaused {
        TokenPair storage pair = tokenPairsByStandard[standardToken];
        require(pair.active, "Token pair not active");
        require(amount > 0, "Amount must be greater than 0");

        // Validate amount fits in uint64 (FHE limitation)
        require(amount <= type(uint64).max, "Amount exceeds uint64 max");

        // Transfer standard tokens from user to bridge
        IERC20(standardToken).transferFrom(msg.sender, address(this), amount);

        // Update locked balance
        pair.totalLocked += amount;

        // Mint equivalent FHE tokens to user (amount fits in uint64 so casting is safe logic-wise,
        // but mint accepts uint256 now)
        IConfidentialERC20Mintable(pair.fheToken).mint(msg.sender, amount);

        emit Deposit(msg.sender, standardToken, pair.fheToken, amount);
    }

    /**
     * @notice Initiates withdrawal by burning FHE tokens
     * @dev The actual withdrawal requires decryption and will be completed in a callback
     * @param fheToken Address of the FHE-ERC20 token
     * @param encryptedAmount Encrypted amount to withdraw
     */
    function withdraw(
        address fheToken,
        euint64 encryptedAmount
    ) external nonReentrant whenNotPaused {
        TokenPair storage pair = tokenPairsByFHE[fheToken];
        require(pair.active, "Token pair not active");

        // Burn FHE tokens from user
        IConfidentialERC20Burnable(fheToken).burnFrom(
            msg.sender,
            encryptedAmount
        );

        emit WithdrawInitiated(
            msg.sender,
            fheToken,
            pair.standardToken,
            encryptedAmount
        );

        // TODO: In production, request Gateway decryption here
        // For now, this is a simplified version
        // The actual implementation would use:
        // Gateway.requestDecryption(encryptedAmount, this.fulfillWithdraw.selector, abi.encode(msg.sender, pair.standardToken));
    }

    /**
     * @notice Completes withdrawal after amount is decrypted
     * @dev This would be called by the Gateway in production
     * @param user Address of the user withdrawing
     * @param standardToken Address of the standard token
     * @param decryptedAmount Decrypted amount to withdraw
     */
    function fulfillWithdraw(
        address user,
        address standardToken,
        uint256 decryptedAmount
    ) external onlyOwner {
        // TODO: In production, add onlyGateway modifier
        TokenPair storage pair = tokenPairsByStandard[standardToken];
        require(pair.active, "Token pair not active");
        require(
            pair.totalLocked >= decryptedAmount,
            "Insufficient locked balance"
        );

        // Update locked balance
        pair.totalLocked -= decryptedAmount;

        // Transfer standard tokens to user
        IERC20(standardToken).transfer(user, decryptedAmount);

        // Note: We don't need to call onBurnFromBridge anymore because
        // the FHE total supply was already updated during burnFrom phase.

        emit WithdrawCompleted(user, standardToken, decryptedAmount);
    }

    /**
     * @notice Registers a new token pair
     * @param standardToken Address of the standard ERC20 token
     * @param fheToken Address of the FHE-ERC20 token
     */
    function registerTokenPair(
        address standardToken,
        address fheToken
    ) external onlyOwner {
        require(standardToken != address(0), "Invalid standard token");
        require(fheToken != address(0), "Invalid FHE token");
        require(
            tokenPairsByStandard[standardToken].standardToken == address(0),
            "Standard token already registered"
        );
        require(
            tokenPairsByFHE[fheToken].fheToken == address(0),
            "FHE token already registered"
        );

        // Get decimals from both tokens
        uint8 standardDecimals = IERC20Metadata(standardToken).decimals();
        uint8 fheDecimals = IConfidentialERC20(fheToken).decimals();

        // Require matching decimals to avoid precision issues
        require(standardDecimals == fheDecimals, "Decimals must match");

        // Only support tokens with 6 decimals or less (euint64 limitation)
        require(standardDecimals <= 6, "Decimals too high");

        TokenPair memory pair = TokenPair({
            standardToken: standardToken,
            fheToken: fheToken,
            decimals: standardDecimals,
            active: true,
            totalLocked: 0
        });

        tokenPairsByStandard[standardToken] = pair;
        tokenPairsByFHE[fheToken] = pair;
        allStandardTokenPairs.push(standardToken);
        allFHETokenPairs.push(fheToken);

        emit TokenPairRegistered(standardToken, fheToken, standardDecimals);
    }

    /**
     * @notice Deactivates a token pair
     * @param standardToken Address of the standard token
     */
    function deactivateTokenPair(address standardToken) external onlyOwner {
        TokenPair storage pair = tokenPairsByStandard[standardToken];
        require(pair.standardToken != address(0), "Token pair not found");
        require(pair.active, "Already deactivated");

        pair.active = false;
        tokenPairsByFHE[pair.fheToken].active = false;

        emit TokenPairDeactivated(standardToken);
    }

    /**
     * @notice Reactivates a token pair
     * @param standardToken Address of the standard token
     */
    function reactivateTokenPair(address standardToken) external onlyOwner {
        TokenPair storage pair = tokenPairsByStandard[standardToken];
        require(pair.standardToken != address(0), "Token pair not found");
        require(!pair.active, "Already active");

        pair.active = true;
        tokenPairsByFHE[pair.fheToken].active = true;

        emit TokenPairReactivated(standardToken);
    }

    /**
     * @notice Pauses all bridge operations
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @notice Unpauses bridge operations
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @notice Gets the FHE token address for a standard token
     * @param standardToken Address of the standard token
     * @return Address of the corresponding FHE token
     */
    function getFHEToken(
        address standardToken
    ) external view returns (address) {
        return tokenPairsByStandard[standardToken].fheToken;
    }

    /**
     * @notice Gets the standard token address for an FHE token
     * @param fheToken Address of the FHE token
     * @return Address of the corresponding standard token
     */
    function getStandardToken(
        address fheToken
    ) external view returns (address) {
        return tokenPairsByFHE[fheToken].standardToken;
    }

    /**
     * @notice Gets all registered token pairs
     * @return Array of standard token addresses
     */
    function getallStandardTokenPairs()
        external
        view
        returns (address[] memory)
    {
        return allStandardTokenPairs;
    }

    /**
     * @notice Gets all registered token pairs
     * @return Array of standard token addresses
     */
    function getallFHETokenPairs() external view returns (address[] memory) {
        return allFHETokenPairs;
    }

    /**
     * @notice Gets the total number of registered token pairs
     * @return Number of token pairs
     */
    function getTokenPairCount() external view returns (uint256) {
        return allStandardTokenPairs.length;
    }

    /**
     * @notice Checks if a token pair is registered and active
     * @param standardToken Address of the standard token
     * @return Whether the pair is active
     */
    function isTokenPairActive(
        address standardToken
    ) external view returns (bool) {
        return tokenPairsByStandard[standardToken].active;
    }
}
