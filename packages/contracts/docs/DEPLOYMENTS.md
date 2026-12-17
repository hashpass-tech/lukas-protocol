# Contract Deployments

This document explains the contract deployment tracking system for the Lukas Protocol.

## Overview

The Lukas Protocol uses a centralized deployment tracking system to ensure consistency across:
- Smart Contracts
- SDK
- Web Application
- Documentation

## Source of Truth

**`deployments.json`** is the address registry across networks. The Sepolia public peso baseline lives under its `testing` entries; [`deployments/sepolia-peso-pools.json`](../deployments/sepolia-peso-pools.json) is the detailed execution record with each transaction, token/pool address, liquidity batch, and TWAP maturity timestamp.

### Structure

```json
{
  "networks": {
    "80002": {
      "name": "Polygon Amoy Testnet",
      "chainId": 80002,
      "rpcUrl": "https://rpc-amoy.polygon.technology",
      "blockExplorer": "https://amoy.polygonscan.com",
      "contracts": {
        "LukasToken": {
          "address": "0x...",
          "deployedAt": "2025-12-17T20:10:24.158Z",
          "deployer": "0x...",
          "version": "1.0.0",
          "verified": false
        }
      }
    }
  }
}
```

## Deployment Workflow

### 1. Deploy Contracts

For the Sepolia public-token price-reference baseline, use the guarded workspace runner from `packages/contracts`. The first command is a read-only simulation; broadcast only after reviewing its output:

```bash
npm run faucet:sepolia:sera:check
npm run deploy:sepolia:public-peso-pools
npm run deploy:sepolia:public-peso-pools:broadcast
```

The runner validates the root `.env` signer and permissions, verifies Sepolia and public-token balances, builds optimized contracts, simulates the deployments, then broadcasts transactions sequentially. It records each confirmation and resumes while the manifest says `broadcasting`. `awaiting-twap-maturity` means the deployed pools need time to build their TWAP; `awaiting-finalization` means freshness checks have passed but basket finalization has not been broadcast. Neither state should trigger redeployment.

Other contracts can be deployed using Foundry:

```bash
# Deploy to testnet
forge script script/DeployLukasToken.s.sol:DeployLukasToken \
  --rpc-url $RPC_URL \
  --account "$DEPLOYER_KEYSTORE" --sender "$DEPLOYER_ADDRESS" \
  --broadcast \
  --verify

# Deploy StabilizerVault
forge script script/DeployStabilizerVault.s.sol:DeployStabilizerVault \
  --rpc-url $RPC_URL \
  --account "$DEPLOYER_KEYSTORE" --sender "$DEPLOYER_ADDRESS" \
  --broadcast \
  --verify
```

### 2. Update deployments.json

After deployment, update `deployments.json` with the new contract addresses:

```json
{
  "networks": {
    "80002": {
      "contracts": {
        "LukasToken": {
          "address": "0xNEW_ADDRESS_HERE",
          "deployedAt": "2025-12-17T20:10:24.158Z",
          "deployer": "0xDEPLOYER_ADDRESS",
          "version": "1.0.0",
          "verified": false
        }
      }
    }
  }
}
```

### 3. Sync Across Codebase

Run the sync script to update all dependent files:

```bash
npm run sync-deployments
```

This will automatically update:
- SDK: `packages/lukas-sdk/src/core/NetworkManager.ts`
- Web App: `apps/web/src/lib/web3-config.ts`
- Documentation: `apps/docs/docs/contracts/deployments.md`

### 4. Verify Changes

Review the changes made by the sync script:

```bash
git diff
```

### 5. Commit Changes

Commit all changes together:

```bash
git add packages/contracts/deployments.json
git add packages/lukas-sdk/src/core/NetworkManager.ts
git add apps/web/src/lib/web3-config.ts
git add apps/docs/docs/contracts/deployments.md
git commit -m "chore(contracts): update deployment addresses for [network]"
```

## Deployment Checklist

