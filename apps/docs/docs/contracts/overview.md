---
sidebar_position: 1
---

# Smart Contracts Overview

The $LUKAS smart contract system is built using Solidity and deployed on Ethereum-compatible chains.

## Core Contracts

### LukasToken.sol
The main ERC-20 token contract implementing the $LUKAS token.

**Key Functions:**
- `transfer()`: Transfer tokens between addresses
- `approve()`: Approve spending allowance
- `transferFrom()`: Transfer on behalf of another address

### SyntheticPesoAMM.sol
A reusable constant-product AMM used only for controlled testnet price references. It accepts public test tokens as base assets, maintains LP shares and reserves, and exposes a 30-minute TWAP feed. It does not supply independent exchange rates; its seeded reserve ratio defines the test price.

The current Sepolia setup uses Sera test tokens (ARST, BRZ, COPM, CHLT, MXNB, and Sera USDC) in project-owned pools. Sera provides the faucet tokens and its own order-book exchange; it does not provide these AMMs or their test prices. See [Sepolia Peso Reference Pools](./sepolia-peso-pools) for contracts and addresses.

### LukasHook.sol and LukasRebalanceExecutor.sol

The hook is designed to sit on one LUKAS/USDC Uniswap v4 pool. It validates the pair, tracks pool ticks for a time-weighted price, compares spot price with the LatAm basket reference, and emits deviation and rebalance signals. It does not trade, mint, or burn inside the swap callback. If the basket oracle is unavailable, swaps continue and the hook emits an oracle-unavailable event; the executor still rejects stale basket data.

An authorized keeper can use the separate executor after the hook has enough TWAP history. Above the basket reference, the executor asks the vault to mint capped LUKAS, sells it into the pool, then returns the USDC proceeds to the vault. Below the reference, the vault releases capped USDC, the executor buys LUKAS, transfers it back, and the vault burns it. These steps are atomic and enforce stale-feed, TWAP, deviation, amount, cooldown, and minimum-output checks.

The UUPS hook can be pointed at a new, finalized basket deployment without changing the pool's hook address. Basket composition can be set while preparing a new index, but finalized weights are locked. The whitepaper defaults remain BRL 40%, MXN 30%, COP 15%, CLP 10%, and ARS 5%. The LUKAS token itself is not a proxy; its `2.0.0` source hardens minter burns, while any already deployed token requires a separate migration.

The full cycle passes local PoolManager tests with synthetic peso AMMs. Neither the new hook/executor nor the full cycle has been deployed to Sepolia.

See [Hook upgradeability and rebalancing](./hook-upgradeability-and-rebalancing) for proxy design, upgrade rules, test status, and deployment gates.

### Current security controls

- The UUPS implementation locks its own initializer and restricts upgrades to the configured owner.
- Hook proxy deployment checks the exact Uniswap v4 permission bitmap (`0x2040`).
- Rebalance execution requires a configured operator, fresh basket feeds, a mature TWAP, per-token input limits, cooldown, minimum output, and vault collateral/supply limits.
- A multisig and timelock are recommended for upgrade ownership; the current contracts do not implement a timelock. No audit is claimed for these contracts.

## Development

Contracts are developed using [Foundry](https://book.getfoundry.sh/), a blazing fast Ethereum development toolkit.

```bash
# Build contracts
forge build

# Run tests
forge test

# Deploy
cd packages/contracts
forge script script/DeploySepoliaAll.s.sol:DeploySepoliaAll \
  --rpc-url sepolia --account "$DEPLOYER_KEYSTORE" \
  --sender "$DEPLOYER_ADDRESS" --broadcast
```
