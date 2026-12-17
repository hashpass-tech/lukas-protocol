#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  Contract,
  ContractFactory,
  JsonRpcProvider,
  formatUnits,
  getAddress,
  getCreateAddress,
} from "ethers";
import { loadFoundrySigner } from "./foundry-keystore-signer.mjs";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const contractsDir = path.resolve(scriptDir, "..");
const repositoryDir = path.resolve(contractsDir, "../..");
const envPath = path.join(repositoryDir, ".env");
const deploymentPath = path.join(contractsDir, "deployments", "sepolia-peso-pools.json");
const chainId = 11_155_111n;
const maxTransactionGas = 16_777_216n;
const faucetClaimHash = "0xfb8dc04a1a85272b0fc122a58ba8f5cf32eba57dc0329f8de7210fdd09b02876";
const quote = {
  symbol: "USDC",
  address: "0x965d4b4546716e416e950bc30467d128455d2d0e",
  expectedDecimals: 6,
};
const currencies = [
  { currency: "ARS", symbol: "ARST", address: "0x8e461d96b83e54fe02cf76b792664e3b799e36da", priceX8: 100_000 },
  { currency: "BRL", symbol: "BRZ", address: "0x3ce0ff0c1d7f38de7b7a2a63a1e0d750ff42478b", priceX8: 20_000_000 },
  { currency: "COP", symbol: "COPM", address: "0x8711ca3e7dbb1e67445cb7e7c4ddc474476a8be0", priceX8: 25_000 },
  { currency: "CLP", symbol: "CHLT", address: "0xb7f36ae290dd1e24add6ee916115179818a5c062", priceX8: 110_000 },
  { currency: "MXN", symbol: "MXNB", address: "0x19ef1b6a3b58d162f8fa1f13bf7cf6ac68208335", priceX8: 5_800_000 },
];
const tokenAbi = [
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
];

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

function fail(message) {
  throw new Error(message);
}