When deploying new contracts:

- [ ] Deploy contract using Foundry
- [ ] Verify contract on block explorer
- [ ] Update `deployments.json` with new address
- [ ] Run `npm run sync-deployments`
- [ ] Test SDK with new addresses
- [ ] Test web app with new addresses
- [ ] Update documentation if needed
- [ ] Commit all changes
- [ ] Tag release if appropriate

## Network-Specific Information

### Polygon Amoy Testnet (80002)

- **RPC URL:** https://rpc-amoy.polygon.technology
- **Block Explorer:** https://amoy.polygonscan.com
- **Faucet:** https://faucet.polygon.technology
- **Chain ID:** 80002

**Current Deployments:**
- LukasToken: `0xaee0f26589a21ba4547765f630075262f330f1cb`
- StabilizerVault: `0x5c5bc89db3f3e3e3e3e3e3e3e3e3e3e3e3e3e3e3`
- USDC (Testnet): `0x41e94eb019c0762f9bfcf9fb1e58725bfb0e7582`

### Sepolia Public Peso Reference Baseline (11155111)

The basket and five project-owned AMMs are deployed, seeded, and wired to their currency feeds. A second deposit added 100 base tokens to each pool at the current reserve ratio. The latest 30-minute TWAP maturity passed, and a Sepolia fork simulation passed the basket's freshness checks at December 17, 2026 03:31:24 UTC. No transaction was broadcast; the live basket remains unfinalized. The prices are controlled fixtures from reserve ratios, not Sera exchange prices or independent FX rates.

| Currency | Sera test token contract | Project AMM contract | Current reserves (base / Sera USDC) | Test price | Status |
| --- | --- | --- | ---: | ---: | --- |
| Basket | — | `0x1dafD4acd3955c9919a6Ef37a9bc64B6d93dAad0` | — | — | Awaiting finalization |
| ARS (`ARST`) | `0x8e461d96b83e54fe02cf76b792664e3b799e36da` | `0xDbb16b66eeFAEB06e061232fb0F47A125ccbCa07` | 200 / 0.2 | $0.001 | Awaiting finalization |
| BRL (`BRZ`) | `0x3ce0ff0c1d7f38de7b7a2a63a1e0d750ff42478b` | `0x27226824A9C315E0e35080D939033ABF952B595A` | 200 / 40 | $0.20 | Awaiting finalization |
| COP (`COPM`) | `0x8711ca3e7dbb1e67445cb7e7c4ddc474476a8be0` | `0xD42dF04Dd62cF25f2f08b927720557175fBC8Aec` | 200 / 0.05 | $0.00025 | Awaiting finalization |
| CLP (`CHLT`) | `0xb7f36ae290dd1e24add6ee916115179818a5c062` | `0xFFD5fE37d36b9D01425aE4E29b04623ed75b7cb` | 200 / 0.22 | $0.0011 | Awaiting finalization |
| MXN (`MXNB`) | `0x19ef1b6a3b58d162f8fa1f13bf7cf6ac68208335` | `0x0440520bbC4C5cAf3B98505E7a3393b0EaC333CE` | 200 / 11.6 | $0.058 | Awaiting finalization |

