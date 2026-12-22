# System Analysis and Design Report

Design-first LaTeX source and PlantUML diagrams for the pre-implementation System Analysis and Design specification of the Online Clothing Store System.

## Report Editorial Contract (Design-First Framing)

The report is a **pre-implementation System Analysis and Design specification**, not an as-built reflection of the generated codebase. Every chapter and appendix is written as though the system is about to be built from this blueprint.

- Codebase files may be consulted silently to keep names and contracts consistent, but the report never cites them as evidence that the system already exists. Avoid as-built phrasing such as "implemented in", "actually built", "verified against the source tree/schema", "running application", "captured with Playwright" and "seeded data".
- Never include source-file counts, count dates, test-run pass totals, `*Test` filenames, demo/capture-script mechanics, or implementation-bug anecdotes. Use design-level descriptions instead.
- Naming the designed `SdCppAiTryOnAdapter` / `sd-cpp` optional local-inference adapter is permitted and should match Figures 37 and 40. The exclusion applies only to `demo-media`, `SOURCES.txt` and report-capture/seeding mechanics, not to the designed adapter name.
- Section 4.4 visuals are pre-implementation, low-fidelity wireframes for 390 px (mobile) and 1440 px (desktop), authored in Penpot with a monochrome palette, crossed image placeholders and schematic copy. Captions must describe them as wireframes and never as screenshots or as evidence that a system exists.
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
│   ├── ui/                   # pre-implementation low-fidelity wireframes exported from Penpot
│   └── logo.jpg
├── design/                   # Penpot wireframe source and board manifest
│   ├── wireframes.penpot     # Penpot design source (archived alongside plantuml/)
│   └── README.md
├── plantuml/                 # diagram sources
│   ├── usecase/  activity/  sequence/  design/
│   ├── design/erd_style.iuml # shared crow's-foot style included by the three ERDs
│   └── render.sh             # re-renders every diagram at 200 dpi
├── scripts/                  # superseded internal capture harness (not report evidence)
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

The three entity-relationship diagrams (`erd_core`, `erd_commerce`, `erd_governance`)
share `plantuml/design/erd_style.iuml`: palette, typography, spacing baseline and the
PK/FK legend live there so the three figures cannot drift apart. They also carry
`!pragma layout elk`, which ships with the PlantUML 1.2026.x package used here, so no
extra jar is needed. ELK's orthogonal router is what keeps every crow's foot square to
its table border and every relationship label beside its own line; with GraphViz the
diagrams still render, but the routing and label placement are noticeably worse. The
two package diagrams use ELK for the same reason.

## Refresh the UI wireframe assets

The images under `figures/ui/` are exported from the Penpot wireframe workspace (`New File 1`, whose design source is archived as `report/design/wireframes.penpot` when the baseline is frozen). They are pre-implementation, low-fidelity wireframes with a monochrome palette, crossed image placeholders and schematic data tokens; they are never screenshots of a running system and must not be cited as evidence that one exists.

The workspace has three pages:

- `Storefront Mobile (390px)` — Figures 48--59 (14 boards)
- `Back-Office Desktop (1440px)` — Figures 60--72 (13 boards)
- `Storefront Desktop Responsive (1440px)` — Figures 75--76 (2 boards)

Each board is named after its figure number and viewport. Exported PNGs keep the existing `figures/ui/` file names used by the LaTeX chapter, and the two portal contact sheets are `figures/ui/storefront-wireframes-overview.png` and `figures/ui/backoffice-wireframes-overview.png`. `report/design/README.md` records the board-to-file export mapping. The old `report/scripts/` capture harness is retained only as internal history and is no longer the source of Section 4.4 figures.
