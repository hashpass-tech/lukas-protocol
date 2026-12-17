#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { getAddress } from "ethers";

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repositoryDir = path.resolve(projectDir, "../..");
const envPath = path.join(repositoryDir, ".env");
const options = {
  "lukas-token": ["script/DeployLukasToken.s.sol", "DeployLukasToken"],
  "stabilizer-vault": ["script/DeployStabilizerVault.s.sol", "DeployStabilizerVault"],
  "public-peso-pools": ["script/DeploySepoliaPublicPesoPools.s.sol", "DeploySepoliaPublicPesoPools"],
  "synthetic-peso-pools": ["script/DeploySepoliaSyntheticBasket.s.sol", "DeploySepoliaSyntheticBasket"],
  "finalize-peso-pools": ["script/FinalizeSepoliaSyntheticBasket.s.sol", "FinalizeSepoliaSyntheticBasket"],
  "hook-proxy": ["script/DeployLukasHook.s.sol", "DeployLukasHook"],
  "swap-stack": ["script/DeployLukasSwapStack.s.sol", "DeployLukasSwapStack"],
  "swap-smoke": ["script/SwapLukasPoolTest.s.sol", "SwapLukasPoolTest"],
};

function fail(message) {
  process.stderr.write(`Sepolia deployment stopped: ${message}\n`);
  process.exit(1);
}

function secureTree(directory) {
  if (!fs.existsSync(directory)) return;
  const entries = fs.readdirSync(directory, { withFileTypes: true });
  for (const entry of entries) {
    const child = path.join(directory, entry.name);
    if (entry.isDirectory()) secureTree(child);
    else fs.chmodSync(child, fs.statSync(child).mode & ~0o077);
  }
  fs.chmodSync(directory, fs.statSync(directory).mode & ~0o077);
}

function parseEnv(contents) {
  const values = {};
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    if (match[1] === "DEPLOYER_PRIVATE") continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values[match[1]] = value;
  }
  return values;
}

const [target, ...flags] = process.argv.slice(2);
if (!target || !options[target] || flags.some((flag) => flag !== "--broadcast") || flags.length > 1) {
  fail(`usage: node scripts/sepolia-deploy.mjs <${Object.keys(options).join("|")}> [--broadcast]`);
}

let envStat;
let env;
try {
  envStat = fs.statSync(envPath);
  env = parseEnv(fs.readFileSync(envPath, "utf8"));
} catch {
  fail("the repository .env file is missing or unreadable");
}
if ((envStat.mode & 0o077) !== 0) {
  fail(".env permissions are too broad; run chmod 600 ../../.env and retry");
}

const keystoreName = env.DEPLOYER_KEYSTORE;
const sender = env.DEPLOYER_ADDRESS;
const rpcUrl = env.SEPOLIA_RPC_URL;
if (!keystoreName || !/^[A-Za-z0-9._-]+$/.test(keystoreName)) fail("DEPLOYER_KEYSTORE must name an imported Foundry account");
if (!sender || !/^0x[a-fA-F0-9]{40}$/.test(sender)) fail("DEPLOYER_ADDRESS is missing or invalid");
if (!rpcUrl || !/^https?:\/\//i.test(rpcUrl)) fail("SEPOLIA_RPC_URL is missing or invalid");
if (env.SEPOLIA_CHAIN_ID && env.SEPOLIA_CHAIN_ID !== "11155111") fail("SEPOLIA_CHAIN_ID must be 11155111");

try {
  getAddress(sender);
} catch {
  fail("DEPLOYER_ADDRESS is not a valid EVM address");
}
const configuredAddresses = (env.DEPLOYER_ADDRS || "").match(/0x[a-fA-F0-9]{40}/g) || [];
if (!configuredAddresses.some((address) => getAddress(address) === getAddress(sender))) {
  fail("DEPLOYER_ADDRESS does not match any address in DEPLOYER_ADDRS");
}
const requiredTargetAddresses = {
  "stabilizer-vault": ["LUKAS_TOKEN", "LUKAS_BASKET_INDEX", "LUKAS_USDC"],
  "hook-proxy": ["LUKAS_POOL_MANAGER", "LUKAS_BASKET_INDEX", "LUKAS_STABILIZER_VAULT", "LUKAS_TOKEN", "LUKAS_USDC", "LUKAS_HOOK_OWNER"],
  "swap-stack": ["LUKAS_POOL_MANAGER", "LUKAS_BASKET_INDEX", "LUKAS_STABILIZER_VAULT", "LUKAS_HOOK_PROXY", "LUKAS_TOKEN", "LUKAS_USDC", "LUKAS_HOOK_OWNER"],
  "swap-smoke": ["LUKAS_POOL_MANAGER", "LUKAS_HOOK_PROXY", "LUKAS_TOKEN", "LUKAS_USDC", "LUKAS_POOL_SWAP_TEST"],
};
for (const key of requiredTargetAddresses[target] || []) {
  if (!env[key] || !/^0x[a-fA-F0-9]{40}$/.test(env[key])) fail(`${key} is required and must be a public EVM address`);
  try { getAddress(env[key]); } catch { fail(`${key} is not a valid EVM address`); }
}
if (target === "finalize-peso-pools" && !env.SEPOLIA_PESO_BASKET_INDEX) {
  fail("SEPOLIA_PESO_BASKET_INDEX is required to finalize the deployed basket");
}

const forge = process.env.PATH?.split(path.delimiter)
  .map((directory) => path.join(directory, "forge"))
  .find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile())
  ?? path.join(os.homedir(), ".foundry", "bin", "forge");
