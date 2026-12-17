#!/usr/bin/env node
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const [requestedType, ...extraArgs] = process.argv.slice(2);
const supportedTypes = new Set(['patch', 'minor', 'major']);
const versionType = requestedType || 'status';

if (versionType === '--help' || versionType === '-h') {
  console.log('Usage: node scripts/version.js [patch|minor|major] [--dry-run]');
  process.exit(0);
}

if (versionType !== 'status' && !supportedTypes.has(versionType)) {
  console.error('Usage: node scripts/version.js [patch|minor|major] [--dry-run]');
  process.exit(2);
}

if (versionType === 'status') {
  console.log(`Global release version: v${readRootVersion()}`);
} else {
  const unsupportedArgs = extraArgs.filter((arg) => arg !== '--dry-run');
  if (unsupportedArgs.length > 0) {
    console.error(`Unsupported option(s): ${unsupportedArgs.join(', ')}`);
    console.error('Usage: node scripts/version.js [patch|minor|major] [--dry-run]');
    process.exit(2);
  }

  const previousVersion = readRootVersion();
  if (extraArgs.includes('--dry-run')) {
    console.log(`Dry run: would prepare v${bumpVersion(previousVersion, versionType)} from v${previousVersion}.`);
    console.log('No files, branch, tag, or pull request were changed.');
    process.exit(0);
  }

  const scan = spawnSync(process.execPath, ['scripts/security-scan.js', '--full'], { stdio: 'inherit' });
  if (scan.status === null || scan.status === undefined) {
    console.error(`Failed to start the repository security scan: ${scan.error.message}`);
    process.exit(1);
  }
  if (scan.status !== 0) process.exit(scan.status ?? 1);

  const status = runVersioning([versionType, '--no-tag', '--no-commit']);
  if (status !== 0) process.exit(status);
}

function bumpVersion(version, type) {
  const [major, minor, patch] = version.split('.').map(Number);
  if (![major, minor, patch].every(Number.isInteger)) {
    throw new Error(`Root version must be numeric semantic versioning, got ${version}`);
  }
  if (type === 'major') return `${major + 1}.0.0`;
  if (type === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

function readRootVersion() {
  const packagePath = path.join(__dirname, '..', 'package.json');
  return JSON.parse(fs.readFileSync(packagePath, 'utf8')).version;
}

function runVersioning(args) {
  let cliPath;
  try {
    cliPath = require.resolve('@edcalderon/versioning/dist/cli.js');
  } catch {
    console.error('Versioning is not installed. Run `pnpm install` first.');
    return 1;
  }

  const result = spawnSync(process.execPath, [cliPath, ...args], { stdio: 'inherit' });
  if (result.status === null || result.status === undefined) {
    console.error(`Failed to start versioning: ${result.error.message}`);
    return 1;
  }
  return result.status ?? 1;
}
