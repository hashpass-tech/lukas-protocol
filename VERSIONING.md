# Versioning and Release Workflow

The repository keeps separate versions for the web/docs product and the published SDK.

## Global web and docs release

`package.json` is the global version source used by `@edcalderon/versioning`. A global patch, minor, or major release opens a reviewable PR from a dedicated `release/*` branch. It does not commit to `main` or create a tag before review.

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
```

Before creating a branch, the release command runs the repository-wide private-key scan. The versioning release-PR command then checks that the working tree is clean, runs its own secret check, generates the changelog, updates the global package versions, and opens a PR against `main`. GitHub CLI (`gh`) must be installed and authenticated. A dry run is available with `--dry-run`, and another target branch can be selected with `--base <branch>`.

The release PR synchronizes these files:

- `package.json`
- `apps/web/package.json`
- `apps/docs/package.json`
- `version.json`
- `apps/web/public/version.json`
- `CHANGELOG.md`

The root and public `version.json` files receive the new semantic version, release date, timestamp, and incremented build number. The `packages/lukas-sdk` version remains independent.

After a release PR is reviewed and merged, create and push its matching `vX.Y.Z` tag to trigger the existing deployment workflow. The release PR flow intentionally does not tag or deploy before merge.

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

SDK releases do not change the global web/docs version. See `packages/lukas-sdk/scripts/release.js` for its validation, build, tagging, and publish steps.
