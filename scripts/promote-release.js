#!/usr/bin/env node

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2).filter((arg) => arg !== '--');
const requestedType = args.shift() || 'patch';
const dryRun = args.includes('--dry-run');
const releaseTypes = new Set(['patch', 'minor', 'major']);

if (requestedType === '--help' || requestedType === '-h') {
  console.log('Usage: pnpm release:patch|release:minor|release:major [--dry-run]');
  process.exit(0);
}
if (!releaseTypes.has(requestedType) || args.some((arg) => arg !== '--dry-run')) {
  console.error('Usage: pnpm release:patch|release:minor|release:major [--dry-run]');
  process.exit(2);
}

function capture(command, commandArgs, allowFailure = false) {
  const result = spawnSync(command, commandArgs, { cwd: root, encoding: 'utf8' });
  if (result.status !== 0 && !allowFailure) {
    if (result.error) throw result.error;
    const detail = (result.stderr || result.stdout || '').trim();
    throw new Error(command + ' ' + commandArgs.join(' ') + ' failed' + (detail ? ': ' + detail : ''));
  }
  if (result.status !== 0 && result.error) throw result.error;
  return { status: result.status, stdout: (result.stdout || '').trim(), stderr: (result.stderr || '').trim() };
}

function run(command, commandArgs) {
  const result = spawnSync(command, commandArgs, { cwd: root, stdio: 'inherit' });
  if (result.status !== 0 && result.error) throw result.error;
  if (result.status !== 0) throw new Error(command + ' ' + commandArgs.join(' ') + ' failed with exit code ' + result.status);
}

function readVersion() {
  return JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
}

function bumpVersion(version, type) {
  const parts = version.split('.').map(Number);
  if (parts.length !== 3 || !parts.every(Number.isInteger)) {
    throw new Error('Root package version must be numeric semantic versioning, got ' + version);
  }
  if (type === 'major') return (parts[0] + 1) + '.0.0';
  if (type === 'minor') return parts[0] + '.' + (parts[1] + 1) + '.0';
  return parts[0] + '.' + parts[1] + '.' + (parts[2] + 1);
}

function assertReleaseTagAvailable(tag) {
  const local = capture('git', ['tag', '--list', tag]).stdout;
  if (local) throw new Error('Local tag ' + tag + ' already exists; refusing to reuse a release version.');
  const remote = capture('git', ['ls-remote', '--tags', 'origin', 'refs/tags/' + tag, 'refs/tags/' + tag + '^{}']).stdout;
  if (remote) throw new Error('Remote tag ' + tag + ' already exists; refusing to reuse a release version.');
}

function ensureAuthenticatedGh() {
  const result = spawnSync('gh', ['auth', 'status'], { cwd: root, stdio: 'ignore' });
  if (result.status !== 0) {
    throw new Error('GitHub CLI must be installed and authenticated before preparing a release PR.');
  }
}

function ensureOnlyReleaseMetadataChanged() {
  const status = capture('git', ['status', '--porcelain']).stdout;
  const changedPaths = status.split('\n').filter(Boolean).map((line) => line.slice(3));
  const allowed = new Set([
    'package.json',
    'apps/web/package.json',
    'apps/docs/package.json',
    'version.json',
    'apps/web/public/version.json',
    'docs/CHANGELOG.md',
    'docs/README.md',
    'pnpm-lock.yaml',
  ]);
  const unexpected = changedPaths.filter((file) => !allowed.has(file));
  if (unexpected.length > 0) {
    throw new Error('Unexpected files changed during release preparation: ' + unexpected.join(', '));
  }
}

function surfacesFor(files) {
  const surfaces = new Set();
  for (const file of files) {
    if (file.startsWith('apps/web/')) surfaces.add('Web application and public assets');
    else if (file.startsWith('apps/docs/')) surfaces.add('Documentation site and translations');
    else if (file.startsWith('packages/manuscript/')) surfaces.add('Versioned manuscript source and PDFs');
    else if (file.startsWith('packages/contracts/')) surfaces.add('Smart contracts, deployment records, and contract docs');
    else if (file.startsWith('packages/lukas-sdk/')) surfaces.add('LUKAS SDK');
    else if (file.startsWith('docs/')) surfaces.add('Repository documentation and release notes');
    else if (file.startsWith('.github/')) surfaces.add('GitHub Actions and CI/CD');
    else if (file.startsWith('scripts/')) surfaces.add('Release and repository scripts');
    else if (file.startsWith('.kiro/')) surfaces.add('Project specifications');
    else surfaces.add('Repository metadata');
  }
  return Array.from(surfaces);
}

function releaseNotes(version) {
  const changelog = fs.readFileSync(path.join(root, 'docs/CHANGELOG.md'), 'utf8');
  const escaped = version.replaceAll('.', '\\.');
  const header = new RegExp('^##\\s+\\[?v?' + escaped + '(?:\\]|\\s|\\(|$)');
  const lines = changelog.split('\n');
  const start = lines.findIndex((line) => line.startsWith('## ') && header.test(line));
  if (start < 0) return 'See docs/CHANGELOG.md for the generated release notes.';
  let end = lines.findIndex((line, index) => index > start && line.startsWith('## '));
  if (end < 0) end = lines.length;
  return lines.slice(start + 1, end).join('\n').trim() || 'No categorized changes were generated.';
}

