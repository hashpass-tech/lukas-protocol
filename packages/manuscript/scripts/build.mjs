import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { collectCurrentState, packageDir, renderGeneratedState } from './current-state.mjs';

const { currentState } = collectCurrentState();
const buildDir = path.join(packageDir, 'build');
fs.rmSync(buildDir, { recursive: true, force: true });
fs.mkdirSync(buildDir, { recursive: true });
fs.copyFileSync(path.join(packageDir, 'source/paper.tex'), path.join(buildDir, 'paper.tex'));
fs.writeFileSync(path.join(buildDir, 'generated-state.tex'), renderGeneratedState(currentState));
fs.writeFileSync(path.join(buildDir, 'current-state.json'), `${JSON.stringify(currentState, null, 2)}\n`);

for (let pass = 0; pass < 2; pass += 1) {
  const result = spawnSync('pdflatex', ['-halt-on-error', '-interaction=nonstopmode', 'paper.tex'], {
    cwd: buildDir,
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    process.stderr.write(result.stdout ?? '');
    process.stderr.write(result.stderr ?? '');
    throw new Error(`pdflatex failed on pass ${pass + 1}.`);
  }
}

const pdfName = `whitepaper-lukas-v${currentState.manuscriptVersion}.pdf`;
const pdfPath = path.join(buildDir, 'paper.pdf');
if (!fs.existsSync(pdfPath)) throw new Error('pdflatex completed without producing paper.pdf.');
fs.renameSync(pdfPath, path.join(buildDir, pdfName));
console.log(`Built ${path.relative(packageDir, path.join(buildDir, pdfName))}`);
