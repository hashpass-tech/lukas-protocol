---
sidebar_position: 5
---

# LUKAS hook upgrades and rebalancing

**Implementation status:** The upgradeable hook proxy, TWAP observations, CREATE2 permission factory, basket-version switch, and vault-integrated rebalance executor are implemented and pass local Uniswap v4 end-to-end tests. No new Sepolia hook, executor, or LUKAS/USDC pool has been deployed.

## Architecture

The LUKAS market uses one LUKAS/USDC pool. The peso reference pools are separate inputs to `LatAmBasketIndex`; they are not separate LUKAS markets.

```mermaid
flowchart LR
  P[Uniswap v4 LUKAS/USDC pool] --> H[UUPS hook proxy]
  H --> O[Tick observations and deviation events]
  O --> K[Authorized keeper]
  K --> E[Bounded rebalance executor]
  E --> P
  B[LatAmBasketIndex] --> H
  B --> E
  E --> V[StabilizerVault]
  V --> E
```

The hook checks the LUKAS/USDC pair and the token decimals (LUKAS 18, USDC 6). On swaps it records the current tick, reports spot deviation from the basket fair price, and emits a rebalance signal when the configured threshold is crossed. If an oracle read fails, the hook lets the user's swap complete and emits `OracleObservationUnavailable`; the executor separately rejects stale basket data.

The hook stores a 2,048-entry timestamped tick history per pool and records at most one observation per second. This retains the required 30-minute minimum window even at one new timestamp every second, and binary search keeps history lookups logarithmic. The API accepts windows up to 7 days, but longer windows still require their start observation to remain in the ring; a missing observation reverts. Existing proxies keep the original 64-entry fields in place for storage compatibility. After upgrading one, the owner should call `migrateObservationHistory(key)` once per active pool before normal trading resumes; the first swap also migrates lazily if needed.

An authorized keeper calls the separate executor. It is bound to one PoolKey, starts paused, rejects stale basket feeds, selects direction from the hook TWAP, and executes one exact-input PoolManager swap. Owner-configured input caps, a deviation threshold, a cooldown, and a maximum 5% slippage bound constrain each trade.

- **Above reference:** the executor calls the vault to mint capped LUKAS to itself, sells it into the pool, then sends the USDC output back to the vault as collateral.
- **Below reference:** the vault releases capped USDC to the executor, which buys LUKAS, returns the purchased tokens to the vault, and calls the vault to burn them.

Both paths are one atomic transaction. A failed swap, minimum-output check, token transfer, vault limit, or burn reverts the complete operation. The executor does not run automatically from the hook; a keeper must call it.

## Basket composition and updates

The current source defaults are BRL 40%, MXN 30%, COP 15%, CLP 10%, and ARS 5%; the manuscript treats them as project-selected prototype weights, not a validated regional index methodology. A new basket can set a different composition before finalization; finalization requires all five weights to sum to 10,000 basis points and then locks them. The current Sepolia test basket remains unfinalized. The owner can still replace feeds after finalization.

To adopt a new composition, deploy and finalize a separate basket index, then have the authorized owner point both the hook and vault to it. The executor reads the index through the hook, so its reference changes with the hook. The same pool and permission address can be retained. This changes the economic reference and needs governance review. Publishing or calculating LPI does not require a v4 hook; the [current architecture review](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/manuscript/docs/ARCHITECTURE_REVIEW.md) treats it as optional.

The LUKAS token is not upgradeable. Source version `2.0.0` restricts the minter to burning its own balance; the current deployed token, if different, cannot receive this code in place and needs a documented migration.

## Why the hook uses a proxy

Uniswap v4 stores the hook address in the pool's `PoolKey`. The address's low 14 bits encode the exact callback permissions, and CREATE2 is used to find a valid address. This hook currently uses `beforeInitialize` and `afterSwap`, bitmap `0x2040`.

The proxy uses OpenZeppelin's ERC-1967 and UUPS implementation. Its initializer runs atomically at deployment, the implementation disables its own initializers, hook state uses an ERC-7201 namespace, and only the configured owner can authorize an upgrade. A UUPS implementation upgrade preserves the proxy address and its permission bits.

This proxy/hook combination is a tested design inference from the Uniswap and OpenZeppelin mechanisms, not a Uniswap-endorsed upgrade pattern. The focused suite covers permission-mined proxies, both token orderings, UUPS state preservation, bounded buys/sells, 70 swaps across 12-second blocks, and migration from the legacy observation ring. The end-to-end suite uses the actual basket, vault, token, synthetic peso AMMs, and local Uniswap v4 PoolManager to exercise user trades, index changes, mint/sell, buy/burn, and a proposed weight-version change. A Sepolia fork test and automated storage-layout validation are still required.

If a future hook release changes permission bits, the old pool cannot adopt them. Deploy a new hook proxy at an address with the new flags, initialize a new PoolKey, then plan liquidity migration explicitly.

