/**
 * Deployed Contracts Registry
 * Contains all deployed LUKAS protocol contracts with their addresses and metadata
 */

import { Contract, ContractRegistry } from '@/types/contracts';
import sepoliaPesoPoolRecord from '../../../../packages/contracts/deployments/sepolia-peso-pools.json';

const whitepaperBasketWeightsBps: Record<string, number> = {
  BRL: 4_000,
  MXN: 3_000,
  COP: 1_500,
  CLP: 1_000,
  ARS: 500,
};

const sepoliaPesoTokenContracts: Contract[] = sepoliaPesoPoolRecord.pools.map((pool) => {
  const deploymentReceipt = sepoliaPesoPoolRecord.transactions.find(
    (transaction) => transaction.stage === `deploy-${pool.currency}-AMM`
  );

  return {
    id: `sepolia-${pool.currency.toLowerCase()}-token`,
    name: pool.token,
    category: 'Token',
    description: `${pool.currency} synthetic test token used by the project-owned peso reference AMM. It has no FX backing.`,
    deployment: {
      address: pool.tokenAddress,
      block: deploymentReceipt?.blockNumber ?? 0,
      network: 'sepolia',
      timestamp: sepoliaPesoPoolRecord.createdAt,
      deployer: sepoliaPesoPoolRecord.deployer,
      transactionHash: deploymentReceipt?.hash,
    },
    marketReference: {
      currency: pool.currency,
      tokenSymbol: pool.token,
      ammAddress: pool.address,
      quoteTokenAddress: pool.quoteToken,
      feedAddress: pool.feedAddress,
      basketWeightBps: whitepaperBasketWeightsBps[pool.currency],
      recordStatus: sepoliaPesoPoolRecord.status,
      recordUpdatedAt: sepoliaPesoPoolRecord.updatedAt,
    },
    state: {
      status: 'testing',
      version: 'synthetic-reference-v1',
      owner: pool.owner,
      variables: [
        {
          name: 'basketWeightBps',
          type: 'uint256',
          value: String(whitepaperBasketWeightsBps[pool.currency]),
          description: 'Whitepaper composition weight for this currency, in basis points.',
          visibility: 'public',
        },
        {
          name: 'basketFinalized',
          type: 'bool',
          value: String(sepoliaPesoPoolRecord.basketFinalized),
          description: 'Whether the Sepolia reference basket has been finalized onchain.',
          visibility: 'public',
        },
      ],
      lastUpdate: sepoliaPesoPoolRecord.updatedAt,
    },
    technical: {
      sourceCode: 'packages/contracts/src/testing/SyntheticPesoToken.sol',
      size: 0,
      gasEstimate: 0,
      interfaces: ['IERC20'],
      functions: [],
      errors: [],
    },
  };
});

