# LUKAS manuscript package

This package owns the versioned LUKAS/LPI manuscript, its research claims, its architecture review, and the process for producing immutable paper releases.

## Authority boundaries

- `source/paper.tex` is the authored paper structure and prose.
- `docs/ARCHITECTURE_REVIEW.md` is the single human-readable source for the provisional architecture decision and open design gates.
- `source/protocol-state.json` holds release metadata and dated test evidence. It carries a machine-readable copy of the hook decision; validation checks that the decision remains consistent with the architecture review and paper source.
- `source/paper.tex` is the authored paper structure and prose. The paper must follow the architecture decision record and distinguish facts, tests, registry entries, and live verification.
- Contract behavior comes from `../contracts/src/`; contract deployment records come from `../contracts/deployments.json` and `../contracts/deployments/sepolia-peso-pools.json`. The build checks selected paper facts against those sources and generates `build/generated-state.tex` from them.
- A registry entry is evidence of a project deployment record, not independent proof of current chain state. Live claims require a dated explorer/RPC verification record.
- The root `LICENSE` applies to repository source code. It does not settle ownership of trademarks, patents, branding, or other assets. The manuscript makes no unsupported legal ownership claim.

The manuscript is the canonical research description of LUKAS/LPI. It does not replace executable contracts as the source of contract behavior or deployment records as the source of recorded addresses.

## Foundational paper and revisions

`foundation/v0.1.0-18/` preserves the supplied original PDF as the foundational v0.1.0 edition. The same PDF is published at `/docs/whitepaper-lukas-v0.1.0.pdf` and remains available independently of later manuscripts.

Each immutable `releases/v<VERSION>/` directory is an incremental manuscript upgrade. The download resources modal lists the foundational edition first, then upgrades from newest to oldest, with a direct PDF link for each. `npm run manuscript:catalog` regenerates the web and documentation catalogs and publishes missing PDF mirrors without overwriting different files. Every new manuscript release refreshes the catalog automatically.

## Build and release

Requirements: Node.js and a working `pdflatex` installation with `geometry`, `booktabs`, `tabularx`, and `hyperref`.

From the repository root:

```sh
npm run manuscript:validate
npm run manuscript:build
npm run manuscript:release
```

`build` validates the source snapshot, renders the current state macros, and compiles the PDF twice. `release` creates `releases/v<VERSION>/` with the exact TeX source, generated state, data ledger, PDF, source references, and SHA-256 manifest. It refuses to overwrite an existing version and refreshes the downloadable manuscript catalog.

## Incremental version policy

- Patch: typographic or citation corrections that do not change the research claims, architecture conclusion, or implementation status.
- Minor: new evidence, a material correction, new implementation status, or a revised provisional design conclusion.
- Major: a new index methodology or protocol model that makes prior paper releases materially incompatible.

The manuscript version is independent from the monorepo and contract package versions. Update the package version, changelog, date, state ledger, and paper together. Run validation and compile before making an immutable release. Never edit an existing release directory; issue a new version instead.

Every technical claim in a new revision must be labeled or written so readers can tell whether it is (1) implemented in source, (2) covered by a local test, (3) recorded as deployed, or (4) live-verified. Do not describe synthetic test markets as FX sources, a reference value as a guaranteed peg, a keeper action as automatic, or an owner-controlled mechanism as decentralized governance.
