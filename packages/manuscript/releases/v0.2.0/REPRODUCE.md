# Reproducing v0.2.0

This release includes the authored TeX file, the exact generated state macros, structured state, architecture review, PDF, and SHA-256 checksums. With a compatible LaTeX installation, run twice from this directory:

```sh
pdflatex -halt-on-error -interaction=nonstopmode paper.tex
pdflatex -halt-on-error -interaction=nonstopmode paper.tex
```

The source file imports only the included generated-state.tex. Verify the inputs using sha256sum -c SHA256SUMS.
