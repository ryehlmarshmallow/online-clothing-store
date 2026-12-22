# UI capture report — System Analysis & Design

> **Internal working note.** This file records source-level inventories, capture mechanics or diagram build data for the report team. It is not report content: the report is a pre-implementation design specification, and report prose must not cite these counts, test results or capture details. See `report/README.md` for the Report Editorial Contract.

Real screenshots of the running **NORTHLINE Studio** clothing store, captured with
Playwright 1.65.1 against the Docker Compose stack on **2026-11-28**.

- Storefront: `http://localhost:3000`
- API (same origin, proxied): `/api/v1`
- Back office: `http://localhost:3000/admin`
- Demo password for all seeded accounts: `Demo@12345`
- Captured by: `report/scripts/capture-screenshots.mjs`
- Output: `report/figures/ui/` — **29 PNG files**, all verified

Every screen was reached through the real UI. The only writes made outside the UI
were domain data that a customer/staff member would create over time (orders,
return case, approval requests, try-on sessions, credit purchase). Those calls
were made with the **same cookie jar as the UI login**, so all screenshots show
genuine server state. No DOM content was injected or faked.

## Verification

Each PNG was checked immediately after capture:

| Check | Result |
| --- | --- |
| Mobile dimensions | `780 × 1688` = 390 × 844 CSS viewport @ 2x — 14 mobile files; `m12-mock-payment.png` is a deliberate full-page capture at `780 × 2982` so the transaction reference, idempotency key, transfer instructions and both callback buttons fit in one figure |
| Desktop dimensions | `2880 × 1800` = 1440 × 900 CSS viewport @ 2x — all 14 desktop files |
| Minimum file size | > 25 KB — smallest file is 68.5 KB |
| Duplicate frames | none — the formerly duplicated `d08b-vip-tiers.png` and sliced `d09b-ai-costs.png` were removed from the harness |
| Content assertions | product cards ≥ 8, cart items ≥ 2, confirmed orders ≥ 2, approval cards ≥ 2, movement rows ≥ 4, revenue > 0, try-on sessions > 0 |

The script exits non-zero if a screenshot fails these checks; it retries once,
then aborts the run.

## Exact reproduction

From the repository root:

```bash
docker compose down -v
docker compose up -d --build

# wait for the backend seed + frontend
for i in $(seq 1 90); do
  curl -fsS http://localhost:8080/api/v1/products >/dev/null 2>&1 \
    && curl -fsS http://localhost:3000/ >/dev/null 2>&1 && break
  sleep 2
done

cd report/scripts
npm ci
npm run capture
cd ../..
docker compose down
```

Environment overrides: `BASE_URL` (default `http://localhost:3000`),
`HEADLESS=false` to watch, `CAPTURE_ONLY=m01-catalog,d09-analytics` to re-shoot
selected figures (fixture creation still runs).

The script generates its own neutral 600×800 portrait at
`/tmp/clothing-store-tryon-portrait.png` (warm gradient, vignette, stylised
head-and-shoulders) for the try-on flow. It is a real image with shading, not a
solid colour, and needs no external assets.

## Domain data created for the figures

Created through the REST API after signing in through the login form:

