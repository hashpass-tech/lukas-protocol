---
sidebar_position: 2
---

# Tokenomics

LUKAS is an experimental token designed to reference the LatAm Peso Index (LPI). The bundled whitepaper is a v0.1.0 public research draft. The current contracts are a testnet prototype; they do not guarantee a market peg, redemption, or collateral value.

## Whitepaper basket

| Currency | Weight | Basis points |
| --- | ---: | ---: |
| BRL | 40% | 4,000 |
| MXN | 30% | 3,000 |
| COP | 15% | 1,500 |
| CLP | 10% | 1,000 |
| ARS | 5% | 500 |

The index is the weighted sum of the configured USD-per-currency readings:

```text
LPI_USD = Σ(currency_USD × currency_weight)
```

Feeds return USD prices at 1e8 precision. `LatAmBasketIndex` converts the result to 1e18 precision for the LUKAS/USDC comparison. In the source contract, weights can be set only while preparing a new index and must total 10,000 basis points when finalized. Finalized weights cannot be changed. The defaults above match the whitepaper.

## Supply and rebalance flow

The token starts with an initial supply of 1,000,000 LUKAS and has 18 decimals. The current source implements an operator-triggered supply response through the `LukasRebalanceExecutor` and `StabilizerVault`:

1. The hook records pool ticks, reports spot deviation, and emits a rebalance signal. It does not trade or change supply inside a swap callback.
2. The keeper executor compares a mature pool TWAP with the basket value and checks feed freshness, deviation, amount limits, cooldown, and minimum output.
3. Above the reference, the vault mints capped LUKAS to the executor. The executor sells it to the pool and returns the USDC proceeds to the vault.
4. Below the reference, the vault releases capped USDC. The executor buys LUKAS, transfers it back to the vault, and the vault burns those tokens.

Each rebalance is a single atomic transaction. The keeper must call the executor; the hook does not trigger it automatically. Minting and burning limits are protocol controls, not a mathematical guarantee that price will converge.

The LUKAS token is not upgradeable. Source version 2.0.0 restricts the configured minter to burning only its own balance. A token already deployed with older code cannot receive that change in place; using the new source requires a separate token deployment and migration plan.

## Peso price references

The current Sepolia setup records five project-owned AMMs using Sera test tokens (ARST, BRZ, COPM, CHLT, and MXNB) with Sera USDC as quote. These AMMs provide controlled test prices, not independent foreign-exchange rates or peso-backed redemption. The basket is still awaiting an onchain finalization transaction, and the new LUKAS/USDC hook pool has not been deployed.

## Basket updates

The finalized canonical basket cannot be reweighted. A proposed composition can be deployed as a new basket version, set before its finalization, and then reviewed for use. The governance owner must update the hook and vault to that new index. This changes the reference value while retaining the hook address and pool; it does not change the whitepaper's published 40/30/15/10/5 composition.

## Current limits

- The whitepaper describes a research architecture, not an audited or deployed monetary guarantee.
- Sepolia peso AMM ratios are synthetic fixtures. Changes in their reserves affect the test index according to the fixed weights.
- The executor is paused by default and needs an authorized operator and reviewed limits.
- The new hook, executor, and complete mint/sell and buy/burn path have local Foundry tests only. Sepolia fork testing and deployment remain open.
- Token holders do not currently have onchain governance rights, and there is no user-facing deposit-and-redeem basket flow.

See [contract overview](../contracts/overview), [hook and rebalancing design](../contracts/hook-upgradeability-and-rebalancing), and [contract deployment status](../contracts/deployments).
