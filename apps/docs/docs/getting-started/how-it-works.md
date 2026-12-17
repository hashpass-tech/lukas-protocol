---
sidebar_position: 2
---

# How It Works

LUKAS is a testnet prototype for a token whose reference value is calculated from a weighted basket of Latin American currency price feeds. The public whitepaper is a pre-alpha research draft; the contracts do not guarantee a stable market price or redemption for the underlying currencies.

## Price reference

`LatAmBasketIndex` computes a weighted sum using the published defaults: BRL 40%, MXN 30%, COP 15%, CLP 10%, and ARS 5%. Each feed reports a USD price. The current Sepolia reference markets are synthetic project-owned AMMs seeded with Sera test tokens, not independent FX markets.

## Market and rebalancing

The intended LUKAS market is one LUKAS/USDC Uniswap v4 pool. The hook records pool observations and emits a signal when spot price differs from the basket reference. It does not intervene during a user's swap.

An authorized keeper can call the separate executor after it has sufficient TWAP history:

- Above the basket reference, the vault mints a capped amount of LUKAS, the executor sells it into the pool, then returns USDC proceeds to the vault.
- Below the reference, the vault releases capped USDC, the executor buys LUKAS, and the vault burns the purchased tokens.

The executor checks feed freshness, TWAP deviation, trade caps, cooldown, and minimum output. The pool, hook, executor, and full supply cycle have local Foundry coverage; the new hook and executor have not been deployed to Sepolia.

## Basket versions

Finalized basket weights cannot be changed. A proposed composition must be created and finalized as a separate index deployment. The authorized owner can point the hook and vault at that new index; the executor reads the active index through the hook.

There is no user deposit-and-redeem basket flow or onchain holder governance in the current implementation. See the [tokenomics](../protocol/tokenomics) and [contract overview](../contracts/overview) for the current limits and deployment status.
