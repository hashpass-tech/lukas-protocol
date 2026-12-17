#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  Contract,
  JsonRpcProvider,
  formatUnits,
  getAddress,
  parseUnits,
} from "ethers";
import { loadFoundrySigner } from "./foundry-keystore-signer.mjs";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const contractsDir = path.resolve(scriptDir, "..");
const repositoryDir = path.resolve(contractsDir, "../..");
const envPath = path.join(repositoryDir, ".env");
const manifestPath = path.join(contractsDir, "deployments", "sepolia-peso-pools.json");
const chainId = 11_155_111n;
const maxTransactionGas = 16_777_216n;
const defaultAmount = "100";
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
  const temporaryPath = `${manifestPath}.tmp`;
  fs.writeFileSync(temporaryPath, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  fs.chmodSync(temporaryPath, 0o600);
  fs.renameSync(temporaryPath, manifestPath);
  fs.chmodSync(manifestPath, 0o600);
}

function safeGasLimit(estimate) {
  const gasLimit = estimate + estimate / 20n + 100_000n;
  if (gasLimit > maxTransactionGas) fail(`gas limit exceeds Sepolia's ${maxTransactionGas} gas per-transaction cap`);
  return gasLimit;
}

function buildOptimizedContracts() {
  const forge = process.env.PATH?.split(path.delimiter)
    .map((directory) => path.join(directory, "forge"))
    .find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile())
    ?? path.join(os.homedir(), ".foundry", "bin", "forge");
  if (!fs.existsSync(forge)) fail("forge is not installed; install Foundry before depositing liquidity");
  process.stdout.write("Building the optimized AMM artifact...\n");
  const result = spawnSync(forge, ["build"], {
    cwd: contractsDir,
    env: process.env,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status === null || result.status === undefined || result.status !== 0) {
    const detail = String(result.stderr || result.stdout || "").slice(-2500);
    fail(`optimized contract build failed${detail ? `: ${detail}` : ""}`);
  }
  process.stdout.write("Optimized AMM artifact is ready.\n");
}

async function simulate(provider, from, request, label) {
  const estimate = await provider.estimateGas({ ...request, from });
  const gasLimit = safeGasLimit(estimate);
  await provider.call({ ...request, from, gasLimit });
  return { estimate, gasLimit };
}

async function sendAndConfirm(wallet, state, request, gasLimit, stage, manifest, batchId) {
  const nonce = state.nextNonce;
  const transaction = await wallet.sendTransaction({
    ...request,
    nonce,
    chainId: Number(chainId),
    gasLimit,
  });
  state.nextNonce += 1;
  const receipt = await transaction.wait(1);
  if (!receipt || receipt.status !== 1) fail(`${stage} failed on Sepolia; transaction ${transaction.hash}`);
  const record = {
    stage,
    hash: receipt.hash,
    nonce: Number(nonce),
    blockNumber: receipt.blockNumber,
    gasLimit: gasLimit.toString(),
    gasUsed: receipt.gasUsed.toString(),
    batchId,
  };
  manifest.transactions.push(record);
  manifest.updatedAt = new Date().toISOString();
  writeManifest(manifest);
  process.stdout.write(`${JSON.stringify(record)}\n`);
  return receipt;
}

function parseArgs(args) {
  let broadcast = false;
  let newBatch = false;
  let amount = defaultAmount;
  for (let index = 0; index < args.length; index += 1) {
    const flag = args[index];
    if (flag === "--broadcast") broadcast = true;
    else if (flag === "--new-batch") newBatch = true;
    else if (flag === "--amount" && args[index + 1]) amount = args[++index];
    else fail("usage: node scripts/sepolia-add-liquidity.mjs [--amount <whole-tokens>] [--broadcast] [--new-batch]");
  }
  if (!/^\d+$/.test(amount) || BigInt(amount) === 0n) fail("--amount must be a positive whole-token amount");
  if (newBatch && !broadcast) fail("--new-batch is only valid with --broadcast");
  return { broadcast, newBatch, amount };
}

