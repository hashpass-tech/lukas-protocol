---
sidebar_position: 3
---

# Technical Architecture

Deep dive into the LUKAS Protocol technical implementation. The data-source diagram below describes the intended external-feed architecture; the current Sepolia baseline instead uses project-owned synthetic AMM feeds.

> **Architecture status:** The Uniswap v4 hook below is a repository prototype, not a required LPI component or a selected production architecture. LPI calculation can be released independently. The project is comparing hooked and hookless market/oracle/keeper designs; see [Integrations](./integrations) and the [versioned architecture review](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/manuscript/docs/ARCHITECTURE_REVIEW.md).

## Current hook and rebalancing implementation

The flow implemented in the current source uses a different boundary from the older mint/burn diagrams later on this page:

```mermaid
flowchart LR
  P[Uniswap v4 LUKAS/USDC pool] --> H[UUPS hook proxy]
  H --> S[Tick TWAP and deviation signal]
  S --> K[Authorized keeper]
  K --> E[Paused-by-default bounded executor]
  E --> P
  B[LatAmBasketIndex] --> H
  B --> E
```

The hook validates the LUKAS/USDC pair, records tick observations, and emits deviation and rebalance signals. The executor checks fresh basket feeds, a mature TWAP, deviation, token input caps, cooldown, and minimum output, then makes an exact-input PoolManager swap. Above reference, it calls `StabilizerVault` to mint bounded LUKAS and returns USDC proceeds; below reference, it draws bounded USDC, buys LUKAS, and calls the vault to burn it. The executor starts paused and requires owner configuration before use.

Local Foundry checks passed on 2026-12-17: 6 hook/upgrade tests and 3 full-cycle tests against local synthetic feeds and the vendored PoolManager. They are not Sepolia evidence. The UUPS hook, executor, and LUKAS/USDC pool have not been deployed on Sepolia. The diagrams below that show automatic vault actions describe an earlier conceptual design, not the current implementation. See [hook upgradeability and rebalancing](../contracts/hook-upgradeability-and-rebalancing).

## System Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                    EXTERNAL DATA SOURCES                            │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐       │
│  │Chainlink│ │Chainlink│ │Chainlink│ │Chainlink│ │Chainlink│       │
│  │BRL/USD  │ │MXN/USD  │ │COP/USD  │ │CLP/USD  │ │ARS/USD  │       │
│  └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘       │
└───────┼──────────┼──────────┼──────────┼──────────┼────────────────┘
        │          │          │          │          │
        └──────────┴──────────┼──────────┴──────────┘
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       ORACLE LAYER                                  │
│                 ┌─────────────────────┐                             │
│                 │  LatAmBasketIndex   │                             │
│                 │  (Price Aggregator) │                             │
│                 └──────────┬──────────┘                             │
│                            │ Fair Price                             │
└────────────────────────────┼────────────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      CORE PROTOCOL                                  │
│  ┌─────────────────┐              ┌─────────────────┐               │
│  │   LukasToken    │◀────────────▶│ StabilizerVault │               │
│  │    (ERC-20)     │  mint/burn   │  (Reference Vault)  │               │
│  └─────────────────┘              └────────┬────────┘               │
│                                            │                        │
│                                   ┌────────▼────────┐               │
│                                   │   LukasHook     │               │
│                                   │   (V4 Hook)     │               │
│                                   └────────┬────────┘               │
└────────────────────────────────────────────┼────────────────────────┘
                                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      DEX INTEGRATION                                │
│  ┌─────────────────┐              ┌─────────────────┐               │
│  │   PoolManager   │◀────────────▶│  LUKAS/USDC     │               │
│  │  (Uniswap V4)   │              │     Pool        │               │
│  └─────────────────┘              └─────────────────┘               │
└─────────────────────────────────────────────────────────────────────┘
                                             │
