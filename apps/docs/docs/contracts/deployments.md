---
sidebar_position: 3
---

# Contract deployments

This page summarizes workspace deployment records. A registry label does not confirm current bytecode, ownership, or live configuration unless a recent onchain check is linked.

## Sepolia (chain ID 11155111)

### Peso reference test pools

The test basket at [`0x1dafD4acd3955c9919a6Ef37a9bc64B6d93dAad0`](https://sepolia.etherscan.io/address/0x1dafD4acd3955c9919a6Ef37a9bc64B6d93dAad0) has five project-owned AMM feeds seeded with public Sera faucet tokens. The pools are controlled test fixtures; the reserve ratios do not represent independent FX prices. A fork simulation passed finalization checks, but the basket remains unfinalized until an onchain finalization transaction succeeds.

| Reference pair | Base token | AMM | Seeded price |
| --- | --- | --- | ---: |
| ARST / Sera USDC | `0x8e461d96b83e54fe02cf76b792664e3b799e36da` | [`0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07`](https://sepolia.etherscan.io/address/0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07) | $0.001 |
| BRZ / Sera USDC | `0x3ce0ff0c1d7f38de7b7a2a63a1e0d750ff42478b` | [`0x27226824A9C315E0e35080D939033ABF952B595A`](https://sepolia.etherscan.io/address/0x27226824A9C315E0e35080D939033ABF952B595A) | $0.20 |
| COPM / Sera USDC | `0x8711ca3e7dbb1e67445cb7e7c4ddc474476a8be0` | [`0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec`](https://sepolia.etherscan.io/address/0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec) | $0.00025 |
| CHLT / Sera USDC | `0xb7f36ae290dd1e24add6ee916115179818a5c062` | [`0xFFD5fE37d36b9D01425aE4E29b04623ed75b7cb`](https://sepolia.etherscan.io/address/0xFFD5fE37d36b9D01425aE4E29b04623ed75b7cb) | $0.0011 |
| MXNB / Sera USDC | `0x19ef1b6a3b58d162f8fa1f13bf7cf6ac68208335` | [`0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE`](https://sepolia.etherscan.io/address/0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE) | $0.058 |

The quote asset is Sera test USDC at [`0x965d4b4546716e416e950bc30467d128455d2d0e`](https://sepolia.etherscan.io/address/0x965d4b4546716e416e950bc30467d128455d2d0e), distinct from Circle's Sepolia USDC. The [pool guide](./sepolia-peso-pools) has reserves, transaction history, faucet details, and the maturity simulation.

### Existing core entries

The registry records older LukasToken, LatAmBasketIndex, StabilizerVault, Uniswap PoolManager, and a `LukasHook` at [`0xB6EAA80E5446895a6d7136e90c97821550e51805`](https://sepolia.etherscan.io/address/0xB6EAA80E5446895a6d7136e90c97821550e51805). That hook is marked `1.0.0-simplified`; it is not the current UUPS implementation. These older core records were not re-verified in this update.

Five project-owned `SyntheticPesoAMM` contracts have been deployed and seeded with public Sera test tokens, and the recorded liquidity top-ups leave 200 base tokens in each pool. The basket and AMM addresses, receipts, and seeded prices are listed above and in the [pool deployment record](./sepolia-peso-pools). A Sepolia-fork simulation passed the feed freshness checks after the 30-minute TWAP window, but it did not broadcast basket finalization; the basket remains unfinalized.

The current `LukasToken` 2.0.0 source, updated vault, UUPS hook proxy, CREATE2 factory, bounded executor, test-only liquidity manager, and hooked LUKAS/USDC pool are source and local-test artifacts only. Sepolia simulation and broadcast scripts exist for the swap stack and a bounded exact-input smoke swap, but none of those components has been deployed and no swap has been broadcast. On 2026-12-17, the full local Foundry suite passed 289 tests, including Fhenix suites; the focused LPI/LUKAS suites passed 9 tests. These are not live-chain or audit evidence. No live Sepolia RPC query was performed for this status update, so the recorded basket and old core addresses remain unverified.

## Polygon Amoy and other networks

The repository contains historical deployment records for Polygon Amoy and other networks. Those entries were not re-verified for this update. Check `packages/contracts/deployments.json` and verify the target chain before using any address. No production readiness or audit status is implied by a `stable` metadata label.

## Local hook integration status

Foundry tests against the vendored v4 PoolManager passed for proxy permission validation, pool initialization, swap callback observation, UUPS state preservation, TWAP maturity, bounded rebalance trades, and owner-controlled test liquidity. The deployment scripts can initialize a new hooked LUKAS/USDC pool and run an exact-input smoke swap after the basket and dependencies are live and finalized. These tests are local and do not prove Sepolia deployment readiness.

See [Hook upgradeability and rebalancing](./hook-upgradeability-and-rebalancing) and the [contract deployment status](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/contracts/docs/DEPLOYMENT_STATUS.md) for remaining gates.
