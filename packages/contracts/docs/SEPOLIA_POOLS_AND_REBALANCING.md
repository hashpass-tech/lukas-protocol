# Sepolia public peso tokens and LUKAS rebalancing baseline

**Updated:** December 17, 2026 · **Network:** Ethereum Sepolia, chain ID `11155111` · **Status:** Five public-token AMMs deployed and topped up; TWAP maturity passed and finalization simulation succeeded, but the live basket remains unfinalized.

## Architecture

LUKAS rebalancing uses one LUKAS/USDC market and one LPI reference. Each basket currency needs a token input and a price-reference pool; it does not need a separate LUKAS trading market. This baseline uses public Sera-listed Sepolia test tokens with peso-related symbols as pool base assets and Sera's registered USDC as quote. These test assets and the project-controlled AMMs do not establish live FX rates or peso reserves for LUKAS.

```text
ARST/USDC ─┐
BRZ/USDC  ─┤
COPM/USDC ─┼─> Controlled AMM TWAP feeds ─> LatAmBasketIndex ─> LUKAS/USDC hook reference
CHLT/USDC ─┤
MXNB/USDC ─┘
```

Sera publishes the Sepolia token registry and a faucet; its own swaps use an order book, API quotes, and signed execution. This project created separate constant-product AMMs. The Sera token contracts provide the pool assets only: faucet availability does not establish an independent FX price or an existing Sera AMM. See Sera's [token registry](https://docs.testnet.sera.cx/currency-pairs/), [faucet instructions](https://docs.testnet.sera.cx/quickstart/), and [swap guide](https://docs.testnet.sera.cx/swaps/).

## Selected public test tokens

These choices reuse symbols already referenced by this repository where possible. Sera's registry also lists alternatives for most currencies; the deployment script checks code and exact token symbols before sending any transactions. The registry says its live `GET /tokens` endpoint is authoritative, so confirm the token list there before broadcasting.

| Currency | Selected token | Sepolia token contract | Selection note |
| --- | --- | --- | --- |
| ARS | `ARST` | `0x8e461d96b83e54fe02cf76b792664e3b799e36da` | Direct ARS ticker in the Sera registry |
| BRL | `BRZ` | `0x3ce0ff0c1d7f38de7b7a2a63a1e0d750ff42478b` | Existing `BRZAdapter` reference in this repo |
| COP | `COPM` | `0x8711ca3e7dbb1e67445cb7e7c4ddc474476a8be0` | Existing `COPMAdapter` reference in this repo |
| CLP | `CHLT` | `0xb7f36ae290dd1e24add6ee916115179818a5c062` | Direct CLP registry token; selected instead of the listed wrapped `WCLP` option |
| MXN | `MXNB` | `0x19ef1b6a3b58d162f8fa1f13bf7cf6ac68208335` | Existing `MXNRemoteFeed` reference in this repo |
| USD quote | Sera test `USDC` | `0x965d4b4546716e416e950bc30467d128455d2d0e` | Sera registry token; distinct from Circle's Sepolia USDC |

These are Sepolia test tokens, not production FX assets. The AMM seed ratios below establish controlled test prices even though the underlying token contracts are public. The quote token is assumed to equal $1; the contracts and script do not prove that assumption.

## Public faucet and claim amounts

Sera documents the faucet at `0x4FAc3BB8B77547E2Da7ed903baDBeD2f46cBe65a`. The deployed faucet ABI verified for this work exposes `claim()` and `claimTo(address recipient)`; it does not expose `claim(address token)`. Both claim methods use the faucet's configured token batch, with `claimTo` selecting the recipient. This differs from the quickstart's token-address wording, so the runner follows the deployed ABI and checks eligibility before broadcasting. The deployer also needs Sepolia ETH for gas.

