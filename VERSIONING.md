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

Before creating a branch, the release wrapper runs the repository-wide private-key scan. The versioning release-PR command requires a clean working tree, generates the changelog, updates global package versions, and opens a PR against `main`. Its initial staged-file scan is empty on a clean tree; Husky scans the staged release commit before it is created. The wrapper then sets a versioned PR title and a body with the release summary, affected surfaces, and changelog notes. GitHub CLI (`gh`) must be installed and authenticated. Use `--dry-run` to preview, or `--base <branch>` to choose another target.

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
