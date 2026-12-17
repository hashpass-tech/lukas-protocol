---
sidebar_position: 2
---

# Protocol Overview

LUKAS is a community meme-token project whose intended reference value is the project-defined LatAm Peso Index (LPI). This repository contains a testnet-oriented prototype. It does not guarantee a stable market price, collateral value, or redemption for the underlying currencies.

## The basket reference

The LPI calculates a weighted sum of the configured USD prices for five currencies:

| Currency | Weight |
| --- | ---: |
| BRL | 40% |
| MXN | 30% |
| COP | 15% |
| CLP | 10% |
| ARS | 5% |

These weights are project-selected parameters. The LPI is not an official or independently administered foreign-exchange index. The Sepolia reference AMMs use project-owned pools with Sera test tokens; their reserve ratios are synthetic test prices, not independent FX quotes.

## Intended rebalancing flow

1. Configured price feeds provide USD prices for the basket currencies.
2. `LatAmBasketIndex` calculates the weighted reference value.
3. If a market is selected, users may trade LUKAS against USDC in a pool; its market price may move away from the reference.
4. The repository's candidate `LukasHook` observes a v4 pool and emits a deviation signal. It does not trade or change supply inside a user swap. LPI publication does not require this hook, and the production market architecture remains provisional.
5. A separately authorized keeper can call the paused-by-default `LukasRebalanceExecutor`. Above the reference, it asks the vault to mint capped LUKAS and sells it into the pool. Below the reference, it requests capped USDC, buys LUKAS, and returns the tokens to the vault to burn.

The executor checks feed freshness, TWAP history, deviation limits, trade caps, cooldown, and minimum output. Each rebalance path is atomic. This is a local source baseline; the new hook, executor, and LUKAS/USDC pool have not been deployed to Sepolia.

## Components in this repository

| Component | Role and current limit |
| --- | --- |
| `LukasToken` | ERC-20 token. Source version 2.0.0 is not a proxy; adopting it requires a separate deployment and migration. |
| `LatAmBasketIndex` | Calculates the weighted USD reference and locks weights when finalized. A new composition requires a separate index version. |
| `SyntheticPesoAMM` | Controlled test market for peso-price scenarios; not FX-backed. |
| `LukasHook` | UUPS hook and deviation observer; the new version remains local-only. |
| `LukasRebalanceExecutor` | Separate, paused-by-default keeper path for capped mint/sell and buy/burn actions. |
| `StabilizerVault` | Holds collateral and handles bounded mint/burn actions. Its legacy liquidity-management methods remain incomplete. |

There is no user-facing basket deposit-and-redemption flow or onchain holder governance in the current implementation. Multisig ownership, timelock policy, Sepolia fork tests, and live-chain address checks remain deployment gates.

## Deployment status

The repository records a legacy simplified hook and older contract addresses on Amoy and Sepolia. These records have not all been re-queried against the live chains. Sepolia also has recorded synthetic peso-token reference pools, while the new basket still awaits finalization and the new hook/executor/pool are not deployed. See [contract deployment status](../contracts/deployment), [Sepolia peso pools](../contracts/sepolia-peso-pools), and [hook and rebalancing design](../contracts/hook-upgradeability-and-rebalancing).
