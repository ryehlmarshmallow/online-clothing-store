# UI capture harness

Playwright harness that produces the high-fidelity design renders used in Section 4.4 of the
**System Analysis & Design** report (`report/figures/ui/`). It drives the real storefront and back
office, creating the domain data a human would create through the application
(orders, return case, approval requests, try-on sessions) through the real REST
API while signed in with the normal login form.

> **Report framing.** These outputs are design renders for Section 4.4. The report presents them as high-fidelity UI designs and interactive prototypes, not as evidence that an application is running. Capture mechanics, fixture counts and as-built statements belong to this internal harness document and must not be copied into report prose or captions.

## Prerequisites

- Docker + Docker Compose
- Node.js 20+ (tested on Node 26)
- The repository's demo images (`clothing-store-backend:latest`,
  `clothing-store-frontend:latest`) or the ability to build them

## Run

From the repository root:

```bash
# 1. Boot the whole stack (Postgres, RustFS, backend, frontend).
#    The first backend start seeds 8 products, 4 demo accounts, credit offers,
#    VIP tiers, the WELCOME10 promotion and the system configuration keys.
docker compose down -v
docker compose up -d --build

# 2. Wait until the API and storefront answer.
for i in $(seq 1 90); do
  curl -fsS http://localhost:8080/api/v1/products >/dev/null 2>&1 \
    && curl -fsS http://localhost:3000/ >/dev/null 2>&1 \
    && break
  sleep 2
done

# 3. Capture. Playwright 1.65.1 is pinned; Chromium is already available in
#    ~/.cache/ms-playwright. If launch fails, install it once:
#       npx playwright install chromium
cd report/scripts
npm ci
npm run capture

# 4. Shut the stack down (keep the volumes if you want faster re-runs).
cd ../..
docker compose down
```

The script exits non-zero as soon as a screen is missing the content it needs
(e.g. fewer than 8 catalogue cards, an empty fulfilment queue, a modal that never
opens). Each PNG is verified before the run continues:

- pixel dimensions are exactly **2x** the CSS viewport
  (mobile `780x1688`, desktop `2880x1800` for viewport captures), and
- the file is larger than **25 KB**, which a blank or placeholder frame cannot
  reach at these dimensions.

`m12-mock-payment.png` is a deliberate **full-page** capture (`fullPage: true`):
its width must still be `2880` px but its height covers the whole document, so the
transaction reference, idempotency key, bank-transfer instructions and both
callback buttons are visible in one figure.

Two **desktop storefront** figures document the responsive behaviour discussed in
Section 4.4.5. They use the same 1440 px desktop viewport and assertions as the
back office:

- `s01-desktop-catalog.png` — catalogue with the primary navigation, the expanded
  filter rail and the four-column grid (the mobile filter toggle and two-column
  grid must be absent).
- `s02-desktop-product-detail.png` — product detail with the photograph beside the
  sticky side column, the colour/size selectors and both actions in one frame (the
  mobile fixed bottom bar must be absent).

Both are viewport captures at `2880x1800`.

## What the run creates

All writes go through the application API with the session cookie obtained from
the UI login form — no data is injected into the DOM.

| Data | How |
| --- | --- |
| 4 orders | `POST /api/v1/orders/checkout` as `customer@store.local` (COD, WELCOME10) |
| 2 confirmed orders | `PATCH /api/v1/admin/orders/{id}/confirm` as staff |
| 2 completed orders | confirm → prepare → ship → complete as staff |
| 1 return case | `POST /api/v1/orders/{id}/returns` as the customer on a completed order |
| 3 try-on sessions | 1 through the try-on dialog, 2 through `POST /api/v1/tryon/generate` |
| 20 credit pack | `POST /api/v1/credits/purchase` + mock sandbox callback |
| 3 approvals | staff price change, staff stock adjustment, manager credit adjustment |

## Environment variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `BASE_URL` | `http://localhost:3000` | Storefront origin (the API is proxied same-origin under `/api/v1`) |
| `HEADLESS` | `true` | Set to `false` to watch the browser |
| `CAPTURE_ONLY` | _(empty)_ | Comma-separated figure names to re-run, e.g. `m01-catalog,d09-analytics`. Fixture creation still runs, so prefer a clean stack for a full re-shoot — except when the selection contains only `s01-desktop-catalog` and/or `s02-desktop-product-detail`, which need just the seeded catalogue and skip every fixture. |

## Files

- `capture-screenshots.mjs` — the harness
- `package.json` — pins `playwright@1.65.1` and exposes `npm run capture`
- Output: `report/figures/ui/*.png`
- Run manifest: `/tmp/ui-capture-manifest.json` (figure sizes + created data)