function buildPullRequestBody(version, files, commits) {
  const surfaces = surfacesFor(files);
  const commitList = commits.length
    ? commits.slice(0, 15).map((subject) => '- ' + subject).join('\n')
    : '- Release metadata and changelog updates';
  const surfaceList = surfaces.length ? surfaces.map((surface) => '- ' + surface).join('\n') : '- Release metadata';
  return [
    '## Release promotion',
    '',
    'Prepare the reviewed web and documentation release **v' + version + '**.',
    '',
    '## Included changes',
    '',
    commitList,
    '',
    '## Affected surfaces',
    '',
    surfaceList,
    '',
    '## Release notes',
    '',
    releaseNotes(version),
    '',
    '## Validation',
    '',
    '- Repository security scan runs before version files are changed.',
    '- pnpm version:check confirms app versions and public metadata are synchronized.',
    '- GitHub Actions builds the SDK, web app, and docs site for this PR.',
    '',
    '## Deployment and tag',
    '',
    '- Merging this PR into main starts the GitHub Pages deployment.',
    '- After merge, run pnpm release:tag from the updated main checkout to create and push the matching annotated tag.',
    '- The tag records the release; the Pages workflow deploys from the main push because tag deployments are rejected by the Pages environment rules.',
    '',
  ].join('\n');
}

function publishPullRequest(version) {
  const branch = capture('git', ['branch', '--show-current']).stdout;
  const files = capture('git', ['diff', '--name-only', 'origin/main...HEAD']).stdout.split('\n').filter(Boolean);
  const commits = capture('git', ['log', '--format=%s', 'origin/main..HEAD']).stdout.split('\n').filter(Boolean);
  const title = 'chore(release): v' + version;
  const body = buildPullRequestBody(version, files, commits);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lukas-release-pr-'));
  const bodyPath = path.join(tempDir, 'body.md');

  try {
    fs.writeFileSync(bodyPath, body, 'utf8');
    const existing = capture('gh', ['pr', 'view', '--json', 'number,url,state,baseRefName'], true);
    if (existing.status === 0) {
      const pullRequest = JSON.parse(existing.stdout);
      if (pullRequest.state !== 'OPEN') throw new Error('The current branch already has a non-open pull request; open a new release branch.');
      if (pullRequest.baseRefName !== 'main') throw new Error('The current branch pull request must target main before it can be used for a release.');
      run('gh', ['pr', 'edit', String(pullRequest.number), '--title', title, '--body-file', bodyPath]);
    } else {
      run('gh', ['pr', 'create', '--base', 'main', '--head', branch, '--title', title, '--body-file', bodyPath]);
    }

    const created = JSON.parse(capture('gh', ['pr', 'view', '--json', 'number,url,state,baseRefName']).stdout);
    if (created.state !== 'OPEN' || created.baseRefName !== 'main' || !created.url) {
      throw new Error('The release flow did not produce an open pull request targeting main.');
    }
    console.log('Release PR: ' + created.url);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

try {
  if (dryRun) {
    const version = readVersion();
    const target = bumpVersion(version, requestedType);
    console.log('Dry run: would prepare v' + target + ' from branch ' + capture('git', ['branch', '--show-current']).stdout + '.');
    console.log('The command requires a clean feature branch, an authenticated GitHub CLI, and an open PR to main.');
    process.exit(0);
  }

  const branch = capture('git', ['branch', '--show-current']).stdout;
  if (!branch || branch === 'main' || branch === 'master') {
    throw new Error('Release promotion must run on a feature branch so the release is reviewed through a PR.');
  }
  if (capture('git', ['status', '--porcelain']).stdout) {
    throw new Error('Commit all product changes and start from a clean worktree before preparing a release PR.');
  }
  ensureAuthenticatedGh();

  run('git', ['fetch', '--quiet', 'origin', 'main']);
  const ancestry = spawnSync('git', ['merge-base', '--is-ancestor', 'origin/main', 'HEAD'], { cwd: root });
  if (ancestry.status !== 0 && ancestry.error) throw ancestry.error;
  if (ancestry.status !== 0) {
    throw new Error('Rebase or merge the latest origin/main into this branch before preparing the release PR.');
  }

  const currentVersion = readVersion();
  const currentHeadSubject = capture('git', ['log', '-1', '--format=%s']).stdout;
  const alreadyPrepared = currentHeadSubject === 'chore(release): v' + currentVersion;
  const targetVersion = alreadyPrepared ? currentVersion : bumpVersion(currentVersion, requestedType);

  assertReleaseTagAvailable('v' + targetVersion);
  run('pnpm', ['version:check']);

  if (!alreadyPrepared) {
    run(process.execPath, [path.join(root, 'scripts/version.js'), requestedType]);
    if (readVersion() !== targetVersion) throw new Error('Version preparation produced an unexpected version.');
    run('pnpm', ['version:check']);
    ensureOnlyReleaseMetadataChanged();
    run('git', ['add', '--', 'package.json', 'apps/web/package.json', 'apps/docs/package.json', 'version.json', 'apps/web/public/version.json', 'docs/CHANGELOG.md', 'docs/README.md', 'pnpm-lock.yaml']);
    if (capture('git', ['diff', '--cached', '--quiet'], true).status === 0) {
      throw new Error('Version preparation produced no staged release metadata changes.');
    }
    run('git', ['commit', '-m', 'chore(release): v' + targetVersion]);
  }

  run('git', ['fetch', '--quiet', 'origin', 'main']);
  const upToDate = spawnSync('git', ['merge-base', '--is-ancestor', 'origin/main', 'HEAD'], { cwd: root });
  if (upToDate.status !== 0 && upToDate.error) throw upToDate.error;
  if (upToDate.status !== 0) {
    throw new Error('origin/main advanced during release preparation; rebase this branch and rerun the release command.');
  }

  run('git', ['push', '--set-upstream', 'origin', branch]);
  publishPullRequest(targetVersion);
} catch (error) {
  console.error('Release promotion failed: ' + error.message);
  process.exitCode = 1;
}

