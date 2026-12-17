#!/usr/bin/env node
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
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

  if (!extraArgs.includes('--dry-run')) {
    const nextVersion = readRootVersion();
    if (nextVersion !== previousVersion) {
      try {
        updateReleasePr(previousVersion, nextVersion);
      } catch (error) {
        console.warn(`Release v${nextVersion} is prepared locally; release PR metadata was not updated: ${error.message}`);
      }
    }
  }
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

function updateReleasePr(previousVersion, nextVersion) {
  const pr = JSON.parse(execFileSync('gh', ['pr', 'view', '--json', 'number'], { encoding: 'utf8' }));
  if (!Number.isInteger(pr.number)) throw new Error('Could not resolve the release PR number from the current branch.');

  const title = `🔖(release): v${nextVersion}`;
  const body = buildReleasePrBody(previousVersion, nextVersion);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lukas-release-pr-'));
  const bodyPath = path.join(tempDir, 'body.md');

  try {
    fs.writeFileSync(bodyPath, body, 'utf8');
    execFileSync('gh', ['pr', 'edit', String(pr.number), '--title', title, '--body-file', bodyPath], { stdio: 'inherit' });
    console.log(`✅ Updated release PR #${pr.number} with v${nextVersion} title and release summary.`);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

function buildReleasePrBody(previousVersion, nextVersion) {
  const releaseNotes = extractReleaseNotes(nextVersion);
  return `## Summary
Prepare the global Lukas Protocol release **v${previousVersion} → v${nextVersion}** for the web app and documentation site. This PR synchronizes their package versions, updates public release metadata, and records the generated release notes.

## Affected surfaces
- **Web app (apps/web):** package version and public version metadata.
- **Documentation site (apps/docs):** package version.
- **Release metadata:** root package.json, version.json, and the web public version file.
- **Release history:** docs/CHANGELOG.md.

## Release notes
${releaseNotes}

## Deployment
After this PR is reviewed and merged, push the matching v${nextVersion} tag to trigger the existing deployment workflow.
`;
}

function extractReleaseNotes(version) {
  const changelogPath = path.join(process.cwd(), 'docs', 'CHANGELOG.md');
  const lines = fs.readFileSync(changelogPath, 'utf8').split('\n');
  const escapedVersion = version.replaceAll('.', '\\.');
  const header = new RegExp(`^##\\s+\\[?v?${escapedVersion}(?:\\]|\\s|\\(|$)`);
  const start = lines.findIndex(line => line.startsWith('## ') && header.test(line));
  if (start === -1) return '_(No generated section found; see [CHANGELOG.md](docs/CHANGELOG.md).)_';

  let end = lines.findIndex((line, index) => index > start && line.startsWith('## '));
  if (end === -1) end = lines.length;
  return lines.slice(start + 1, end).join('\n').trim() || '_(No categorized changes were generated.)_';
}