async function main() {
  const { broadcast, newBatch, amount } = parseArgs(process.argv.slice(2));
  let env;
  try {
    const stat = fs.statSync(envPath);
    if ((stat.mode & 0o077) !== 0) fail(".env permissions are too broad; run chmod 600 ../../.env");
    env = parseEnv(fs.readFileSync(envPath, "utf8"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("permissions")) throw error;
    fail("the repository .env file is missing or unreadable");
  }
  if (!env.DEPLOYER_ADDRESS || !/^0x[a-fA-F0-9]{40}$/.test(env.DEPLOYER_ADDRESS)) fail("DEPLOYER_ADDRESS is missing or invalid");
  if (!env.SEPOLIA_RPC_URL || !/^https?:\/\//i.test(env.SEPOLIA_RPC_URL)) fail("SEPOLIA_RPC_URL is missing or invalid");

  const from = getAddress(env.DEPLOYER_ADDRESS);
  const configured = (env.DEPLOYER_ADDRS || "").match(/0x[a-fA-F0-9]{40}/g) || [];
  if (!configured.some((address) => getAddress(address) === getAddress(from))) fail("DEPLOYER_ADDRESS does not match DEPLOYER_ADDRS");
  if (!fs.existsSync(manifestPath)) fail("the Sepolia pool deployment manifest is missing; deploy the pools first");

  buildOptimizedContracts();
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  if (manifest.chainId !== Number(chainId) || getAddress(manifest.deployer) !== getAddress(from)) {
    fail("deployment manifest belongs to another network or deployer");
  }
  if (!Array.isArray(manifest.pools) || manifest.pools.length !== 5) fail("expected five Sepolia peso pools in the manifest");
  if (!Array.isArray(manifest.transactions)) manifest.transactions = [];
  if (!Array.isArray(manifest.liquidityBatches)) manifest.liquidityBatches = [];

  const provider = new JsonRpcProvider(env.SEPOLIA_RPC_URL);
  const wallet = broadcast ? (await loadFoundrySigner(env)).connect(provider) : undefined;
  const runner = wallet ?? provider;
  try {
    const [network, latestNonce, pendingNonce, ethBalance] = await Promise.all([
      provider.getNetwork(),
      provider.getTransactionCount(from, "latest"),
      provider.getTransactionCount(from, "pending"),
      provider.getBalance(from),
    ]);
    if (network.chainId !== chainId) fail("configured RPC is not Ethereum Sepolia");
    if (latestNonce !== pendingNonce) fail("deployer has a pending transaction; wait before adding liquidity");

    const artifact = JSON.parse(fs.readFileSync(path.join(contractsDir, "out/SyntheticPesoAMM.sol/SyntheticPesoAMM.json"), "utf8"));
    const plans = [];
    let totalQuote = 0n;
    let estimatedGasTotal = 0n;
    const quoteBalances = new Map();

    for (const record of manifest.pools) {
      const code = await provider.getCode(record.address);
      if (code === "0x") fail(`${record.currency} pool has no code at its manifest address`);
      const pool = new Contract(record.address, artifact.abi, runner);
      const [owner, currency, baseAddress, quoteAddress, reserveBase, reserveQuote, stale, observations] = await Promise.all([
        pool.owner(), pool.currency(), pool.baseToken(), pool.quoteToken(), pool.reserveBase(), pool.reserveQuote(), pool.isStale(), pool.getObservationCount(),
      ]);
      if (getAddress(owner) !== getAddress(from)) fail(`${record.currency} pool is not owned by the configured deployer`);
      if (currency !== record.currency || getAddress(baseAddress) !== getAddress(record.tokenAddress)) fail(`${record.currency} pool metadata differs from the manifest`);
      if (getAddress(quoteAddress) !== getAddress(record.quoteToken)) fail(`${record.currency} quote token differs from the manifest`);
      if (reserveBase === 0n || reserveQuote === 0n) fail(`${record.currency} pool is not seeded`);

      const base = new Contract(baseAddress, tokenAbi, runner);
      const quote = new Contract(quoteAddress, tokenAbi, runner);
      const [baseSymbol, baseDecimals, quoteSymbol, quoteDecimals, baseBalance, quoteBalance, baseAllowance, quoteAllowance] = await Promise.all([
        base.symbol(), base.decimals(), quote.symbol(), quote.decimals(), base.balanceOf(from), quote.balanceOf(from),
        base.allowance(from, record.address), quote.allowance(from, record.address),
      ]);
      if (baseSymbol !== record.token || quoteSymbol !== "USDC") fail(`${record.currency} live token symbols do not match the selected Sera assets`);
      quoteBalances.set(getAddress(quoteAddress), quoteBalance);

      const amountBase = parseUnits(amount, Number(baseDecimals));
      const amountQuote = amountBase * reserveQuote / reserveBase;
      if (amountQuote === 0n) fail(`${record.currency} computed quote deposit is zero`);
      if (baseBalance < amountBase) fail(`deployer lacks ${amount} ${baseSymbol} for ${record.currency}`);
      if (quoteBalance < amountQuote) fail(`deployer lacks enough USDC for ${record.currency}`);
      totalQuote += amountQuote;

      const approvals = [];
      if (baseAllowance < amountBase) {
        const tx = await base.approve.populateTransaction(record.address, amountBase);
        const sim = await simulate(provider, from, tx, `${record.currency} base approval`);
        approvals.push({ token: baseSymbol, tx, ...sim });
        estimatedGasTotal += sim.gasLimit;
      }
      if (quoteAllowance < amountQuote) {
        const tx = await quote.approve.populateTransaction(record.address, amountQuote);
        const sim = await simulate(provider, from, tx, `${record.currency} USDC approval`);
        approvals.push({ token: "USDC", tx, ...sim });
        estimatedGasTotal += sim.gasLimit;
      }

      const liquidityArgs = [amountBase, amountQuote, amountBase, amountQuote, from, BigInt(Math.floor(Date.now() / 1000) + 3600)];
      const liquidityRequest = await pool.addLiquidity.populateTransaction(...liquidityArgs);
      let liquiditySimulation = null;
      if (baseAllowance >= amountBase && quoteAllowance >= amountQuote) {
        const sim = await simulate(provider, from, liquidityRequest, `${record.currency} liquidity addition`);
        const returned = await pool.addLiquidity.staticCall(...liquidityArgs);
        if (returned[0] !== amountBase || returned[1] !== amountQuote) fail(`${record.currency} deposit would change the current reserve ratio`);
        liquiditySimulation = { estimatedGas: sim.estimate.toString(), gasLimit: sim.gasLimit.toString() };
        estimatedGasTotal += sim.gasLimit;
      } else {
        // The simulation is repeated after approval confirmations during broadcast.
        estimatedGasTotal += 2_000_000n;
      }

      plans.push({
        record,
        pool,
        base,
        quote,
        amountBase,
        amountQuote,
        reserveBase,
        reserveQuote,
        baseDecimals: Number(baseDecimals),
        quoteDecimals: Number(quoteDecimals),
        baseSymbol,
        stale,
        observations,
        approvals,
        liquidityArgs,
        liquidityRequest,
        liquiditySimulation,
      });
    }

    const availableQuote = [...quoteBalances.values()].reduce((minimum, balance) => balance < minimum ? balance : minimum);
    if (availableQuote < totalQuote) fail("deployer lacks enough USDC for the complete five-pool liquidity batch");

    const feeData = await provider.getFeeData();
    const feePerGas = feeData.maxFeePerGas ?? feeData.gasPrice;
    if (!feePerGas) fail("could not read the Sepolia fee estimate");
    const feeBudget = estimatedGasTotal * feePerGas;
    if (ethBalance < feeBudget) fail("deployer ETH balance is below the conservative deposit fee budget");

    const preflight = {
      network: "Sepolia",
      mode: broadcast ? "broadcast" : "simulation",
      signerMatchesConfiguredAddress: true,
      perPoolBaseAmount: amount,
      totalUSDC: formatUnits(totalQuote, 6),
      estimatedFeeBudgetEth: formatUnits(feeBudget, 18),
      pools: plans.map((plan) => ({
        currency: plan.record.currency,
        pool: plan.record.address,
        baseToken: plan.baseSymbol,
        baseAmount: formatUnits(plan.amountBase, plan.baseDecimals),
        quoteToken: "USDC",
        quoteAmount: formatUnits(plan.amountQuote, plan.quoteDecimals),
        reservesBefore: {
          base: formatUnits(plan.reserveBase, plan.baseDecimals),
          quote: formatUnits(plan.reserveQuote, plan.quoteDecimals),
        },
        approvalsRequired: plan.approvals.map(({ token, gasLimit }) => ({ token, gasLimit: gasLimit.toString() })),
        depositSimulation: plan.liquiditySimulation,
        twapCurrentlyStale: plan.stale,
        observationCount: plan.observations.toString(),
      })),
    };
    process.stdout.write(`${JSON.stringify({ preflight })}\n`);
    if (!broadcast) return;

    const lastBatch = manifest.liquidityBatches.at(-1);
    let batch;
    if (lastBatch?.status === "in-progress") {
      if (newBatch) fail("finish the in-progress liquidity batch before starting a new one");
      if (lastBatch.baseAmount !== amount) fail("in-progress batch uses a different amount; resume it without --amount changes");
      batch = lastBatch;
      process.stdout.write(`Resuming liquidity batch ${batch.id}.\n`);
    } else if (lastBatch?.status === "complete" && !newBatch) {
      process.stdout.write(`${JSON.stringify({ alreadyDeposited: true, batch: lastBatch, hint: "Use --broadcast --new-batch for another deliberate top-up." })}\n`);
      return;
    } else {
      batch = {
        id: `topup-${new Date().toISOString()}`,
        status: "in-progress",
        baseAmount: amount,
        createdAt: new Date().toISOString(),
        pools: {},
      };
      manifest.liquidityBatches.push(batch);
      manifest.updatedAt = new Date().toISOString();
      writeManifest(manifest);
    }

    const state = { nextNonce: pendingNonce };
    for (const plan of plans) {
      const prior = batch.pools[plan.record.currency];
      if (prior?.status === "complete") {
        const [reserveBaseNow, reserveQuoteNow] = await Promise.all([plan.pool.reserveBase(), plan.pool.reserveQuote()]);
        if (reserveBaseNow.toString() !== prior.reserveBaseAfter || reserveQuoteNow.toString() !== prior.reserveQuoteAfter) {
          fail(`${plan.record.currency} reserves changed after its recorded top-up; inspect before resuming`);
        }
        continue;
      }

      for (const approval of plan.approvals) {
        const allowance = approval.token === "USDC"
          ? await plan.quote.allowance(from, plan.record.address)
          : await plan.base.allowance(from, plan.record.address);
        const required = approval.token === "USDC" ? plan.amountQuote : plan.amountBase;
        if (allowance < required) {
          await sendAndConfirm(
            wallet,
            state,
            approval.tx,
            approval.gasLimit,
            `topup-approve-${plan.record.currency}-${approval.token}`,
            manifest,
            batch.id,
          );
        }
      }

      const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
      const liquidityArgs = [plan.amountBase, plan.amountQuote, plan.amountBase, plan.amountQuote, from, deadline];
      const liquidityRequest = await plan.pool.addLiquidity.populateTransaction(...liquidityArgs);
      const simulation = await simulate(provider, from, liquidityRequest, `${plan.record.currency} liquidity addition`);
      const returned = await plan.pool.addLiquidity.staticCall(...liquidityArgs);
      if (returned[0] !== plan.amountBase || returned[1] !== plan.amountQuote) {
        fail(`${plan.record.currency} simulated deposit would change the current reserve ratio`);
      }
      const receipt = await sendAndConfirm(
        wallet,
        state,
        liquidityRequest,
        simulation.gasLimit,
        `topup-add-${plan.record.currency}`,
        manifest,
        batch.id,
      );
      const [reserveBaseAfter, reserveQuoteAfter, staleAfter, observationCountAfter] = await Promise.all([
        plan.pool.reserveBase(), plan.pool.reserveQuote(), plan.pool.isStale(), plan.pool.getObservationCount(),
      ]);
      if (reserveBaseAfter !== plan.reserveBase + plan.amountBase || reserveQuoteAfter !== plan.reserveQuote + plan.amountQuote) {
        fail(`${plan.record.currency} post-deposit reserves do not match the simulated amounts`);
      }
      batch.pools[plan.record.currency] = {
        status: "complete",
        token: plan.baseSymbol,
        address: plan.record.address,
        amountBase: formatUnits(plan.amountBase, plan.baseDecimals),
        amountQuote: formatUnits(plan.amountQuote, plan.quoteDecimals),
        reserveBaseBefore: plan.reserveBase.toString(),
        reserveQuoteBefore: plan.reserveQuote.toString(),
        reserveBaseAfter: reserveBaseAfter.toString(),
        reserveQuoteAfter: reserveQuoteAfter.toString(),
        transaction: receipt.hash,
        blockNumber: receipt.blockNumber,
        twapStaleAfter: staleAfter,
        observationCountAfter: observationCountAfter.toString(),
      };
      batch.updatedAt = new Date().toISOString();
      manifest.updatedAt = batch.updatedAt;
      writeManifest(manifest);
      process.stdout.write(`${JSON.stringify({ currency: plan.record.currency, reserveBaseAfter: reserveBaseAfter.toString(), reserveQuoteAfter: reserveQuoteAfter.toString(), twapStale: staleAfter, observations: observationCountAfter.toString() })}\n`);
    }

    batch.status = "complete";
    batch.completedAt = new Date().toISOString();
    manifest.updatedAt = batch.completedAt;
    writeManifest(manifest);
    process.stdout.write(`${JSON.stringify({ completedLiquidityBatch: batch })}\n`);
  } finally {
    await provider.destroy();
  }
}

main().catch((error) => {
  let message = String(error?.shortMessage || error?.message || error?.code || "liquidity top-up failed");
  try {
    const env = parseEnv(fs.readFileSync(envPath, "utf8"));
    if (env.SEPOLIA_RPC_URL) message = message.replaceAll(env.SEPOLIA_RPC_URL, "[redacted RPC URL]");
  } catch {}
  process.stderr.write(`Sepolia liquidity top-up stopped: ${message.slice(0, 400)}\n`);
  process.exitCode = 1;
});
