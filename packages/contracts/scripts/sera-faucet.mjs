#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Contract, JsonRpcProvider, formatUnits, getAddress } from "ethers";
import { loadFoundrySigner } from "./foundry-keystore-signer.mjs";

const repositoryDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const envPath = path.join(repositoryDir, ".env");
const faucetAddress = "0x4FAc3BB8B77547E2Da7ed903baDBeD2f46cBe65a";
const selectedTokens = [
  ["USDC", "0x965d4b4546716e416e950bc30467d128455d2d0e"],
  ["ARST", "0x8e461d96b83e54fe02cf76b792664e3b799e36da"],
  ["BRZ", "0x3ce0ff0c1d7f38de7b7a2a63a1e0d750ff42478b"],
  ["COPM", "0x8711ca3e7dbb1e67445cb7e7c4ddc474476a8be0"],
  ["CHLT", "0xb7f36ae290dd1e24add6ee916115179818a5c062"],
  ["MXNB", "0x19ef1b6a3b58d162f8fa1f13bf7cf6ac68208335"],
];
const faucetAbi = [
  "function claim() external",
  "function claimTo(address recipient) external",
  "function getUserStatus(address user) view returns (bool claimed, bool pending, bool ethClaimed)",
  "function claimAmount() view returns (uint256)",
  "function claimEpoch() view returns (uint256)",
  "function hasClaimed(address) view returns (bool)",
  "function getTokens() view returns (address[])",
];
const tokenAbi = [
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
];

function stop(message) {
  process.stderr.write(`Sera faucet stopped: ${message}\n`);
  process.exit(1);
}

function parseEnv(contents) {
  const values = {};
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values[match[1]] = value;
  }
  return values;
}

const flags = process.argv.slice(2);
if (flags.length > 1 || flags.some((flag) => flag !== "--broadcast")) {
  stop("usage: node scripts/sera-faucet.mjs [--broadcast]");
}
const broadcast = flags.includes("--broadcast");

let env;
try {
  const stat = fs.statSync(envPath);
  if ((stat.mode & 0o077) !== 0) stop(".env permissions are too broad; run chmod 600 ../../.env and retry");
  env = parseEnv(fs.readFileSync(envPath, "utf8"));
} catch {
  stop("the repository .env file is missing or unreadable");
}

const rpcUrl = env.SEPOLIA_RPC_URL;
if (!rpcUrl || !/^https?:\/\//i.test(rpcUrl)) stop("SEPOLIA_RPC_URL is missing or invalid");
if (!env.DEPLOYER_ADDRESS || !/^0x[a-fA-F0-9]{40}$/.test(env.DEPLOYER_ADDRESS)) stop("DEPLOYER_ADDRESS is missing or invalid");
const from = getAddress(env.DEPLOYER_ADDRESS);
const configuredAddresses = (env.DEPLOYER_ADDRS || "").match(/0x[a-fA-F0-9]{40}/g) || [];
if (!configuredAddresses.some((address) => getAddress(address) === from)) stop("DEPLOYER_ADDRESS does not match DEPLOYER_ADDRS");
const signer = broadcast ? await loadFoundrySigner(env) : undefined;

const provider = new JsonRpcProvider(rpcUrl);
try {
  const network = await provider.getNetwork();
  if (network.chainId !== 11155111n) stop("configured RPC is not Ethereum Sepolia");
  const faucet = new Contract(faucetAddress, faucetAbi, signer ? signer.connect(provider) : provider);
  const [claimAmount, claimEpoch, userStatus, allTokens] = await Promise.all([
    faucet.claimAmount(),
    faucet.claimEpoch(),
    faucet.getUserStatus(from),
    faucet.getTokens(),
  ]);
  const [alreadyClaimed, claimPending, ethClaimed] = userStatus;
  const claimAvailable = !alreadyClaimed && !claimPending;

  const selected = await Promise.all(selectedTokens.map(async ([expected, address]) => {
    const token = new Contract(address, tokenAbi, provider);
    const [symbol, decimals, faucetBalance, walletBalance] = await Promise.all([
      token.symbol(),
      token.decimals(),
      token.balanceOf(faucetAddress),
      token.balanceOf(from),
    ]);
    if (symbol !== expected) stop(`live faucet token symbol did not match ${expected}`);
    if (!allTokens.some((candidate) => candidate.toLowerCase() === address.toLowerCase())) {
      stop(`${expected} is absent from the faucet token list`);
    }
    if (claimAvailable && faucetBalance < claimAmount) stop(`the faucet cannot fulfill its current ${expected} claim`);
    return {
      symbol,
      decimals: Number(decimals),
      claimAmount: formatUnits(claimAmount, decimals),
      faucetBalance: formatUnits(faucetBalance, decimals),
      walletBalance: formatUnits(walletBalance, decimals),
    };
  }));

  let gasEstimate = null;
  let gasLimit = null;
  let availableEth = await provider.getBalance(from);
  if (claimAvailable) {
    await faucet.claim.staticCall({ from });
    gasEstimate = await faucet.claim.estimateGas({ from });
    const feeData = await provider.getFeeData();
    const unitPrice = feeData.maxFeePerGas ?? feeData.gasPrice;
    if (!unitPrice) stop("could not estimate the Sepolia transaction fee");
    gasLimit = (gasEstimate * 120n) / 100n;
    const requiredEth = gasLimit * unitPrice;
    if (availableEth < requiredEth) stop("deployer ETH balance is below the estimated faucet transaction fee");
  }

  process.stdout.write(JSON.stringify({
    network: "Sepolia",
    recipient: from,
    signerMatchesConfiguredAddress: true,
    walletAlreadyClaimedThisEpoch: alreadyClaimed,
    walletHasPendingClaim: claimPending,
    walletClaimedSepoliaEthThisEpoch: ethClaimed,
    claimAvailable,
    claimEpoch: claimEpoch.toString(),
    allRegistryTokensClaimedByThisCall: allTokens.length,
    allRegistryClaimUnitsRaw: claimAmount.toString(),
    allRegistryClaimAmountTokensAtSixDecimals: formatUnits(claimAmount, 6),
    faucetEstimateGas: gasEstimate?.toString() ?? null,
    faucetGasLimit: gasLimit?.toString() ?? null,
    walletEth: formatUnits(availableEth, 18),
    selectedTokens: selected,
    mode: broadcast ? "broadcast" : "check-only",
  }) + "\n");

  if (broadcast && !claimAvailable) stop("deployer has already claimed or has a pending claim in this faucet epoch; no transaction was sent");
  if (broadcast) {
    const transaction = await faucet.claim({ gasLimit });
    const receipt = await transaction.wait();
    if (!receipt || receipt.status !== 1) stop("faucet claim transaction did not succeed");
    const balances = await Promise.all(selectedTokens.map(async ([symbol, address]) => {
      const token = new Contract(address, tokenAbi, provider);
      const [decimals, balance] = await Promise.all([token.decimals(), token.balanceOf(from)]);
      return { symbol, balance: formatUnits(balance, decimals) };
    }));
    process.stdout.write(JSON.stringify({ transactionHash: receipt.hash, blockNumber: receipt.blockNumber, selectedBalances: balances }) + "\n");
  }
} catch (error) {
  process.stderr.write(`Sera faucet stopped: ${error?.code || error?.name || "RPC or contract call failed"}\n`);
  process.exitCode = 1;
} finally {
  await provider.destroy();
}
