const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const root = process.cwd();
const versionFilePaths = [
  path.join(root, 'version.json'),
  path.join(root, 'apps/web/public/version.json'),
];

function syncReleaseMetadata() {
  try {
    const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    const version = packageJson.version;
    if (!/^\d+\.\d+\.\d+$/.test(version)) {
      throw new Error(`Expected a semantic root version, got ${version}`);
    }

    const now = new Date();
    const timestamp = now.toISOString();
    const releaseDate = timestamp.slice(0, 10);
    const existing = JSON.parse(fs.readFileSync(versionFilePaths[0], 'utf8'));
    const metadata = {
      version,
      releaseDate,
      buildMetadata: {
        lastUpdated: timestamp,
        buildNumber: (Number(existing.buildMetadata?.buildNumber) || 0) + 1,
      },
    };

    for (const filePath of versionFilePaths) {
      fs.writeFileSync(filePath, `${JSON.stringify(metadata, null, 2)}\n`);
    }

    syncRepositoryReadme();
  } catch (error) {
    console.error('❌ Failed to synchronize release metadata:', error.message);
    process.exit(1);
  }
}

function syncRepositoryReadme() {
  const cliPath = require.resolve('@edcalderon/versioning/dist/cli.js', {paths: [root]});
  const result = spawnSync(process.execPath, [
    cliPath,
    'update-readme',
    '--readme', 'docs/README.md',
    '--changelog', 'docs/CHANGELOG.md',
    '--pkg', 'package.json',
  ], {cwd: root, stdio: 'inherit'});

  if (result.status === null || result.status === undefined) throw result.error || new Error('README synchronization did not start');
  if (result.status !== 0) throw new Error(`README synchronization exited with status ${result.status}`);
}

module.exports = {
  name: 'lukas-release-metadata',
  description: 'Synchronizes global web release metadata files',
  version: '1.0.0',
  register() {},
  syncReleaseMetadata,
  hooks: {
    postChangelog: syncReleaseMetadata,
  },
};
