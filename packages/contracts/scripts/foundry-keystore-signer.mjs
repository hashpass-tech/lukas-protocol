import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { stdin, stdout } from "node:process";
import { Wallet, getAddress } from "ethers";

function readHidden(prompt) {
  if (!stdin.isTTY || !stdout.isTTY || typeof stdin.setRawMode !== "function") {
    throw new Error("Run this command in an interactive terminal to unlock the encrypted Foundry account.");
  }

  stdout.write(prompt);
  stdin.setRawMode(true);
  stdin.resume();

  return new Promise((resolve, reject) => {
    let value = "";
    const finish = (error) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener("data", onData);
      stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (chunk) => {
      for (const character of chunk.toString("utf8")) {
        if (character === "\u0003") return finish(new Error("Account unlock cancelled."));
        if (character === "\r" || character === "\n") return finish();
        if (character === "\u007f" || character === "\b") value = value.slice(0, -1);
        else value += character;
      }
    };
    stdin.on("data", onData);
  });
}

export async function loadFoundrySigner(env) {
  const account = env.DEPLOYER_KEYSTORE;
  const expectedAddress = env.DEPLOYER_ADDRESS;
  if (!account || !/^[A-Za-z0-9._-]+$/.test(account)) {
    throw new Error("DEPLOYER_KEYSTORE must name an imported Foundry account.");
  }
  if (!expectedAddress || !/^0x[a-fA-F0-9]{40}$/.test(expectedAddress)) {
    throw new Error("DEPLOYER_ADDRESS must contain the public address for the selected Foundry account.");
  }

  const keystorePath = env.DEPLOYER_KEYSTORE_PATH
    ? path.resolve(env.DEPLOYER_KEYSTORE_PATH)
    : path.join(os.homedir(), ".foundry", "keystores", account);
  let stat;
  try {
    stat = fs.statSync(keystorePath);
  } catch {
    throw new Error(`Encrypted Foundry account '${account}' is missing; import it with cast wallet import --interactive.`);
  }
  if (!stat.isFile() || (stat.mode & 0o077) !== 0) {
    throw new Error("Foundry keystore file must be a regular file with mode 0600.");
  }

  const password = await readHidden("Foundry account password (input hidden): ");
  let wallet;
  try {
    const encryptedJson = fs.readFileSync(keystorePath, "utf8");
    wallet = await Wallet.fromEncryptedJson(encryptedJson, password);
  } catch {
    throw new Error("Could not unlock the encrypted Foundry account; check the account password.");
  }

  const normalizedExpected = getAddress(expectedAddress);
  if (getAddress(wallet.address) !== normalizedExpected) {
    throw new Error("The unlocked Foundry account does not match DEPLOYER_ADDRESS.");
  }
  const allowedAddresses = (env.DEPLOYER_ADDRS || "").match(/0x[a-fA-F0-9]{40}/g) || [];
  if (!allowedAddresses.some((address) => getAddress(address) === normalizedExpected)) {
    throw new Error("DEPLOYER_ADDRESS is not listed in DEPLOYER_ADDRS.");
  }
  return wallet;
}
