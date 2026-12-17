import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const packageDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const repoDir = path.resolve(packageDir, '../..');

const readJson = (relativePath) => JSON.parse(fs.readFileSync(path.join(repoDir, relativePath), 'utf8'));
const readText = (relativePath) => fs.readFileSync(path.join(repoDir, relativePath), 'utf8');
const requireMatch = (match, description) => {
  if (!match) throw new Error(`Could not derive ${description} from repository source.`);
  return match;
};

function parseBasketWeights(source) {
  const values = [...source.matchAll(/weights\["([A-Z]{3})"\]\s*=\s*(\d+)\s*;/g)];
  const weights = Object.fromEntries(values.map(([, currency, bps]) => [currency, Number(bps)]));
  if (Object.keys(weights).length !== 5) throw new Error('Expected five configured LPI currencies in LatAmBasketIndex.sol.');
  return weights;
}

function parseHookPermissions(source) {
  const body = requireMatch(source.match(/function getHookPermissions\(\)[\s\S]*?return Hooks\.Permissions\(\{([\s\S]*?)\}\);/), 'LukasHook permissions')[1];
  return [...body.matchAll(/([A-Za-z]+):\s*(true|false)/g)]
    .filter(([, , enabled]) => enabled === 'true')
    .map(([, permission]) => permission);
}

function texEscape(value) {
  return String(value).replace(/[\\{}%$&#_]/g, (character) => ({
    '\\': '\\textbackslash{}',
    '{': '\\{',
    '}': '\\}',
    '%': '\\%',
    '$': '\\$',
    '&': '\\&',
    '#': '\\#',
    '_': '\\_',
  })[character]);
}

const addressCell = (value) => {
  const chunks = String(value).match(/.{1,8}/g) ?? [String(value)];
  return `\\texttt{\\scriptsize ${chunks.join('\\hspace{0pt}')}}`;
};

export function collectCurrentState() {
  const manuscript = readJson('packages/manuscript/source/protocol-state.json');
  const manuscriptPackage = readJson('packages/manuscript/package.json');
  const rootPackage = readJson('package.json');
  const contractsPackage = readJson('packages/contracts/package.json');
  const indexSource = readText('packages/contracts/src/oracles/LatAmBasketIndex.sol');
  const hookSource = readText('packages/contracts/src/LukasHook.sol');
  const tokenSource = readText('packages/contracts/src/LukasToken.sol');
  const v4HooksSource = readText('packages/contracts/lib/v4-core/src/libraries/Hooks.sol');
  const architectureReviewSource = readText('packages/manuscript/docs/ARCHITECTURE_REVIEW.md');
  const paperSource = readText('packages/manuscript/source/paper.tex');
  const deployments = readJson('packages/contracts/deployments.json').networks['11155111'];
  const poolRecord = readJson('packages/contracts/deployments/sepolia-peso-pools.json');

  const weights = parseBasketWeights(indexSource);
  const hookPermissions = parseHookPermissions(hookSource);
  const permissionFlags = {
    beforeInitialize: 'BEFORE_INITIALIZE_FLAG',
    afterSwap: 'AFTER_SWAP_FLAG',
  };
  const permissionBitmap = hookPermissions.reduce((bitmap, permission) => {
    const flagName = permissionFlags[permission];
    if (!flagName) throw new Error(`No Uniswap v4 flag mapping is defined for ${permission}.`);
    const shift = Number(requireMatch(v4HooksSource.match(new RegExp(`${flagName}\\s*=\\s*1\\s*<<\\s*(\\d+)`)), flagName)[1]);
    return bitmap | (1n << BigInt(shift));
  }, 0n);
  const minTwap = requireMatch(hookSource.match(/uint32 public constant MIN_TWAP_WINDOW\s*=\s*([^;]+);/), 'minimum hook TWAP')[1].trim();
  const maxTwap = requireMatch(hookSource.match(/uint32 public constant MAX_TWAP_WINDOW\s*=\s*([^;]+);/), 'maximum hook TWAP')[1].trim();
  const tokenVersion = requireMatch(tokenSource.match(/string public constant contractVersion\s*=\s*"([^"]+)";/), 'LUKAS token source version')[1];
  const setFeed = requireMatch(indexSource.match(/function setFeed\([\s\S]*?\n    }/), 'LatAmBasketIndex.setFeed')[0];
  const feedCanChangeAfterFinalize = !/finalized/.test(setFeed);
  const testContracts = deployments.contracts.testing;
  const testHook = testContracts.LukasHook;
  const testExecutor = testContracts.LukasRebalanceExecutor ?? { status: 'not-deployed', address: null };
  const testToken = testContracts.LukasToken;
  const testVault = testContracts.StabilizerVault;
  const basket = testContracts.LatAmBasketIndex;

  if (manuscript.version !== manuscriptPackage.version) throw new Error('protocol-state.json version must match packages/manuscript/package.json.');
  if (manuscript.architectureReview.lpiReleaseRequiresUniswapV4Hook !== false
      || !architectureReviewSource.includes('An LPI release does **not** require a Uniswap v4 hook.')
      || !paperSource.includes('Publishing or calculating LPI does not require a swap pool')) {
    throw new Error('The machine-readable, human-readable, and paper architecture conclusions disagree.');
  }
  if (poolRecord.basketFinalized !== false || poolRecord.status !== 'awaiting-finalization') {
    throw new Error('The paper baseline expects the Sepolia synthetic basket to remain unfinalized. Review manuscript status before releasing.');
  }
  if (!['not-deployed', 'awaiting-finalization'].includes(basket.status)) throw new Error(`Unexpected Sepolia basket status: ${basket.status}`);
  if (testHook.status !== 'not-deployed' || testVault.status !== 'not-deployed' || testToken.status !== 'not-deployed') {
    throw new Error('The paper baseline expects no current test-stack LUKAS token, vault, or UUPS hook deployment. Review before releasing.');
  }
  if (hookPermissions.join(',') !== 'beforeInitialize,afterSwap') throw new Error(`Hook permissions changed: ${hookPermissions.join(', ')}. Review the manuscript before releasing.`);
  if (poolRecord.pools.length !== 5) throw new Error('The paper baseline expects five synthetic peso reference AMMs.');
  if (!feedCanChangeAfterFinalize) throw new Error('Feed mutability changed; revise the architecture review and manuscript risk section.');

  const addresses = deployments.contracts;
  const currentState = {
    manuscriptVersion: manuscriptPackage.version,
    asOf: manuscript.asOf,
    rootSoftwareVersion: rootPackage.version,
    contractsPackageVersion: contractsPackage.version,
    tokenSourceVersion: tokenVersion,
    weights,
    hookPermissions,
    hookPermissionBitmap: `0x${permissionBitmap.toString(16)}`,
    minTwap,
    maxTwap,
    feedCanChangeAfterFinalize,
    basket: { address: basket.address, status: basket.status, verified: basket.verified, finalized: poolRecord.basketFinalized },
    testToken: { address: testToken.address, status: testToken.status },
    testVault: { address: testVault.address, status: testVault.status },
    testHook: { address: testHook.address, status: testHook.status },
    testExecutor: { address: testExecutor.address, status: testExecutor.status },
    legacy: {
      token: addresses.stable.LukasToken,
      basket: addresses.stable.LatAmBasketIndex,
      vault: addresses.stable.StabilizerVault,
      hook: addresses.stable.LukasHook,
    },
    quoteToken: poolRecord.pools[0].quoteToken,
    pools: poolRecord.pools.map(({ currency, token, tokenAddress, address, priceUsd }) => ({
      currency, token, tokenAddress, address, priceUsd, weightBps: weights[currency],
    })),
    poolRecordStatus: poolRecord.status,
    poolRecordUpdatedAt: poolRecord.updatedAt,
    localTests: manuscript.evidence,
  };
  return { manuscript, currentState };
}

