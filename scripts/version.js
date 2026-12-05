#!/usr/bin/env node
const { spawnSync } = require('node:child_process');

const [requestedType, ...extraArgs] = process.argv.slice(2);
const supportedTypes = new Set(['patch', 'minor', 'major']);
const versionType = requestedType || 'status';

if (versionType !== 'status' && !supportedTypes.has(versionType)) {
  console.error('Usage: node scripts/version.js [patch|minor|major] [--base <branch>] [--dry-run]');
  process.exit(2);
}

if (versionType === 'status') {
  const { version } = require('../package.json');
  console.log(`Global release version: v${version}`);
} else {
  const scan = spawnSync(process.execPath, ['scripts/security-scan.js', '--full'], { stdio: 'inherit' });
  if (scan.status !== 0) process.exit(scan.status || 1);
  runVersioning(['release-pr', versionType, ...extraArgs]);
}

function runVersioning(args) {
  let cliPath;
  try {
    cliPath = require.resolve('@edcalderon/versioning/dist/cli.js');
  } catch (error) {
    console.error('Versioning is not installed. Run `pnpm install` first.');
    process.exit(1);
  }

  const result = spawnSync(process.execPath, [cliPath, ...args], { stdio: 'inherit' });
  if (result.error) {
    console.error(`Failed to start versioning: ${result.error.message}`);
    process.exit(1);
  }
  process.exit(result.status ?? 1);
}