function writeManifest(manifest) {
  fs.mkdirSync(path.dirname(deploymentPath), { recursive: true, mode: 0o700 });
  const temporaryPath = `${deploymentPath}.tmp`;
  fs.writeFileSync(temporaryPath, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  fs.chmodSync(temporaryPath, 0o600);
  fs.renameSync(temporaryPath, deploymentPath);
  fs.chmodSync(deploymentPath, 0o600);
}

function toSafeGasLimit(estimate) {
  const margin = estimate / 20n + 100_000n;
  const gasLimit = estimate + margin;
  if (gasLimit > maxTransactionGas) {
    fail(`estimated gas plus margin exceeds Sepolia's ${maxTransactionGas} gas per-transaction cap`);
  }
  return gasLimit;
}

function rawAmount(tokens, decimals) {
  return BigInt(tokens) * 10n ** BigInt(decimals);
}

function quoteAmount(baseAmount, baseDecimals, quoteDecimals, priceX8) {
  return (baseAmount * BigInt(priceX8) * 10n ** BigInt(quoteDecimals))
    / (100_000_000n * 10n ** BigInt(baseDecimals));
}

function buildOptimizedContracts() {
  const forge = process.env.PATH?.split(path.delimiter)
    .map((directory) => path.join(directory, "forge"))
    .find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile())
    ?? path.join(os.homedir(), ".foundry", "bin", "forge");
  if (!fs.existsSync(forge)) fail("forge is not installed; install Foundry before deploying");
  process.stdout.write("Building contracts with the optimized Sepolia profile...\n");
  const result = spawnSync(forge, ["build"], {
    cwd: contractsDir,
    env: process.env,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status === null || result.status === undefined || result.status !== 0) {
    const detail = String(result.stderr || result.stdout || "").slice(-3000);
    fail(`optimized contract build failed${detail ? `: ${detail}` : ""}`);
  }
  process.stdout.write("Optimized contract build succeeded.\n");
}

async function estimateAndSimulate(provider, from, request, label) {
  const estimate = await provider.estimateGas({ ...request, from });
  const gasLimit = toSafeGasLimit(estimate);
  // Successful state-changing calls without a return value correctly return 0x.
  // A revert still throws, which is the signal this simulation needs.
  await provider.call({ ...request, from, gasLimit });
  return { estimate, gasLimit };
}

async function sendAndConfirm(wallet, from, state, request, gasLimit, label, manifest) {
  const nonce = state.nextNonce;
  const transaction = await wallet.sendTransaction({
    ...request,
    from,
    nonce,
    chainId: Number(chainId),
    gasLimit,
  });
  state.nextNonce += 1;
  const receipt = await transaction.wait(1);
  if (!receipt || receipt.status !== 1) fail(`${label} failed on Sepolia; transaction ${transaction.hash}`);
  const record = {
    stage: label,
    hash: receipt.hash,
    nonce: Number(nonce),
    blockNumber: receipt.blockNumber,
    gasLimit: gasLimit.toString(),
    gasUsed: receipt.gasUsed.toString(),
  };
  manifest.transactions.push(record);
  writeManifest(manifest);
  process.stdout.write(`${JSON.stringify(record)}\n`);
  return receipt;
}

async function main() {
  const flags = process.argv.slice(2);
  if (flags.length > 1 || flags.some((flag) => flag !== "--broadcast")) {
    fail("usage: node scripts/sepolia-deploy-public-pools.mjs [--broadcast]");
  }
  const broadcast = flags.includes("--broadcast");

  let env;
  try {
    const stat = fs.statSync(envPath);
    if ((stat.mode & 0o077) !== 0) fail(".env permissions are too broad; run chmod 600 ../../.env");
    env = parseEnv(fs.readFileSync(envPath, "utf8"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("permissions")) throw error;
    fail("the repository .env file is missing or unreadable");
  }

  const rpcUrl = env.SEPOLIA_RPC_URL;
  if (!env.DEPLOYER_ADDRESS || !/^0x[a-fA-F0-9]{40}$/.test(env.DEPLOYER_ADDRESS)) fail("DEPLOYER_ADDRESS is missing or invalid");
  if (!rpcUrl || !/^https?:\/\//i.test(rpcUrl)) fail("SEPOLIA_RPC_URL is missing or invalid");
  if (env.SEPOLIA_CHAIN_ID && env.SEPOLIA_CHAIN_ID !== "11155111") fail("SEPOLIA_CHAIN_ID must be 11155111");

  const from = getAddress(env.DEPLOYER_ADDRESS);
  const knownAddresses = (env.DEPLOYER_ADDRS || "").match(/0x[a-fA-F0-9]{40}/g) || [];
  if (!knownAddresses.some((address) => getAddress(address) === getAddress(from))) {
    fail("DEPLOYER_ADDRESS does not match any address in DEPLOYER_ADDRS");
  }

  buildOptimizedContracts();

  const provider = new JsonRpcProvider(rpcUrl);
  const wallet = broadcast ? (await loadFoundrySigner(env)).connect(provider) : undefined;
  const runner = wallet ?? provider;
  try {
    const network = await provider.getNetwork();
    if (network.chainId !== chainId) fail("configured RPC is not Ethereum Sepolia");
    const [latestNonce, pendingNonce, ethBalance] = await Promise.all([
      provider.getTransactionCount(from, "latest"),
      provider.getTransactionCount(from, "pending"),
      provider.getBalance(from),
    ]);
    if (latestNonce !== pendingNonce) fail("deployer has a pending transaction; wait for it to confirm before deploying");

    const quoteToken = new Contract(quote.address, tokenAbi, provider);
    const quoteCode = await provider.getCode(quote.address);
    if (quoteCode === "0x") fail("Sera USDC has no code at its configured Sepolia address");
    const quoteDecimals = Number(await quoteToken.decimals());
    if (quoteDecimals !== quote.expectedDecimals || (await quoteToken.symbol()) !== quote.symbol) {
      fail("live Sera USDC metadata does not match the deployment configuration");
    }

    const selectedTokens = [];
    for (const entry of currencies) {
      const token = new Contract(entry.address, tokenAbi, provider);
      const [code, symbol, decimals, balance] = await Promise.all([
        provider.getCode(entry.address),
        token.symbol(),
        token.decimals(),
        token.balanceOf(from),
      ]);
      if (code === "0x") fail(`${entry.symbol} has no contract code`);
      if (symbol !== entry.symbol) fail(`live token symbol at the ${entry.currency} address is not ${entry.symbol}`);
      const baseDecimals = Number(decimals);
      if (baseDecimals > 18) fail(`${entry.symbol} decimals exceed this pool's supported range`);
      const baseAmount = rawAmount(100, baseDecimals);
      const quoteSeed = quoteAmount(baseAmount, baseDecimals, quoteDecimals, entry.priceX8);
      if (balance < baseAmount) fail(`deployer lacks 100 ${entry.symbol} tokens needed for seeding`);
      selectedTokens.push({
        ...entry,
        decimals: baseDecimals,
        baseAmount,
        quoteSeed,
        balance,
      });
    }

    const quoteBalance = await quoteToken.balanceOf(from);
    const quoteRequired = selectedTokens.reduce((total, entry) => total + entry.quoteSeed, 0n);
    if (quoteBalance < quoteRequired) fail("deployer lacks enough Sera USDC for all five seed pools");

    const basketArtifact = JSON.parse(fs.readFileSync(path.join(contractsDir, "out/LatAmBasketIndex.sol/LatAmBasketIndex.json"), "utf8"));
    const poolArtifact = JSON.parse(fs.readFileSync(path.join(contractsDir, "out/SyntheticPesoAMM.sol/SyntheticPesoAMM.json"), "utf8"));
    const basketFactory = new ContractFactory(basketArtifact.abi, basketArtifact.bytecode.object, runner);
    const poolFactory = new ContractFactory(poolArtifact.abi, poolArtifact.bytecode.object, runner);
    const basketRequest = await basketFactory.getDeployTransaction();
    const basketGas = await estimateAndSimulate(provider, from, basketRequest, "LatAmBasketIndex creation");
    const poolPlans = [];
    let totalPoolQuote = 0n;
    for (const entry of selectedTokens) {
      const request = await poolFactory.getDeployTransaction(
        entry.address,
        quote.address,
        entry.currency,
        100_000_000,
        30 * 60,
        7 * 24 * 60 * 60,
        from,
      );
      const gas = await estimateAndSimulate(provider, from, request, `${entry.currency} AMM creation`);
      poolPlans.push({ entry, request, gas });
      totalPoolQuote += entry.quoteSeed;
    }

    const feeData = await provider.getFeeData();
    const feePerGas = feeData.maxFeePerGas ?? feeData.gasPrice;
    if (!feePerGas) fail("could not estimate the Sepolia transaction fee");
    const conservativeGasBudget = basketGas.gasLimit
      + poolPlans.reduce((sum, plan) => sum + plan.gas.gasLimit, 0n)
      + 10n * 500_000n
      + 5n * 2_000_000n
      + 5n * 300_000n;
    const requiredEth = conservativeGasBudget * feePerGas;
    if (ethBalance < requiredEth) fail("deployer ETH balance is below the conservative deployment fee budget");

    const preflight = {
      network: "Sepolia",
      chainId: Number(chainId),
      mode: broadcast ? "broadcast" : "simulation",
      signerMatchesConfiguredAddress: true,
      nonce: latestNonce,
      latestForkTxGasCap: maxTransactionGas.toString(),
      feePerGasWei: feePerGas.toString(),
      conservativeFeeBudgetEth: formatUnits(requiredEth, 18),
      deployerEth: formatUnits(ethBalance, 18),
      quote: { symbol: quote.symbol, balance: formatUnits(quoteBalance, quoteDecimals), seedRequired: formatUnits(quoteRequired, quoteDecimals) },
      basketIndex: { estimatedGas: basketGas.estimate.toString(), gasLimit: basketGas.gasLimit.toString() },
      pools: poolPlans.map(({ entry, gas }) => ({
        currency: entry.currency,
        token: entry.symbol,
        tokenAddress: entry.address,
        tokenBalance: formatUnits(entry.balance, entry.decimals),
        priceUsd: Number(entry.priceX8) / 100_000_000,
        quoteSeed: formatUnits(entry.quoteSeed, quoteDecimals),
        estimatedGas: gas.estimate.toString(),
        gasLimit: gas.gasLimit.toString(),
      })),
    };
    process.stdout.write(`${JSON.stringify({ preflight })}\n`);
    if (!broadcast) return;

    let manifest;
    if (fs.existsSync(deploymentPath)) {
      try {
        manifest = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
      } catch {
        fail("existing deployment manifest is invalid; inspect it before continuing");
      }
      if (manifest.chainId !== Number(chainId) || getAddress(manifest.deployer) !== getAddress(from)) {
        fail("existing deployment manifest belongs to a different network or deployer");
      }
      if (manifest.status !== "broadcasting") {
        process.stdout.write(`${JSON.stringify({ deployment: manifest, resumed: false, alreadyRecorded: true })}\n`);
        return;
      }
      if (!Array.isArray(manifest.transactions) || !Array.isArray(manifest.pools)) {
        fail("existing deployment manifest has an unsupported structure");
      }
      process.stdout.write("Resuming the recorded Sepolia deployment from its last confirmed stage.\n");
    } else {
      manifest = {
      network: "Ethereum Sepolia",
      chainId: Number(chainId),
      status: "broadcasting",
      deployer: from,
      faucetClaimTransaction: faucetClaimHash,
      createdAt: new Date().toISOString(),
      twapWindowSeconds: 1800,
      basketIndex: null,
      pools: [],
      transactions: [],
      };
    }
    const state = { nextNonce: pendingNonce };
    writeManifest(manifest);

    let basketAddress = manifest.basketIndex?.address;
    const recordedBasketDeployment = manifest.transactions.find(({ stage }) => stage === "deploy-LatAmBasketIndex");
    if (!basketAddress && recordedBasketDeployment) {
      basketAddress = getCreateAddress({ from, nonce: recordedBasketDeployment.nonce });
      manifest.basketIndex = { address: basketAddress, transaction: recordedBasketDeployment.hash };
      writeManifest(manifest);
    }
    if (basketAddress) {
      if ((await provider.getCode(basketAddress)) === "0x") fail("recorded LatAmBasketIndex address has no code");
    } else {
      const basketNonce = state.nextNonce;
      const basketExpectedAddress = getCreateAddress({ from, nonce: basketNonce });
      const basketReceipt = await sendAndConfirm(
        wallet,
        from,
        state,
        basketRequest,
        basketGas.gasLimit,
        "deploy-LatAmBasketIndex",
        manifest,
      );
      basketAddress = basketReceipt.contractAddress || basketExpectedAddress;
      if (getAddress(basketAddress) !== getAddress(basketExpectedAddress)) fail("basket address did not match the confirmed CREATE nonce");
      manifest.basketIndex = { address: basketAddress, transaction: basketReceipt.hash };
      writeManifest(manifest);
    }
    if ((await provider.getCode(basketAddress)) === "0x") fail("LatAmBasketIndex code was not present after deployment");

    const basket = new Contract(basketAddress, basketArtifact.abi, runner);
    if (getAddress(await basket.owner()) !== getAddress(from)) fail("deployer is not the LatAmBasketIndex owner");
    if (await basket.finalized()) fail("LatAmBasketIndex is already finalized; refusing to change its feeds");
    for (const { entry, request, gas } of poolPlans) {
      const deploymentStage = `deploy-${entry.currency}-AMM`;
      const recordedDeployment = manifest.transactions.find(({ stage }) => stage === deploymentStage);
      let poolAddress;
      if (recordedDeployment) {
        poolAddress = getCreateAddress({ from, nonce: recordedDeployment.nonce });
      } else {
        const poolNonce = state.nextNonce;
        const expectedPoolAddress = getCreateAddress({ from, nonce: poolNonce });
        const poolReceipt = await sendAndConfirm(wallet, from, state, request, gas.gasLimit, deploymentStage, manifest);
        poolAddress = poolReceipt.contractAddress || expectedPoolAddress;
        if (getAddress(poolAddress) !== getAddress(expectedPoolAddress)) fail(`${entry.currency} pool address did not match its confirmed CREATE nonce`);
      }
      if ((await provider.getCode(poolAddress)) === "0x") fail(`${entry.currency} pool code was not present after deployment`);

      const base = new Contract(entry.address, tokenAbi, runner);
      const pool = new Contract(poolAddress, poolArtifact.abi, runner);
      const [baseAllowance, quoteAllowance, existingReserveBase, existingReserveQuote] = await Promise.all([
        base.allowance(from, poolAddress),
        quoteToken.allowance(from, poolAddress),
        pool.reserveBase(),
        pool.reserveQuote(),
      ]);
      if (existingReserveBase === 0n && existingReserveQuote === 0n) {
        if (baseAllowance < entry.baseAmount) {
          const baseApprove = await base.approve.populateTransaction(poolAddress, entry.baseAmount);
          const baseApproveGas = await estimateAndSimulate(provider, from, baseApprove, `${entry.currency} base approval`);
          await sendAndConfirm(wallet, from, state, baseApprove, baseApproveGas.gasLimit, `approve-${entry.symbol}`, manifest);
        }
        if (quoteAllowance < entry.quoteSeed) {
          const quoteApprove = await quoteToken.connect(runner).approve.populateTransaction(poolAddress, entry.quoteSeed);
          const quoteApproveGas = await estimateAndSimulate(provider, from, quoteApprove, `${entry.currency} USDC approval`);
          await sendAndConfirm(wallet, from, state, quoteApprove, quoteApproveGas.gasLimit, `approve-USDC-${entry.currency}`, manifest);
        }

        const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
        const liquidityArgs = [entry.baseAmount, entry.quoteSeed, entry.baseAmount, entry.quoteSeed, from, deadline];
        const addLiquidity = await pool.addLiquidity.populateTransaction(...liquidityArgs);
        const liquidityGas = await estimateAndSimulate(provider, from, addLiquidity, `${entry.currency} initial liquidity`);
        await sendAndConfirm(wallet, from, state, addLiquidity, liquidityGas.gasLimit, `seed-${entry.currency}-pool`, manifest);
      } else if (existingReserveBase !== entry.baseAmount || existingReserveQuote !== entry.quoteSeed) {
        fail(`${entry.currency} pool has partial or unexpected reserves; inspect it before continuing`);
      }

      let feedAddress = await basket.feeds(entry.currency);
      let feedTransaction = manifest.transactions.find(({ stage }) => stage === `set-${entry.currency}-feed`)?.hash ?? null;
      if (getAddress(feedAddress) !== getAddress(poolAddress)) {
        const setFeed = await basket.setFeed.populateTransaction(entry.currency, poolAddress);
        const setFeedGas = await estimateAndSimulate(provider, from, setFeed, `${entry.currency} basket feed`);
        const feedReceipt = await sendAndConfirm(wallet, from, state, setFeed, setFeedGas.gasLimit, `set-${entry.currency}-feed`, manifest);
        feedTransaction = feedReceipt.hash;
        feedAddress = await basket.feeds(entry.currency);
      }

      const [reserveBase, reserveQuote, observationCount, stale, owner] = await Promise.all([
        pool.reserveBase(),
        pool.reserveQuote(),
        pool.getObservationCount(),
        pool.isStale(),
        pool.owner(),
      ]);
      if (getAddress(feedAddress) !== getAddress(poolAddress)) fail(`${entry.currency} index feed does not match its pool`);
      if (reserveBase !== entry.baseAmount || reserveQuote !== entry.quoteSeed) fail(`${entry.currency} pool reserves do not match the seed amounts`);
      if (observationCount !== 1n || !stale) fail(`${entry.currency} pool did not enter the expected TWAP warm-up state`);
      const seedTransaction = manifest.transactions.find(({ stage }) => stage === `seed-${entry.currency}-pool`);
      const seedBlock = seedTransaction ? await provider.getBlock(seedTransaction.blockNumber) : null;
      const twapMatureAt = seedBlock
        ? new Date((Number(seedBlock.timestamp) + 1800) * 1000).toISOString()
        : new Date(Date.now() + 30 * 60 * 1000).toISOString();
      manifest.pools = manifest.pools.filter((poolRecord) => poolRecord.currency !== entry.currency);
      manifest.pools.push({
        currency: entry.currency,
        token: entry.symbol,
        tokenAddress: entry.address,
        quoteToken: quote.address,
        address: poolAddress,
        seededBase: formatUnits(entry.baseAmount, entry.decimals),
        seededQuote: formatUnits(entry.quoteSeed, quoteDecimals),
        priceUsd: Number(entry.priceX8) / 100_000_000,
        owner,
        feedAddress,
        feedTransaction,
        twapMatureAt,
        twapMature: false,
      });
      writeManifest(manifest);
    }

    manifest.status = "awaiting-twap-maturity";
    manifest.basketFinalized = false;
    manifest.finalizedLpiUsd = null;
    manifest.completedAt = new Date().toISOString();
    writeManifest(manifest);
    process.stdout.write(`${JSON.stringify({ deployment: manifest })}\n`);
  } finally {
    await provider.destroy();
  }
}

main().catch((error) => {
  let message = String(error?.shortMessage || error?.message || error?.code || "deployment failed");
  try {
    const env = parseEnv(fs.readFileSync(envPath, "utf8"));
    if (env.SEPOLIA_RPC_URL) message = message.replaceAll(env.SEPOLIA_RPC_URL, "[redacted RPC URL]");
  } catch {}
  process.stderr.write(`Sepolia deployment stopped: ${message.slice(0, 400)}\n`);
  process.exitCode = 1;
});