| Data | Call / result |
| --- | --- |
| Order A (2 lines, COD, WELCOME10) | `POST /api/v1/orders/checkout` → `ORD-261128-S743KC` |
| Order B (1 line) | `POST /api/v1/orders/checkout` → `ORD-261128-Z9Y3J6` |
| Order C (1 line, completed + returned) | `POST /api/v1/orders/checkout` → `ORD-261128-9W5CAU` |
| Order D (2 lines, completed) | `POST /api/v1/orders/checkout` → `ORD-261128-882UNF` |
| A + B confirmed | `PATCH /api/v1/admin/orders/{id}/confirm` (staff) |
| C + D completed | `confirm` → `prepare` → `ship` (`GHN Express` / `GHN-99210488`, `Viettel Post` / `VTP-882194`) → `complete` (staff) |
| Return case | `POST /api/v1/orders/{orderC}/returns` as the customer → `RET-261128-3DNWD` (REFUND / SIZE_MISMATCH) |
| Try-on sessions | 1 through the UI dialog, 2 more via `POST /api/v1/tryon/generate` (multipart) → 3 × SUCCEEDED |
| Credit pack purchase | `POST /api/v1/credits/purchase` (`PACK_20`, `BANK_TRANSFER_QR`), then `POST /api/v1/webhooks/payment/mock-confirm` with the returned idempotency key → balance 20 |
| Price-change approval | staff `PUT /api/v1/admin/products/{id}` with a changed `priceOverrideVnd` → `PRICE_CHANGE` |
| Stock-adjustment approval | staff `POST /api/v1/admin/inventory/adjustments` (`-3`, `DAMAGED_IN_STUDIO`) → `STOCK_ADJUSTMENT` |
| Credit-adjustment approval | manager `POST /api/v1/admin/credits/adjustments` (+5 credits) → `CREDIT_ADJUSTMENT` |

Seeded data used unchanged: 8 products with 8 variants each, 4 demo accounts,
`WELCOME10` (10 %), 3 credit offers (`PACK_20`, `PACK_60`, `MONTHLY_150`),
4 VIP tiers, and 6 system-config keys.

## Screenshots — mobile storefront (390 × 844 @ 2x)