export function renderGeneratedState(currentState) {
  const lines = [
    '% Generated by packages/manuscript/scripts/current-state.mjs; do not edit.',
    `\\newcommand{\\ManuscriptVersion}{${texEscape(currentState.manuscriptVersion)}}`,
    `\\newcommand{\\SnapshotDate}{${texEscape(currentState.asOf)}}`,
    `\\newcommand{\\RootSoftwareVersion}{${texEscape(currentState.rootSoftwareVersion)}}`,
    `\\newcommand{\\ContractsPackageVersion}{${texEscape(currentState.contractsPackageVersion)}}`,
    `\\newcommand{\\LukasTokenSourceVersion}{${texEscape(currentState.tokenSourceVersion)}}`,
    `\\newcommand{\\MinimumTwap}{${texEscape(currentState.minTwap)}}`,
    `\\newcommand{\\MaximumTwap}{${texEscape(currentState.maxTwap)}}`,
    `\\newcommand{\\HookPermissions}{${texEscape(currentState.hookPermissions.join(' and '))}}`,
    `\\newcommand{\\HookPermissionBitmap}{${texEscape(currentState.hookPermissionBitmap)}}`,
    `\\newcommand{\\FullSuiteRunDate}{${texEscape(currentState.localTests.fullLocalFoundrySuite.runDate)}}`,
    `\\newcommand{\\FullSuiteResult}{${texEscape(currentState.localTests.fullLocalFoundrySuite.result)}}`,
    `\\newcommand{\\BasketAddress}{${addressCell(currentState.basket.address)}}`,
    `\\newcommand{\\BasketStatus}{${texEscape(currentState.basket.status)}}`,
    `\\newcommand{\\PoolRecordStatus}{${texEscape(currentState.poolRecordStatus)}}`,
    `\\newcommand{\\PoolRecordUpdatedAt}{${texEscape(currentState.poolRecordUpdatedAt)}}`,
    `\\newcommand{\\QuoteTokenAddress}{${addressCell(currentState.quoteToken)}}`,
    `\\newcommand{\\LegacyTokenAddress}{${addressCell(currentState.legacy.token.address)}}`,
    `\\newcommand{\\LegacyBasketAddress}{${addressCell(currentState.legacy.basket.address)}}`,
    `\\newcommand{\\LegacyVaultAddress}{${addressCell(currentState.legacy.vault.address)}}`,
    `\\newcommand{\\LegacyHookAddress}{${addressCell(currentState.legacy.hook.address)}}`,
    `\\newcommand{\\TestPoolRows}{${currentState.pools.map((pool) => `${pool.currency} & ${pool.token} & ${pool.weightBps / 100}\\% & ${addressCell(pool.address)} & US\\$${pool.priceUsd} \\\\`).join('\n')}}`,
    `\\newcommand{\\WeightRows}{${Object.entries(currentState.weights).map(([currency, weight]) => `${currency} & ${weight / 100}\\% & ${weight.toLocaleString('en-US')} \\\\`).join('\n')}}`,
  ];
  return `${lines.join('\n')}\n`;
}

export { texEscape };