## Upgrade governance

The UUPS owner can install new code. For testnet use, set this to a controlled multisig where possible. Before production, place upgrades behind a timelock and use a multisig as its proposer/executor. A timelock is not built into the current hook.

For every upgrade, keep storage in the existing namespace append-only, including nested pool state, add new setup through a one-time versioned reinitializer, lock the implementation, run automated OpenZeppelin storage compatibility validation, and test the upgrade against the actual proxy and PoolManager. `contractVersion()` tracks implementation logic separately from the monorepo's npm version.

## Deploy and test

From `packages/contracts`, use the encrypted Foundry account workflow. The token and vault need new deployments to use the current source; the token is non-upgradeable. Set public address configuration in `LUKAS_POOL_MANAGER`, `LUKAS_BASKET_INDEX`, `LUKAS_STABILIZER_VAULT`, `LUKAS_TOKEN`, `LUKAS_USDC`, and `LUKAS_HOOK_OWNER`. The basket and its feeds must be checked live before using them.

```bash
npm run deploy:sepolia:token
npm run deploy:sepolia:token:broadcast
npm run deploy:sepolia:vault
npm run deploy:sepolia:vault:broadcast
npm run deploy:sepolia:hook-proxy
npm run deploy:sepolia:hook-proxy:broadcast
npm run deploy:sepolia:swap-stack
npm run deploy:sepolia:swap-stack:broadcast
npm run swap:sepolia:smoke
npm run swap:sepolia:smoke:broadcast
/home/ed/.foundry/bin/forge test --match-path test/LukasHookUpgradeable.t.sol -vvv
/home/ed/.foundry/bin/forge test --match-path test/LukasFullCycleE2E.t.sol -vvv
```

The first command for each deployment simulates only; its `:broadcast` companion sends transactions. The vault script also sets the new token's minter to the vault. After deploying the hook, `deploy:sepolia:swap-stack` initializes a new pool at the basket reference price, adds a test-only liquidity position, deploys the paused executor, and authorizes it in the vault. It defaults to 1,000 LUKAS of initial liquidity and needs sufficient LUKAS and USDC in the deployer account. The executor starts paused and has no enabled operator. The smoke command submits a bounded exact-input swap through Uniswap's official Sepolia `PoolSwapTest` helper; it defaults to selling LUKAS and checks a 5% minimum output against the fresh basket price. Confirm the helper and PoolManager addresses against [Uniswap's deployment list](https://developers.uniswap.org/docs/protocols/v4/deployments), and verify live bytecode and all deployment dependencies before broadcasting. Let the hook accumulate at least its 30-minute minimum TWAP before testing a rebalance.

The interactive `packages/contracts/deploy.sh` and `deploy-minimal.sh` wrappers target Polygon Amoy and now pass addresses through environment variables instead of modifying Solidity files. The shared vault script permits Sepolia (`11155111`) and Amoy (`80002`). Set `AMOY_USDC_ADDRESS` to override the wrappers' default Amoy USDC address.

This workspace has not broadcast a new contract deployment or swap. Its Sepolia RPC hostname did not resolve and no encrypted Foundry deployer keystore is installed, so the scripts have not been simulated against live Sepolia in this release.

## Current gates

- The Sera test-token AMMs are controlled Sepolia fixtures for the peso basket. Their seeded ratios do not establish market FX rates.
- The live Sepolia test basket remains pending an explicit finalization transaction.
- The legacy registry entry `LukasHook = 0xB6EAA80E5446895a6d7136e90c97821550e51805` is recorded as `1.0.0-simplified`; it is not this UUPS implementation, and its current bytecode was not re-verified for this update.
- The UUPS hook, executor, test liquidity manager, and deployment/smoke-swap scripts are local source only. No new `PoolKey`, pool reserves, or testnet executor funds exist yet.
- The executor is operator-triggered, not automatic. Its source now calls the vault for bounded mint/sell and collateral-funded buy/burn. These code paths have local tests only.

See [Sepolia peso reference pools](./sepolia-peso-pools), [contract deployment status](./deployments), and the implementation [upgrade policy](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/contracts/docs/CONTRACT_VERSIONING.md).

## Technical references

- [Uniswap v4 hooks: permissions, CREATE2 addresses, and PoolKey behavior](https://developers.uniswap.org/docs/protocols/v4/concepts/hooks)
- [Uniswap v4 security framework](https://developers.uniswap.org/docs/protocols/v4/security)
- [OpenZeppelin proxy and UUPS documentation](https://docs.openzeppelin.com/contracts/5.x/api/proxy)
- [OpenZeppelin upgradeable contract guidance](https://docs.openzeppelin.com/upgrades-plugins/writing-upgradeable)
- [EIP-1967 proxy storage slots](https://eips.ethereum.org/EIPS/eip-1967)
