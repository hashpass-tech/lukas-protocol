# LUKAS/LPI architecture review

**Decision status:** Provisional research recommendation, reviewed 2026-12-17. This is not a production deployment approval.

## Decision

An LPI release does **not** require a Uniswap v4 hook. The index can be defined, calculated, and published independently of any swap pool. A LUKAS market and any supply response require separately specified price observation, execution, collateral, and authority controls. A hook is one possible adapter for a v4 market; the current evidence does not make it a protocol requirement.

Keep the current hook implementation as an optional test candidate. Before selecting a production market design, compare it with a hookless pool/oracle/keeper design against documented requirements and measured adversarial and operational behavior.

## What the repository implements

1. `LatAmBasketIndex` computes a weighted sum of configured currency/USD readings using default weights of BRL 40%, MXN 30%, COP 15%, CLP 10%, and ARS 5%.
2. `LukasHook` attaches to a Uniswap v4 pool, records tick observations, emits price deviation signals, and exposes a TWAP. It uses `beforeInitialize` and `afterSwap` permissions. It does not trade, mint, burn, or change swap deltas in the swap callback.
3. `LukasRebalanceExecutor` is a separate owner/operator-controlled contract. It starts paused; an authorized operator must call it to submit a bounded swap after its feed, TWAP, deviation, cooldown, and minimum-output checks pass.
4. `StabilizerVault` and the non-upgradeable LUKAS token supply or burn tokens along that execution path, subject to configured authority and limits.

The hook is therefore an observation and signaling adapter in this design, not an automatic stabilization engine. The execution path depends on a separate keeper/operator and owner-controlled contracts.

## Why a v4 hook is not a release requirement

Uniswap documents hooks as optional and specified when a pool is initialized. A standard pool can run without one. LPI publication/calculation has no dependency on pool callbacks. The current hook's benefits are on-chain swap observation and a contract-maintained TWAP ring. Those benefits have costs: extra callback execution on swaps, a permission-constrained address, owner-controlled UUPS upgrades, and a new pool if the permission bitmap must change. The keeper remains a separate operational dependency either way.

The existing hook uses only `beforeInitialize` and `afterSwap`, so its permission bitmap is part of the pool identity. An implementation upgrade may retain the proxy address, but cannot change the callback permissions selected by the existing pool. Any design that changes those permissions needs a new pool and liquidity migration plan.

## Alternatives to compare

| Candidate | Potential advantages | Questions that must be answered |
| --- | --- | --- |
| LPI contract and published index only | Smallest LPI release surface; no AMM or callback dependency | Is the price methodology useful and independently reproducible? Who controls feeds and weights? |
| Hookless market plus oracle/indexer and keeper | Avoids callback gas and hook-address constraints; separates market execution from the index | How are observations, reorgs, stale data, manipulation, keeper liveness, and oracle trust handled? |
| Uniswap v4 market with hook and separate executor | On-chain observation at swap time and a contract TWAP ring | Do these properties measurably improve safety? What are callback gas, upgrade authority, permission-address, and liquidity migration costs? |

Do not select an alternative from feature count alone. Use the same attack assumptions, pool liquidity, gas accounting, operator model, and safety limits in the comparison.

## Critical design issues before a public monetary claim

- **Index meaning:** The implementation averages USD prices of one unit of each constituent currency using fixed project-selected weights. It has no published base date, normalization/rebasing rule, target market basket, independent weight methodology, or evidence that these weights represent regional consumption/trade.
- **Feed authority:** `finalize()` prevents later weight changes, but `setFeed()` remains owner-callable after finalization. Therefore the owner can replace a source while the basket is marked finalized. Finalized does not currently mean an immutable index definition.
- **Oracle independence:** Current Sepolia feeds use project-owned constant-product AMMs, project-created synthetic tokens, and seeded reserve ratios. Those are controllable test inputs, not independent FX observations.
- **Price stability:** A reference-value comparison and bounded market trade do not prove price convergence. Manipulation cost, market depth, inventory/collateral sufficiency, keeper incentives, and adverse volatility remain unproven.
- **Authority and upgrades:** Owners can configure feeds and limits; a hook owner can authorize UUPS upgrades; operators trigger execution. The current repository does not implement holder governance, a production timelock, or a complete decentralized oracle governance process.
- **Token migration:** The current LUKAS token source is not upgradeable. Older registry token records cannot be assumed to contain the current source behavior.
- **Security evidence:** Passing local Foundry suites is useful functional evidence. It is not a security audit, a fork test, live-chain verification, or proof of economic safety.

## Required gates before choosing a production design

1. Publish an index specification: unit definition, weights and rationale, base date, precision, rebasing, calendar, source selection, fallback, and correction policy.
2. Decide whether feed sources and weights are immutable per version. If source changes are allowed, version and disclose them explicitly, with delay and monitoring.
3. Run adversarial feed and pool-manipulation tests, including stale, divergent, thin-liquidity, malicious, and unavailable sources.
4. Model the token supply response and vault collateral under sustained one-sided demand, gaps, keeper downtime, and limited liquidity. Define what happens when capacity is insufficient.
5. Compare hook and hookless market paths with production-like pools using measured callback gas, manipulation resistance, latency, operational failures, upgrade control, and migration costs.
6. Complete independent contract review, automated upgrade/storage compatibility checks, testnet fork testing, and live state verification before a deployment claim.

## Current conclusion

For the next LPI milestone, stabilize the index specification and source-governance model first. Keep a hook-based swap/rebalance path as a testable candidate, but do not state that LPI requires Uniswap v4 or that the current hook makes LUKAS stable. Revisit the market architecture after the gates above produce comparative evidence.
