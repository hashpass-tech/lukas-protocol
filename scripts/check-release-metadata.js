#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const rootVersion = readJson('package.json').version;
const config = readJson('versioning.config.json');
const mismatches = [];

for (const packagePath of config.packages || []) {
  const packageJsonPath = path.join(packagePath, 'package.json');
  const packageVersion = readJson(packageJsonPath).version;
  if (packageVersion !== rootVersion) {
    mismatches.push(`${packageJsonPath}: ${packageVersion} (expected ${rootVersion})`);
  }
}

for (const metadataPath of ['version.json', 'apps/web/public/version.json']) {
  const metadataVersion = readJson(metadataPath).version;
  if (metadataVersion !== rootVersion) {
    mismatches.push(`${metadataPath}: ${metadataVersion} (expected ${rootVersion})`);
  }
}

const repositoryReadme = fs.readFileSync(path.join(root, 'docs', 'README.md'), 'utf8');
const latestChanges = repositoryReadme.match(/^## 📋 Latest Changes \(v([^)]*)\)/m);
if (!latestChanges || latestChanges[1] !== rootVersion) {
  mismatches.push(`docs/README.md latest release: ${latestChanges?.[1] || 'missing'} (expected ${rootVersion})`);
}

if (mismatches.length > 0) {
  console.error(`Release versions are out of sync with root package.json (${rootVersion}):`);
  for (const mismatch of mismatches) console.error(`- ${mismatch}`);
  process.exit(1);
}

console.log(`Release versions are synchronized at v${rootVersion}.`);

function readJson(relativePath) {
  const filePath = path.join(root, relativePath);
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}
