# System Analysis and Design Report

LaTeX source, PlantUML diagrams and the Playwright capture harness for the Online Clothing Store report.

## Layout

```text
report/
├── main.tex                  # preamble, title page, chapter includes
├── chapters/                 # one file per chapter, plus references and the appendix
├── figures/                  # rendered assets used by LaTeX
│   ├── usecase/  activity/   # Chapter 3 models
│   ├── sequence/             # Chapter 3 interaction diagrams
│   ├── design/               # architecture, package, class, ERD and screen-flow diagrams
│   ├── ui/                   # screenshots of the running application
│   └── logo.jpg
├── plantuml/                 # diagram sources
│   ├── usecase/  activity/  sequence/  design/
│   └── render.sh             # re-renders every diagram at 200 dpi
├── scripts/                  # Playwright capture harness (tracked, reproducible)
│   ├── capture-screenshots.mjs
│   ├── package.json / package-lock.json
│   └── README.md
└── notes/                    # code and diagram inventories used to write the report
```

## Build the PDF

Requires XeLaTeX and `latexmk` (TeX Live). Build into `build/` so the sources stay clean:

```bash
cd report
latexmk -xelatex -outdir=build main.tex     # 3+ passes for TOC and cross-references
```

The compiled file is `report/build/main.pdf`. Use `latexmk -C -outdir=build` to clean.

## Re-render diagrams

```bash
cd report
plantuml -version && plantuml -testdot     # GraphViz is required
./plantuml/render.sh                        # all sources -> figures/<category>/
```

The script renders at 200 dpi; override with `PLANTUML_DPI=300 ./plantuml/render.sh`.
Diagram sources deliberately carry no `title` line: captions come from LaTeX, which
avoids clipped titles and keeps figure numbering in one place.

## Refresh the UI screenshots

The screenshots are produced from the real application, not from mocks:

```bash
# from the repository root
docker compose up -d --build
# wait until http://localhost:3000 and http://localhost:8080/api/v1/products answer
cd report/scripts
npm ci
npm run capture
cd ../..
docker compose down
```

See `report/scripts/README.md` for the exact screenshot matrix, the seeded demo accounts
and the data-creation steps each capture performs.
