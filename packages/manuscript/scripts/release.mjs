import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { collectCurrentState, packageDir, repoDir } from './current-state.mjs';
import { writeManuscriptCatalog } from './catalog.mjs';

const { currentState } = collectCurrentState();
const build = spawnSync(process.execPath, [path.join(packageDir, 'scripts/build.mjs')], { encoding: 'utf8' });
process.stdout.write(build.stdout ?? '');
if (build.status !== 0) {
  process.stderr.write(build.stderr ?? '');
  throw new Error('Manuscript build failed; release not created.');
}

const version = currentState.manuscriptVersion;
const releaseDir = path.join(packageDir, 'releases', `v${version}`);
if (fs.existsSync(releaseDir)) throw new Error(`Release ${version} already exists; create a new manuscript version instead of overwriting it.`);
fs.mkdirSync(releaseDir, { recursive: true });

const files = [
  ['source/paper.tex', 'paper.tex'],
  ['source/protocol-state.json', 'protocol-state.json'],
  ['build/generated-state.tex', 'generated-state.tex'],
  ['build/current-state.json', 'current-state.json'],
  [`build/whitepaper-lukas-v${version}.pdf`, `whitepaper-lukas-v${version}.pdf`],
  ['docs/ARCHITECTURE_REVIEW.md', 'ARCHITECTURE_REVIEW.md'],
];
for (const [from, to] of files) fs.copyFileSync(path.join(packageDir, from), path.join(releaseDir, to));

const sha256 = (filePath) => crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
const repositorySources = [
  'packages/contracts/src/oracles/LatAmBasketIndex.sol',
  'packages/contracts/src/LukasToken.sol',
  'packages/contracts/src/LukasHook.sol',
  'packages/contracts/src/LukasRebalanceExecutor.sol',
  'packages/contracts/src/StabilizerVault.sol',
  'packages/contracts/deployments.json',
  'packages/contracts/deployments/sepolia-peso-pools.json',
  'packages/contracts/test/LukasFullCycleE2E.t.sol',
  'packages/contracts/test/LukasHookUpgradeable.t.sol',
];
const manifest = {
  version,
  asOf: currentState.asOf,
  builtAt: new Date().toISOString(),
  documentStatus: currentState.documentStatus,
  repositoryVersion: currentState.rootSoftwareVersion,
  contractsPackageVersion: currentState.contractsPackageVersion,
  sourceFiles: Object.fromEntries(files.map(([, name]) => [name, sha256(path.join(releaseDir, name))])),
  repositorySources: Object.fromEntries(repositorySources.map((relativePath) => [relativePath, sha256(path.join(repoDir, relativePath))])),
  deploymentEvidence: 'Repository deployment records only; no live-chain query was performed by the manuscript generator.',
};
fs.writeFileSync(path.join(releaseDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
const snapshotText = `# Repository source snapshot for v${version}\n\nThese hashes identify the repository inputs used to describe contract behavior, test evidence, and Sepolia records. They are provenance references only; the release does not copy contract source code or perform a live-chain query.\n\n| Repository path | SHA-256 |\n| --- | --- |\n${repositorySources.map((relativePath) => `| \`${relativePath}\` | \`${manifest.repositorySources[relativePath]}\` |`).join('\n')}\n`;
fs.writeFileSync(path.join(releaseDir, 'SOURCE_SNAPSHOT.md'), snapshotText);
const checksums = [...files.map(([, name]) => name), 'manifest.json', 'SOURCE_SNAPSHOT.md']
  .map((name) => `${sha256(path.join(releaseDir, name))}  ${name}`).join('\n');
fs.writeFileSync(path.join(releaseDir, 'SHA256SUMS'), `${checksums}\n`);
fs.writeFileSync(path.join(releaseDir, 'REPRODUCE.md'), `# Reproducing v${version}\n\nThis release includes the authored TeX file, the exact generated state macros, structured state, architecture review, PDF, and SHA-256 checksums. With a compatible LaTeX installation, run twice from this directory:\n\n\`\`\`sh\npdflatex -halt-on-error -interaction=nonstopmode paper.tex\npdflatex -halt-on-error -interaction=nonstopmode paper.tex\n\`\`\`\n\nThe source file imports only the included generated-state.tex. Verify the inputs using sha256sum -c SHA256SUMS.\n`);

const pdfSource = path.join(releaseDir, `whitepaper-lukas-v${version}.pdf`);
const publications = [
  path.join(repoDir, 'apps/web/public/docs', `whitepaper-lukas-v${version}.pdf`),
  path.join(repoDir, 'apps/docs/static/docs', `whitepaper-lukas-v${version}.pdf`),
];
for (const target of publications) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  if (fs.existsSync(target) && sha256(target) !== sha256(pdfSource)) {
    throw new Error(`Refusing to overwrite a different published PDF at ${path.relative(repoDir, target)}.`);
  }
  if (!fs.existsSync(target)) fs.copyFileSync(pdfSource, target);
}
writeManuscriptCatalog();
console.log(`Created immutable release ${path.relative(packageDir, releaseDir)}`);
