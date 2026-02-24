# SubQuery 索引 ConfidentialARB Token 教程

## 📖 概述

SubQuery 是一个开源的区块链数据索引框架，可以用来监听和索引智能合约事件。本教程将指导你如何使用 SubQuery 索引 ConfidentialARB Token 的转账记录。

> **注意**: 由于 ConfidentialARB 使用 FHE 加密，Transfer 事件中的 `amount` 是加密的 `euint64`，需要特殊处理。

---

## 🏗️ 项目结构

```
subquery-fhe-token/
├── project.ts            # 项目配置
├── schema.graphql        # GraphQL 数据模型
├── src/
│   ├── mappings/
│   │   └── handlers.ts   # 事件处理逻辑
│   └── index.ts
├── package.json
└── docker-compose.yml
```

---

## 📦 步骤 1: 初始化 SubQuery 项目

```bash
# 安装 SubQuery CLI
npm install -g @subql/cli

# 创建项目
subql init subquery-fhe-token

# 选择网络: Ethereum / Arbitrum / 等
# 选择模板: Starter

cd subquery-fhe-token
npm install
```

---

## 📝 步骤 2: 配置 project.ts

```typescript
// project.ts
import { EthereumProject } from "@subql/types-ethereum";

const project: EthereumProject = {
  specVersion: "1.0.0",
  version: "0.0.1",
  name: "confidential-arb-indexer",
  description: "SubQuery indexer for ConfidentialARB Token",
  runner: {
    node: {
      name: "@subql/node-ethereum",
      version: ">=3.0.0",
    },
    query: {
      name: "@subql/query",
      version: "*",
    },
  },
  schema: {
    file: "./schema.graphql",
  },
  network: {
    chainId: "11155111", // Sepolia
    endpoint: ["https://sepolia.infura.io/v3/YOUR_PROJECT_ID"],
    dictionary: "https://dict-tyk.subquery.network/query/eth-sepolia",
  },
  dataSources: [
    {
      kind: "ethereum/Runtime",
      startBlock: 1234567, // 合约部署区块
      options: {
        abi: "ConfidentialARB",
        address: "0xYOUR_CONTRACT_ADDRESS",
      },
      assets: new Map([
        ["ConfidentialARB", { file: "./abis/ConfidentialARB.json" }],
      ]),
      mapping: {
        file: "./dist/index.js",
        handlers: [
          {
            kind: "ethereum/LogHandler",
            handler: "handleTransfer",
            filter: {
              topics: ["Transfer(address,address,uint256)"],
            },
          },
          {
            kind: "ethereum/LogHandler",
            handler: "handleApproval",
            filter: {
              topics: ["Approval(address,address,uint256)"],
            },
          },
        ],
      },
    },
  ],
};

export default project;
```

---

## 📊 步骤 3: 定义 GraphQL Schema

```graphql
# schema.graphql

type Transfer @entity {
  id: ID!                    # 交易哈希 + 日志索引
  from: String!              # 发送方地址
  to: String!                # 接收方地址
  encryptedAmount: String!   # 加密金额 (euint64 handle)
  blockNumber: BigInt!       # 区块号
  timestamp: Date!           # 时间戳
  transactionHash: String!   # 交易哈希
}

type Approval @entity {
  id: ID!
  owner: String!
  spender: String!
  encryptedAmount: String!
  blockNumber: BigInt!
  timestamp: Date!
  transactionHash: String!
}

type UserBalance @entity {
  id: ID!                    # 用户地址
  address: String!           # 用户地址
  transferCount: Int!        # 交易次数
  lastTransferAt: Date       # 最后交易时间
}
```

---

## 🔧 步骤 4: 编写事件处理器

```typescript
// src/mappings/handlers.ts
import { Transfer, Approval, UserBalance } from "../types";
import { TransferLog, ApprovalLog } from "../types/abi-interfaces/ConfidentialARB";

/**
 * 处理 Transfer 事件
 * 注意: amount 是 FHE 加密的，这里只记录加密句柄
 */
export async function handleTransfer(log: TransferLog): Promise<void> {
  const transfer = Transfer.create({
    id: `${log.transactionHash}-${log.logIndex}`,
    from: log.args.from,
    to: log.args.to,
    encryptedAmount: log.args.encryptedAmount.toString(), // 加密句柄
    blockNumber: BigInt(log.blockNumber),
    timestamp: new Date(log.block.timestamp * 1000),
    transactionHash: log.transactionHash,
  });
  
  await transfer.save();

  // 更新发送方余额记录
  await updateUserBalance(log.args.from, log.block.timestamp);
  
  // 更新接收方余额记录
  await updateUserBalance(log.args.to, log.block.timestamp);
}

/**
 * 处理 Approval 事件
 */
export async function handleApproval(log: ApprovalLog): Promise<void> {
  const approval = Approval.create({
    id: `${log.transactionHash}-${log.logIndex}`,
    owner: log.args.owner,
    spender: log.args.spender,
    encryptedAmount: log.args.encryptedAmount.toString(),
    blockNumber: BigInt(log.blockNumber),
    timestamp: new Date(log.block.timestamp * 1000),
    transactionHash: log.transactionHash,
  });
  
  await approval.save();
}

/**
 * 更新用户余额统计
 */
async function updateUserBalance(address: string, timestamp: number): Promise<void> {
  let user = await UserBalance.get(address);
  
  if (!user) {
    user = UserBalance.create({
      id: address,
      address: address,
      transferCount: 0,
      lastTransferAt: null,
    });
  }
  
  user.transferCount += 1;
  user.lastTransferAt = new Date(timestamp * 1000);
  
  await user.save();
}
```

---

## 🐳 步骤 5: 运行 SubQuery

```bash
# 生成类型
npm run codegen

# 构建
npm run build

# 启动 Docker (PostgreSQL + SubQuery Node + GraphQL)
docker-compose up -d

# 查看日志
docker-compose logs -f
```

---

## 🔍 步骤 6: GraphQL 查询

访问 `http://localhost:3000` 打开 GraphQL Playground：

```graphql
# 查询最近的转账记录
query {
  transfers(first: 10, orderBy: BLOCK_NUMBER_DESC) {
    nodes {
      id
      from
      to
      encryptedAmount
      blockNumber
      timestamp
      transactionHash
    }
  }
}

# 查询特定用户的交易记录
query {
  transfers(filter: { or: [{ from: { equalTo: "0xUSER_ADDRESS" } }, { to: { equalTo: "0xUSER_ADDRESS" } }] }) {
    nodes {
      from
      to
      encryptedAmount
      timestamp
    }
  }
}

# 查询用户统计
query {
  userBalances(first: 10, orderBy: TRANSFER_COUNT_DESC) {
    nodes {
      address
      transferCount
      lastTransferAt
    }
  }
}
```

---

## ⚠️ FHE 特殊说明

由于 ConfidentialARB 使用 FHE 加密：

| 字段 | 链上状态 | SubQuery 索引 |
|------|---------|--------------|
| `from` | 明文 | ✅ 可直接索引 |
| `to` | 明文 | ✅ 可直接索引 |
| `amount` | 加密 (euint64) | ⚠️ 只能索引句柄 |

**解密方案**:
1. **前端解密**: 用户授权后，使用 fhevmjs 在前端解密
2. **Gateway 解密**: 通过 Zama Gateway 请求解密（需要 ACL 授权）

---

## 📚 参考资源

- [SubQuery 官方文档](https://academy.subquery.network/)
- [Ethereum 索引教程](https://academy.subquery.network/quickstart/quickstart_chains/ethereum.html)
- [fhEVM 文档](https://docs.zama.ai/fhevm)
