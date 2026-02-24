# FHE-ERC20 Privacy Token System

> Privacy-preserving ERC20 token implementation using Fully Homomorphic Encryption (FHE) powered by Zama's FHEVM.

[![Solidity](https://img.shields.io/badge/Solidity-0.8.24-blue)](https://soliditylang.org/)
[![License](https://img.shields.io/badge/License-BSD--3--Clause--Clear-green)](LICENSE)
[![FHEVM](https://img.shields.io/badge/FHEVM-0.10.0-purple)](https://github.com/zama-ai/fhevm)

## 🌟 Features

- **🔒 Complete Privacy**: Balances and allowances are fully encrypted using FHE
- **🌉 Bridge System**: Convert standard ERC20 ↔ confidential FHE-ERC20 tokens
- **🔐 Access Control**: Fine-grained permissions via FHEVM's access control
- **📊 Event Tracking**: Encrypted amounts in events for authorized decryption
- **⚡ Gas Efficient**: Optimized for minimal gas consumption
- **🛡️ Security First**: Pausable, ReentrancyGuard, and comprehensive error handling

## 📁 Project Structure

```
contracts/
├── interfaces/
│   └── token/
│       ├── IConfidentialERC20.sol          # Base FHE-ERC20 interface
│       ├── IConfidentialERC20Mintable.sol  # Mintable extension interface
│       └── IConfidentialERC20Burnable.sol  # Burnable extension interface
│
├── token/
│   ├── ConfidentialERC20.sol               # Core implementation
│   ├── extensions/
│   │   ├── ConfidentialERC20Mintable.sol   # Minting functionality
│   │   └── ConfidentialERC20Burnable.sol   # Burning functionality
│   └── examples/
│       ├── MyConfidentialToken.sol         # Generic example
│       └── fhUSDT.sol                      # Confidential USDT
│
├── bridge/
│   └── PrivacyTokenBridge.sol              # Standard ↔ FHE bridge
│
└── utils/
    └── TFHEErrors.sol                      # FHE-specific errors
```

## 🚀 Quick Start

### Prerequisites

- Node.js >= 20.0.0
- npm or yarn

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd fhe

# Install dependencies
npm install

# Compile contracts
npx hardhat compile
```

### Run Tests

```bash
npx hardhat test
```

## 📚 Core Contracts

### 1. ConfidentialERC20

Base implementation of FHE-ERC20 token with encrypted balances and allowances.

**Location**: `contracts/token/ConfidentialERC20.sol`

**Key Features**:
- ✅ Encrypted balances (`euint64`)
- ✅ Encrypted allowances
- ✅ Privacy-preserving transfers using `FHE.select()`
- ✅ Access control via `FHE.allow()` and `FHE.isSenderAllowed()`
- ✅ Events with encrypted amounts for authorized decryption

**Example**:
```solidity
import "./token/ConfidentialERC20.sol";

contract MyToken is ConfidentialERC20 {
    constructor() ConfidentialERC20("My Token", "MTK") {
        _totalSupply = 1000000;
        _unsafeMint(msg.sender, 1000000);
    }
}
```

### 2. PrivacyTokenBridge

Bridge contract to convert standard ERC20 ↔ FHE-ERC20 tokens.

**Location**: `contracts/bridge/PrivacyTokenBridge.sol`

**Key Features**:
- ✅ **Deposit**: Lock standard tokens → mint FHE tokens
- ✅ **Withdraw**: Burn FHE tokens → unlock standard tokens
- ✅ Token pair registry with activation control
- ✅ Emergency pause mechanism
- ✅ Only supports tokens with ≤ 6 decimals (euint64 limitation)

**Workflow**:
```
Standard ERC20 (USDT) ←→ Bridge ←→ FHE-ERC20 (fhUSDT)
     (Public)            (Vault)       (Private)
```

## 🔧 Usage Examples

### Deploy a Confidential Token

```solidity
// 1. Deploy the bridge
PrivacyTokenBridge bridge = new PrivacyTokenBridge();

// 2. Deploy fhUSDT with bridge as minter
fhUSDT token = new fhUSDT(address(bridge));

// 3. Register token pair (USDT ↔ fhUSDT)
bridge.registerTokenPair(
    0x1234...USDT,  // Standard USDT address
    address(token)   // fhUSDT address
);
```

### Deposit (Public → Private)

```solidity
// User approves USDT to bridge
IERC20(usdt).approve(address(bridge), 1000 * 1e6);

// User deposits USDT, receives fhUSDT
bridge.deposit(usdt, 1000 * 1e6);

// User's fhUSDT balance is now encrypted
euint64 balance = fhUSDT.balanceOf(msg.sender);
```

### Transfer (Private → Private)

```solidity
// Encrypt the transfer amount
euint64 amount = FHE.asEuint64(100 * 1e6);

// Transfer encrypted tokens
fhUSDT.transfer(recipient, amount);

// Only sender and recipient can decrypt their balances
```

### Withdraw (Private → Public)

```solidity
// User encrypts withdrawal amount
euint64 encryptedAmount = FHE.asEuint64(500 * 1e6);

// User initiates withdrawal
bridge.withdraw(address(fhUSDT), encryptedAmount);

// Gateway decrypts amount and completes withdrawal
// User receives standard USDT
```

### Frontend Integration

```typescript
import { createFhevmInstance } from 'fhevmjs';

// Initialize FHEVM client
const fhevm = await createFhevmInstance({
  networkUrl: 'https://devnet.zama.ai',
  gatewayUrl: 'https://gateway.zama.ai'
});

// Get encrypted balance
const encryptedBalance = await fhUSDT.balanceOf(userAddress);

// Decrypt balance (requires user's private key)
const balance = await fhevm.decrypt(encryptedBalance, userPrivateKey);
console.log(`Balance: ${balance} fhUSDT`);

// Get transaction history from events
const events = await bridge.queryFilter(
  bridge.filters.Deposit(userAddress)
);

// Decrypt amounts from events
for (const event of events) {
  const amount = await fhevm.decrypt(
    event.args.encryptedAmount,
    userPrivateKey
  );
  console.log(`Deposited: ${amount}`);
}
```

## 🔐 Security Features

### Access Control
- **Minting**: Only authorized minter (bridge) can mint tokens
- **Burning**: Users can burn their own tokens or via allowance
- **FHE Permissions**: `FHE.allow()` grants decryption rights to specific addresses

### Privacy Guarantees
- **Encrypted Balances**: No one can see token balances except authorized parties
- **Encrypted Transfers**: Transfer amounts are hidden from observers
- **Event Privacy**: Events include encrypted amounts, not plaintext

### Emergency Mechanisms
- **Pausable**: Owner can pause all bridge operations
- **Deactivation**: Individual token pairs can be deactivated
- **ReentrancyGuard**: Protection against reentrancy attacks

## 📖 Documentation

- [File Structure](./docs/FILE_STRUCTURE.md) - Detailed project organization
- [Bridge Implementation Plan](./docs/bridge_implementation_plan.md) - Bridge architecture

## 🛠️ Development

### Compile Contracts
```bash
npx hardhat compile
```

### Run Tests
```bash
npx hardhat test
```

### Deploy to Testnet
```bash
npx hardhat run scripts/deploy.ts --network zama-devnet
```

### Verify Contracts
```bash
npx hardhat verify --network zama-devnet <CONTRACT_ADDRESS>
```

## 🔗 Dependencies

- **@fhevm/solidity**: ^0.10.0 - Zama's FHEVM library
- **@openzeppelin/contracts**: ^5.4.0 - OpenZeppelin contracts
- **hardhat**: ^3.1.6 - Development environment

## 📋 Contract Addresses (Testnet)

| Contract | Address | Network |
|----------|---------|---------|
| PrivacyTokenBridge | TBD | Zama Devnet |
| fhUSDT | TBD | Zama Devnet |

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

**Guidelines**:
- Ensure all tests pass
- Follow Solidity style guide
- Add tests for new features
- Update documentation

## 📄 License

This project is licensed under the BSD-3-Clause-Clear License.

## 🙏 Acknowledgments

- [Zama](https://zama.ai/) - For FHEVM technology
- [OpenZeppelin](https://openzeppelin.com/) - For secure contract libraries

## 📞 Support

- **Issues**: [GitHub Issues](https://github.com/your-repo/issues)
- **Discussions**: [GitHub Discussions](https://github.com/your-repo/discussions)
- **Zama Discord**: [Join](https://discord.gg/zama)

---

**Built with ❤️ using FHEVM** | **Powered by Zama**
