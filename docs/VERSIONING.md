# Versioning and Release Workflow

The repository keeps separate versions for the web/docs product and the published SDK.

## Global web and docs release

The root `package.json` is the single version source for the web app and docs site. `@edcalderon/versioning` uses the configured `apps/web` and `apps/docs` packages to synchronize their versions from the root.

```bash
pnpm release:patch
pnpm release:minor
pnpm release:major
```

The legacy aliases remain available:

```bash
pnpm version:patch
pnpm version:minor
pnpm version:major
pnpm version:current
pnpm version:check
pnpm version:sync
```

`pnpm version:check` runs the versioning package's `validate` command and checks the generated metadata copies and the release summary in `docs/README.md`. The deploy workflow runs this check before building either app.

`pnpm version:sync` runs the versioning package's `sync` command, then refreshes the web metadata and the root documentation release summary. Use it to repair drift from the root version before building.

The release wrapper runs the repository-wide private-key scan, then calls the supported `@edcalderon/versioning` `patch`, `minor`, or `major` command with commits and tags disabled. It updates the configured app package versions, generates the changelog, refreshes metadata and `docs/README.md`, then updates the title and body of an open PR for the current branch. Create the release branch and PR before running it; GitHub CLI (`gh`) must be installed and authenticated. Use `--dry-run` to preview the next version without changing files. The wrapper does not support a target base branch.

The release PR synchronizes these files:

- `package.json`
- `apps/web/package.json`
- `apps/docs/package.json`
- `version.json`
- `apps/web/public/version.json`
- `docs/CHANGELOG.md`
- `docs/README.md` latest release summary

The root and public `version.json` files receive the new semantic version, release date, timestamp, and incremented build number. Docusaurus reads the web/docs version directly from the root `package.json`, and reads the SDK version from `packages/lukas-sdk/package.json`. The SDK version remains independently managed.

After the release PR is reviewed and merged, push its matching `vX.Y.Z` tag to trigger the deployment workflow. The release preparation flow does not tag or deploy before merge.

## Pre-commit private scan

Husky runs both `scripts/security-scan.js` and `versioning check-secrets` against staged files before each commit. `lint-staged` runs between those scanners so the final staged content is checked before the commit proceeds.

## Independent SDK releases

The SDK continues to use its own package version and release workflow:

```bash
cd packages/lukas-sdk
npm run release patch
npm run release minor
npm run release major
```

SDK releases do not change the global web/docs version. See [`packages/lukas-sdk/scripts/release.js`](../packages/lukas-sdk/scripts/release.js) for its validation, build, tagging, and publish steps.
