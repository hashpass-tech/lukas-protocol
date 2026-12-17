# Versioning and Release Workflow

The root `package.json` is the single version source for the web app and documentation site. The SDK keeps its own independent version.

## Prepare a release through a pull request

Commit the product changes on a feature branch that includes the latest `origin/main`, then run one of:

```bash
pnpm release:patch
pnpm release:minor
pnpm release:major
```

The `version:patch`, `version:minor`, and `version:major` aliases use the same required PR flow. They do not provide a version-only bypass.

The release command requires a clean feature branch and authenticated GitHub CLI. It runs the repository private-key scan, synchronizes the root/web/docs versions and release metadata, generates the changelog, validates the synchronized versions, commits only the release metadata, pushes the branch, and creates or updates an open PR targeting `main`. Every release promotion PR is titled `Release vX.Y.Z`. Its standard body identifies the previous and candidate versions, links a GitHub comparison from the previous release tag to the candidate branch, lists included commits, affected product surfaces, every changed file since the previous release, generated release notes, validation results, and deployment/tag steps. If no previous release tag is reachable from `main`, it compares against `main` and states that no prior tag was found. If the PR cannot be opened or updated, the command fails instead of reporting a successful release promotion.

Use `--dry-run` to preview the next version without changing files, creating a commit, pushing a branch, or opening a PR:

```bash
pnpm release:patch -- --dry-run
```

`pnpm version:check` verifies app packages, public version metadata, and the latest release summary in `docs/README.md`. The Pages workflow runs the same check before building either app. `pnpm version:sync` repairs metadata drift from the root package version; it does not create a release PR.

## Merge, deploy, and push the tag

Review and merge the release PR. The merge push to `main` starts the GitHub Pages workflow, which builds the SDK, web app, and docs site and deploys the combined artifact to [lukas.lat](https://lukas.lat/).

After the merge, update a clean local checkout to `origin/main` and run:

```bash
pnpm release:tag
```

This command checks version synchronization, confirms the checkout matches `origin/main`, finds the mainline commit that introduced the root version, and creates and pushes its annotated `vX.Y.Z` tag. It is safe to rerun when the remote tag already points to the correct release commit. It refuses to move or overwrite a tag that points elsewhere.

The tag records the release; it does not start a Pages deployment. The `github-pages` environment rejected prior tag-triggered runs because its tag protection rules do not allow those tags, so the supported deployment trigger remains the reviewed merge to `main`.

The repository's `main` branch currently has no server-side pull-request protection. The release commands require a PR for the release flow, but repository-wide enforcement also requires a GitHub branch protection rule or ruleset that requires pull requests before merging to `main`.

## Release metadata

The generated release PR synchronizes:

- `package.json`
- `apps/web/package.json`
- `apps/docs/package.json`
- `version.json`
- `apps/web/public/version.json`
- `docs/CHANGELOG.md`
- `docs/README.md` latest release summary

The root and public `version.json` files record the semantic version, release date, timestamp, and incremented build number. Docusaurus reads the web/docs version from the root `package.json`; the SDK version remains in `packages/lukas-sdk/package.json`.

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
