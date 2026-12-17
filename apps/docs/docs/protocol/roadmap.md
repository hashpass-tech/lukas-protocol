---
sidebar_position: 4
---

# Roadmap

The LUKAS Protocol development timeline and milestones.

## Development Phases

```
╔═══════════════════════════════════════════════════════════════════════════════╗
║                        LUKAS PROTOCOL ROADMAP                                 ║
╠═══════════════════════════════════════════════════════════════════════════════╣
║                                                                               ║
║  2025 Q4          2026 Q1          2026 Q2          2026 Q3          2026 Q4 ║
║  ────────         ────────         ────────         ────────         ──────── ║
║                                                                               ║
║  PHASE 1 ✅       PHASE 2 ✅       PHASE 3 🔄       PHASE 4 🚀                ║
║  ══════════       ══════════       ══════════       ══════════                ║
║  ▓▓▓▓▓▓▓▓▓▓       ▓▓▓▓▓▓▓▓▓▓       ▓▓▓▓░░░░░░       ░░░░░░░░░░                ║
║                                                                               ║
║  • Core          • V4 Hooks       • Fhenix FHE     • Mainnet                  ║
║    Contracts     • Pool           • EigenLayer     • Governance               ║
║  • Testnet         Creation         AVS           • Cross-chain               ║
║  • SDK           • Sepolia        • Mainnet                                   ║
║  • Web App       • Multi-net        Prep                                      ║
║                                                                               ║
╚═══════════════════════════════════════════════════════════════════════════════╝
```

## Phase 1: Foundation ✅

**Status: Complete (Dec 2025)**

### Achievements
- ✅ LukasToken ERC-20 contract deployed
- ✅ LatAmBasketIndex oracle with Chainlink integration
- ✅ StabilizerVault source for testing reference-deviation responses
- ✅ Polygon Amoy testnet deployment
- ✅ Lukas SDK v0.2.35 release
- ✅ React integration with SSR support
- ✅ Web app with swap widget

### Deliverables
| Item | Status | Date |
|------|--------|------|
| Token Contract | ✅ Deployed | Dec 17, 2025 |
| Oracle Contract | ✅ Deployed | Dec 18, 2025 |
| Vault Contract | ✅ Deployed | Dec 17, 2025 |
| SDK npm Package | ✅ Published | Dec 2025 |

## Phase 2: DEX Integration ✅

**Status: Complete (Dec 2025)**

### Achievements
- ✅ Legacy LukasHook prototype for observing LPI-reference deviations
- 🟡 Sepolia test baseline (basket and five reference AMMs; finalization pending)
- ✅ LUKAS/USDC liquidity pool on Polygon Amoy
- ✅ Multi-network support (Amoy + Sepolia)
- ✅ Network-aware UI with color coding
- ✅ Swap widget with live contract detection

### Current Progress

```
╔═══════════════════════════════════════════════════════╗
║              PHASE 2 PROGRESS                         ║
╠═══════════════════════════════════════════════════════╣
║                                                       ║
║  Completed    ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓  100%  ║
║                                                       ║
╚═══════════════════════════════════════════════════════╝
```

| Item | Status | Date |
|------|--------|--------|
| LukasHook (Simplified, legacy) | ✅ Historical deployment recorded | Dec 18, 2025 |
| Sepolia Deployment | 🟡 Reference pools recorded; live state and basket finalization need verification | Dec 17, 2026 |
| LUKAS/USDC Pool | ✅ Historical Polygon Amoy record; new Sepolia hook pool pending | Dec 18, 2025 |
| Swap Widget | ✅ Complete | Dec 19, 2025 |
| Multi-Network UI | ✅ Complete | Dec 19, 2025 |

### Current Sepolia status (December 17, 2026)

The repository records a test basket and five project-owned peso reference AMMs. Their Sera test-token reserve ratios define controlled fixture prices. Address records and a fork simulation are not proof of current live state: re-query the contracts before relying on them. No basket-finalization transaction has been recorded, and the new LUKAS/USDC hook pool and rebalancing flow have not been deployed on Sepolia. See [Sepolia Peso Reference Pools](../contracts/sepolia-peso-pools) for recorded token and pool addresses, reserves, faucet details, and transaction links.

The current workspace now has a UUPS proxy hook, permission-address factory, tick TWAP observation ring, and a paused-by-default bounded executor. Five focused Foundry suites passed locally: hook/proxy (4 tests), full-cycle (3), token (15), vault (12), and basket index (9). The full-cycle suite covers user trades, peso-price movement, and a separately finalized basket version. These local tests do not verify Sepolia state. Fork testing, basket finalization, verified address/configuration checks, and a governed deployment remain open. Track the implementation in [Hook upgradeability and rebalancing](../contracts/hook-upgradeability-and-rebalancing).

## Phase 3: Advanced Features 🔄

**Status: In progress; Sepolia validation and deployment gates remain open.**

### Current Progress

