---
sidebar_position: 1
---

import CurrentVersions from '@site/src/components/CurrentVersions';

# Introduction to $LUKAS

Welcome to **$LUKAS**, a community meme-token project with a price reference designed around a weighted basket of Latin American currencies.

<CurrentVersions />

## What is $LUKAS?

The project-defined LatAm Peso Index (LPI) combines USD prices for five currencies using the weights below. The LPI is a reference measure, not an official or independently administered FX index. The contracts and markets in this repository are prototypes; they do not guarantee that LUKAS trades at the reference value or can be redeemed for the underlying currencies.

### Currency Composition

- 🇧🇷 **BRL (Brazilian Real)**: 40%
- 🇲🇽 **MXN (Mexican Peso)**: 30%
- 🇨🇴 **COP (Colombian Peso)**: 15%
- 🇨🇱 **CLP (Chilean Peso)**: 10%
- 🇦🇷 **ARS (Argentine Peso)**: 5%

## What the reference means

The basket gives the project a transparent regional price benchmark. It does not ensure market stability: a token's market price can differ from the LPI, and the current protocol has no user deposit-and-redemption flow.

## Quick Links

- 🌐 **Website:** [lukas.lat](https://lukas.lat)
- 📦 **SDK:** [@lukas-protocol/sdk](https://www.npmjs.com/package/@lukas-protocol/sdk)
- 💻 **GitHub:** [hashpass-tech/lukas-protocol](https://github.com/hashpass-tech/lukas-protocol)

## Documentation

### Protocol
- [Protocol Overview](./protocol/overview) - Current architecture, scope, and limits
- [Tokenomics](./protocol/tokenomics) - Token supply, basket, and rebalancing design
- [Architecture](./protocol/architecture) - Technical design and deployment records
- [Roadmap](./protocol/roadmap) - Current implementation status and open gates
- [Integrations](./protocol/integrations) - External integrations and their status

### Getting Started
- [What is $LUKAS?](./getting-started/what-is-lukas)
- [How It Works](./getting-started/how-it-works)

### Technical
- [Smart Contracts](./contracts/overview)
- [Contract Deployments](./contracts/deployments)
- [Sepolia Peso Reference Pools](./contracts/sepolia-peso-pools) - Recorded synthetic tokens, AMMs, liquidity, and TWAP status
- [SDK Installation](./sdk/installation)
