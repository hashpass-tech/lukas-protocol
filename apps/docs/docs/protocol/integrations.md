---
sidebar_position: 5
---

# Integrations

This page separates code in the repository from integrations verified on a network. A contract or adapter in source code does not mean that the integration is configured, deployed, or currently live.

## Current status

| Integration | Repository status | Network status |
| --- | --- | --- |
| Synthetic peso reference AMMs | Five project-owned AMMs and test tokens are recorded for Sepolia. Their reserve ratios are controlled test prices, not FX quotes. | Addresses and receipts are recorded, but current live state still needs direct verification. |
| Uniswap v4 | A hook, proxy factory, executor, and full-cycle local tests are in the repository. | The new hook/executor and LUKAS/USDC pool have not been deployed to Sepolia. Older Amoy/Sepolia entries refer to a simplified hook or legacy records. |
| Chainlink / Pyth | `CLPOracle` contains optional Chainlink/Pyth/manual modes. | The current Sepolia synthetic basket does not use those providers. No live feed configuration is claimed here. |
| Fhenix | Experimental encryption contracts and local tests are in the repository. | This prototype is separate from the LPI rebalancing path; historical deployment records need independent verification. It does not currently provide privacy guarantees for LUKAS trades or balances. |
| EigenLayer AVS | Described as a possible research direction in older planning material. | No LUKAS AVS implementation, operator set, or deployment is recorded. |

See [contract deployment status](../contracts/deployment), [Sepolia peso reference pools](../contracts/sepolia-peso-pools), and [hook and rebalancing design](../contracts/hook-upgradeability-and-rebalancing) for the detailed contract state.

## How the current baseline fits together

The Sepolia peso AMMs provide controlled synthetic inputs to the basket index. A possible LUKAS/USDC v4 pool would provide the market price observed by the hook. The hook only records observations and reports deviations; it does not trigger trades during a user swap. A separate keeper would call the executor, which checks feed freshness, TWAP, trade limits, cooldown, and minimum output before using the vault and PoolManager.

LPI calculation and publication do not require Uniswap v4 or a hook. The v4 integration is an optional market adapter under architecture review, not a selected production requirement. The current source locks weights on finalization but still allows the owner to replace feeds afterward. See the [architecture review](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/manuscript/docs/ARCHITECTURE_REVIEW.md) for the decision and open gates.

The new hook and executor currently have local Foundry coverage only. Local tests do not establish deployed behavior or independent currency prices. The basket remains unfinalized, and the new pool, hook, and executor remain deployment gates.

## Future integration work

- Verify recorded token, AMM, feed, PoolManager, vault, and owner state directly on Sepolia.
- Complete fork tests and deploy the hook/executor only after review of the token migration and pool configuration.
- Evaluate external price feeds only where a suitable, documented pair exists; the current synthetic basket remains the controlled test baseline.
- Keep Fhenix and EigenLayer work separate from the public rebalancing path until an implemented design, security review, and deployment evidence exist.
- Do not treat the older Q1–Q3 2025 integration schedule as a current commitment. No production integration or mainnet launch date is scheduled.

## External references

- [Uniswap v4 documentation](https://docs.uniswap.org/contracts/v4/overview)
- [Chainlink documentation](https://docs.chain.link/)
- [Fhenix documentation](https://docs.fhenix.zone/)
- [EigenLayer documentation](https://docs.eigenlayer.xyz/)
