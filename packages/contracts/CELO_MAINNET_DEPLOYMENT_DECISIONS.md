# LKS/LUKAS Celo Mainnet Deployment Decision Record

**Decision date:** 2026-10-04
**Status:** Proposed for team approval
**Scope:** Canonical LKS/LUKAS deployment and launch preparation on Celo mainnet

This record turns the current chain-selection analysis into decisions and gates for implementation. It is not a deployment runbook and does not authorize a mainnet transaction.

## Executive decision

1. **Deploy the canonical LKS/LUKAS token on Celo mainnet.** Celo is the economic home for the LATAM basket and the launch should begin with one canonical market.
2. **Treat Fhenix CoFHE as a separate confidentiality layer.** Develop and demonstrate the confidential module on a currently supported Fhenix environment, then integrate with the canonical Celo system when the production path is available.
3. **Do not make Fhenix mainnet availability a prerequisite for the public LKS launch**, unless the signed grant agreement explicitly requires production deployment on a particular chain.
4. **Do not launch multichain.** Consider Arbitrum and Base for later secondary markets or distribution. Monitor Arc as a possible future institutional settlement rail. Do not make Unichain canonical.

The only documented reason to overturn Celo is a binding grant, legal, custody, or technical requirement that cannot be satisfied on Celo.

## Decisions to lock before implementation

| Area | Working decision | Must be resolved before deployment |
| --- | --- | --- |
| Canonical chain | Celo mainnet, chain ID 42220 | Confirm RPC, explorer, finality assumptions, gas policy, and supported production infrastructure |
| Token identity | Use the repo's LUKAS contract family | The proposal says `LKS`, while the repo uses `LUKAS`; choose the final name, symbol, logo, and metadata before deployment because the token identity is effectively immutable |
| Launch model | One canonical Celo deployment | Define whether secondary representations are prohibited at launch and document the future bridge/listing policy |
| Basket | BRL 40%, MXN 30%, COP 15%, CLP 10%, ARS 5% | Approve the economic index specification, precision, rounding, rebalance policy, and emergency behavior |
| Reserve assets | Prefer the Celo-native LATAM assets identified in the strategy | Confirm the exact contract addresses, issuer, 1:1 reserve claim, decimals, transfer restrictions, pause behavior, redemption terms, and legal availability of each asset |
| Mint/redeem | Not yet approved | Define who can mint and redeem, the accepted reserve assets, fees, settlement timing, limits, and whether minting is permissionless, permissioned, or phased |
| Oracle | A real Celo production feed for every basket component | Choose each feed or adapter, freshness limits, decimal normalization, fallback source, circuit breaker, and owner/keeper policy. Mock feeds are not acceptable for mainnet |
| DEX | Use the official Uniswap v4 deployment available on Celo | Confirm the official `PoolManager`, routers/PositionManager, version, pool fee, tick spacing, initial price, and hook deployment requirements. Do not deploy test routers to production |
| Stabilization | Public LUKAS monetary controls on Celo | Set the initial mint/buyback caps, deviation threshold, cooldown, collateral rules, keeper permissions, and emergency shutdown behavior; get explicit sign-off from economics and security owners |
| Privacy | Public reserves/NAV/supply/mint-redeem; optional encrypted balances, amounts, treasury positions, institutional settlement, and selective disclosure | Define the first CoFHE use case and keep it out of the public launch critical path unless the grant requires it |
| Governance | Multisig-controlled ownership at launch | Choose signer set, threshold, owner handoff sequence, timelock policy, emergency admin, keeper rotation, and key-recovery procedure |
| Liquidity | Seed one Celo LUKAS/USDC market first | Approve initial inventory, price, range, market-maker role, replenishment policy, and maximum launch exposure |
| Legal/compliance | Launch only after a written review | Confirm token classification, reserve/custody model, issuer permissions, disclosures, jurisdictions, and grant obligations |

## Public and confidential boundaries

The first version should separate what users and auditors must be able to inspect from what may later be confidential:

