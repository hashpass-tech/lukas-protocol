# Contract versioning and upgrades

**Status:** The UUPS hook, vault-integrated executor, basket-version path, and token hardening are implemented and locally tested. The new hook, executor, vault flow, and token source changes are not deployed on Sepolia. The deployment registry's older `LukasHook` entry is marked `1.0.0-simplified`; it is not this implementation.

## Version the package and the deployed contracts separately

- The monorepo/package release version describes published source and app releases.
- `contractVersion()` describes the hook implementation behind a proxy. The current source returns `1`.
- `LukasToken.contractVersion()` is `2.0.0`. The token remains a non-proxy ERC-20: its source restricts the configured minter to burning its own balance and rejects zero-address transfers/approvals. A deployed older token cannot be upgraded in place; use requires a new token deployment and explicit migration.
- `LatAmBasketIndex` is a non-proxy, versioned deployment. The whitepaper's 40/30/15/10/5 weights are defaults. A new index may set weights before finalization; finalization requires a 10,000 bps total and locks the weights.
- The implementation address changes on every upgrade. The proxy address and the Uniswap v4 `PoolKey` remain fixed while hook permissions remain unchanged.
- New permission bits require a new hook address and a new pool. A v4 pool's hook is fixed in its `PoolKey` at initialization.

Do not use the package semver as an onchain implementation identifier. Record the package release, implementation version, implementation address, proxy address, `PoolId`, chain, and upgrade transaction together in the deployment manifest.

## Hook proxy pattern

`LukasHook` uses OpenZeppelin Contracts 5 UUPS with an ERC-1967 proxy. Its implementation constructor disables initializers. The factory deploys the proxy with initializer calldata so the proxy is configured in the same transaction. Hook state is held in the `lukas.storage.LukasHook` ERC-7201 namespace, and `_authorizeUpgrade` permits only the configured owner.

Uniswap v4 uses the hook address's low 14 bits as the callback permission bitmap. This hook uses `beforeInitialize` and `afterSwap`, so the required bitmap is `0x2040`. `LukasHookProxyFactory` mines no salt itself; the deployment script searches salts against its CREATE2 address and the complete proxy init code, then the factory verifies the deployed proxy's permission bitmap and the hook permission struct.

**Design inference:** Uniswap documents CREATE2-mined hook addresses and immutable pool keys, while OpenZeppelin documents UUPS behind ERC-1967 proxies. Combining them lets the proxy address retain hook permission bits while the implementation changes. Uniswap does not describe this as a supported upgrade recipe. The local test proves callback routing and a UUPS upgrade against this repository's pinned PoolManager; a Sepolia fork deployment test remains a release gate.

## Rebalance flow

The hook records pool ticks and emits `PegDeviation` / `RebalanceSuggested`. These legacy event names describe deviation from the LPI reference, not a guaranteed peg or stable market price. The hook does not mint or burn during a swap callback. The separate `LukasRebalanceExecutor` is restricted to configured operators and one pool. Before a trade it:

1. Starts paused and rejects stale basket feeds; an owner must configure and explicitly unpause it.
2. Reads a hook-recorded TWAP spanning at least 30 minutes and compares it with the LPI fair price.
3. Requires the configured deviation threshold and selects the trade direction from the TWAP.
4. Applies independent LUKAS and USDC input caps, an owner-set cooldown, and a maximum 5% slippage limit.
5. Calculates minimum output from the LPI fair price, performs one exact-input PoolManager swap, and reverts if the output is below that minimum.

The executor performs the token supply and pool steps atomically through `StabilizerVault`:

- Above reference: vault mints up to its per-action limit to the executor; executor sells LUKAS; USDC proceeds return to the vault.
- Below reference: vault releases up to its collateral limit; executor buys LUKAS; purchased LUKAS returns to the vault and is burned.

`StabilizerVault` applies its own mint, buyback, cooldown, and collateral limits. The hook's event is a monitoring signal; only an authorized executor call changes reserves or supply. If a new finalized basket version is approved, the owner updates the hook and vault references; the executor reads the active index through the hook.

## Upgrade rules

1. Never change the existing ERC-7201 namespace or reorder/repurpose its fields. Append storage carefully and validate each implementation transition.
2. Add new initialization work only through a versioned `reinitializer(n)` and include it in `upgradeToAndCall`; test that it cannot run twice.
3. Keep the implementation locked with `_disableInitializers()`.
4. Build the upgrade using the same compiler, optimizer, EVM, and dependency versions as the deployed implementation unless a reviewed migration says otherwise.
5. Run OpenZeppelin Upgrades Core/Foundry validation for storage layout, then run a fork test against the deployed proxy and PoolManager. This repo's current Foundry test demonstrates state preservation, but automated layout validation is not yet wired into CI.
6. Set the proxy owner to a multisig and place upgrades behind a timelock before production use. The contract enforces owner authorization; it does not implement a timelock itself.
7. If a future release changes hook permissions, deploy a new proxy at the new permission address and initialize a new pool. Do not try to alter an existing pool's hook.

OpenZeppelin describes UUPS authorization, initializer locking, and storage compatibility in its [proxy documentation](https://docs.openzeppelin.com/contracts/5.x/api/proxy), [upgradeable contract guidance](https://docs.openzeppelin.com/upgrades-plugins/writing-upgradeable), and [backwards compatibility policy](https://docs.openzeppelin.com/contracts/5.x/backwards-compatibility). Uniswap documents [hook permission bits and CREATE2 deployment](https://developers.uniswap.org/docs/protocols/v4/concepts/hooks) and the fixed [PoolKey hook association](https://developers.uniswap.org/docs/protocols/v4/concepts/hooks).

## Local checks

From `packages/contracts`:

```bash
/home/ed/.foundry/bin/forge build
/home/ed/.foundry/bin/forge test --match-path test/LukasHookUpgradeable.t.sol -vvv
/home/ed/.foundry/bin/forge test --match-path test/LukasFullCycleE2E.t.sol -vvv
/home/ed/.foundry/bin/forge test --match-path test/LukasToken.t.sol -vvv
```

The focused proxy suite checks permissions, callbacks, upgrade state preservation, and bounded trades. The full-cycle suite uses the actual basket, vault, token, synthetic peso reference AMMs, and local v4 PoolManager to test user buy/sell moves, index price movement, vault mint/sell and collateral buy/burn, and a separately finalized weight version. These checks do not deploy or finalize anything on Sepolia.

## Sepolia deployment

The script is `script/DeployLukasHook.s.sol:DeployLukasHook`. It expects public contract configuration in `LUKAS_POOL_MANAGER`, `LUKAS_BASKET_INDEX`, `LUKAS_STABILIZER_VAULT`, `LUKAS_TOKEN`, `LUKAS_USDC`, and `LUKAS_HOOK_OWNER`. The signing account remains the Foundry encrypted keystore selected with `DEPLOYER_KEYSTORE`; do not put its password in `.env`.

First simulate with `npm run deploy:sepolia:hook-proxy`. Only after reviewing the predicted addresses and constructor inputs, broadcast with `npm run deploy:sepolia:hook-proxy:broadcast`. Record the implementation, factory, proxy, owner, permissions, pool key, pool ID, and transactions in `deployments.json`. The script is not run as part of this work; the actual hook and executor remain undeployed.
