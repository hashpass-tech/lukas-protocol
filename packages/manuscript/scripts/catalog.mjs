import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const packageDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoDir = path.resolve(packageDir, '../..');
const githubRepository = 'hashpass-tech/lukas-protocol';
const githubManuscriptHistory = `https://github.com/${githubRepository}/tree/main/packages/manuscript`;

const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, 'utf8'));
const sha256 = (filePath) => crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
const githubBlob = (filePath) => {
  const repositoryPath = path.relative(repoDir, filePath).split(path.sep).join('/');
  return `https://github.com/${githubRepository}/blob/main/${repositoryPath}`;
};

function compareVersionsDescending(left, right) {
  const parseVersion = (version) => {
    const [, major, minor, patch, prerelease = ''] = version.match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/) ?? [];
    if (major === undefined) throw new Error(`Invalid manuscript semantic version: ${version}`);
    return { core: [Number(major), Number(minor), Number(patch)], prerelease };
  };
  const a = parseVersion(left);
  const b = parseVersion(right);
  for (let index = 0; index < 3; index += 1) {
    const difference = b.core[index] - a.core[index];
    if (difference !== 0) return difference;
  }
  if (!a.prerelease && b.prerelease) return -1;
  if (a.prerelease && !b.prerelease) return 1;
  return b.prerelease.localeCompare(a.prerelease, undefined, { numeric: true });
}

function publishPdf(sourcePath, webFile, expectedHash) {
  if (!fs.existsSync(sourcePath)) throw new Error(`Missing manuscript PDF: ${path.relative(repoDir, sourcePath)}`);
  const actualHash = sha256(sourcePath);
  if (actualHash !== expectedHash) throw new Error(`Manuscript PDF hash does not match its release manifest: ${path.relative(repoDir, sourcePath)}`);

  for (const target of [
    path.join(repoDir, 'apps/web/public/docs', webFile),
    path.join(repoDir, 'apps/docs/static/docs', webFile),
  ]) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (fs.existsSync(target)) {
      if (sha256(target) !== actualHash) {
        throw new Error(`Refusing to overwrite a different manuscript PDF at ${path.relative(repoDir, target)}.`);
      }
    } else {
      fs.copyFileSync(sourcePath, target);
    }
  }
}

export function writeManuscriptCatalog() {
  const foundationDir = path.join(packageDir, 'foundation', 'v0.1.0-18');
  const foundation = readJson(path.join(foundationDir, 'manifest.json'));
  const foundationSource = path.join(foundationDir, foundation.file);
  publishPdf(foundationSource, foundation.webFile, foundation.sha256);

  const releasesDir = path.join(packageDir, 'releases');
  const upgrades = fs.readdirSync(releasesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.startsWith('v'))
    .map((entry) => {
      const releaseDir = path.join(releasesDir, entry.name);
      const manifest = readJson(path.join(releaseDir, 'manifest.json'));
      const file = `whitepaper-lukas-v${manifest.version}.pdf`;
      const pdfPath = path.join(releaseDir, file);
      const hash = manifest.sourceFiles?.[file] ?? sha256(pdfPath);
      publishPdf(pdfPath, file, hash);
      return {
        version: manifest.version,
        asOf: manifest.asOf,
        documentStatus: manifest.documentStatus ?? 'Public technical research draft',
        repositoryVersion: manifest.repositoryVersion,
        pdf: `/docs/${file}`,
        githubPdf: githubBlob(pdfPath),
        sha256: hash,
      };
    })
    .sort((left, right) => compareVersionsDescending(left.version, right.version));

  const catalog = {
    foundational: {
      version: foundation.version,
      artifactRevision: foundation.artifactRevision,
      designation: foundation.designation,
      asOf: foundation.asOf,
      pdf: `/docs/${foundation.webFile}`,
      githubPdf: githubBlob(path.join(repoDir, 'apps/web/public/docs', foundation.webFile)),
      sha256: foundation.sha256,
    },
    githubHistory: githubManuscriptHistory,
    upgrades,
  };

  const output = `${JSON.stringify(catalog, null, 2)}\n`;
  const outputs = [
    path.join(repoDir, 'apps/web/src/data/manuscriptCatalog.json'),
    path.join(repoDir, 'apps/docs/static/docs/manuscript-catalog.json'),
  ];
  for (const target of outputs) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, output);
  }
  console.log(`Generated manuscript catalog with ${upgrades.length} upgrade${upgrades.length === 1 ? '' : 's'}.`);
  return catalog;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeManuscriptCatalog();
}