| Public on Celo | Candidate for CoFHE privacy |
| --- | --- |
| Basket composition and weights | User balances, if the token model supports confidential balances |
| NAV and feed timestamps | Transfer amounts |
| Reserve asset addresses and balances | Institutional treasury positions |
| Total supply and mint/burn events | Private settlement instructions |
| Mint/redeem rules and limits | Authorized disclosures and institutional counterparties |
| Collateralization and circuit-breaker state | Confidential stabilization parameters, only if independently safe and auditable |

Fhenix should strengthen the product's privacy story without obscuring the reserve, index, supply, or monetary policy that make LKS credible.

## Current repository blockers

The repository is not yet Celo-mainnet-ready. These are implementation gates, not optional cleanup:

- **Deployment configuration is still testnet/Polygon-oriented.** The contract package documents Polygon Amoy as its current network and the deployment scripts hard-code Amoy addresses in [`DeployMinimalAmoy.s.sol`](./script/DeployMinimalAmoy.s.sol:164). Create a Celo-specific configuration and deployment flow instead of editing testnet constants in place.
- **The current deployment scripts and current contract interfaces need reconciliation.** The Amoy script passes constructor arguments to `LatAmBasketIndex` and orders `StabilizerVault` arguments differently from the current contract definitions ([script](./script/DeployMinimalAmoy.s.sol:175), [index constructor](./src/oracles/LatAmBasketIndex.sol:52), [vault constructor](./src/StabilizerVault.sol:79)). Add a compile-and-dry-run gate before any broadcast.
- **The Uniswap deployment script is not a production deployment.** It deploys `PoolSwapTest` and `PoolModifyLiquidityTest` as routers ([`DeployUniswapV4.s.sol`](./script/DeployUniswapV4.s.sol:13)). On Celo, use confirmed official infrastructure or explicitly audit and approve any replacement.
- **Hook deployment requires deterministic address planning.** `LukasHook` validates permission bits, and the current script already warns that ordinary deployment may fail ([`DeployLukasHook.s.sol`](./script/DeployLukasHook.s.sol:20)). Design and test a CREATE2/factory flow on the Celo test environment.
- **Vault liquidity operations are incomplete.** `StabilizerVault.addLiquidity` and `removeLiquidity` still contain TODO implementations ([`StabilizerVault.sol`](./src/StabilizerVault.sol:173)). They cannot be treated as production-ready reserve or pool-management operations.
- **The index must be configured with real feeds before finalization.** `LatAmBasketIndex.finalize()` reverts until every currency feed is set ([`LatAmBasketIndex.sol`](./src/oracles/LatAmBasketIndex.sol:93)). The Celo plan needs five production feed adapters plus staleness and circuit-breaker tests.
- **Celo is not represented in the SDK/web deployment registry.** Add Celo to [`NetworkManager.ts`](../../packages/lukas-sdk/src/core/NetworkManager.ts:8), the deployment registry, wallet/network configuration, and the public docs only after addresses are verified.
- **Existing status documents are historical, not launch approval.** The current contract docs record Polygon Amoy, mock-oracle/testnet assumptions, pending audit work, and partial vault test results. Rerun the current build and test suite and replace those assumptions with Celo-specific evidence.

## Required implementation sequence