The faucet call at [transaction `0xfb8dc04a…09b02876`](https://sepolia.etherscan.io/tx/0xfb8dc04a1a85272b0fc122a58ba8f5cf32eba57dc0329f8de7210fdd09b02876), block `12353289`, funded the deployer with the faucet's batch of 117 registered assets, including the six selected tokens. At the latest check, epoch `2` was already claimed by this deployer and no claim was pending, so no new faucet transaction was sent. The wallet had sufficient balances for the pool deposits. This is testnet funding only.

The deployment and liquidity runners check token code, symbols, decimals, deployer balances, pool ownership, and Sepolia chain ID before sending transactions. Each pool now holds 200 base tokens and twice its initial quote reserve; the second 100-token-per-pool deposit used 26.035 Sera USDC total while preserving the configured reserve ratios. The wallet also needs Sepolia ETH for gas.

## AMM and feed behavior

- [`SyntheticPesoAMM.sol`](../src/testing/SyntheticPesoAMM.sol) is the reusable constant-product AMM used for both public test tokens and repo-owned synthetic fallback tokens. It has a 30 bps fee, LP shares, min-output/deadline checks, reserve limits, and `IPriceFeed` output.
- It normalizes the selected base/quote token decimals, assumes the configured quote-token USD price, and reports the pool's 30-minute cumulative TWAP at 1e8 precision.
- A feed is stale until the window has matured, after seven days without a reserve-changing transaction, or when the 64-point observation ring cannot cover the full window.
- [`LatAmBasketIndex.sol`](../src/oracles/LatAmBasketIndex.sol) rejects stale feeds during finalization and price reads.
- [`sepolia-deploy-public-pools.mjs`](../scripts/sepolia-deploy-public-pools.mjs) is the workspace deployment runner. It runs the optimized Foundry build, simulates contract creation and each operation, checks the Sepolia transaction gas cap, then sends transactions sequentially and records each confirmed receipt. It resumes from the recorded local manifest and verifies existing code/reserves/feeds before continuing. The companion Foundry script remains available for alternate Foundry account deployments.
- [`FinalizeSepoliaSyntheticBasket.s.sol`](../script/FinalizeSepoliaSyntheticBasket.s.sol) finalizes the basket only after all feeds are mature and fresh.
- [`DeploySepoliaSyntheticBasket.s.sol`](../script/DeploySepoliaSyntheticBasket.s.sol) remains available as a fallback that deploys project-owned synthetic tokens when public faucet tokens are unavailable.

The test deployer owns the LP shares and can add or remove liquidity. Permissionless swaps also move pool prices. Those prices are useful for controlled integration tests but are not independent FX oracle values.

## Seed ratios

The current pool reserves and fixture prices are:

| Currency | Current base reserve | Current Sera USDC reserve | Test price (USD per token) | LPI weight |
| --- | ---: | ---: | ---: | ---: |
| BRL | 200 BRZ | `40.000000` | `0.20` | 40% |
| MXN | 200 MXNB | `11.600000` | `0.058` | 30% |
| COP | 200 COPM | `0.050000` | `0.00025` | 15% |
| CLP | 200 CHLT | `0.220000` | `0.0011` | 10% |
| ARS | 200 ARST | `0.200000` | `0.001` | 5% |

The weighted fixture is `0.0975975` USD per LPI unit (`9,759,750` at 1e8 feed precision), or `97,597,500,000,000,000` at the hook's 1e18 precision. This is a reproducible test fixture, not a live valuation.

## Deploy and finalize

Foundry is installed at `/home/ed/.foundry/bin/forge`; the runner locates it when it is not on `PATH`. The optimized build uses Solidity 0.8.26, `via_ir`, and optimizer runs 1 to fit the current Sepolia per-transaction gas cap. The runner reads the public deployer address and RPC from the root `.env`, requires mode `0600`, and checks the address against `DEPLOYER_ADDRS`. A broadcast decrypts the named Foundry keystore through a hidden terminal prompt; the runner ignores `DEPLOYER_PRIVATE` and never passes signing material as an argument or environment variable. From `packages/contracts`:

The faucet check is read-only. Claim only if the signer is eligible; the claim command sends the faucet's configured batch, not one selected token. Deployment and liquidity commands simulate by default and require a separate explicit broadcast:

```bash
npm run faucet:sepolia:sera:check
npm run faucet:sepolia:sera:claim  # only when the wallet needs test tokens
npm run deploy:sepolia:public-peso-pools
npm run deploy:sepolia:public-peso-pools:broadcast
npm run liquidity:sepolia:public-peso-pools
npm run liquidity:sepolia:public-peso-pools:broadcast
```

The public deployment record is [`deployments/sepolia-peso-pools.json`](../deployments/sepolia-peso-pools.json). It contains 41 confirmed transaction hashes across deployment, approvals, initial seeds, feed configuration, and the completed top-up batch, plus token/pool addresses and TWAP maturity timestamps. The five top-up transactions are `0x27434050138388552d72eb56990a0e5da88d5725cc83f275bb1446e660b1ea3d` (ARS), `0x678934e6af75dcc902447d0e2884d193369b4ca9c07507b1ce63a7bb7d6e67a1` (BRL), `0xc99f97e1dca4ce3ecb207229025c9b723696d652b422c618cd92ed9bd138a553` (COP), `0x84c05e7d5d935ed46e870eaa645cc8f2199f884e2f36a71e9da3c77f621d4d0a` (CLP), and `0x4b4112b517494912d55832b6e11f3de5916c5a18bde3cab5a475095ce7fbe100` (MXN). The completed top-up batch added a second observation to each pool. A Sepolia fork simulation at December 17, 2026 03:31:24 UTC passed basket finalization and returned `9,759,750` at `1e8` precision. No transaction was broadcast; the basket remains unfinalized.

The latest pool top-up was in block `12353557`. The latest 30-minute TWAP maturity time recorded by the manifest was **December 17, 2026 at 03:31:12 UTC**. The successful simulation confirms that the basket's freshness checks pass at the recorded time. This workspace already has `SEPOLIA_PESO_BASKET_INDEX` set in the ignored root `.env`; for another checkout, set it to the basket address, rerun the simulation, then explicitly broadcast only when ready:

```bash
npm run finalize:sepolia:public-peso-pools
npm run finalize:sepolia:public-peso-pools:broadcast
```

Finalization remains pending until the TWAP is mature. This work does not deploy or initialize the separate Uniswap v4 LUKAS/USDC hook pool.

## LUKAS hook and remaining work

The five controlled AMMs provide one LPI price reference. LUKAS rebalancing uses a separate LUKAS/USDC Uniswap v4 pool; it does not require a LUKAS trading pool for every peso.

The local source contains an ERC-1967 UUPS `LukasHook`, a CREATE2 proxy factory for the `0x2040` permission bitmap, a 64-point tick observation ring with 30-minute minimum TWAP, and a separate bounded `LukasRebalanceExecutor`. The hook reports deviations and does not trade or mint/burn inside the callback. Above the basket reference, the keeper executor asks `StabilizerVault` to mint capped LUKAS, sells it, and sends USDC proceeds back to the vault. Below the reference, the vault releases capped USDC, the executor buys LUKAS, returns it to the vault, and burns it. The whole action is atomic; stale feeds, insufficient TWAP, limits, cooldown, or minimum output stop the executor.

The focused hook suite and full-cycle suite use the vendored Uniswap v4 PoolManager. They cover permission-valid proxy upgrades, both token orderings, user buys and sells, canonical basket calculations, changed peso AMM prices, basket-version changes, vault mint/sell and collateral-funded buy/burn. This is local-chain evidence; no Sepolia hook, executor, vault flow, or LUKAS/USDC pool was deployed in this update. The registry's legacy `LukasHook` record is marked `1.0.0-simplified` and is not this implementation.

Remaining steps:

1. Explicitly broadcast the already-simulated basket finalization and record the confirmed transaction and price.
2. Verify the deployed Sepolia LUKAS token, Sera USDC, basket, vault, and Uniswap PoolManager addresses and token decimals before using the new deploy script.
3. Fork-test proxy deployment at the mined permission address and the bounded executor against the Sepolia PoolManager; review gas, TWAP history retention, balances, limits, and owner/operator roles.
4. Set hook and vault ownership to a multisig; configure the executor operator, vault collateral/mint limits, per-token caps, deviation threshold, cooldown, and TWAP window.
5. Resolve the non-proxy LUKAS token version/migration decision before creating a test pool.
6. Only after fork tests pass, deploy the hook implementation, factory, and proxy, then initialize a new LUKAS/USDC PoolKey and add test liquidity. The existing simplified hook/pool cannot be upgraded in place.

See [Hook upgradeability and rebalancing](../../../apps/docs/docs/contracts/hook-upgradeability-and-rebalancing.md) for architecture and release gates, and [issue #10](https://github.com/hashpass-tech/lukas-protocol/issues/10) for the tracked checklist.

See [issue #10](https://github.com/hashpass-tech/lukas-protocol/issues/10) for the tracked implementation checklist and [deployment status](./DEPLOYMENT_STATUS.md) for repository-recorded deployments and blockers.
