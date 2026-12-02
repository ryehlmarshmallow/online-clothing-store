# System Analysis and Design Report

Design-first LaTeX source and PlantUML diagrams for the pre-implementation System Analysis and Design specification of the Online Clothing Store System.

## Report Editorial Contract (Design-First Framing)

The report is a **pre-implementation System Analysis and Design specification**, not an as-built reflection of the generated codebase. Every chapter and appendix is written as though the system is about to be built from this blueprint.

- Codebase files may be consulted silently to keep names and contracts consistent, but the report never cites them as evidence that the system already exists. Avoid as-built phrasing such as "implemented in", "actually built", "verified against the source tree/schema", "running application", "captured with Playwright" and "seeded data".
- Never include source-file counts, count dates, test-run pass totals, `*Test` filenames, demo/capture-script mechanics, or implementation-bug anecdotes. Use design-level descriptions instead.
- Naming the designed `SdCppAiTryOnAdapter` / `sd-cpp` optional local-inference adapter is permitted and should match Figures 37 and 40. The exclusion applies only to `demo-media`, `SOURCES.txt` and report-capture/seeding mechanics, not to the designed adapter name.
- Section 4.4 visuals are high-fidelity UI designs and interactive prototypes for 390 px (mobile) and 1440 px (desktop); captions must never describe them as screenshots of a running system.
- Section 5.2 is a planned **Verification and Test Plan**: design property, planned test scenario and acceptance criteria. It is not a record of executed tests.
- `notes/` and `scripts/` are internal working material, and `figures/` holds the rendered design assets. None of them may be cited as evidence that a system already exists.

Scope: this contract applies to every `.tex` chapter and appendix, and to any report-facing `.md` guide.

## Layout

```text
report/
├── main.tex                  # preamble, title page, chapter includes
├── chapters/                 # one file per chapter, plus references and the appendix
├── figures/                  # rendered assets used by LaTeX
│   ├── usecase/  activity/   # Chapter 3 models
│   ├── sequence/             # Chapter 3 interaction diagrams
│   ├── design/               # architecture, package, class, ERD and screen-flow diagrams
│   ├── ui/                   # high-fidelity UI designs and interactive prototypes
│   └── logo.jpg
├── plantuml/                 # diagram sources
│   ├── usecase/  activity/  sequence/  design/
│   └── render.sh             # re-renders every diagram at 200 dpi
├── scripts/                  # internal Playwright design-render harness (build utility, not report evidence)
│   ├── capture-screenshots.mjs
│   ├── package.json / package-lock.json
│   └── README.md
└── notes/                    # internal code and diagram inventories (working material, not report evidence)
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

## Refresh the UI design assets

The images under `figures/ui/` are design renders maintained by the internal harness. The report presents them as high-fidelity UI designs and interactive prototypes, never as evidence that an application is running:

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

See `report/scripts/README.md` for the exact render matrix, the demo accounts and the fixture steps each render performs. The harness is a build utility; its mechanics and its output must not be cited in report prose or captions.
