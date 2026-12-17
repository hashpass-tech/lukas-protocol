# Maintaining the docs site

## Start a local language server

Docusaurus serves one locale per development server. The workspace scripts all use port `3001`; run one docs locale at a time:

| Locale | Command | Local URL |
| --- | --- | --- |
| English | `pnpm dev:docs` | `http://localhost:3001/documentation/` |
| Spanish | `pnpm dev:docs:es` | `http://localhost:3001/documentation/es/` |
| Brazilian Portuguese | `pnpm dev:docs:pt` | `http://localhost:3001/documentation/pt/` |

The locale root redirects to that locale's introduction page. Stop the current docs server before starting a different locale on port `3001`. `pnpm dev:all` starts the English docs site alongside the web app.

The Spanish and Portuguese startup commands clear Docusaurus-generated state before compiling that locale, so translated document routes and metadata are rebuilt. Stop any existing server on port `3001` and use `pnpm dev:docs:es` for Spanish or `pnpm dev:docs:pt` for Portuguese. The default `pnpm dev:docs` command serves English only. Restart the locale-specific server after changing translations or when an old page bundle shows a route or metadata error.

If port `3001` is already in use, override it for the new server, for example `PORT=3901 pnpm dev:docs:pt`.

## Add and update translations

English Markdown lives in `apps/docs/docs/`. Keep each translated page at the matching path under `apps/docs/i18n/es/docusaurus-plugin-content-docs/current/` or `apps/docs/i18n/pt/docusaurus-plugin-content-docs/current/`. Preserve code, addresses, commands, and link targets while translating headings, prose, and user-facing labels.

Legal terms and privacy pages have a single source under `packages/legal-content/`; `pnpm dev:docs:*` and the docs build synchronize those translated files automatically.

For Docusaurus UI strings, generate missing keys with:

```bash
pnpm --filter docs exec docusaurus write-translations --locale es
pnpm --filter docs exec docusaurus write-translations --locale pt
```

Then translate the generated JSON messages under `apps/docs/i18n/<locale>/`. Do not leave generated English messages in localized files.

## Verify coverage and build

Run the translation coverage check and build all configured locales before publishing:

```bash
pnpm docs:translations:check
pnpm --filter docs build
```
