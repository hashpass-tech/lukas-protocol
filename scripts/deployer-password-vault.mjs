#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes, scryptSync, createCipheriv, createDecipheriv } from 'node:crypto';
import { chmodSync, closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';

const repoRoot = join(import.meta.dirname, '..');
const vaultDirectory = join(repoRoot, '.secrets');
const vaultPath = join(vaultDirectory, 'deployer-passwords.vault');
const vaultAad = Buffer.from('lukas-deployer-password-vault:v1');
const scryptOptions = { N: 1 << 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };

function usage() {
  process.stderr.write([
    'Usage:',
    '  scripts/manage-deployer-keystore-password.sh new [account]',
    '  scripts/manage-deployer-keystore-password.sh copy <account> <current|pending>',
    '  scripts/manage-deployer-keystore-password.sh rotate [account]',
    '  scripts/manage-deployer-keystore-password.sh promote [account]',
  ].join('\n') + '\n');
}

function ensureAccountName(value) {
  const account = value || 'lukas-deployer';
  if (!/^[A-Za-z0-9._-]+$/.test(account)) {
    throw new Error('Account name may contain only letters, digits, dot, underscore, and dash.');
  }
  return account;
}

function ensureVaultIsIgnored() {
  const relativePath = '.secrets/deployer-passwords.vault';
  const result = spawnSync('git', ['-C', repoRoot, 'check-ignore', '-q', '--', relativePath], { stdio: 'ignore' });
  if (result.status !== 0) throw new Error('The local vault path is not ignored by Git; refusing to write secrets.');
}

function ensurePrivateDirectory() {
  mkdirSync(vaultDirectory, { recursive: true, mode: 0o700 });
  chmodSync(vaultDirectory, 0o700);
}

function readHidden(label) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    throw new Error('Run this command in an interactive terminal so the master password is not echoed.');
  }

  return new Promise((resolve, reject) => {
    const input = process.stdin;
    let value = '';
    process.stdout.write(label);
    input.setRawMode(true);
    input.resume();
    input.setEncoding('utf8');

    const cleanup = () => {
      input.setRawMode(false);
      input.pause();
      input.removeListener('data', onData);
      process.stdout.write('\n');
    };
    const onData = (chunk) => {
      for (const character of chunk) {
        if (character === '\u0003') {
          cleanup();
          reject(new Error('Cancelled.'));
          return;
        }
        if (character === '\r' || character === '\n') {
          cleanup();
          resolve(value);
          return;
        }
        if (character === '\u007f' || character === '\b') value = value.slice(0, -1);
        else value += character;
      }
    };
    input.on('data', onData);
  });
}

async function promptNewMaster() {
  const first = await readHidden('Create vault master passphrase (20+ characters; it is not stored): ');
  const second = await readHidden('Confirm vault master passphrase: ');
  if (first.length < 20) throw new Error('Vault master passphrase must be at least 20 characters.');
  if (first !== second) throw new Error('Master passphrases did not match.');
  return first;
}

async function promptMaster() {
  const password = await readHidden('Vault master passphrase: ');
  if (password.length < 20) throw new Error('Vault master passphrase must be at least 20 characters.');
  return password;
}

function deriveKey(masterPassword, salt) {
  return scryptSync(masterPassword, salt, 32, scryptOptions);
}

function encryptVault(data, masterPassword) {
  const salt = randomBytes(16);
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', deriveKey(masterPassword, salt), nonce);
  cipher.setAAD(vaultAad);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()]);
  return JSON.stringify({
    version: 1,
    kdf: 'scrypt',
    salt: salt.toString('base64'),
    nonce: nonce.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ciphertext: ciphertext.toString('base64'),
  }) + '\n';
}

function decryptVault(masterPassword) {
  const envelope = JSON.parse(readFileSync(vaultPath, 'utf8'));
  if (envelope.version !== 1 || envelope.kdf !== 'scrypt') throw new Error('Unsupported vault format.');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    deriveKey(masterPassword, Buffer.from(envelope.salt, 'base64')),
    Buffer.from(envelope.nonce, 'base64'),
  );
  decipher.setAAD(vaultAad);
  decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
  const data = JSON.parse(plaintext);
  if (!data || typeof data.accounts !== 'object' || Array.isArray(data.accounts)) throw new Error('Invalid vault contents.');
  return data;
}

function saveVault(data, masterPassword) {
  ensureVaultIsIgnored();
  ensurePrivateDirectory();
  const temporaryPath = `${vaultPath}.${process.pid}.tmp`;
  const descriptor = openSync(temporaryPath, 'wx', 0o600);
  try {
    writeFileSync(descriptor, encryptVault(data, masterPassword), 'utf8');
    fsyncSync(descriptor);
  } finally {
    closeSync(descriptor);
  }
  try {
    renameSync(temporaryPath, vaultPath);
    chmodSync(vaultPath, 0o600);
  } catch (error) {
    try { unlinkSync(temporaryPath); } catch {}
    throw error;
  }
}