- The UUPS hook, bounded executor, vault integration, and full-cycle scenarios are implemented and tested locally.
- Five focused Foundry suites pass locally: hook/proxy (4), full-cycle (3), token (15), vault (12), and basket index (9).
- The Sepolia basket, feeds, token and AMM records still need direct live-chain verification. Basket finalization and the new hook/executor/pool have not been confirmed onchain.
- Multisig ownership, timelock policy, fork tests, and a production security review remain open gates.

| Item | Status | Target |
|------|--------|--------|
| Full V4 Hook Integration | 🟡 Local baseline complete; Sepolia validation and deployment pending | After testnet gates |
| Fhenix FHE Infrastructure | 🟡 Historical Phase 1 records exist; verify live state before relying on them | Revalidation needed |
| Fhenix Parameter Encryption | 🧪 Prototype; separate from the current rebalancing baseline | Unscheduled |
| EigenLayer AVS Design | 📋 No current implementation recorded | Unscheduled |
| Mainnet Preparation | ⏳ Blocked on testnet validation, security review, and governance controls | After testnet gates |

### Fhenix FHE Integration

Fully Homomorphic Encryption for privacy-preserving stabilization:

**Status: 🟢 INFRASTRUCTURE COMPLETE (Jan 2026)**

#### Completed Components
- ✅ FhenixEncryptionManager (key management, rotation)
- ✅ EncryptedMintCeiling (encrypted supply limits)
- ✅ EncryptedPegDeviation (encrypted sensitivity parameters)
- ✅ EncryptedCurveParameters (encrypted stabilization curves)
- ✅ FhenixComputationEngine (homomorphic operations)
- ✅ FhenixDecryptionHandler (multi-sig decryption)
- ✅ EncryptionOrchestrator (operation routing)
- ✅ EncryptedParameterProxy (modular upgrades)
- ✅ 106 comprehensive unit tests (100% passing)

#### In Progress
- 🔄 Property-based testing for correctness properties
- 🔄 FHENIX library integration (replace placeholders)
- 🔄 Integration with StabilizerVault

#### Planned
- 📋 Gas optimization for homomorphic operations
- 📋 Third-party security audit
- 📋 Testnet deployment and validation

**Architecture Overview**

```
┌─────────────────────────────────────────────────────────────────┐
│                    FHENIX ARCHITECTURE                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              Protocol Interface Layer                    │  │
│  │         (Existing LUKAS Protocol Entry Points)           │  │
│  └────────────────────┬─────────────────────────────────────┘  │
│                       │                                         │
│  ┌────────────────────▼─────────────────────────────────────┐  │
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
│  │      FHENIX Computation Engine Layer                  │    │
│  │ (Homomorphic operations, encrypted arithmetic)        │    │
│  └───────────────────┬───────────────────────────────────┘    │
│                      │                                         │
│  ┌───────────────────▼───────────────────────────────────┐    │
│  │    FHENIX Encryption/Decryption Layer                 │    │
│  │ (Key management, encryption, decryption operations)   │    │
│  └───────────────────────────────────────────────────────┘    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Test Coverage**

| Component | Tests | Status |
|-----------|-------|--------|
| FhenixEncryptionManager | 12 | ✅ PASS |
| EncryptedMintCeiling | 11 | ✅ PASS |
| EncryptedPegDeviation | 11 | ✅ PASS |
| EncryptedCurveParameters | 13 | ✅ PASS |
| FhenixComputationEngine | 11 | ✅ PASS |
| FhenixDecryptionHandler | 16 | ✅ PASS |
| EncryptionOrchestrator | 19 | ✅ PASS |
| EncryptedParameterProxy | 15 | ✅ PASS |
| **TOTAL** | **106** | **✅ ALL PASS** |

**Key Features**
- 🔐 Multi-sig decryption support
- 🔄 Key rotation mechanism
- 📊 Audit logging for all operations
- 🛡️ Authorization checks on sensitive operations
- 🔌 Modular, upgradeable architecture
- ⚡ Fallback to unencrypted paths for safety

```
┌─────────────────────────────────────────────────────────────────┐
│                    CURRENT vs FHE                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  CURRENT (Public)                 WITH FHENIX FHE               │
│  ────────────────                 ───────────────               │
│                                                                 │
│  Public         Public            Encrypted       Private       │
│  Balances ────▶ Stabilization     Balances ────▶ Computation    │
│                                                       │         │
│  ⚠️ Visible to all                                    ▼         │
│  ⚠️ MEV vulnerable                             Encrypted        │
│  ⚠️ Front-runnable                             Result           │
│                                                       │         │
│                                                       ▼         │
│                                                Selective        │
│                                                Disclosure       │
│                                                                 │
│                                   ✅ Private reserves           │
│                                   ✅ MEV protected              │
│                                   ✅ Front-run proof            │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### EigenLayer AVS Integration

Actively Validated Services for enhanced security:

