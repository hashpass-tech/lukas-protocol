# Smart contracts

LUKAS is an Ethereum-compatible protocol that references a weighted LatAm currency basket. Testnet fixture prices and historical registry labels are not production status claims.

## Main components

- `LukasToken`: custom 18-decimal token. Source v2.0.0 restricts minter burns to its own balance; it is not upgradeable.
- `LatAmBasketIndex`: weighted basket price derived from configured feeds and freshness checks. Default weights match the whitepaper; a proposed new index can set its weights before finalization, after which they are locked.
- `SyntheticPesoAMM`: controlled test AMM used to produce reproducible peso reference prices from public Sepolia faucet tokens.
- `LukasHook`: UUPS implementation used behind a permission-valid ERC-1967 proxy. It validates the LUKAS/USDC pair, records ticks, and reports deviation/rebalance signals.
- `LukasRebalanceExecutor`: separate operator-gated contract that checks basket freshness and hook TWAP, then runs an atomic capped swap. Trades respond to price deviation from the LPI reference; they do not guarantee market-price parity or redemption.
- `StabilizerVault`: testnet mint/burn response component for deviations from the LPI reference. Its v4 liquidity methods remain incomplete; it does not guarantee market-price parity or redemption.

## Current status

- Sepolia's five test peso reference pools use Sera test tokens and Sera test USDC. Their seeded ratios are controlled fixtures, not independent FX rates.
- The test basket is deployed but still requires explicit onchain finalization.
- Local Foundry integration tests use the vendored v4 PoolManager to check proxy upgrades, both token orderings, pool price changes, user buys and sells, canonical basket price calculation, synthetic peso AMM price changes, vault mint/burn flows, stale feeds, and a new basket version.
- The new hook, executor, factory, and LUKAS/USDC pool have not been deployed on Sepolia. The registry's old `LukasHook` entry is `1.0.0-simplified` and is not the current UUPS source.
- No audit is claimed. The hook owner enforces UUPS authorization, but a timelock is not implemented. Production ownership should use a multisig and timelock.

## Build and focused test

Foundry is installed in this workspace at `/home/ed/.foundry/bin/forge`.

```bash
/home/ed/.foundry/bin/forge build
/home/ed/.foundry/bin/forge test --match-path test/LukasHookUpgradeable.t.sol -vvv
/home/ed/.foundry/bin/forge test --match-path test/LukasFullCycleE2E.t.sol -vvv
/home/ed/.foundry/bin/forge test --match-path test/LukasToken.t.sol -vvv
```

## Deploy script

`script/DeployLukasHook.s.sol:DeployLukasHook` deploys a locked implementation and the CREATE2 permission-address proxy. It expects these public configuration variables:

- `LUKAS_POOL_MANAGER`
- `LUKAS_BASKET_INDEX`
- `LUKAS_STABILIZER_VAULT`
- `LUKAS_TOKEN`
- `LUKAS_USDC`
- `LUKAS_HOOK_OWNER`

From `packages/contracts`, first simulate, then explicitly choose to broadcast:

```bash
npm run deploy:sepolia:hook-proxy
npm run deploy:sepolia:hook-proxy:broadcast
```

The deployer key should be a Foundry encrypted keystore selected with `DEPLOYER_KEYSTORE`. Keep its password separate from `.env`. This workspace update did not run either deployment command.

## Documentation

- [Contract deployment and test status](./DEPLOYMENT_STATUS.md)
- [Sepolia peso pools and rebalancing](./SEPOLIA_POOLS_AND_REBALANCING.md)
- [Contract versioning and upgrades](./CONTRACT_VERSIONING.md)
- [Public contract deployment guide](../../../apps/docs/docs/contracts/deployment.md)
- [Public hook upgradeability and rebalancing guide](../../../apps/docs/docs/contracts/hook-upgradeability-and-rebalancing.md)
