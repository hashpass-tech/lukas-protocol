---
sidebar_position: 2
---

# Contract Deployment

Deployment instructions for the Lukas Protocol, including the controlled Sepolia peso reference pools.

## Sepolia peso reference pools

Sepolia scripts use a named encrypted Foundry account. Set `DEPLOYER_KEYSTORE` and the public `DEPLOYER_ADDRESS` in the ignored root `.env`; the address must appear in `DEPLOYER_ADDRS`. The scripts never load `DEPLOYER_PRIVATE`. If that legacy plaintext variable is still in your local `.env`, import the key with Foundry's interactive command, verify the public address, then remove the plaintext line. See [secure deployment setup](https://github.com/hashpass-tech/lukas-protocol/blob/main/packages/contracts/docs/DEPLOYMENT_SECURITY.md).

Broadcast commands prompt for the keystore password in the terminal. Retrieve it through the local encrypted password vault and paste it at Foundry's hidden prompt. Do not put the keystore password or private key in `.env`, shell history, command arguments, or chat. The scripts check the configured sender and target chain, build and simulate before broadcasting, and keep Foundry artifacts private.

Run commands from `packages/contracts`. The faucet check is read-only and uses the public `DEPLOYER_ADDRESS`; broadcast scripts unlock the named Foundry account only when they need to send a transaction. If the signer has not claimed the current Sera faucet epoch, the explicit claim command sends the faucet's configured token batch to the signer.

```bash
npm run faucet:sepolia:sera:check
npm run faucet:sepolia:sera:claim  # only when claimAvailable is true
npm run deploy:sepolia:public-peso-pools
npm run deploy:sepolia:public-peso-pools:broadcast
```

The deployment manifest stores pool addresses and all transaction hashes. A completed deployment is not redeployed when the broadcast command is run again.

### Add liquidity

The liquidity runner adds 100 base tokens per pool by default and calculates the quote amount from each pool's current reserves. It simulates approvals and, after approvals confirm, simulates each deposit before sending it. Repeating a completed batch does not duplicate deposits. Use `new-batch` for another intentional deposit.

```bash
npm run liquidity:sepolia:public-peso-pools
npm run liquidity:sepolia:public-peso-pools:broadcast
npm run liquidity:sepolia:public-peso-pools:new-batch  # deliberate later top-up
```

### Finalize the basket

The test basket remains unfinalized until a finalization transaction succeeds. A Sepolia fork simulation on December 17, 2026 passed the freshness checks; rerun the simulation to check current state, then explicitly broadcast when ready:

```bash
npm run finalize:sepolia:public-peso-pools
npm run finalize:sepolia:public-peso-pools:broadcast
```

See [current Sepolia pool and token addresses](./sepolia-peso-pools) and [deployment status](./deployments).

## Updated token, vault, hook, and swap pool

The current `LukasToken` source is version 2.0.0 and is not upgradeable; its deployment script creates a new token with a 1,000,000 LUKAS test supply. The updated vault script points it to the selected basket and USDC contract and configures the vault as minter. The UUPS hook, bounded executor, and test-only liquidity manager pass local tests. The deployment and swap scripts compile and are ready for simulation. None of these new components have been deployed to Sepolia. Do not treat the legacy simplified hook record as this implementation. Review [the upgrade and rebalancing design](./hook-upgradeability-and-rebalancing) and complete the live/fork verification gates before broadcasting.

The hook deploy script expects public configuration variables `LUKAS_POOL_MANAGER`, `LUKAS_BASKET_INDEX`, `LUKAS_STABILIZER_VAULT`, `LUKAS_TOKEN`, `LUKAS_USDC`, and `LUKAS_HOOK_OWNER`. With the encrypted Foundry account configured, run the simulation first and add `:broadcast` only after reviewing it:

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
```

Run the simulation for each step first. Update `LUKAS_TOKEN`, `LUKAS_STABILIZER_VAULT`, `LUKAS_HOOK_PROXY`, and the other public addresses in `.env` from confirmed receipts before simulating the next step. Finalize and verify the basket before using it. `deploy:sepolia:swap-stack` initializes the new hooked pool at the basket reference price, seeds a test-only position (1,000 LUKAS by default), deploys `LukasTestLiquidityManager` and a paused executor, and authorizes the executor in the vault. The deployer needs the required LUKAS and USDC balances. The executor remains paused with no operator enabled; wait at least the hook's 30-minute minimum TWAP window before testing a rebalance.

The smoke script makes an exact-input swap through the official Uniswap Sepolia `PoolSwapTest` helper. Its default direction sells LUKAS; set `LUKAS_SWAP_SELL_LUKAS=false` and `LUKAS_SWAP_AMOUNT` for a USDC-input test. It derives a 5% minimum-output bound from the fresh basket unless `LUKAS_SWAP_MIN_OUT` is explicitly set. The configured PoolManager and swap helper addresses are references from [Uniswap's official v4 deployment list](https://developers.uniswap.org/docs/protocols/v4/deployments); check that code and the current token, vault, basket, and hook configuration exist on Sepolia before broadcasting.

The latest workspace check could not resolve the configured Sepolia RPC hostname, and no encrypted deployer keystore is installed; no transaction was broadcast. See [deployment status](./deployments) for the current live-verification boundary.

## Other contract deployments

For other networks and contracts, install [Foundry](https://book.getfoundry.sh/) and use the project's appropriate deployment script. Prefer a Foundry encrypted account or an external signer for long-lived deployments; do not put a raw production key in `.env`.