1. **Approve this record and resolve the launch decisions.** Especially token symbol, reserve/mint-redemption model, oracle design, liquidity budget, governance, and grant obligations.
2. **Create a Celo testnet deployment profile.** Parameterize RPC, explorer, USDC, reserve assets, feed adapters, Uniswap addresses, deployer, and multisig addresses. Keep secrets out of the repository.
3. **Make the contracts production-compatible.** Reconcile constructors and scripts, implement or remove incomplete vault liquidity paths, add Celo-specific adapters, and define emergency controls.
4. **Validate the basket and monetary policy.** Configure all five feeds, test decimals and stale data, finalize only after feed validation, and exercise mint, redeem, buyback, cooldown, caps, and circuit breakers.
5. **Validate Uniswap v4 on Celo.** Confirm official infrastructure, deploy the hook deterministically, initialize the LUKAS/USDC pool, and test swaps and stabilization with adversarial cases.
6. **Complete security and operational review.** Audit the token, oracle adapters, vault, hook, reserve flows, access control, and deployment factory. Re-run Foundry tests, fuzzing, invariant tests, and an end-to-end testnet run.
7. **Prepare the controlled mainnet transaction plan.** Use a multisig or approved deployment account, record every transaction and constructor argument, verify source code, and define the owner handoff and rollback/emergency procedure.
8. **Publish the deployment consistently.** Update `packages/contracts/deployments.json`, run the deployment sync, add Celo to SDK and web registries, verify all addresses, and update the public documentation.
9. **Launch in stages.** Start with capped liquidity and conservative stabilization limits, monitor oracle freshness, reserves, supply, pool price, and keeper activity, and only then widen limits or add secondary markets.

## Go/no-go checklist

### Product and economics

- [ ] Final token name, symbol, decimals, and logo approved (`LKS` vs `LUKAS` resolved)
- [ ] Basket weights and index precision approved
- [ ] Celo reserve asset addresses, issuers, and redemption assumptions verified
- [ ] Mint, redeem, fees, limits, and launch permissions approved
- [ ] Initial liquidity amount, price, and market-making responsibility approved

### Contracts and infrastructure

- [ ] Celo-specific deployment scripts compile against current contract constructors
- [ ] Real feed adapters and stale-data/circuit-breaker tests pass
- [ ] Vault liquidity and reserve operations are implemented and tested
- [ ] Official Celo Uniswap v4 addresses and periphery are verified
- [ ] Hook CREATE2/factory deployment succeeds on the Celo test environment
- [ ] Full Foundry unit, fuzz, invariant, and integration suites pass

### Security and operations

- [ ] Audit findings are closed or explicitly accepted by the security owner
- [ ] Owner, minter, oracle, keeper, and emergency roles are mapped
- [ ] Multisig threshold, timelocks, key recovery, and owner handoff are tested
- [ ] Deployment transaction and verification runbook is approved
- [ ] Monitoring and incident response are live before uncapped liquidity

### Fhenix grant

- [ ] Grant agreement checked for chain-specific production requirements
- [ ] Confidentiality scope and first CoFHE deliverable approved
- [ ] Current Fhenix testnet demo is reproducible without changing the Celo canonical decision
- [ ] Celo integration is scheduled as a separate phase unless the grant requires it at launch

## Follow-up records

After these decisions are approved, create or update:

- `packages/contracts/CELO_MAINNET_DEPLOYMENT_PLAN.md` — executable deployment runbook
- `packages/contracts/deployments.json` — verified Celo addresses and constructor metadata
- SDK and web network registries — Celo chain configuration and verified contract addresses
- Public protocol documentation — final architecture, risks, and launch status
- Fhenix integration plan — CoFHE testnet demonstration and Celo production integration criteria

## Decision inputs

The chain-selection recommendation was based on the supplied analysis and should be re-verified before execution because third-party deployments, liquidity, grant requirements, and network support can change:

- [Ripio wFIAT on Celo](https://action.ripio.com/es/blog/las-stablecoins-wfiat-ya-estan-disponibles-en-celo?utm_source=chatgpt.com)
- [Uniswap deployments](https://developers.uniswap.org/deployments)
- [Fhenix CoFHE overview](https://www.fhenix.io/what-is-fhe)
- [Fhenix and Tandem by Offchain Labs](https://www.fhenix.io/blog/fhenix-and-tandem-by-offchain-labs-bringing-fhe-to-blockchains-everywhere)
- [Fhenix Base support](https://www.fhenix.io/blog/fhenix-adds-base-support-to-cofhe----expanding-privacy-to-ethereum-l2)
- [L2BEAT](https://l2beat.com/)
- [Circle Arc mainnet announcement](https://www.circle.com/pressroom/circle-launches-arc-mainnet-an-economic-operating-system-for-the-internet)
