#!/usr/bin/env node

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dryRun = process.argv.slice(2).includes('--dry-run');

function capture(command, args, allowFailure = false) {
  const result = spawnSync(command, args, { cwd: root, encoding: 'utf8' });
  if (result.status !== 0 && !allowFailure) {
    if (result.error) throw result.error;
    const detail = (result.stderr || result.stdout || '').trim();
    throw new Error(command + ' ' + args.join(' ') + ' failed' + (detail ? ': ' + detail : ''));
  }
  if (result.status !== 0 && result.error) throw result.error;
  return { status: result.status, stdout: (result.stdout || '').trim() };
}

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (result.status !== 0 && result.error) throw result.error;
  if (result.status !== 0) throw new Error(command + ' ' + args.join(' ') + ' failed with exit code ' + result.status);
}

function packageVersionAt(revision) {
  const packageJson = capture('git', ['show', revision + ':package.json']).stdout;
  return JSON.parse(packageJson).version;
}

function findVersionTransitionCommit(version, ref) {
  const commits = capture('git', ['log', '--first-parent', '--format=%H', ref, '--', 'package.json']).stdout
    .split('\n')
    .filter(Boolean);

  for (const commit of commits) {
    if (packageVersionAt(commit) !== version) continue;

    const parent = capture('git', ['rev-parse', '--verify', commit + '^1'], true);
    if (parent.status !== 0) return commit;
    if (packageVersionAt(parent.stdout) !== version) return commit;
  }

  return null;
}

try {
  if (capture('git', ['status', '--porcelain']).stdout) {
    throw new Error('Use release:tag from a clean worktree after the release PR is merged.');
  }

  run('git', ['fetch', '--quiet', 'origin', 'main']);
  const head = capture('git', ['rev-parse', 'HEAD']).stdout;
  const mainHead = capture('git', ['rev-parse', 'refs/remotes/origin/main']).stdout;
  if (head !== mainHead) {
    throw new Error('Check out the latest origin/main after merging the release PR before pushing its tag.');
  }

  run('pnpm', ['version:check']);
  const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Root package version is not a stable semantic version.');
  const tag = 'v' + version;

  const releaseCommit = findVersionTransitionCommit(version, 'origin/main');
  if (!releaseCommit) throw new Error('Could not find the version-change commit on origin/main.');

  const localTagResult = capture('git', ['rev-parse', '--verify', '--quiet', 'refs/tags/' + tag + '^{commit}'], true);
  const localTagCommit = localTagResult.status === 0 ? localTagResult.stdout : null;
  const remoteResult = capture('git', ['ls-remote', '--tags', 'origin', 'refs/tags/' + tag, 'refs/tags/' + tag + '^{}']);
  const remoteRefs = new Map(
    remoteResult.stdout.split('\n').filter(Boolean).map((line) => {
      const parts = line.split(/\s+/);
      return [parts[1], parts[0]];
    }),
  );
  const remoteTagSha = remoteRefs.get('refs/tags/' + tag);
  const remotePeeledSha = remoteRefs.get('refs/tags/' + tag + '^{}');
  const remoteTagCommit = remotePeeledSha || remoteTagSha;

  if (localTagCommit && localTagCommit !== releaseCommit) {
    throw new Error('Local tag ' + tag + ' points to a different commit; refusing to move it.');
  }
  if (remoteTagCommit && remoteTagCommit !== releaseCommit) {
    throw new Error('Remote tag ' + tag + ' points to a different commit; refusing to overwrite it.');
  }
  if (remoteTagCommit === releaseCommit) {
    console.log(tag + ' is already pushed at the correct mainline release commit.');
    process.exit(0);
  }

  if (dryRun) {
    console.log('Dry run: would create and push ' + tag + ' at ' + releaseCommit + '.');
    process.exit(0);
  }

  if (!localTagCommit) run('git', ['tag', '-a', tag, releaseCommit, '-m', 'Release ' + tag]);
  run('git', ['push', 'origin', 'refs/tags/' + tag]);
  console.log('Pushed ' + tag + ' at ' + releaseCommit + '. The Pages deployment was started by the release PR merge to main.');
} catch (error) {
  console.error('Release tag failed: ' + error.message);
  process.exitCode = 1;
}

