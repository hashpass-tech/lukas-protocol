const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const sourceRoot = path.join(root, 'apps', 'docs', 'docs');
const locales = ['es', 'pt'];

function markdownFiles(directory) {
  return fs.readdirSync(directory, {withFileTypes: true}).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return markdownFiles(fullPath);
    return /\.mdx?$/.test(entry.name) ? [fullPath] : [];
  });
}

function codeBlocks(content) {
  // Blank lines vary between translated Markdown editors and do not alter the
  // code examples; preserve all nonblank lines and fence metadata for comparison.
  return Array.from(content.matchAll(/```[\s\S]*?```/g), (match) =>
    match[0].replace(/\r\n/g, '\n').replace(/\n(?:[ \t]*\n)+/g, '\n'),
  );
}

function linkTargets(content) {
  return Array.from(content.matchAll(/\]\(([^)]*)\)/g), (match) => match[1]).sort();
}

function headingCount(content) {
  return Array.from(content.matchAll(/^#{1,6}\s/gm)).length;
}

const sourceFiles = markdownFiles(sourceRoot);
let hasMissingTranslations = false;

for (const locale of locales) {
  const translatedRoot = path.join(
    root,
    'apps',
    'docs',
    'i18n',
    locale,
    'docusaurus-plugin-content-docs',
    'current',
  );
  const missing = sourceFiles
    .map((sourceFile) => path.relative(sourceRoot, sourceFile))
    .filter((relativePath) => !fs.existsSync(path.join(translatedRoot, relativePath)));

  const structureIssues = sourceFiles.flatMap((sourceFile) => {
    const relativePath = path.relative(sourceRoot, sourceFile);
    const translatedFile = path.join(translatedRoot, relativePath);
    if (!fs.existsSync(translatedFile)) return [];
    const source = fs.readFileSync(sourceFile, 'utf8');
    const translated = fs.readFileSync(translatedFile, 'utf8');
    const issues = [];
    if (JSON.stringify(codeBlocks(source)) !== JSON.stringify(codeBlocks(translated))) {
      issues.push(`${relativePath}: fenced code blocks differ from the English source`);
    }
    if (JSON.stringify(linkTargets(source)) !== JSON.stringify(linkTargets(translated))) {
      issues.push(`${relativePath}: Markdown link targets differ from the English source`);
    }
    if (headingCount(source) !== headingCount(translated)) {
      issues.push(`${relativePath}: heading count differs from the English source`);
    }
    return issues;
  });

  if (missing.length > 0 || structureIssues.length > 0) {
    hasMissingTranslations = true;
    if (missing.length > 0) {
      process.stderr.write(`${locale}: missing ${missing.length} translated document(s):\n`);
      for (const file of missing) process.stderr.write(`  - ${file}\n`);
    }
    for (const issue of structureIssues) process.stderr.write(`${locale}: ${issue}\n`);
  } else {
    process.stdout.write(`${locale}: ${sourceFiles.length} translated documents; code blocks, link targets, and heading structure match.\n`);
  }
}

if (hasMissingTranslations) process.exitCode = 1;