┌────────────────────────────────────────────▼────────────────────────┐
│                      CLIENT LAYER                                   │
│  ┌─────────────────┐              ┌─────────────────┐               │
│  │    Lukas SDK    │◀─────────────│    Web App      │               │
│  │   (TypeScript)  │              │   (Next.js)     │               │
│  └─────────────────┘              └─────────────────┘               │
└─────────────────────────────────────────────────────────────────────┘
```

## Smart Contract Architecture

### LukasToken (ERC-20)

The core token contract with extended capabilities:

```solidity
interface ILukasToken {
    // Standard ERC-20
    function transfer(address to, uint256 amount) external returns (bool);
    function approve(address spender, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
    
    // Extended functionality
    function mint(address to, uint256 amount) external; // Only StabilizerVault
    function burn(uint256 amount) external;
    function burnFrom(address from, uint256 amount) external;
}
```

**Key Features:**
- Standard ERC-20 compliance
- Controlled minting (only authorized contracts)
- Public burning capability
- 18 decimal precision

### LatAmBasketIndex (Oracle)

Aggregates configured currency feeds and calculates fair value. On Sepolia, the current test basket reads project-owned `SyntheticPesoAMM` feeds seeded from public Sera test tokens; the pool reserve ratios provide controlled fixture prices, not independent FX values:

```
┌──────────────────────────────────────────────────────────────────┐
│                    PRICE QUERY FLOW                              │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│  User                  LatAmBasketIndex         Chainlink        │
│   │                          │                      │            │
│   │ getLukasFairPriceInUSDC()│                      │            │
│   │─────────────────────────▶│                      │            │
│   │                          │  getLatestPrice(BRL) │            │
│   │                          │─────────────────────▶│            │
│   │                          │  getLatestPrice(MXN) │            │
│   │                          │─────────────────────▶│            │
│   │                          │  getLatestPrice(COP) │            │
│   │                          │─────────────────────▶│            │
│   │                          │  getLatestPrice(CLP) │            │
│   │                          │─────────────────────▶│            │
│   │                          │  getLatestPrice(ARS) │            │
│   │                          │─────────────────────▶│            │
│   │                          │◀─────────────────────│            │
│   │                          │  prices[]            │            │
│   │                          │                      │            │
│   │                          │ calculateWeighted()  │            │
│   │                          │──────────┐           │            │
│   │                          │          │           │            │
│   │                          │◀─────────┘           │            │
│   │◀─────────────────────────│                      │            │
│   │  fairPriceUSDC (1e18)    │                      │            │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

**Key Functions:**
```solidity
interface ILatAmBasketIndex {
    function getIndexUSD() external view returns (uint256);           // 1e8 format
    function getLukasFairPriceInUSDC() external view returns (uint256); // 1e18 format
    function getCurrencyPrice(string memory symbol) external view returns (uint256);
    function getBasketComposition() external view returns (BasketData memory);
    function hasStaleFeeds() external view returns (bool);
}
```

### StabilizerVault

Prototype supply response around an LPI reference (not a price guarantee):

> The following state machine is conceptual. Current source uses a separately called, operator-controlled executor; the current hook, executor, and LUKAS/USDC pool are not recorded as deployed on Sepolia. A successful trade would not prove convergence to the reference.

```
┌─────────────────────────────────────────────────────────────────┐
│          REFERENCE RESPONSE (CONCEPTUAL)                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│    ┌──────────────┐                                             │
│    │  MONITORING  │◀───────────────────────────────────┐        │
│    └──────┬───────┘                                    │        │
│           │ Price Update                               │        │
│           ▼                                            │        │
│    ┌──────────────┐     Within Threshold    ┌─────────┴──────┐ │
│    │   CHECK      │────────────────────────▶│  NO ACTION     │ │
│    │  DEVIATION   │                         └────────────────┘ │
│    └──────┬───────┘                                             │
│           │ Exceeds Threshold                                   │
│           ▼                                                     │
│    ┌──────────────┐     In Cooldown         ┌────────────────┐ │
│    │   CHECK      │────────────────────────▶│  WAIT          │ │
│    │  COOLDOWN    │                         └────────────────┘ │
│    └──────┬───────┘                                             │
│           │ Cooldown Passed                                     │
│           ▼                                                     │
│    ┌──────────────┐                                             │
│    │ATTEMPT ACTION│                                             │
│    └──────┬───────┘                                             │
│           │                                                     │
│     ┌─────┴─────┐                                               │
│     ▼           ▼                                               │
│  Price > LPI   Price < LPI                                      │
│     │           │                                               │
│     ▼           ▼                                               │
│  MINT &      BUY &                                              │
│  SELL        BURN                                               │
│     │           │                                               │
│     └─────┬─────┘                                               │
│           │                                                     │
│           ▼                                                     │
│    ┌──────────────┐                                             │
│    │   UPDATE     │─────────────────────────────────────────────┘
│    │  COOLDOWN    │                                             │
│    └──────────────┘                                             │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Key Parameters:**

The values below are from an earlier conceptual model; they are not evidence of deployed production settings.

| Parameter | Value | Description |
|-----------|-------|-------------|
| `deviationThreshold` | 200 (2%) | Minimum deviation to trigger |
| `cooldownPeriod` | 3600 (1 hour) | Time between operations |
| `maxStabilizationAmount` | 10,000 LUKAS | Max per operation |

### LukasHook (Uniswap V4)

Records swap observations and emits deviation signals. An authorized keeper must separately call the executor; the hook does not trigger or execute a rebalance.

```
┌─────────────────────────────────────────────────────────────────┐
│                    HOOK SWAP FLOW                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  User      Pool       LukasHook    Index       Keeper/Executor  │
│   │         │            │           │           │              │
│   │ swap()  │            │           │           │              │
│   │────────▶│            │           │           │              │
│   │         │ afterSwap()│           │           │              │
│   │         │───────────▶│           │           │              │
│   │         │            │ getIndexReference()  │              │
│   │         │            │──────────▶│           │              │
│   │         │            │◀──────────│           │              │
│   │         │            │           │           │              │
│   │         │            │ update TWAP and       │              │
│   │         │            │ emit deviation signal │              │
│   │         │            │◀──────────│           │              │
│   │         │            │           │           │              │
│   │         │            │ calculateDeviation()  │              │
│   │         │            │──────┐    │           │              │
│   │         │            │◀─────┘    │           │              │
│   │         │            │           │           │              │
│   │         │            │           │           │ call executor│
│   │         │            │           │           │ check limits │
│   │         │            │           │           │ submit trade │
│   │         │            │           │           │              │
│   │         │◀───────────│           │           │              │
│   │◀────────│            │           │           │              │
│   │ complete│            │           │           │              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Data Flow

### Price Update Flow

```
Chainlink Updates ──▶ LatAmBasketIndex ──▶ Price Changed?
                                               │
                              ┌────────────────┴────────────────┐
                              ▼                                 ▼
                           [YES]                              [NO]
                              │                                 │
                              ▼                                 ▼
                     Emit PriceUpdated                     No Action
                              │
                              ▼
                     LukasHook Monitors
                              │
                              ▼
                     Deviation > 2%?
                              │
              ┌───────────────┴───────────────┐
              ▼                               ▼
           [YES]                            [NO]
              │                               │
              ▼                               ▼
    Emit Deviation Signal            Continue Monitoring
```

### Conceptual Reference-Deviation Response

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│                    Deviation Detected                           │
│                           │                                     │
│                           ▼                                     │
│                   ┌───────────────┐                             │
│                   │ Price vs Fair │                             │
│                   └───────┬───────┘                             │
│                           │                                     │
│           ┌───────────────┴───────────────┐                     │
│           ▼                               ▼                     │
│     Price > LPI                     Price < LPI                 │
│           │                               │                     │
│           ▼                               ▼                     │
│     Mint LUKAS                    Use configured USDC           │
│           │                               │                     │
│           ▼                               ▼                     │
│     Sell to Pool                   Buy from Pool                │
│           │                               │                     │
│           ▼                               ▼                     │
│    Price may decrease                Burn LUKAS                  │
│           │                               │                     │
│           │                               ▼                     │
│           │                        May increase                  │
│           │                               │                     │
│           └───────────────┬───────────────┘                     │
│                           ▼                                     │
│                    ┌─────────────┐                              │
│                    │ NO          │                              │
│                    │ GUARANTEE    │                              │
│                    └─────────────┘                              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Security Model

### FHENIX Encrypted Stabilization (Phase 2.1-2.4)

The protocol now includes optional FHENIX encryption for critical parameters:

```
┌─────────────────────────────────────────────────────────────────┐
│              FHENIX ENCRYPTION ARCHITECTURE                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │         Encryption Orchestration Layer                   │  │
│  │  (Routes operations to encrypted or unencrypted paths)   │  │
│  └────────────────────┬─────────────────────────────────────┘  │
│                       │                                         │
│        ┌──────────────┼──────────────┐                          │
│        │              │              │                          │
│  ┌─────▼──────┐ ┌────▼────────┐ ┌──▼──────────────┐            │
│  │ Encrypted  │ │ Encrypted   │ │ Encrypted      │            │
│  │ Mint       │ │ Peg Dev     │ │ Curve Params   │            │
│  │ Ceiling    │ │ Sensitivity │ │                │            │
│  └─────┬──────┘ └────┬────────┘ └──┬──────────────┘            │
│        │             │             │                           │
│        └─────────────┼─────────────┘                           │
│                      │                                         │
│  ┌───────────────────▼───────────────────────────────────┐    │
│  │      FHENIX Computation Engine                        │    │
│  │  • Homomorphic Addition                               │    │
│  │  • Homomorphic Scalar Multiplication                  │    │
│  │  • Homomorphic Comparison                             │    │
│  │  • Homomorphic Polynomial Evaluation                  │    │
│  └───────────────────┬───────────────────────────────────┘    │
│                      │                                         │
│  ┌───────────────────▼───────────────────────────────────┐    │
│  │    FHENIX Encryption/Decryption Layer                 │    │
│  │  • Key Management & Rotation                          │    │
│  │  • Multi-sig Decryption                               │    │
│  │  • Authorization & Audit Logging                      │    │
│  └───────────────────────────────────────────────────────┘    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Key Features:**
- 🔐 Multi-sig decryption support
- 🔄 Key rotation mechanism with interval tracking
- 📊 Audit logging for all decryption attempts
- 🛡️ Authorization checks on all sensitive operations
- 🔌 Modular, independently upgradeable modules
- ⚡ Fallback to unencrypted paths for safety

**Test Coverage:**
- 106 comprehensive unit tests (100% passing)
- Authorization and security testing
- Edge case and error handling validation
- Integration testing for orchestration

### Access Control

```
┌─────────────────────────────────────────────────────────────────┐
│                      ACCESS CONTROL                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ROLES                          CONTRACTS                       │
│  ─────                          ─────────                       │
│                                                                 │
│  ┌─────────┐                    ┌─────────────┐                 │
│  │  OWNER  │───── manages ─────▶│ LukasToken  │                 │
│  └─────────┘                    └─────────────┘                 │
│       │                                                         │
│       └──────── manages ───────▶┌─────────────────┐             │
│                                 │ StabilizerVault │             │
│                                 └─────────────────┘             │
│                                                                 │
│  ┌─────────┐                    ┌─────────────┐                 │
│  │ MINTER  │────── mint ───────▶│ LukasToken  │                 │
│  └─────────┘                    └─────────────┘                 │
│       ▲                                                         │
│       │                                                         │
│       └─────── has role ────────┌─────────────────┐             │
│                                 │ StabilizerVault │             │
│                                 └─────────────────┘             │
│                                                                 │
│  ┌────────────┐                 ┌─────────────────┐             │
│  │ STABILIZER │── stabilize ───▶│ StabilizerVault │             │
│  └────────────┘                 └─────────────────┘             │
│       ▲                                                         │
│       │                                                         │
│       └─────── has role ────────┌─────────────┐                 │
│                                 │  LukasHook  │                 │
│                                 └─────────────┘                 │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Security Features

1. **Reentrancy Protection**: All state-changing functions use reentrancy guards
2. **Access Control**: Role-based permissions for sensitive operations
3. **Cooldown Periods**: Prevent rapid successive operations
4. **Oracle Validation**: Staleness checks on price feeds
5. **Amount Limits**: Maximum stabilization amounts per operation

## Gas Optimization

| Operation | Estimated Gas | Notes |
|-----------|---------------|-------|
| Transfer | ~65,000 | Standard ERC-20 |
| Approve | ~46,000 | Standard ERC-20 |
| Mint | ~75,000 | Restricted access |
| Burn | ~55,000 | Public |
| Get Fair Price | ~45,000 | 5 oracle reads |
| Stabilization | ~250,000 | Full cycle |

## Upgrade Path

The protocol is designed for future upgradability:

1. **Proxy Pattern**: Core contracts can be upgraded via proxy
2. **Parameter Updates**: Governance can adjust thresholds
3. **Oracle Migration**: New price feeds can be added
4. **Hook Updates**: V4 hooks can be replaced

## Current Deployments

The tables below are historical repository deployment records, not live-chain verification. Several entries describe the older simplified contracts, and the Amoy vault row previously shown as deployed is not present in the deployment registry. The new Sepolia basket, hook proxy, executor, and LUKAS/USDC pool have separate deployment gates; verify every address against the live chain before using it. See [contract deployment status](../contracts/deployment).

### Polygon Amoy Testnet (Chain ID: 80002)

| Contract | Recorded address | Version | Record status |
|----------|-----------------|---------|---------------|
| LukasToken | `0x63524b53983960231b7b86CDEdDf050Ceb9263Cb` | 1.0.0 | Historical registry entry; live state unverified |
| LatAmBasketIndex | `0x1Dccf1fB82946a293E03036e85edc2139cba1541` | 1.1.0 | Historical registry entry; live state unverified |
| StabilizerVault | Not recorded | — | Deployment registry says not deployed |
| LukasHook | `0x5b73C5498c1E3b4dbA84de0F1833c4a029d90519` | 1.0.0-simplified | Historical simplified-hook entry; live state unverified |
| USDC | `0x41e94eb019c0762f9bfcf9fb1e58725bfb0e7582` | external | External token address record; not revalidated |
| LUKAS/USDC Pool | `0x48411eFDE2D053B2Fa9456d91dad8a9BE7a1574E` | 1.0.0 | Historical pool record; live state unverified |

### Sepolia Testnet (Chain ID: 11155111)

| Contract | Recorded address | Version | Record status |
|----------|-----------------|---------|---------------|
| LukasToken | `0x63524b53983960231b7b86CDEdDf050Ceb9263Cb` | 1.0.0 | Historical registry entry; live state unverified |
| LatAmBasketIndex (legacy mock feeds) | `0x46D240633d70AB16654e0053D05B24Dfb3284A71` | legacy | Historical registry entry; live state unverified |
| StabilizerVault | `0x64540D50CD37BC94C2ED77766Cc86C4D6C3ec9cE` | 1.0.0 | Historical registry entry; live state unverified |
| LukasHook | `0xB6EAA80E5446895a6d7136e90c97821550e51805` | 1.0.0-simplified | Historical simplified-hook entry; live state unverified |
| USDC | `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238` | external | External token address record; not revalidated |
| UniswapV4 PoolManager | `0x8C4BcBE6b9eF47855f97E675296FA3F6fafa5F1A` | external | External address record; not revalidated |

### Current Sepolia public-token price-reference baseline

| Contract | Address | Repository record |
|----------|---------|-------------------|
| LatAmBasketIndex | `0x1dafD4acd3955c9919a6Ef37a9bc64B6d93dAad0` | Basket recorded; finalization pending and live state unverified |
| SyntheticPesoAMM_ARS (ARST) | `0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07` | Pool record: 200 ARST / 0.2 Sera USDC; live state unverified |
| SyntheticPesoAMM_BRL (BRZ) | `0x27226824A9C315E0e35080D939033ABF952B595A` | Pool record: 200 BRZ / 40 Sera USDC; live state unverified |
| SyntheticPesoAMM_COP (COPM) | `0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec` | Pool record: 200 COPM / 0.05 Sera USDC; live state unverified |
| SyntheticPesoAMM_CLP (CHLT) | `0xFFD5fE37d36b9D01425aE4E29b04623ed75b7cb` | Pool record: 200 CHLT / 0.22 Sera USDC; live state unverified |
| SyntheticPesoAMM_MXN (MXNB) | `0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE` | Pool record: 200 MXNB / 11.6 Sera USDC; live state unverified |

The base-token addresses and full transaction record are in [Sepolia Peso Reference Pools](../contracts/sepolia-peso-pools).

## Block Explorers

- **Polygon Amoy**: [amoy.polygonscan.com](https://amoy.polygonscan.com)
- **Sepolia**: [sepolia.etherscan.io](https://sepolia.etherscan.io)