async function unlockOrCreate() {
  ensureVaultIsIgnored();
  if (!existsSync(vaultPath)) {
    ensurePrivateDirectory();
    const masterPassword = await promptNewMaster();
    return { data: { accounts: {} }, masterPassword };
  }
  const masterPassword = await promptMaster();
  try {
    return { data: decryptVault(masterPassword), masterPassword };
  } catch {
    throw new Error('Vault could not be unlocked. Check the master passphrase or restore a valid backup.');
  }
}

function ensurePasswordEnvironmentIsUnset() {
  if (process.env.CAST_UNSAFE_PASSWORD || process.env.CAST_UNSAFE_NEW_PASSWORD) {
    throw new Error('Unset CAST_UNSAFE_PASSWORD and CAST_UNSAFE_NEW_PASSWORD before rotating.');
  }
}

function runCastChangePassword(account) {
  ensurePasswordEnvironmentIsUnset();
  const result = spawnSync('cast', ['wallet', 'change-password', account], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

async function copyToClipboard(value) {
  const child = spawn('xclip', ['-selection', 'clipboard', '-loops', '5'], {
    detached: true,
    stdio: ['pipe', 'ignore', 'ignore'],
  });
  child.unref();
  await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.stdin.once('error', reject);
    child.stdin.once('finish', resolve);
    child.stdin.end(value);
  });
  process.stdout.write('Password copied to the clipboard for up to five pastes. Clear the clipboard after use.\n');
}

async function main() {
  const [action, ...args] = process.argv.slice(2);
  if (!action || action === '--help' || action === '-h') {
    usage();
    return;
  }

  const account = ensureAccountName(args[0]);
  if (action === 'new') {
    if (args.length > 1) throw new Error('new accepts at most one account name.');
    const { data, masterPassword } = await unlockOrCreate();
    const entry = data.accounts[account] || {};
    if (entry.pending) throw new Error('A pending password already exists; rotate or promote it before generating another.');
    entry.pending = randomBytes(32).toString('base64url');
    data.accounts[account] = entry;
    saveVault(data, masterPassword);
    process.stdout.write(`Generated and encrypted a pending password in ${vaultPath}.\n`);
    return;
  }

  if (action === 'copy') {
    if (args.length !== 2 || !['current', 'pending'].includes(args[1])) throw new Error('copy requires an account and current|pending slot.');
    if (!existsSync(vaultPath)) throw new Error('Vault not initialized. Run the new command first.');
    const masterPassword = await promptMaster();
    let data;
    try { data = decryptVault(masterPassword); }
    catch { throw new Error('Vault could not be unlocked. Check the master passphrase or restore a valid backup.'); }
    const password = data.accounts[account]?.[args[1]];
    if (!password) throw new Error(`No ${args[1]} password is stored for ${account}.`);
    await copyToClipboard(password);
    return;
  }

  if (action === 'promote') {
    if (args.length > 1) throw new Error('promote accepts at most one account name.');
    if (!existsSync(vaultPath)) throw new Error('Vault not initialized.');
    const masterPassword = await promptMaster();
    let data;
    try { data = decryptVault(masterPassword); }
    catch { throw new Error('Vault could not be unlocked. Check the master passphrase or restore a valid backup.'); }
    const entry = data.accounts[account];
    if (!entry?.pending) throw new Error(`No pending password is stored for ${account}.`);
    entry.current = entry.pending;
    delete entry.pending;
    saveVault(data, masterPassword);
    process.stdout.write(`Promoted the pending password for ${account}.\n`);
    return;
  }

  if (action === 'rotate') {
    if (args.length > 1) throw new Error('rotate accepts at most one account name.');
    if (!existsSync(vaultPath)) throw new Error('Vault not initialized.');
    const masterPassword = await promptMaster();
    let data;
    try { data = decryptVault(masterPassword); }
    catch { throw new Error('Vault could not be unlocked. Check the master passphrase or restore a valid backup.'); }
    const entry = data.accounts[account];
    if (!entry?.current || !entry?.pending) throw new Error('Rotation requires both current and pending passwords in the vault.');
    runCastChangePassword(account);
    process.stdout.write(`Check the account address with cast wallet address --account ${account}, then promote the pending password.\n`);
    return;
  }

  usage();
  process.exitCode = 2;
}

main().catch((error) => {
  process.stderr.write(`Error: ${error.message}\n`);
  process.exitCode = 1;
});
