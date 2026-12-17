---
sidebar_position: 4
---

# Sepolia Peso Reference Pools

**Status:** Five controlled test AMMs are deployed, seeded, and connected to the test basket. The latest 30-minute TWAP maturity has passed and a Sepolia fork simulation passed the basket freshness checks. The simulation did not broadcast a transaction; the live basket remains unfinalized.

## What these pools represent

The base assets are public Sepolia test tokens from Sera's [token registry](https://docs.testnet.sera.cx/currency-pairs/) and the current `GET /tokens` endpoint. The project owns the `SyntheticPesoAMM` contracts and seeds their reserve ratios to create controlled test prices.

Sera supplies the test tokens and operates its own order-book and quote-based exchange. The values below come from our AMM reserve ratios; they are **not** Sera prices, live FX prices, or production oracle data. Each pool assumes Sera test USDC is worth $1. See Sera's [quickstart](https://docs.testnet.sera.cx/quickstart/) and [swap guide](https://docs.testnet.sera.cx/swaps/) for its token faucet and exchange flow.

## Basket and pools

The current test basket is [`LatAmBasketIndex`](https://sepolia.etherscan.io/address/0x1dafD4acd3955c9919a6Ef37a9bc64B6d93dAad0), deployed in transaction [`0x1a880e5e…09bdd20`](https://sepolia.etherscan.io/tx/0x1a880e5eeda7edb1e0acc68f94c4957f08cbe203af84eba0d5ddb453d09bdd20). It has feeds configured for ARS, BRL, COP, CLP, and MXN. Freshness checks passed in simulation, but the live basket remains **unfinalized** until a finalization transaction succeeds.

The latest onchain check found 200 units of each base token in its pool. Each additional deposit matched the pool's current reserve ratio, preserving the configured spot price.

| Currency | Sera test token | Token contract | Our AMM | Current reserves (base / Sera USDC) | Test price |
| --- | --- | --- | --- | ---: | ---: |
| ARS | ARST | [`0x8e461d96b83e54fe02cf76b792664e3b799e36da`](https://sepolia.etherscan.io/address/0x8e461d96b83e54fe02cf76b792664e3b799e36da) | [`0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07`](https://sepolia.etherscan.io/address/0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07) | 200 / 0.2 | $0.001 |
| BRL | BRZ | [`0x3ce0ff0c1d7f38de7b7a2a63a1e0d750ff42478b`](https://sepolia.etherscan.io/address/0x3ce0ff0c1d7f38de7b7a2a63a1e0d750ff42478b) | [`0x27226824A9C315E0e35080D939033ABF952B595A`](https://sepolia.etherscan.io/address/0x27226824A9C315E0e35080D939033ABF952B595A) | 200 / 40 | $0.20 |
| COP | COPM | [`0x8711ca3e7dbb1e67445cb7e7c4ddc474476a8be0`](https://sepolia.etherscan.io/address/0x8711ca3e7dbb1e67445cb7e7c4ddc474476a8be0) | [`0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec`](https://sepolia.etherscan.io/address/0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec) | 200 / 0.05 | $0.00025 |
| CLP | CHLT | [`0xb7f36ae290dd1e24add6ee916115179818a5c062`](https://sepolia.etherscan.io/address/0xb7f36ae290dd1e24add6ee916115179818a5c062) | [`0xFFD5fE37d36b9D01425aE4E29b04623ed75b7cb`](https://sepolia.etherscan.io/address/0xFFD5fE37d36b9D01425aE4E29b04623ed75b7cb) | 200 / 0.22 | $0.0011 |
| MXN | MXNB | [`0x19ef1b6a3b58d162f8fa1f13bf7cf6ac68208335`](https://sepolia.etherscan.io/address/0x19ef1b6a3b58d162f8fa1f13bf7cf6ac68208335) | [`0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE`](https://sepolia.etherscan.io/address/0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE) | 200 / 11.6 | $0.058 |

All six Sera test tokens listed here use six decimals. The pool contracts use a 30-minute cumulative TWAP and a 30-basis-point swap fee. Swaps can move the spot ratio; only use the basket after each feed reports fresh and the basket has been finalized.

## Sera faucet and token selection

The faucet contract is [`0x4FAc3BB8B77547E2Da7ed903baDBeD2f46cBe65a`](https://sepolia.etherscan.io/address/0x4FAc3BB8B77547E2Da7ed903baDBeD2f46cBe65a). Sera's [quickstart describes claiming a selected token](https://docs.testnet.sera.cx/quickstart/), but the verified Sepolia faucet ABI currently exposes `claim()` and `claimTo(address recipient)`, with no `claim(address token)` function. `claim()` sends the faucet's configured token batch to the caller; `claimTo` chooses a recipient for that batch. The workspace checks the deployed ABI and epoch before any claim.

The deployer claimed the current faucet epoch earlier. The latest check reports epoch 2 as already claimed, so this run did not send another faucet transaction. The wallet already held ample balances for the added liquidity. The check command is read-only; the claim command refuses to broadcast when the signer is already claimed or has a pending claim.

```bash
cd packages/contracts
npm run faucet:sepolia:sera:check
npm run faucet:sepolia:sera:claim
```

Sera's token list can change; verify selected symbols and addresses against its live registry before using a new token. Do not treat a faucet balance or ticker as a price source.

## Liquidity deposits

The first deposit placed 100 base tokens in each pool. A second batch added another 100 base tokens per pool and matched each current reserve ratio, using 26.035 Sera USDC total. All five additions succeeded; the pools now hold twice their initial reserve amounts. Each top-up transaction is recorded in the [deployment manifest](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/contracts/deployments/sepolia-peso-pools.json) and linked below:

| Pool | Top-up transaction | Added liquidity |
| --- | --- | ---: |
| ARS | [`0x27434050…0b1ea3d`](https://sepolia.etherscan.io/tx/0x27434050138388552d72eb56990a0e5da88d5725cc83f275bb1446e660b1ea3d) | 100 ARST + 0.1 USDC |
| BRL | [`0x678934e6…7d6e67a1`](https://sepolia.etherscan.io/tx/0x678934e6af75dcc902447d0e2884d193369b4ca9c07507b1ce63a7bb7d6e67a1) | 100 BRZ + 20 USDC |
| COP | [`0xc99f97e1…d138a553`](https://sepolia.etherscan.io/tx/0xc99f97e1dca4ce3ecb207229025c9b723696d652b422c618cd92ed9bd138a553) | 100 COPM + 0.025 USDC |
| CLP | [`0x84c05e7d…621d4d0a`](https://sepolia.etherscan.io/tx/0x84c05e7d5d935ed46e870eaa645cc8f2199f884e2f36a71e9da3c77f621d4d0a) | 100 CHLT + 0.11 USDC |
| MXN | [`0x4b4112b5…7fbe100`](https://sepolia.etherscan.io/tx/0x4b4112b517494912d55832b6e11f3de5916c5a18bde3cab5a475095ce7fbe100) | 100 MXNB + 5.8 USDC |

To add liquidity later, the runner derives the quote amount from each pool's current reserves, checks balances and owner, simulates approvals, and simulates each add-liquidity call after approvals. Simulation is the default; broadcast is explicit. A repeated broadcast will not repeat a completed batch; use the `new-batch` command for a deliberate additional deposit.

```bash
npm run liquidity:sepolia:public-peso-pools
npm run liquidity:sepolia:public-peso-pools:broadcast
# An intentional later top-up:
npm run liquidity:sepolia:public-peso-pools:new-batch
```

The runner reads the public sender from the ignored root `.env`, requires mode `0600`, and uses the named encrypted Foundry keystore only for broadcasts. File permissions protect local configuration; the keystore encrypts signing material at rest.

## Current next step

The latest maturity time has passed. The simulation at December 17, 2026 03:31:24 UTC passed the finalization call and returned the expected LPI test price (`9,759,750`, scaled by `1e8`). The live basket remains unfinalized until a separate broadcast confirms on Sepolia. Recheck freshness, then explicitly broadcast finalization:

```bash
npm run finalize:sepolia:public-peso-pools
npm run finalize:sepolia:public-peso-pools:broadcast
```

This price-reference deployment does not include the separate LUKAS/USDC Uniswap v4 pool. A local UUPS hook and bounded executor now pass a PoolManager integration test, including a TWAP-guarded reserve-changing swap. They have not been deployed on Sepolia. The hook reports signals; an authorized keeper must call the executor. See [Hook upgradeability and rebalancing](./hook-upgradeability-and-rebalancing) for current source and deployment gates.
