# 🇱🇦 **$LUKAS – A Latin American Currency-Basket Meme Coin**

[![Deploy to GitHub Pages](https://github.com/hashpass-tech/lukas-protocol/actions/workflows/deploy.yml/badge.svg)](https://github.com/hashpass-tech/lukas-protocol/actions/workflows/deploy.yml)
[![Publish Lukas SDK](https://github.com/hashpass-tech/lukas-protocol/actions/workflows/publish-sdk.yml/badge.svg)](https://github.com/hashpass-tech/lukas-protocol/actions/workflows/publish-sdk.yml)
[![Version](https://img.shields.io/github/package-json/v/hashpass-tech/lukas-protocol)](../package.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](../LICENSE)
[![npm](https://img.shields.io/npm/v/@lukas-protocol/sdk)](https://www.npmjs.com/package/@lukas-protocol/sdk)

### **Open-Source Monorepo: Basket Reference Oracle • Uniswap v4 Hook • Adapters • Stabilizer Vault**

---

## 🌎 Overview

The project describes **$LUKAS** as a community meme coin and defines a reference basket of five Latin American currencies: Brazilian real (BRL), Mexican peso (MXN), Colombian peso (COP), Chilean peso (CLP), and Argentine peso (ARS). The currency codes follow ISO 4217 [2].

The protocol sets these basket weights:

| Currency | Weight |
| -------- | ------ |
| BRL      | 40%    |
| MXN      | 30%    |
| COP      | 15%    |
| CLP      | 10%    |
| ARS      | 5%     |

The project calls its weighted basket calculation the **LatAm Peso Index (LPI)**. The LPI is a project-defined reference measure; this repository makes no claim that it is an official, independently administered regional index or the world's first product of its kind. The 40/30/15/10/5 weights are protocol parameters chosen by the project, not trade-derived weights. By comparison, BIS effective exchange-rate indices use trade-derived weights and defined reference periods [3, 4].

The oracle contract computes a weighted USD value from configured currency-price feeds. It does not publish a normalized historical index series or base date. **1 LUKAS is designed to reference one LPI unit**; that target alone does not guarantee market parity, redemption, or a stable token price.

The deployment registry records the LPI contract as not deployed on Polygon Mainnet and lists deployments on Polygon Amoy and Sepolia testnets; the Sepolia entry identifies mock price feeds. See the [contract deployment registry](../packages/contracts/deployments.json) for the recorded status.

This repository contains prototype contracts and adapters intended to calculate that reference and support stabilization strategies. Production behavior depends on deployed contracts, configured feeds, liquidity, and operating controls. The current codebase includes:

* **Uniswap v4 hook contracts** (Polygon integration target)
* **TWAP price adapters** for LatAm stablecoin pools
* **Cross-chain FX feed adapters** for MXN and ARS
* **CLP oracle adapter**
* **Stabilizer vault logic** for mint/burn and liquidity management
* **Fhenix encrypted-stabilization prototype** for privacy-preserving parameter management

The architecture is modular. Its security and availability depend on the deployed configuration, feed operators, and governance controls.

---

## 🏗 Repository Structure

This is a **Turborepo** monorepo containing:

```
.
├── docs/                 # Repository-wide guides, security, and release history
├── apps/
│   ├── web/              # Next.js web app with Protocol Contracts Dashboard
│   │   └── src/components/ProtocolContractsDashboard/
│   │       ├── index.tsx                    # Main dashboard component
│   │       ├── ArchitectureVisualization.tsx # D3.js 2D / Three.js 3D visualization
│   │       ├── ContractCard.tsx             # Contract status cards
│   │       ├── RoadmapSection.tsx           # Development roadmap
│   │       └── ...
│   └── docs/             # Docusaurus documentation site
├── packages/
│   ├── contracts/        # Foundry smart contracts (LukasToken, oracles, hooks)
│   ├── lukas-sdk/        # TypeScript SDK (@lukas-protocol/sdk on npm)
│   └── legal-content/    # Single-source legal documents (Terms, Privacy)
├── scripts/
│   ├── version.js        # Automated versioning with changelog generation
│   └── archive-old-docs.sh # Documentation cleanup on release
├── turbo.json
├── pnpm-workspace.yaml
└── package.json
```

---

## 📚 Documentation

### Live Documentation
- 🌐 **[lukas.lat](https://lukas.lat)** - Main web application
- 📖 **[lukas.lat/documentation](https://lukas.lat/documentation)** - Full documentation site

### Contract Documentation
- 📦 **[Smart contracts overview](../packages/contracts/docs/README.md)**
- 📊 **[Contract deployment status](../packages/contracts/docs/DEPLOYMENT_STATUS.md)** - Repository-recorded deployment data and current validation status
- 🔐 **[Secure contract deployment](../packages/contracts/docs/DEPLOYMENT_SECURITY.md)** - Encrypted local signing and production signer guidance
- 🧭 **[Celo mainnet deployment decisions](../packages/contracts/docs/CELO_MAINNET_DEPLOYMENT_DECISIONS.md)** - Celo mainnet deployment decisions and launch gates

### SDK Documentation
- 📘 **[SDK usage guide](../packages/lukas-sdk/docs/README.md)**
- 📦 **[@lukas-protocol/sdk on npm](https://www.npmjs.com/package/@lukas-protocol/sdk)** - Published package

### Version History
- 📋 **[CHANGELOG.md](./CHANGELOG.md)** - Release notes and changes
- 🔢 **[VERSIONING.md](./VERSIONING.md)** - Versioning strategy

---

## 📋 Latest Changes (v0.2.47)

### Added

- Add local full-cycle LUKAS rebalancing coverage for basket-price changes, LUKAS buys and sells, and basket-weight updates.
- Add a UUPS hook implementation, permission-checked proxy factory, and operator-driven rebalance executor for testnet evaluation.
- Add named Foundry-keystore deployment paths for the token, vault, hook, peso pools, hooked LUKAS/USDC pool, and bounded swap smoke test. Scripts are prepared for simulation; no new Sepolia contracts or swaps were broadcast.

### Changed

- Update the contracts dashboard to label historical Sepolia records as legacy where they do not match current source, and show new source components as undeployed until verified.
- Improve contract dashboard card layout controls and localize the updated contract documentation in Spanish and Portuguese.

### Fixed

- Keep the Sepolia basket marked unfinalized and distinguish local test results from live network evidence.
- Make security-scan findings redact matched content and recognize documented transaction hashes and fixed storage-slot constants as public values.
- Prevent successful child processes from being treated as failures when the workspace reports a spurious process-start warning.

For full version history, see [CHANGELOG.md](./CHANGELOG.md) and [GitHub releases](https://github.com/hashpass-tech/lukas-protocol/releases)

## [Unreleased]

### Added

### Changed

### Fixed

For full version history, see [CHANGELOG.md](./CHANGELOG.md) and [GitHub releases](https://github.com/hashpass-tech/lukas-protocol/releases)

---

## ⚙️ Core Architecture

The repository's intended architecture has three components:

### 1️⃣ LatAmBasketIndex (project-defined basket reference)

A project oracle contract that calculates the weighted USD value of the configured currency basket from its price-feed inputs:

```
Basket reference (USD) = Σ (USD price of one currency unit_i × weight_i)
```

The contract sets BRL 40%, MXN 30%, COP 15%, CLP 10%, and ARS 5%. Its `getIndexUSD()` result is a basket reference value, not an independently published or normalized market index.

**Feed adapters:** BRZAdapter, COPMAdapter, MXNRemoteFeed, ARSRemoteFeed, CLPOracle

**Outputs:** `getIndexUSD()` → basket reference value in 1e8, `getLukasFairPriceInUSDC()` → reference price in 1e18

### 2️⃣ Uniswap v4 Hook – LukasHook

Custom v4 hook intended for a **LUKAS/USDC pool**:
- Reads pool mid-price and fair value from LatAmBasketIndex
- Emits peg deviation events
- Triggers StabilizerVault actions (mint/burn/LP management)

### 3️⃣ StabilizerVault

Controlled module for monetary actions:
- Mint/burn LUKAS based on peg deviation
- Hold USDC/BTC/ETH collateral
- Manage liquidity positions

---

## 🔌 Price-Feed Adapter Implementations

The table lists feed integrations represented in the repository. It does not assert that all feeds are live, production-grade, or configured on a mainnet deployment.

| Currency | Feed integration described by the codebase | Implementation    |
| -------- | ------------------------------------------- | ----------------- |
| BRL      | BRZ/USDT pool (Polygon)                     | BRZAdapter.sol    |
| MXN      | MXNB/USDT pool (Ethereum)                   | MXNRemoteFeed.sol |
| COP      | COPM/USDT pool (Polygon)                    | COPMAdapter.sol   |
| ARS      | wARS/USDC pool (World Chain)                | ARSRemoteFeed.sol |
| CLP      | Chainlink/Pyth/off-chain source             | CLPOracle.sol     |

---

## 🚀 Getting Started

### Prerequisites

- Node.js 22+
- pnpm 8+
- Foundry (for smart contracts)

### Installation

```bash
pnpm install
```

### Development

```bash
pnpm dev                 # Web app only
pnpm dev:docs            # English docs on port 3001
pnpm dev:docs:es         # Spanish docs on port 3001
pnpm dev:docs:pt         # Brazilian Portuguese docs on port 3001
pnpm dev:all             # Web app and English docs
```

Run one docs locale at a time on port `3001` by default; if it is occupied, pass another port such as `PORT=3901 pnpm dev:docs:pt`. The locale roots redirect to the translated introduction, for example `http://localhost:3001/documentation/pt/`.

English source docs live in `apps/docs/docs/`; translations live at the same relative paths in `apps/docs/i18n/{es,pt}/docusaurus-plugin-content-docs/current/`. See [Maintaining the docs site](../apps/docs/docs/project/maintaining-docs-site.md) for the translation workflow and coverage check.

### Build

```bash
pnpm build
```

### Smart Contracts

```bash
cd packages/contracts
forge install
forge build
forge test
```

---

## 🧪 Testing

Unit tests cover:
* TWAP oracle correctness
* Basket aggregation
* Hook deviation logic
* Cross-chain feed publishing
* Stabilizer signals

Integration tests simulate:
* Currency crashes and hyperinflation scenarios
* Multi-feed delays
* Off-peg liquidity drains

---

## 🔒 Security Philosophy

* **Default basket weights** in the current contract implementation; proposed weights can be set only on a new, not-yet-finalized basket and are locked at finalization
* **Modular upgradeability** of feeds (not logic)
* **Cross-chain price publishers use 2-of-N multisig**
* **Optional timelock** for parameter changes
* **All state changes event-logged**
* **Hooks follow Uniswap v4 security constraints**

---

## 📜 Roadmap

| Phase | Status | Description |
|-------|--------|-------------|
| **Phase 1** | ✅ Testnet prototype | Basket oracle and price-feed adapters |
| **Phase 2** | ✅ Testnet prototype | StabilizerVault and mint/burn threshold logic |
| **Phase 3** | 🔄 In Progress | DAO & Multi-chain – governance, bridges |
| **Phase 4** | 📋 Planned | Full Regional Currency Layer – merchant plugins, POS, remittance |

---

## 🌐 Vision

> **$LUKAS explores a project-defined currency-basket reference and community meme coin for Latin America.**
>
> Built openly, transparently, collaboratively — by developers across LATAM who believe in monetary independence, open finance, and meme-powered adoption.

---

## 📖 References and Methodology Context

These references support currency-code and index-methodology context. They do not independently verify the project's LPI weights, establish an official LPI benchmark, or substantiate a “first in the world” claim.

1. **Lukas Protocol source and deployment registry.** Primary project records for the basket weights, contract calculation, and recorded network status: [LatAmBasketIndex.sol](../packages/contracts/src/oracles/LatAmBasketIndex.sol) and [deployments.json](../packages/contracts/deployments.json). These project records are not independent validation.
2. **SIX Group, ISO 4217 Currency Codes.** SIX maintains the official ISO 4217 currency-code lists. [Currency-code standards and current lists](https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html).
3. **Bank for International Settlements, Effective Exchange Rates.** BIS describes its effective exchange-rate indices as weighted averages of bilateral exchange rates, with weights derived from manufacturing trade flows and a defined reference period. [BIS methodology overview](https://data.bis.org/topics/EER).
4. **Klau, Marc, and San Sau Fung. “The New BIS Effective Exchange Rate Indices.” BIS Quarterly Review, March 2006.** Discusses currency selection, weighting schemes, and base periods for exchange-rate indices. [BIS paper](https://www.bis.org/publ/qtrpdf/r_qt0603e.pdf).
5. **U.S. Securities and Exchange Commission, Division of Corporation Finance. “Staff Statement on Meme Coins,” February 27, 2025.** Provides the Division's general description of meme coins and their speculative and volatile characteristics; it is not a determination about $LUKAS. [SEC statement](https://www.sec.gov/newsroom/speeches-statements/staff-statement-meme-coins).

---

## 🤝 Contributing

We welcome contributions from developers, researchers, economists, and FX specialists.

1. Fork + create a feature branch
2. Follow Foundry + Solidity style guides
3. Submit PR with clear motivation, tests, and gas report

**Areas looking for contributors:**
- Hook optimization
- Cross-chain FX publisher tooling
- MEV-resistant price sampling
- Formal verification

---

## 📄 License

MIT License — free for everyone to build and extend.

---

## 💬 Community & Support

* Twitter/X [@LUKAS_LATAM](https://twitter.com/LUKAS_LATAM)
* Discord (public)
* Telegram (engineers & researchers)
* HashPass Developer Portal: *coming soon*