| File | Route | Role | State shown | How the state was created |
| --- | --- | --- | --- | --- |
| `m01-catalog.png` | `/` | customer | Collection heading, **“8 pieces”**, Filters + Featured controls, first four seeded products with names, categories, prices (520.000 đ, 650.000 đ, 890.000 đ, 790.000 đ), colour swatches and size range | Seeded catalogue only. The 8-product count is asserted; the 844 px viewport shows 4 cards. |
| `m01b-catalog-filters.png` | `/?category=Dresses&size=M` | customer | Filter drawer open: Category = Dresses (ticked), Size = M selected, colour and price controls, active-filter badge “2”, result count “2 pieces” | Tapped **Filters**, then Category → Dresses, then size M through the real controls. |
| `m01c-catalog-filtered.png` | `/?category=Dresses&size=M&sort=price_asc` | customer | Filtered + sorted grid: “Dresses · 2 pieces”, sort = *Price: low to high*, A-Line Shift Dress 520.000 đ and Pleated Midi Dress 650.000 đ | Closed the drawer and chose the sort option in the real `<select>`. |
| `m02-product-detail.png` | `/products/belted-trench-coat` | customer | Colour **Sand** selected, size **S** selected, badge “Only 4 left”, price 890.000 đ, “4 available · dispatch within 24 hours”, **Size guide** link, Add to bag | Opened the product from the catalogue, clicked `Select Sand` and size `S`. |
| `m03-cart.png` | `/cart` | customer | Two line items — Belted Trench Coat · Sand / S · 890.000 đ and A-Line Shift Dress · Blue / M · 520.000 đ — quantity steppers, **Subtotal 1.410.000 đ**, estimated total and Checkout | Added both items with **Add to bag** on their product pages (mobile sticky button). |
| `m04-checkout.png` | `/checkout` | customer | Recipient form filled (Demo Customer / 0901234567 / 18 Nguyen Hue Boulevard…), promotion **WELCOME10** applied (10 % off), payment method **Bank transfer QR** selected; COD and VNPay options visible | Filled the real checkout form; the order was deliberately **not** submitted so the form state stays visible. |
| `m05-login.png` | `/login` | anonymous | Login page with email/password fields and the four demo-account shortcuts | Fresh browser context, no session. |
| `m06-otp.png` | `/register` (phone verification dialog) | new account `Mai Nguyen` | OTP dialog open after a real **Send code**: six-digit input, mock-provider code `055189`, note that `123456` is universal, Resend and Verify buttons | Registered a throwaway account through the real form, then clicked **Send code**. The seeded customer is already phone-verified, so a fresh registration is the only way to show the OTP flow honestly. |
| `m07-tryon-consent.png` | `/products/belted-trench-coat` → Virtual try-on | customer | Consent step: “Privacy and consent”, four policy bullets, unchecked consent checkbox, disabled **Accept and continue**, credit badge `3 credits` | Opened the try-on dialog from “Preview it on you” on the product page. Consent was still inactive. |
| `m08-tryon-result.png` | same dialog, result step | customer | Generated preview visible (`mock-tryon-v1`, 400 ms, 1.200 đ), badge “Preview generated”, credits used 1, provider, latency, cost, Try another photo / Manage try-on history | Ticked consent → Accept and continue → uploaded the generated portrait → **Generate preview**; waited for the real mock composite. |
| `m09-credit-shop.png` | `/credits` | customer | **Your balance 20**, free granted 3, used this month 3, “View credit ledger”, Credit packs heading and the `PACK_20` offer (20 credits / 20.000 đ / 1.000 đ per credit) | After the 3 free try-ons and the `PACK_20` mock purchase. |
| `m09b-credit-offers.png` | `/credits` (scrolled) | customer | Remaining offers in full: `PACK_60` (60 / 50.000 đ, “Best value”) and `MONTHLY_150` (150 / 99.000 đ, monthly), plus “How credits work” | Same page; mobile stacks three 295 px cards, so the offer set is covered by `m09` + `m09b`. |
| `m09c-credit-ledger.png` | `/credits` (ledger) | customer | Recent credit activity with deltas: `PURCHASE_PACK +20`, three `CONSUME_TRYON −1`, `GRANT_FREE +3` | Same page after the purchase and try-ons; the table is scrolled horizontally to expose the Credits column on the 390 px viewport. |
| `m10-order-tracking.png` | `/track` | customer | Order code `ORD-261128-S743KC` + phone `0901234567`, **Confirmed / Pending**, 5-step tracker (Order placed, Confirmed, Preparing, Shipped, Completed), masked address, carrier “Not assigned yet”, items | Entered a real confirmed order code and the checkout phone number, then clicked **Track**. |
| `m11-account-orders.png` | `/account?tab=orders` | customer | Orders tab: completed order `ORD-261128-9W5CAU` (Paid, COD) with Essential Cotton T-Shirt ×2 and Tailored Wool Trousers, total 1.071.000 đ, Track/Return actions; the second completed order is visible below | Orders were created via checkout and moved to Completed as staff; the page was opened directly on the Orders tab. |
| `m12-mock-payment.png` | `/payment/mock/{txnId}` | customer | Sandbox payment: **20.000 đ**, Credit offer `PACK_20`, transaction + idempotency key, “Awaiting a simulated callback”, Vietcombank transfer instructions | `POST /api/v1/credits/purchase` returned the real `paymentUrl`; the page was opened at that URL. |

## Screenshots — desktop back office (1440 × 900 @ 2x)