```
┌─────────────────────────────────────────────────────────────────┐
│                    EIGENLAYER AVS                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    EIGENLAYER                            │   │
│  │  ┌───────────┐         ┌─────────────┐                  │   │
│  │  │ Operators │────────▶│  LUKAS AVS  │                  │   │
│  │  │ (Stakers) │         └──────┬──────┘                  │   │
│  │  └───────────┘                │                         │   │
│  │       │                       │ validate                │   │
│  │       │ stake ETH             ├──────────────┐          │   │
│  │       ▼                       ▼              ▼          │   │
│  │  ┌───────────┐         ┌──────────┐   ┌───────────┐    │   │
│  │  │   ETH     │         │  Oracle  │   │Stabilize  │    │   │
│  │  │ Restaking │         │  Updates │   │   Ops     │    │   │
│  │  └─────┬─────┘         └────┬─────┘   └─────┬─────┘    │   │
│  │        │                    │               │          │   │
│  └────────┼────────────────────┼───────────────┼──────────┘   │
│           │                    │               │               │
│           │                    ▼               ▼               │
│           │             ┌─────────────────────────────┐       │
│           │             │      LUKAS PROTOCOL         │       │
│           │             │  ┌─────────┐ ┌───────────┐  │       │
│           │             │  │LatAm    │ │Stabilizer │  │       │
│           │             │  │Basket   │ │Vault      │  │       │
│           │             │  │Index    │ │           │  │       │
│           │             │  └─────────┘ └───────────┘  │       │
│           │             └─────────────────────────────┘       │
│           │                                                   │
│           │ misbehavior                                       │
│           ▼                                                   │
│    ┌─────────────┐                                            │
│    │  SLASHING   │                                            │
│    │  PENALTY    │                                            │
│    └─────────────┘                                            │
│                                                               │
└───────────────────────────────────────────────────────────────┘
```

## Phase 4: Production Launch 🚀

**Status: Not scheduled. No mainnet launch date is committed.**

### Mainnet Deployment

| Network | Target | Priority |
|---------|--------|----------|
| Polygon | Not scheduled | Primary candidate |
| Ethereum | Not scheduled | Under consideration |
| Arbitrum | Not scheduled | Under consideration |

### Governance Launch

The diagram below describes a proposed governance flow. Governance contracts, multisig ownership, and a timelock are not confirmed as deployed; these controls remain launch gates.

```
┌─────────────────────────────────────────────────────────────────┐
│                    GOVERNANCE FLOW                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Token Holders ──▶ Proposals ──▶ Voting ──▶ Quorum Met?        │
│                                                │                │
│                                    ┌───────────┴───────────┐   │
│                                    ▼                       ▼   │
│                                  [YES]                   [NO]  │
│                                    │                       │   │
│                                    ▼                       ▼   │
│                               Execute              Rejected    │
│                                    │                           │
│                                    ▼                           │
│                            Protocol Update                     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Current Deployments

The addresses below are historical repository records, not live-chain verification. The Amoy deployment registry says `StabilizerVault` was not deployed; the repeated address previously listed for it was not a valid deployment record. Verify all addresses onchain before relying on them.

### Polygon Amoy (Primary Testnet)
| Contract | Recorded address | Version | Record status |
|----------|-----------------|---------|---------------|
| LukasToken | `0x63524b53983960231b7b86CDEdDf050Ceb9263Cb` | 1.0.0 | Historical registry entry; live state unverified |
| LatAmBasketIndex | `0x1Dccf1fB82946a293E03036e85edc2139cba1541` | 1.1.0 | Historical registry entry; live state unverified |
| StabilizerVault | Not recorded | — | Deployment registry says not deployed |
| LukasHook | `0x5b73C5498c1E3b4dbA84de0F1833c4a029d90519` | 1.0.0-simplified | Historical simplified-hook entry; live state unverified |
| LUKAS/USDC Pool | `0x48411eFDE2D053B2Fa9456d91dad8a9BE7a1574E` | 1.0.0 | Historical pool record; live state unverified |

### Sepolia (Ethereum Testnet)
| Contract | Recorded address | Version | Record status |
|----------|-----------------|---------|---------------|
| LukasToken | `0x63524b53983960231b7b86CDEdDf050Ceb9263Cb` | 1.0.0 | Historical registry entry; live state unverified |
| LatAmBasketIndex (legacy mock feeds) | `0x46D240633d70AB16654e0053D05B24Dfb3284A71` | legacy | Historical registry entry; live state unverified |
| StabilizerVault | `0x64540D50CD37BC94C2ED77766Cc86C4D6C3ec9cE` | 1.0.0 | Historical registry entry; live state unverified |
| LukasHook | `0xB6EAA80E5446895a6d7136e90c97821550e51805` | 1.0.0-simplified | Historical simplified-hook entry; live state unverified |

## How to Contribute

### Development
- GitHub: [hashpass-tech/lukas-protocol](https://github.com/hashpass-tech/lukas-protocol)
- Issues: Bug reports and feature requests
- PRs: Code contributions welcome

### Community
- Twitter: [@Lukas_lat](https://x.com/Lukas_lat)
- Discord: Coming soon
- Governance: Not scheduled; multisig ownership and a timelock policy remain prerequisites.
