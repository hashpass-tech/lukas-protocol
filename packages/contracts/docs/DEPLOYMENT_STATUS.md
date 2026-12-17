# Contract deployment and test status

**Updated:** December 17, 2026. This status separates repository deployment records, local tests, and Sepolia actions. Recorded addresses below have not all been re-queried against live chain state for this update.

## Source status

| Component | Current source | Sepolia status |
| --- | --- | --- |
| `LukasToken` | Source version `2.0.0`; minter can burn only its own balance; zero-address transfer/approval blocked. Token is not a proxy. | Existing token record is older source. Updating requires a new token deployment and migration. |
| `LatAmBasketIndex` | Computes the weighted USD value; defaults match BRL 40%, MXN 30%, COP 15%, CLP 10%, ARS 5%. Weights can be proposed only before finalization and are locked at finalization. | Synthetic basket recorded at `0x1dafD4acd3955c9919a6Ef37a9bc64B6d93dAad0`; fork simulation passed, but finalization has not been broadcast. |
| `SyntheticPesoAMM` | Controlled constant-product test AMM and 30-minute TWAP feed. | Five Sera-token reference AMMs are recorded in [`sepolia-peso-pools.json`](../deployments/sepolia-peso-pools.json). Their ratios are fixtures, not independent FX rates. |
| `StabilizerVault` | Mint/burn plus bounded USDC release and basket-version update. Legacy v4 liquidity methods remain incomplete. | New full-cycle vault path not deployed. Existing registry entry is historical. |
| `LukasHook` | ERC-1967/UUPS proxy implementation, permission factory, observations, fail-open oracle signal, and basket-version setter. | New proxy is not deployed. Registry entry `0xB6EAA80E5446895a6d7136e90c97821550e51805` is labeled `1.0.0-simplified`. |
| `LukasRebalanceExecutor` | Operator-triggered, paused-by-default executor. Over-peg mints/sells LUKAS; under-peg releases USDC, buys LUKAS, and burns output. | Not deployed. The swap-stack script deploys it paused, with no operator enabled. |
| `LukasTestLiquidityManager` | Owner-controlled testnet-only v4 liquidity position manager. | Source and script are ready; not deployed. |
| LUKAS/USDC v4 pool | Local full-range pool used by integration tests. | The Sepolia swap-stack script can initialize and seed a new hooked pool; none has been created. |

The full onchain path is not deployed. The older token is non-upgradeable, and an initialized v4 pool cannot switch its hook. Do not infer production readiness from historical `stable` registry labels.

## Local verification

- Full Foundry suite: 287 tests passed, including hook/proxy behavior, executor paths, token restrictions, full-cycle local swap/rebalance scenarios, and test-liquidity-manager controls.
- Build target: Solidity 0.8.26, Cancun, `via_ir = true`, optimizer runs 1. Legacy unused-parameter/lint warnings remain.

These tests use the vendored Uniswap v4 PoolManager and local synthetic feeds. They are not live-chain evidence and do not verify current reserve behavior. The Sepolia AMM deployment and liquidity transactions are recorded in the manifest, and a fork simulation at December 17, 2026 03:31:24 UTC passed the basket freshness checks after TWAP maturity. That simulation did not broadcast finalization. The configured Sepolia RPC hostname failed DNS resolution in the latest workspace check, so the live addresses were not re-queried and no new swap-stack simulation, deployment, or swap transaction was possible. The encrypted Foundry deployer account is not installed in this workspace. Scripts now exist to deploy the swap stack and submit a bounded swap after its dependencies are live, verified, and the basket is finalized.

## Sepolia peso references

The repository records five synthetic reference pools:

| Currency | Token | Token address | AMM / feed address |
| --- | --- | --- | --- |
| ARS | ARST | `0x8e461d96b83e54fe02cf76b792664e3b799e36da` | `0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07` |
| BRL | BRZ | `0x3ce0ff0c1d7f38de7b7a2a63a1e0d750ff42478b` | `0x27226824A9C315E0e35080D939033ABF952B595A` |
| COP | COPM | `0x8711ca3e7dbb1e67445cb7e7c4ddc474476a8be0` | `0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec` |
| CLP | CHLT | `0xb7f36ae290dd1e24add6ee916115179818a5c062` | `0xFFD5fE37d36b9D01425aE4E29eB04623ed75b7cb` |
| MXN | MXNB | `0x19ef1b6a3b58d162f8fa1f13bf7cf6ac68208335` | `0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE` |

These AMMs use Sera test assets and seeded ratios. A local fork simulation at December 17, 2026 03:31:24 UTC returned `9,759,750` at 1e8 precision for the basket finalization check. No finalization transaction was broadcast. See [pool receipts and setup](./SEPOLIA_POOLS_AND_REBALANCING.md).

## Remaining deployment gates

1. Import and verify the deployer through the encrypted Foundry keystore, then remove the legacy plaintext key from local `.env`.
2. Restore a working Sepolia RPC endpoint and confirm the basket, feed freshness, LUKAS token, USDC, PoolManager, vault, ownership, and token decimals against live chain state.
3. Deploy the v2 token and compatible vault. The older token is non-upgradeable and requires an explicit migration plan.
4. Finalize and verify the basket, then deploy the UUPS hook proxy. Simulate each operation first and record confirmed receipts before updating public address configuration.
5. Fork-test proxy deployment and the bounded executor against Sepolia, including both token orderings, feed freshness failures, vault mismatch, amount caps, cooldown, slippage failure, and a new finalized basket version.
6. Run the `deploy:sepolia:swap-stack` simulation, then broadcast only after reviewing the new pool price, liquidity bounds, ownership, and paused executor settings. Check the initial LUKAS/USDC balances.
7. Run the `swap:sepolia:smoke` simulation and then broadcast a small swap in each direction. Verify receipts, output bounds, hook observations, and pool state; wait through the full 30-minute TWAP window before rebalance testing.
8. Add automated OpenZeppelin storage-layout validation and archive the result for each hook upgrade. Configure hook/vault ownership with a multisig and document a timelock plan; no timelock is implemented in source.

The local test command examples are in [contract versioning](./CONTRACT_VERSIONING.md). The current Sepolia deployment workflow is in [`apps/docs/docs/contracts/hook-upgradeability-and-rebalancing.md`](../../../apps/docs/docs/contracts/hook-upgradeability-and-rebalancing.md).