export const deployedContracts: Contract[] = [
  // Polygon Amoy Contracts - FHENIX Phase 1
  {
    id: 'fhenix-encryption-manager-amoy',
    name: 'FhenixEncryptionManager',
    category: 'FHENIX',
    description: 'Core encryption infrastructure for FHENIX Phase 1. Manages encryption keys and lifecycle.',
    deployment: {
      address: '0xcafe3cfad5f4dd86dec1ad25b48382b3fa44cb97',
      block: 32003759,
      network: 'amoy',
      timestamp: '2026-01-09T11:32:02.539Z',
      deployer: '0x4F36DC378d1C78181B3F544a81E8951fb4838ad9',
    },
    state: {
      status: 'active',
      version: '0.2.42',
      owner: '0x4F36DC378d1C78181B3F544a81E8951fb4838ad9',
      variables: [
        {
          name: 'encryptionLevel',
          type: 'uint256',
          value: '192',
          description: 'Encryption level in bits',
          visibility: 'public',
        },
        {
          name: 'publicKey',
          type: 'bytes',
          value: '0x0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
          description: 'FHENIX public key for encryption',
          visibility: 'public',
        },
        {
          name: 'initialized',
          type: 'bool',
          value: 'true',
          description: 'Encryption initialization status',
          visibility: 'public',
        },
      ],
      lastUpdate: '2026-01-09T11:32:02.539Z',
    },
    technical: {
      sourceCode: 'packages/contracts/src/fhenix/core/FhenixEncryptionManager.sol',
      size: 6144,
      gasEstimate: 1540606,
      interfaces: ['IFhenixEncryptionManager'],
      functions: [
        {
          name: 'initializeEncryption',
          signature: 'initializeEncryption(bytes,uint256)',
          visibility: 'public',
        },
        {
          name: 'getEncryptionLevel',
          signature: 'getEncryptionLevel()',
          visibility: 'public',
        },
        {
          name: 'getPublicKey',
          signature: 'getPublicKey()',
          visibility: 'public',
        },
        {
          name: 'isEncryptionActive',
          signature: 'isEncryptionActive()',
          visibility: 'public',
        },
      ],
      errors: [],
    },
  },
  // Polygon Amoy Contracts - LUKAS Protocol
  {
    id: 'lukas-token-amoy',
    name: 'LukasToken',
    category: 'Token',
    description: 'LUKAS protocol native token. ERC20 token with 1M initial supply.',
    deployment: {
      address: '0x63524b53983960231b7b86CDEdDf050Ceb9263Cb',
      block: 0,
      network: 'amoy',
      timestamp: '2025-12-17T20:10:24.158Z',
      deployer: '0x4f36dc378d1c78181b3f544a81e8951fb4838ad9',
    },
    state: {
      status: 'active',
      version: '1.0.0',
      owner: '0x4f36dc378d1c78181b3f544a81e8951fb4838ad9',
      variables: [
        {
          name: 'totalSupply',
          type: 'uint256',
          value: '1000000000000000000000000',
          description: 'Total supply of LUKAS tokens',
          visibility: 'public',
        },
      ],
      lastUpdate: '2025-12-17T20:10:24.158Z',
    },
    technical: {
      sourceCode: 'packages/contracts/src/LukasToken.sol',
      size: 4096,
      gasEstimate: 1200000,
      interfaces: ['IERC20'],
      functions: [
        {
          name: 'transfer',
          signature: 'transfer(address,uint256)',
          visibility: 'public',
        },
        {
          name: 'approve',
          signature: 'approve(address,uint256)',
          visibility: 'public',
        },
        {
          name: 'balanceOf',
          signature: 'balanceOf(address)',
          visibility: 'public',
        },
      ],
      errors: [],
    },
  },
  {
    id: 'lat-am-basket-index-amoy',
    name: 'LatAmBasketIndex',
    category: 'Oracle',
    description: 'Oracle contract providing fair price for LUKAS token based on basket composition.',
    deployment: {
      address: '0x1Dccf1fB82946a293E03036e85edc2139cba1541',
      block: 0,
      network: 'amoy',
      timestamp: '2025-12-18T16:45:00.000Z',
      deployer: '0x4f36dc378d1c78181b3f544a81e8951fb4838ad9',
    },
    state: {
      status: 'active',
      version: '1.1.0',
      owner: '0x4f36dc378d1c78181b3f544a81e8951fb4838ad9',
      variables: [],
      lastUpdate: '2025-12-18T16:45:00.000Z',
    },
    technical: {
      sourceCode: 'packages/contracts/src/oracles/LatAmBasketIndex.sol',
      size: 4608,
      gasEstimate: 1100000,
      interfaces: ['IOracle'],
      functions: [
        {
          name: 'getLukasFairPriceInUSDC',
          signature: 'getLukasFairPriceInUSDC()',
          visibility: 'public',
        },
        {
          name: 'getBasketComposition',
          signature: 'getBasketComposition()',
          visibility: 'public',
        },
      ],
      errors: [],
    },
  },
  {
    id: 'lukas-hook-amoy',
    name: 'LukasHook',
    category: 'Hooks',
    description: 'Prototype Uniswap v4 hook for observing LUKAS pool-price deviation from the LPI reference.',
    deployment: {
      address: '0x5b73C5498c1E3b4dbA84de0F1833c4a029d90519',
      block: 0,
      network: 'amoy',
      timestamp: '2025-12-18T18:30:00.000Z',
      deployer: '0x4f36dc378d1c78181b3f544a81e8951fb4838ad9',
    },
    state: {
      status: 'active',
      version: '1.0.0-simplified',
      owner: '0x4f36dc378d1c78181b3f544a81e8951fb4838ad9',
      variables: [],
      lastUpdate: '2025-12-18T18:30:00.000Z',
    },
    technical: {
      sourceCode: 'packages/contracts/src/LukasHook.sol',
      size: 3584,
      gasEstimate: 900000,
      interfaces: ['IHook'],
      functions: [
        {
          name: 'beforeSwap',
          signature: 'beforeSwap(address,address,uint256)',
          visibility: 'public',
        },
        {
          name: 'afterSwap',
          signature: 'afterSwap(address,address,uint256)',
          visibility: 'public',
        },
      ],
      errors: [],
    },
  },
  {
    id: 'usdc-amoy',
    name: 'USDC',
    category: 'Token',
    description: 'Circle USDC stablecoin on Polygon Amoy testnet.',
    deployment: {
      address: '0x41e94eb019c0762f9bfcf9fb1e58725bfb0e7582',
      block: 0,
      network: 'amoy',
      timestamp: '2025-12-17T00:00:00.000Z',
      deployer: '0x0000000000000000000000000000000000000000',
    },
    state: {
      status: 'active',
      version: 'external',
      owner: '0x0000000000000000000000000000000000000000',
      variables: [],
      lastUpdate: '2025-12-17T00:00:00.000Z',
    },
    technical: {
      sourceCode: 'external',
      size: 0,
      gasEstimate: 0,
      interfaces: ['IERC20'],
      functions: [],
      errors: [],
    },
  },
  // Sepolia Testnet Contracts
  {
    id: 'lukas-token-sepolia',
    name: 'LukasToken',
    category: 'Token',
    description: 'Legacy Sepolia token record. The current non-upgradeable 2.0.0 source requires a new deployment and an explicit migration; this address has not been live-verified for this release.',
    deployment: {
      address: '0x63524b53983960231b7b86CDEdDf050Ceb9263Cb',
      block: 0,
      network: 'sepolia',
      timestamp: '2025-12-19T20:39:00.000Z',
      deployer: '0x4F36DC378d1C78181B3F544a81E8951fb4838ad9',
    },
    state: {
      status: 'testing',
      version: '1.0.0 (legacy record)',
      owner: '0x4F36DC378d1C78181B3F544a81E8951fb4838ad9',
      variables: [],
      lastUpdate: '2025-12-19T20:39:00.000Z',
    },
    technical: {
      sourceCode: 'packages/contracts/src/LukasToken.sol',
      size: 4096,
      gasEstimate: 1200000,
      interfaces: ['IERC20'],
      functions: [],
      errors: [],
    },
  },
  ...sepoliaPesoTokenContracts,
  {
    id: 'lat-am-basket-index-sepolia',
    name: 'LatAmBasketIndex',
    category: 'Oracle',
    description: 'Registry-recorded Sepolia basket index connected to five project-owned synthetic peso reference AMMs. Finalization has not been broadcast.',
    deployment: {
      address: sepoliaPesoPoolRecord.basketIndex.address,
      block: sepoliaPesoPoolRecord.transactions.find((transaction) => transaction.stage === 'deploy-LatAmBasketIndex')?.blockNumber ?? 0,
      network: 'sepolia',
      timestamp: sepoliaPesoPoolRecord.createdAt,
      deployer: sepoliaPesoPoolRecord.deployer,
      transactionHash: sepoliaPesoPoolRecord.basketIndex.transaction,
    },
    state: {
      status: 'testing',
      version: 'synthetic-reference-v1',
      owner: sepoliaPesoPoolRecord.deployer,
      variables: [
        {
          name: 'finalized',
          type: 'bool',
          value: String(sepoliaPesoPoolRecord.basketFinalized),
          description: 'Onchain basket finalization status from the deployment record.',
          visibility: 'public',
        },
        {
          name: 'simulatedLpiUsd',
          type: 'uint256',
          value: String(sepoliaPesoPoolRecord.finalizationSimulation?.lpiPriceUsd ?? 'not simulated'),
          description: 'Local fork simulation only; this is not a live finalized index value.',
          visibility: 'public',
        },
      ],
      lastUpdate: sepoliaPesoPoolRecord.updatedAt,
    },
    technical: {
      sourceCode: 'packages/contracts/src/oracles/LatAmBasketIndex.sol',
      size: 4608,
      gasEstimate: 1100000,
      interfaces: ['ILatAmBasketIndex', 'IPriceFeed'],
      functions: [],
      errors: [],
    },
  },
  {
    id: 'stabilizer-vault-sepolia',
    name: 'StabilizerVault',
    category: 'Vault',
    description: 'Historical Sepolia vault record. The current source adds bounded collateral release and basket updates; that implementation has not been deployed or live-verified.',
    deployment: {
      address: '0x64540D50CD37BC94C2ED77766Cc86C4D6C3ec9cE',
      block: 0,
      network: 'sepolia',
      timestamp: '2025-12-19T20:39:00.000Z',
      deployer: '0x4F36DC378d1C78181B3F544a81E8951fb4838ad9',
    },
    state: {
      status: 'testing',
      version: '1.0.0 (legacy record)',
      owner: '0x4F36DC378d1C78181B3F544a81E8951fb4838ad9',
      variables: [],
      lastUpdate: '2025-12-19T20:39:00.000Z',
    },
    technical: {
      sourceCode: 'packages/contracts/src/StabilizerVault.sol',
      size: 5120,
      gasEstimate: 1500000,
      interfaces: ['IStabilizerVault'],
      functions: [],
      errors: [],
    },
  },
  {
    id: 'lukas-hook-sepolia',
    name: 'LukasHook (Legacy Simplified)',
    category: 'Hooks',
    description: 'Legacy simplified Sepolia hook. The upgradeable proxy hook and bounded rebalance executor have not been deployed.',
    deployment: {
      address: '0xB6EAA80E5446895a6d7136e90c97821550e51805',
      block: 0,
      network: 'sepolia',
      timestamp: '2025-12-19T20:39:00.000Z',
      deployer: '0x4F36DC378d1C78181B3F544a81E8951fb4838ad9',
    },
    state: {
      status: 'testing',
      version: '1.0.0-simplified (legacy record)',
      owner: '0x4F36DC378d1C78181B3F544a81E8951fb4838ad9',
      variables: [],
      lastUpdate: '2025-12-19T20:39:00.000Z',
    },
    technical: {
      sourceCode: 'packages/contracts/src/LukasHookSimplified.sol',
      size: 3584,
      gasEstimate: 900000,
      interfaces: ['IHook'],
      functions: [],
      errors: [],
    },
  },
  {
    id: 'lukas-hook-uups-sepolia-source',
    name: 'LukasHook (UUPS Source)',
    category: 'Hooks',
    description: 'Current UUPS hook source with CREATE2 permission-checked proxy deployment. Local tests pass; no proxy deployment is recorded on Sepolia.',
    deployment: {
      address: null,
      block: 0,
      network: 'sepolia',
      timestamp: '2026-12-17T00:00:00.000Z',
      deployer: '0x0000000000000000000000000000000000000000',
    },
    state: {
      status: 'testing',
      version: '2.0.0-source',
      variables: [],
      lastUpdate: '2026-12-17T00:00:00.000Z',
    },
    technical: {
      sourceCode: 'packages/contracts/src/LukasHook.sol',
      size: 0,
      gasEstimate: 0,
      interfaces: ['IHooks', 'UUPSUpgradeable'],
      functions: [],
      errors: [],
    },
  },
  {
    id: 'lukas-rebalance-executor-sepolia-source',
    name: 'LukasRebalanceExecutor',
    category: 'Utility',
    description: 'Bounded keeper executor for the hooked LUKAS/USDC pool. It starts paused, has no enabled operator, and has not been deployed to Sepolia.',
    deployment: {
      address: null,
      block: 0,
      network: 'sepolia',
      timestamp: '2026-12-17T00:00:00.000Z',
      deployer: '0x0000000000000000000000000000000000000000',
    },
    state: {
      status: 'testing',
      version: '1.0.0-source',
      variables: [],
      lastUpdate: '2026-12-17T00:00:00.000Z',
    },
    technical: {
      sourceCode: 'packages/contracts/src/LukasRebalanceExecutor.sol',
      size: 0,
      gasEstimate: 0,
      interfaces: ['IUnlockCallback'],
      functions: [],
      errors: [],
    },
  },
  {
    id: 'lukas-test-liquidity-manager-sepolia-source',
    name: 'LukasTestLiquidityManager',
    category: 'Utility',
    description: 'Owner-controlled testnet-only v4 liquidity position manager. The swap-stack deployment script creates it; it is not intended for production use.',
    deployment: {
      address: null,
      block: 0,
      network: 'sepolia',
      timestamp: '2026-12-17T00:00:00.000Z',
      deployer: '0x0000000000000000000000000000000000000000',
    },
    state: {
      status: 'testing',
      version: 'testnet-only-source',
      variables: [],
      lastUpdate: '2026-12-17T00:00:00.000Z',
    },
    technical: {
      sourceCode: 'packages/contracts/src/testing/LukasTestLiquidityManager.sol',
      size: 0,
      gasEstimate: 0,
      interfaces: ['IUnlockCallback'],
      functions: [],
      errors: [],
    },
  },
  {
    id: 'lukas-usdc-v4-pool-sepolia-source',
    name: 'LUKAS/USDC v4 Pool',
    category: 'Protocol',
    description: 'Planned pool using the current UUPS hook source. Deployment and smoke-test scripts are ready; pool creation, test liquidity, swaps, and live verification are pending.',
    deployment: {
      address: null,
      block: 0,
      network: 'sepolia',
      timestamp: '2026-12-17T00:00:00.000Z',
      deployer: '0x0000000000000000000000000000000000000000',
    },
    state: {
      status: 'testing',
      version: 'fee-3000-tick-spacing-60',
      variables: [],
      lastUpdate: '2026-12-17T00:00:00.000Z',
    },
    technical: {
      sourceCode: 'packages/contracts/script/DeployLukasSwapStack.s.sol',
      size: 0,
      gasEstimate: 0,
      interfaces: ['PoolKey', 'IHooks'],
      functions: [],
      errors: [],
    },
  },
  {
    id: 'uniswap-v4-pool-manager-sepolia-reference',
    name: 'Uniswap v4 PoolManager',
    category: 'Protocol',
    description: 'Current Sepolia PoolManager address listed in Uniswap official deployment docs. Workspace RPC access is unavailable, so live bytecode verification is pending.',
    deployment: {
      address: '0xE03A1074c86CFeDd5C142C4F04F1a1536e203543',
      block: 0,
      network: 'sepolia',
      timestamp: '2026-12-17T00:00:00.000Z',
      deployer: '0x0000000000000000000000000000000000000000',
    },
    state: {
      status: 'testing',
      version: 'external-reference',
      variables: [],
      lastUpdate: '2026-12-17T00:00:00.000Z',
    },
    technical: {
      sourceCode: 'external · Uniswap v4',
      size: 0,
      gasEstimate: 0,
      interfaces: ['IPoolManager'],
      functions: [],
      errors: [],
    },
  },
  // Ethereum Mainnet Contracts (Planned - Not Yet Deployed)
  {
    id: 'lukas-token-mainnet',
    name: 'LukasToken',
    category: 'Token',
    description: 'LUKAS protocol native token on Ethereum Mainnet.',
    deployment: {
      address: '0x0000000000000000000000000000000000000000',
      block: 0,
      network: 'mainnet',
      timestamp: '2026-01-09T00:00:00.000Z',
      deployer: '0x0000000000000000000000000000000000000000',
    },
    state: {
      status: 'testing',
      version: '1.0.0',
      owner: '0x0000000000000000000000000000000000000000',
      variables: [],
      lastUpdate: '2026-01-09T00:00:00.000Z',
    },
    technical: {
      sourceCode: 'packages/contracts/src/LukasToken.sol',
      size: 4096,
      gasEstimate: 1200000,
      interfaces: ['IERC20'],
      functions: [
        {
          name: 'transfer',
          signature: 'transfer(address,uint256)',
          visibility: 'public',
        },
        {
          name: 'approve',
          signature: 'approve(address,uint256)',
          visibility: 'public',
        },
        {
          name: 'balanceOf',
          signature: 'balanceOf(address)',
          visibility: 'public',
        },
      ],
      errors: [],
    },
  },
  {
    id: 'stabilizer-vault-mainnet',
    name: 'StabilizerVault',
    category: 'Vault',
    description: 'Placeholder for proposed LPI price-deviation responses through mint and buyback actions.',
    deployment: {
      address: '0x0000000000000000000000000000000000000000',
      block: 0,
      network: 'mainnet',
      timestamp: '2026-01-09T00:00:00.000Z',
      deployer: '0x0000000000000000000000000000000000000000',
    },
    state: {
      status: 'testing',
      version: '1.0.0',
      owner: '0x0000000000000000000000000000000000000000',
      variables: [],
      lastUpdate: '2026-01-09T00:00:00.000Z',
    },
    technical: {
      sourceCode: 'packages/contracts/src/StabilizerVault.sol',
      size: 5120,
      gasEstimate: 1500000,
      interfaces: ['IStabilizerVault'],
      functions: [
        {
          name: 'mint',
          signature: 'mint(uint256)',
          visibility: 'public',
        },
        {
          name: 'buyback',
          signature: 'buyback(uint256)',
          visibility: 'public',
        },
      ],
      errors: [],
    },
  },
  {
    id: 'lat-am-basket-index-mainnet',
    name: 'LatAmBasketIndex',
    category: 'Oracle',
    description: 'Oracle contract providing fair price for LUKAS token based on basket composition on Ethereum Mainnet.',
    deployment: {
      address: '0x0000000000000000000000000000000000000000',
      block: 0,
      network: 'mainnet',
      timestamp: '2026-01-09T00:00:00.000Z',
      deployer: '0x0000000000000000000000000000000000000000',
    },
    state: {
      status: 'testing',
      version: '1.1.0',
      owner: '0x0000000000000000000000000000000000000000',
      variables: [],
      lastUpdate: '2026-01-09T00:00:00.000Z',
    },
    technical: {
      sourceCode: 'packages/contracts/src/oracles/LatAmBasketIndex.sol',
      size: 4608,
      gasEstimate: 1100000,
      interfaces: ['IOracle'],
      functions: [
        {
          name: 'getLukasFairPriceInUSDC',
          signature: 'getLukasFairPriceInUSDC()',
          visibility: 'public',
        },
        {
          name: 'getBasketComposition',
          signature: 'getBasketComposition()',
          visibility: 'public',
        },
      ],
      errors: [],
    },
  },
  {
    id: 'lukas-hook-mainnet',
    name: 'LukasHook',
    category: 'Hooks',
    description: 'Placeholder for a Uniswap v4 hook that observes LUKAS price deviation from the LPI reference.',
    deployment: {
      address: '0x0000000000000000000000000000000000000000',
      block: 0,
      network: 'mainnet',
      timestamp: '2026-01-09T00:00:00.000Z',
      deployer: '0x0000000000000000000000000000000000000000',
    },
    state: {
      status: 'testing',
      version: '1.0.0-simplified',
      owner: '0x0000000000000000000000000000000000000000',
      variables: [],
      lastUpdate: '2026-01-09T00:00:00.000Z',
    },
    technical: {
      sourceCode: 'packages/contracts/src/LukasHook.sol',
      size: 3584,
      gasEstimate: 900000,
      interfaces: ['IHook'],
      functions: [
        {
          name: 'beforeSwap',
          signature: 'beforeSwap(address,address,uint256)',
          visibility: 'public',
        },
        {
          name: 'afterSwap',
          signature: 'afterSwap(address,address,uint256)',
          visibility: 'public',
        },
      ],
      errors: [],
    },
  },
  {
    id: 'usdc-mainnet',
    name: 'USDC',
    category: 'Token',
    description: 'Circle USDC stablecoin on Ethereum Mainnet.',
    deployment: {
      address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
      block: 0,
      network: 'mainnet',
      timestamp: '2026-01-09T00:00:00.000Z',
      deployer: '0x0000000000000000000000000000000000000000',
    },
    state: {
      status: 'active',
      version: 'external',
      owner: '0x0000000000000000000000000000000000000000',
      variables: [],
      lastUpdate: '2026-01-09T00:00:00.000Z',
    },
    technical: {
      sourceCode: 'external',
      size: 0,
      gasEstimate: 0,
      interfaces: ['IERC20'],
      functions: [],
      errors: [],
    },
  },
];