| File | Route | Role | State shown | How the state was created |
| --- | --- | --- | --- | --- |
| `d01-admin-products.png` | `/admin/products` | staff | “8 products”, table of all seeded products with thumbnails, slug, category, price, availability and status, Edit actions, Create product | Staff login; seeded catalogue plus stock movements from the orders. |
| `d02-admin-product-form.png` | `/admin/products` (edit modal) | staff | **Variant matrix** editor with 8 rows (SKU, size, colour, colour hex, price override, stock, active, delete), Add variant, staff-approval warning | Clicked the first product row to open the real edit modal, then scrolled the dialog to the matrix. |
| `d03-stock-intake.png` | `/admin/inventory` | staff | Receive-stock form filled: product *A-Line Shift Dress*, variant `ALINESHIFT-BLA-S`, 24 units, reference **PO-2026-021**, supplier note, live variant summary (SKU, colour/size, 4 available, unit price) | Selected the product/variant through the real selects and filled quantity, reference and note. **Not submitted** — see deviation 3. |
| `d03b-stock-movements.png` | `/admin/inventory` (movement log) | staff | Movement ledger: `FULFILL_DEDUCT`, `RESERVE`, `INTAKE` (seeded), multiple SKUs, reference order codes, actor IDs, timestamps, “77 items” | Stock movements generated by the API-created orders and the seed; page scrolled to the log. |
| `d04-fulfillment-queue.png` | `/admin/orders` (filter Confirmed) | staff | “2 ORDERS”, both **Confirmed / Pending (COD)**: `ORD-261128-S743KC` (2 lines, 1.269.000 đ) and `ORD-261128-Z9Y3J6` (1 line, 531.000 đ), Prepare actions | Filtered the queue by status **Confirmed**; both orders were confirmed via `PATCH /admin/orders/{id}/confirm` as staff. |
| `d05-order-detail.png` | `/admin/orders` → order drawer | staff | Fulfilment drawer for `ORD-261128-Z9Y3J6`: customer, address, COD payment, **Items · 1 pick list** (SKU, Black / M, qty 1, unit price), subtotal/discount/total, stock reservation, **Start preparing** / **Cancel order** | Clicked the confirmed order row to open the real drawer. |
| `d06-return-inspection.png` | `/admin/returns` → Inspect | staff | Dialog **Inspect return case** for `RET-261128-3DNWD` / order `ORD-261128-9W5CAU`: Refund, reason Size Mismatch, customer note, Passed/Failed outcome, inspection note, refund amount, Record inspection | Opened the inspection dialog for the OPEN return created by the customer. |
| `d07-approvals.png` | `/admin/approvals` | manager | “3 PENDING”, two full cards — **Price Change** (`ESSENTIALC-BLA-S`, price 280000) and **Stock Adjustment** (−3, DAMAGED_IN_STUDIO) — plus the third **Credit Adjustment** card; Approve/Reject on each | Price change and stock adjustment submitted as staff, credit adjustment as manager (see data table). |
| `d08-promotions-vip.png` | `/admin/promotions` | manager | **WELCOME10** promotion (10 %, active, 27 Nov–28 Dec) and all four VIP tiers with editable thresholds/discounts: Standard 0/0 %, Silver 2.000.000/3 %, Gold 5.000.000/5 %, Diamond 10.000.000/8 % | Seeded promotion and VIP configuration, opened as manager (tiers editable). |
| `d09-analytics.png` | `/admin` | manager | Business overview, 30-day window: **Revenue 1.449.000 đ**, Paid orders 2, Units sold 4, Stock on hand 954, **Try-on sessions 3**, success 100 %, **AI cost 3.600 đ**, AI unit-economics card, daily revenue and top products | Two completed COD orders became PAID, and three try-on sessions cost 1.200 đ each. |
| `d10-users-roles.png` | `/admin/users` | admin | **4 accounts**: Store Administrator (Admin), Store Manager (Manager), Store Staff (Staff), Demo Customer (Customer), each with verified phone, VIP tier, lifetime spend and role select + Adjust credits | Seeded accounts. Captured as admin; role controls are editable. |
| `d11-system-config.png` | `/admin/configs` | admin | Operational configuration keys/values: `operating_hours_end 21:00`, `operating_hours_start 09:00`, `reservation_hold_minutes 120`, `ai_monthly_spend_cap_vnd 5000000`, `ai_timeout_seconds 45` (and `return_window_days` below the fold) | Seeded system configuration, admin session. |
| `d12-admin-sidebar.png` | `/admin` | admin | Full role-filtered admin sidebar (Dashboard, Orders, Products, Inventory, Returns, Promotions, Approvals, Users and roles, System settings) alongside the analytics dashboard | Admin login; sidebar renders every entry for ADMIN. |

## Deviations and notes