if (!fs.existsSync(forge)) fail("forge is not installed; install Foundry before deploying");

const [scriptPath, contractName] = options[target];
const args = [
  "script",
  `${scriptPath}:${contractName}`,
  "--rpc-url",
  "sepolia",
  "--gas-estimate-multiplier",
  "150",
  "--account",
  keystoreName,
  "--sender",
  sender,
];
const broadcast = flags.includes("--broadcast");
if (broadcast) args.push("--broadcast", "--slow");

process.stdout.write(`Sepolia sender ${getAddress(sender)} matches DEPLOYER_ADDRS. Running ${broadcast ? "broadcast" : "simulation"} for ${target} with Foundry account ${keystoreName}.\n`);
const childEnv = {
  ...process.env,
  SEPOLIA_RPC_URL: rpcUrl,
  DEPLOYER_ADDRESS: sender,
  ...(env.SEPOLIA_PESO_BASKET_INDEX ? { SEPOLIA_PESO_BASKET_INDEX: env.SEPOLIA_PESO_BASKET_INDEX } : {}),
  ...(env.LUKAS_POOL_MANAGER ? { LUKAS_POOL_MANAGER: env.LUKAS_POOL_MANAGER } : {}),
  ...(env.LUKAS_BASKET_INDEX ? { LUKAS_BASKET_INDEX: env.LUKAS_BASKET_INDEX } : {}),
  ...(env.LUKAS_STABILIZER_VAULT ? { LUKAS_STABILIZER_VAULT: env.LUKAS_STABILIZER_VAULT } : {}),
  ...(env.LUKAS_TOKEN ? { LUKAS_TOKEN: env.LUKAS_TOKEN } : {}),
  ...(env.LUKAS_USDC ? { LUKAS_USDC: env.LUKAS_USDC } : {}),
  ...(env.LUKAS_HOOK_OWNER ? { LUKAS_HOOK_OWNER: env.LUKAS_HOOK_OWNER } : {}),
  ...(env.LUKAS_EXECUTOR_OWNER ? { LUKAS_EXECUTOR_OWNER: env.LUKAS_EXECUTOR_OWNER } : {}),
  ...(env.LUKAS_HOOK_PROXY ? { LUKAS_HOOK_PROXY: env.LUKAS_HOOK_PROXY } : {}),
  ...(env.LUKAS_POOL_SWAP_TEST ? { LUKAS_POOL_SWAP_TEST: env.LUKAS_POOL_SWAP_TEST } : {}),
  ...(env.LUKAS_INITIAL_LIQUIDITY_LUKAS ? { LUKAS_INITIAL_LIQUIDITY_LUKAS: env.LUKAS_INITIAL_LIQUIDITY_LUKAS } : {}),
  ...(env.LUKAS_SWAP_SELL_LUKAS ? { LUKAS_SWAP_SELL_LUKAS: env.LUKAS_SWAP_SELL_LUKAS } : {}),
  ...(env.LUKAS_SWAP_AMOUNT ? { LUKAS_SWAP_AMOUNT: env.LUKAS_SWAP_AMOUNT } : {}),
  ...(env.LUKAS_SWAP_MIN_OUT ? { LUKAS_SWAP_MIN_OUT: env.LUKAS_SWAP_MIN_OUT } : {}),
};
delete childEnv.DEPLOYER_PRIVATE;
const result = spawnSync(forge, args, {
  cwd: projectDir,
  env: childEnv,
  stdio: "inherit",
});
try {
  secureTree(path.join(projectDir, "cache"));
  secureTree(path.join(projectDir, "broadcast"));
} catch {
  fail("could not restrict permissions on Foundry deployment artifacts");
}
if (result.status === null || result.status === undefined) fail("could not start forge; check the local Foundry installation");
process.exit(result.status ?? 1);