// Supported networks
export const SUPPORTED_NETWORKS = [
  { id: 'mainnet', name: 'Ethereum Mainnet', chainId: 1, icon: 'Ξ' },
  { id: 'amoy', name: 'Polygon Amoy', chainId: 80002, icon: '◆' },
  { id: 'sepolia', name: 'Sepolia Testnet', chainId: 11155111, icon: 'Ξ' },
];

export const contractRegistry: ContractRegistry = {
  version: '1.0.0',
  timestamp: '2026-01-09T11:36:55.877Z',
  contracts: deployedContracts,
};

/**
 * Get contracts for a specific network
 */
export function getContractsByNetwork(network: string): Contract[] {
  return deployedContracts.filter((c) => c.deployment.network === network);
}

/**
 * Get explorer URL for a contract
 */
export function getExplorerUrl(address: string, network: string): string {
  const explorers: Record<string, string> = {
    amoy: 'https://amoy.polygonscan.com/address',
    polygon: 'https://polygonscan.com/address',
    sepolia: 'https://sepolia.etherscan.io/address',
    mainnet: 'https://etherscan.io/address',
  };

  const baseUrl = explorers[network] || explorers.amoy;
  return `${baseUrl}/${address}`;
}

/**
 * Get network display name
 */
export function getNetworkName(network: string): string {
  const names: Record<string, string> = {
    amoy: 'Polygon Amoy Testnet',
    polygon: 'Polygon Mainnet',
    sepolia: 'Sepolia Testnet',
    mainnet: 'Ethereum Mainnet',
  };

  return names[network] || network;
}

/**
 * Get network chain ID
 */
export function getChainId(network: string): number {
  const chainIds: Record<string, number> = {
    amoy: 80002,
    polygon: 137,
    sepolia: 11155111,
    mainnet: 1,
  };

  return chainIds[network] || 80002;
}