1. **Mobile viewport limits on long pages.** The required mobile viewport is
   390 × 844. Three vertically stacked credit offers do not fit in one frame with
   the balance card, so the credit shop is documented with three frames
   (`m09`, `m09b`, `m09c`). Likewise the catalogue count “8 pieces” is asserted,
   but the 844 px frame shows the first four priced cards; `m01c` covers the
   filtered sorted state. All frames are genuine viewport screenshots, not stitched
   images.
2. **Ledger column on mobile.** The credit ledger table is horizontally
   scrollable. `m09c` scrolls it to the right so the **+20 / −1 / +3** deltas are
   visible; the Date/Type columns are therefore off-frame in that one figure.
3. **Stock intake form (d03).** The current `StockIntakePage` accepts **one
   variant per receipt** (product → variant → quantity → reference → note); it has
   no multi-SKU quantity-row grid. The form is shown filled with a batch reference
   (`PO-2026-021`) and supplier note, and `d03b` shows the multi-SKU movement
   ledger. The intake was not submitted during capture because
   `POST /api/v1/admin/inventory/intake` returned **HTTP 500** on the build used
   for the screenshots (`LazyInitializationException` in
   `StockMovementResponse.from` while mapping `variant.product.name`). The run
   exposed the defect; it was fixed afterwards by reloading the variant after
   the guarded native update (`InventoryService.intake`) and is now covered by
   `InventoryIntakeTest` (HTTP 201 verified against a rebuilt image). Movement
   rows in `d03b` come from real checkout reservations, shipment deductions and
   the seeded intake.
4. **OTP screenshot account.** `customer@store.local` is seeded with a verified
   phone, so `m06` uses a throwaway registration (`Mai Nguyen`,
   `report.otp.*@store.local`) created through the real register form. No seeded
   account was altered. The registration is performed **last** in the run so the
   four-account users table (`d10`) stays clean.
5. **Try-on credits.** The customer starts with 3 free credits. One is consumed by
   the UI generation for `m08`, two by extra API sessions used for analytics, then
   `PACK_20` is purchased through the mock gateway (balance 20). This is why
   `m09` shows 20 credits with a mixed ledger.
6. **Order data.** Orders were created by the customer session through the real
   checkout endpoint, then transitioned by staff through the documented state
   machine. `WELCOME10` supplies the 10 % discount visible in the drawer. No UTM
   parameters were attached, so the queue shows clean order rows.

## Captured file inventory

```
d01-admin-products.png        2880x1800    306.2 KB
d02-admin-product-form.png    2880x1800    408.8 KB
d03-stock-intake.png          2880x1800    216.5 KB
d03b-stock-movements.png      2880x1800    371.1 KB
d04-fulfillment-queue.png     2880x1800    186.3 KB
d05-order-detail.png          2880x1800    327.6 KB
d06-return-inspection.png     2880x1800    342.3 KB
d07-approvals.png             2880x1800    238.0 KB
d08-promotions-vip.png        2880x1800    251.9 KB
d09-analytics.png             2880x1800    289.7 KB
d10-users-roles.png           2880x1800    290.0 KB
d11-system-config.png         2880x1800    300.5 KB
d12-admin-sidebar.png         2880x1800    298.9 KB
m01-catalog.png               780x1688    113.7 KB
m01b-catalog-filters.png      780x1688     75.6 KB
m01c-catalog-filtered.png     780x1688     85.2 KB
m02-product-detail.png        780x1688    124.8 KB
m03-cart.png                  780x1688    110.9 KB
m04-checkout.png              780x1688    121.9 KB
m05-login.png                 780x1688     86.7 KB
m06-otp.png                   780x1688    123.4 KB
m07-tryon-consent.png         780x1688    165.0 KB
m08-tryon-result.png          780x1688    152.4 KB
m09-credit-shop.png           780x1688     83.9 KB
m09b-credit-offers.png        780x1688     91.9 KB
m09c-credit-ledger.png        780x1688     68.5 KB
m10-order-tracking.png        780x1688     95.6 KB
m11-account-orders.png        780x1688    138.1 KB
m12-mock-payment.png          780x2982    198.6 KB
```