Quote asset: Sera test USDC, `0x965d4b4546716e416e950bc30467d128455d2d0e` (distinct from Circle's Sepolia USDC). All six selected Sera tokens use six decimals. The Sera faucet at `0x4FAc3BB8B77547E2Da7ed903baDBeD2f46cBe65a` exposes `claim()` and `claimTo(address recipient)` in its verified deployed ABI; the checked-in runner uses that ABI, even though the quickstart describes a token-address claim. The deployer had already claimed epoch 2, so no repeat claim was sent; existing tokens funded the deposits.

The latest recorded pool maturity was December 17, 2026 at 03:31:12 UTC. Set `SEPOLIA_PESO_BASKET_INDEX` in the ignored root `.env` (already configured in this workspace), rerun the simulation, then explicitly broadcast finalization when ready:

```bash
npm run finalize:sepolia:public-peso-pools
npm run finalize:sepolia:public-peso-pools:broadcast
```

The controlled seed prices assume Sera test USDC equals $1. They are a test fixture, not an independent FX oracle or production price source. The original faucet claim batch and the five subsequent liquidity-add transactions are recorded in the deployment manifest.

The new UUPS hook and bounded executor now pass local integration tests against the vendored PoolManager, including a TWAP-guarded trade that changes pool reserves. They are not deployed on Sepolia. The existing registry hook is marked simplified. See [contract versioning](./CONTRACT_VERSIONING.md), the [hook implementation guide](../../../apps/docs/docs/contracts/hook-upgradeability-and-rebalancing.md), and [deployment status](./DEPLOYMENT_STATUS.md).

### Polygon Mainnet (137)

- **RPC URL:** https://polygon-rpc.com
- **Block Explorer:** https://polygonscan.com
- **Chain ID:** 137

**Status:** Not yet deployed

## Verification

### Verify on PolygonScan

```bash
forge verify-contract \
  --chain-id 80002 \
  --num-of-optimizations 200 \
  --watch \
  --constructor-args $(cast abi-encode "constructor(uint256)" 1000000000000000000000000) \
  --etherscan-api-key $POLYGONSCAN_API_KEY \
  --compiler-version v0.8.24+commit.e11b9ed9 \
  0xCONTRACT_ADDRESS \
  src/ContractName.sol:ContractName
```

### Update Verification Status

After verification, update `deployments.json`:

```json
{
  "LukasToken": {
    "address": "0x...",
    "verified": true  // Update this
  }
}
```

Then run `npm run sync-deployments` again.

## Troubleshooting

### Sync Script Fails

If the sync script fails:

1. Check that `deployments.json` is valid JSON
2. Ensure all required fields are present
3. Check file permissions
4. Review error messages for specific issues

### Address Mismatch

If addresses don't match across files:

1. Check `deployments.json` is correct
2. Run `npm run sync-deployments`
3. Verify changes with `git diff`
4. Commit if correct

### SDK Not Using New Addresses

If the SDK isn't using new addresses:

1. Verify `NetworkManager.ts` was updated
2. Rebuild the SDK: `cd packages/lukas-sdk && npm run build`
3. Clear node_modules and reinstall if needed
4. Check that you're using the correct network ID

## Best Practices

1. **Always update deployments.json first** - It's the source of truth
2. **Run sync script immediately** - Don't manually edit dependent files
3. **Commit atomically** - Commit all deployment-related changes together
4. **Test before committing** - Verify SDK and web app work with new addresses
5. **Document changes** - Add notes to deployment commits
6. **Tag releases** - Tag important deployment milestones

## Automated Deployment (Future)

Future improvements may include:

- Automatic deployment address extraction from Foundry broadcasts
- CI/CD integration for automatic syncing
- Deployment notifications
- Multi-signature deployment workflows
- Automated verification

## Security Considerations

- **Never store deployment keys in plaintext environment variables** - Use the encrypted Foundry account described in [Secure Contract Deployment](DEPLOYMENT_SECURITY.md)
- **Verify addresses** - Always double-check addresses before updating
- **Test on testnet first** - Deploy to testnet before mainnet
- **Use multi-sig for mainnet** - Consider using Gnosis Safe for mainnet deployments
- **Audit before mainnet** - Get contracts audited before mainnet deployment

## Support

For questions or issues:

- **GitHub Issues:** [Report an issue](https://github.com/lukas-protocol/lukas/issues)
- **Discord:** [Join our community](https://discord.gg/lukas)
- **Email:** dev@lukas.money

## Changelog

### 2025-12-17
- Created deployment tracking system
- Added sync-deployments script
- Documented deployment workflow
- Initial testnet deployments

---

**Last Updated:** December 16, 2026
