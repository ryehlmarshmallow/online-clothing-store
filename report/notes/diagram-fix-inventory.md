# Diagram fix inventory (use case + activity diagrams)

> **Internal working note.** This file records source-level inventories, capture mechanics or diagram build data for the report team. It is not report content: the report is a pre-implementation design specification, and report prose must not cite these counts, test results or capture details. See `report/README.md` for the Report Editorial Contract.

Scope: `report/plantuml/{usecase,activity}/*.puml` and the PNGs in
`report/figures/{usecase,activity}/`. Sequence, design, UI figures and all `.tex`
files were left untouched.

Ground truth: `backend/src/main/java/com/store/clothing/**`,
`frontend/src/features/**`, `frontend/src/lib/utm.ts`, `README.md`,
`ARCHITECTURE_AND_DESIGN.md`, plus the prose/captions in
`report/chapters/chapter3_analysis.tex` (read, not edited).

Global changes applied to every one of the 21 sources:

* every `title ...` line removed (LaTeX captions supply the title; this also fixes
  the sliced UC-15 title);
* `skinparam dpi 200` on all files, rendered with `plantuml -tpng -Sdpi=200`;
* activity files use `defaultFontSize 12` / `ActivityFontSize 12` and every label
  is wrapped with `\n` so no lane is wider than ~24 characters;
* use case files keep the original palette and use font size 13;
* file names unchanged (`usecase_general.puml`, `uc01_browse.puml`, ...), so the
  `\includegraphics` names in the report keep working.

`eff_pt` = `font_pt × target_in ÷ (width_px ÷ 200)` with 6.6 in for a portrait
placement and 9.6 in for a landscape placement; every diagram is ≥ 7.5 pt.

## 1. Render inventory

| PNG | px (W×H) | aspect | eff_pt | recommended LaTeX width | placement | what changed |
|---|---|---|---|---|---|---|
| `figures/usecase/usecase_general.png` | 2075×2461 | 0.84 | 8.3 | `0.95\textwidth`, `height=0.72\textheight` | portrait | Added the 9th actor **Facebook Page** (two-line label); moved **UC-18** into the Storefront package; added `Guest → UC-04`; linked UC-13 to Customer, Staff **and** Manager; two-line external labels so `Payment Gateway` is no longer clipped; three subsystem frames kept as three columns via `pkg_store -[hidden]down- pkg_ai -[hidden]down- pkg_back` plus per-actor `-right->` hints; `nodesep 10` / `ranksep 75`; Staff/Manager/Admin and Delivery Provider placed to the right of the back-office column. |
| `figures/usecase/usecase_storefront.png` | 1954×1503 | 1.30 | 12.8 (L) | `0.95\textwidth` | landscape (or portrait, still 7.8 pt) | Split the single frame into two bands (`Shopping Use Cases`, `Checkout Support`) so `«include»`/`«extend»` run vertically and never cross an oval; `Payment Gateway (VNPay)` is a two-line actor label and now sits inside the canvas (no bottom clipping); UC-05 keeps the stock include and the two payment extends. |
| `figures/usecase/usecase_tryon.png` | 2544×1153 | 2.21 | 9.8 | `0.92\textwidth` on a **landscape** page | landscape | One package per use case (try-on / privacy / billing) so the dashed `UC-07 → AI service` association exits left into a short line instead of cutting across UC-09; the stacked `«uses»`/`«include»` labels are gone; AI service on the left, VNPay gateway on the right. |
| `figures/activity/uc01_browse.png` | 889×1613 | 0.55 | 17.8 | `0.92\linewidth` | portrait | Title removed, font 12/dpi 200, labels wrapped; wording aligned to the API-side filtering and pagination (no separate search service). |
| `figures/activity/uc02_view_variant.png` | 1185×1712 | 0.69 | 13.4 | `0.92\linewidth` | portrait | Title/font/wrap; availability restated as `stock − reserved`, price from variant override or base price. |
| `figures/activity/uc03_manage_cart.png` | 1803×1755 | 1.03 | 8.8 | `0.92\linewidth` | portrait | Title/font/wrap; explicit note that the server revalidates stock and prices at checkout (cart is client state). |
| `figures/activity/uc04_register_otp.png` | 1572×1933 | 0.81 | 10.1 | `0.92\linewidth` | portrait | **Logic split**: verified returning account → BCrypt check → JWT cookie → done (no OTP); new or unverified account → create/load with `phoneVerified = false`, JWT cookie, OTP challenge (5-min TTL, 5-attempt lockout), then phone bound and the **3 free try-ons granted once** per verified phone. |
| `figures/activity/uc05_checkout.png` | 2084×2754 | 0.76 | 7.6 | `\linewidth` (portrait) | portrait | **Rebuilt**: immediate confirmation page with the order code in `NEW` right after the atomic reservation; COD/bank-QR arm = staff confirmation inside the hold; VNPay arm = payment txn (idempotency key) → signed callback → PAID+CONFIRMED, or **payment FAILED while the order stays NEW**; a second start shows the per-minute expiry job releasing stock and marking `EXPIRED`/`FAILED`. |
| `figures/activity/uc06_track_order.png` | 1980×1720 | 1.15 | 8.0 | `0.92\linewidth` | portrait | Title/font/wrap; removed the non-existent live carrier milestone query — the page shows the stored carrier name and tracking number, with masked phone/address. |
| `figures/activity/uc07_virtual_tryon.png` | 1926×1872 | 1.03 | 8.2 | `0.92\linewidth` | portrait | Title/font/wrap; explicit consent scope, credit and **monthly AI spend cap** checks, 45 s adapter deadline, output stored before the single credit is consumed, `TIMEOUT`/`FAILED` charges nothing. |
| `figures/activity/uc08_purchase_credits.png` | 1940×2221 | 0.87 | 8.2 | `0.92\linewidth` | portrait | Title/font/wrap; COD rejected for packs, idempotency-key transaction, duplicate callback short-circuit, ledger grant with expiry. |
| `figures/activity/uc09_manage_images.png` | 1499×2002 | 0.75 | 10.6 | `0.92\linewidth` | portrait | Title/font/wrap; on-demand delete and consent withdrawal plus the hourly retention job (24 h inputs / 7 days outputs). |
| `figures/activity/uc10_manage_products.png` | 1927×2389 | 0.81 | 8.2 | `0.92\linewidth` | portrait | **Self-approval loop removed**: creation has no approval; a **Staff** price edit writes a `PRICE_CHANGE` request as `PENDING` and keeps the stored price; the **Manager** lane is the approver only; a Manager/Admin edit applies immediately (no approval step). |
| `figures/activity/uc11_receive_stock.png` | 895×1799 | 0.50 | 17.7 | `0.85\linewidth` (height-capped) | portrait | **Purchase-order retrieval, barcode printing and the damaged-goods branch removed**. Flow is now the real intake: pick product/variant (or exact SKU), quantity ≥ 1, optional supplier/batch reference and free-text note, one `INTAKE` movement committed with the stock update. |
| `figures/activity/uc12_fulfill_shipment.png` | 1707×2079 | 0.82 | 9.3 | `0.92\linewidth` | portrait | **Branch order swapped**: `Carrier API integrated?` now leads with `(no)` → manual carrier/tracking entry and `(yes)` → waybill request, so the two paths no longer cross; automatic "delivery webhook → Completed" removed — staff mark `COMPLETED`, COD becomes `PAID` and lifetime spend is recorded. |
| `figures/activity/uc13_exchange_refund.png` | 1933×2403 | 0.80 | 8.2 | `0.92\linewidth` | portrait | Title/font/wrap; window/one-case-per-order rejection folded into the create step, inspection gate, manager refund approval, restock + `REFUNDED` + spend reversal, atomic exchange at inspection. |
| `figures/activity/uc14_approve_actions.png` | 2017×1734 | 1.16 | 7.9 | `0.92\linewidth` | portrait | Title/font/wrap; explicit **independence check** (reviewer ≠ requester) and the five request types named. |
| `figures/activity/uc15_vip_promotions.png` | 2099×1487 | 1.41 | 11.0 (L) | `0.96\linewidth` | **landscape** | Title removed (fixes the sliced title); "discount coupon configurations"/category scoping removed — only a storewide percentage promotion exists; VIP rows shown as Standard 0 %, Silver 2M/3 %, Gold 5M/5 %, Diamond 10M/8 %; lifecycle `PENDING_APPROVAL` → `ACTIVE` with the previous promotion deactivated. |
| `figures/activity/uc16_business_reports.png` | 948×2065 | 0.46 | 16.7 | `0.80\linewidth` (height-capped) | portrait | "Excel / CSV" replaced by **CSV only**; metrics now match `ReportService` exactly: revenue, paid and cancelled orders, units sold, stock on hand, turnover, try-on sessions and success rate, AI cost with the 40 % ratio alert, daily revenue series and top products. |
| `figures/activity/uc17_users_config.png` | 1610×1469 | 1.10 | 9.8 | `0.92\linewidth` | portrait | System-configuration branch rewritten: the five operational parameters (operating hours, hold minutes, AI timeout, AI spend cap, return window) are validated and written to `system_configs`; **AI API key and VNPay merchant credentials explicitly stay in environment variables**; the arrow that crossed an activity box is gone (both arms end in their own stop). |
| `figures/activity/uc18_referral_link.png` | 1793×1799 | 1.00 | 8.8 | `0.92\linewidth` | portrait | Wording aligned with the implementation: UTM values are kept in browser storage, the `POST /api/v1/referrals/track` call is fire-and-forget, and **attribution is persisted as `utmSource`/`utmCampaign` on the order at checkout** (no generic marketing log). |

## 2. Caption corrections needed

Chapter 3 prose already describes the corrected behaviour, so **no caption text
must change for content**. Two figure-path / placement items must change:

1. **Figure paths (blocking).** `chapter3_analysis.tex` lines 99–145 wrap the three
   use case figures as `\IfFileExists{figures/usecase_general.png}`,
   `figures/usecase_storefront.png`, `figures/usecase_tryon.png`, but the assets are
   written to `figures/usecase/…`. As written, all three hit the placeholder box.
   Suggested change:
   * `figures/usecase_general.png` → `figures/usecase/usecase_general.png`
   * `figures/usecase_storefront.png` → `figures/usecase/usecase_storefront.png`
   * `figures/usecase_tryon.png` → `figures/usecase/usecase_tryon.png`
   (or add `\graphicspath{{figures/}{figures/usecase/}{figures/activity/}}`).
   The activity figures already use `figures/activity/…` and resolve.
2. **Placement for legibility.** These figures are currently `\landscapefigure`
   although their aspect ratio is portrait; switching them to `\reportfigure`
   raises the effective type size: UC-05 (0.76), UC-08 (0.87), UC-10 (0.81),
   UC-13 (0.80), plus UC-07 (1.03) and UC-17 (1.10) which gain little either way.
   Keep `\landscapefigure` for **UC-15** (1.41) and optionally UC-14 (1.16).
   For the three use case figures: keep `usecase_general` portrait
   (`0.95\textwidth`, `0.72\textheight`), `usecase_storefront` at `0.95\textwidth`,
   and move `usecase_tryon` to a landscape page (`0.92\textwidth`); in portrait it
   falls to ~6.0 pt.

Optional caption wording, if the captions are touched at all:

| Figure | suggested caption/annotation |
|---|---|
| `figures/usecase/usecase_general.png` | keep "nine actors"; add "UC-18 is grouped with the storefront use cases because the referral link is a customer-facing entry point." |
| `figures/usecase/usecase_tryon.png` | "…consent, single-garment inference, the append-only credit ledger and the retention purge; the AI service is drawn on the left so the adapter association does not cross the privacy or billing use cases." |
| `figures/activity/uc15_vip_promotions.png` | the caption already carries the exact thresholds; the diagram uses the shorthand 2M/3 %, 5M/5 %, 10M/8 %. |
| `figures/activity/uc18_referral_link.png` | "…the tracking endpoint only acknowledges the hit; the attribution that is actually stored is `utmSource`/`utmCampaign` on the order." |

## 3. Verified against code / not implemented

### Verified implemented (evidence)

| Rule | Evidence |
|---|---|
| Login authenticates with the password only and issues the JWT cookie — no OTP on every login | `service/AuthService.java:51-62`; `controller/storefront/AuthController.java:50-56`; `security/AuthCookieService` used at `AuthController.java:36,53` |
| Registration creates the account and returns a cookie immediately; the phone stays unverified until OTP | `service/AuthService.java:29-48`; `domain/entity/User.java:48` (`phoneVerified`) |
| OTP verify binds the phone and grants exactly 3 free try-ons once per phone | `service/OtpService.java:108-110`; `service/CreditService.java:35,49-69` (`FREE_TRYON:` key) |
| OTP 5-minute TTL, 5-attempt lockout, send/verify rate limits | `service/OtpService.java:52-58,72-80`; `config/OtpProperties.java` |
| Checkout reserves stock atomically, creates the order in `NEW` with a generated code, and computes the hold inside operating hours | `service/OrderService.java:139,147-158,201-205` |
| COD returns no payment transaction; online methods create an INITIATED txn with an idempotency key | `service/PaymentService.java:66-70,72-100` |
| The confirmation page shows the order code before payment completes | `frontend/src/features/checkout/checkout-page.tsx:99` |
| Staff confirmation is asynchronous and requires COD or a paid order | `service/OrderService.java:318-323` |
| A failed/cancelled online payment only marks the payment FAILED; the order stays `NEW` | `service/PaymentService.java:237-244` |
| Hold expiry job releases stock and marks `EXPIRED`/`FAILED` every minute | `service/OrderService.java:448-478`; `scheduler/StockReservationExpiryJob.java:24-30` |
| Staff price change → `PRICE_CHANGE` request `PENDING`; Manager/Admin edit applies directly; creation has no approval | `service/ProductAdminService.java:95-110,236-255`; create path `52-88` |
| Approval reviewer must differ from the requester | `service/ApprovalService.java:97-100` |
| Stock intake is per variant with optional reference code and note, one `INTAKE` movement | `dto/request/StockIntakeRequest.java:9-22`; `service/InventoryService.java:39-55` |
| Carrier integration absent; shipment uses manually entered carrier + tracking, stock deducted at shipment | `service/OrderService.java:335-353`; `adapter/delivery/ManualDeliveryAdapter.java` (no `DeliveryAdapter` usage outside its package) |
| Tracking shows stored carrier/tracking data only | `service/OrderService.java:264-283` |
| Reports: paid revenue, paid/cancelled orders, units sold, stock, turnover, try-on sessions/success, AI cost + 40 % alert, CSV export only | `service/ReportService.java:27,43-54,85-115`; `controller/admin/AdminReportController.java:31-40` |
| Config keys are operational only | `config/DataSeeder.java:298-303`; `service/SystemConfigService.java:80-90` |
| AI and VNPay secrets come from the environment, not the database | `backend/src/main/resources/application.yml:42-45,49`; `controller/admin/AdminConfigController.java:21` (`hasRole('ADMIN')`) |
| VIP tiers: Standard 0 %, Silver 2,000,000/3 %, Gold 5,000,000/5 %, Diamond 10,000,000/8 % | `config/DataSeeder.java:267-270`; `service/LoyaltyService.java:50-58,62-67` |
| Promotion lifecycle: Manager/Admin create → `ACTIVE` and previous deactivated; Staff create → `PENDING_APPROVAL` | `service/PromotionService.java:64-68,89-90,115-120` |
| Referral attribution is stored on the order at checkout | `frontend/src/lib/utm.ts:8-36`; `frontend/src/features/checkout/checkout-page.tsx:83`; `service/OrderService.java:159-160`; `domain/entity/Order.java:100,103` |
| Try-on: verified phone + active `TRY_ON` consent + credit + monthly cap, 45 s deadline, 24 h input / 7 day output | `service/TryOnService.java:140-160,192,216,265` |
| Returns: 7-day window, one case per order, mandatory inspection, manager-only refund, atomic exchange | `service/ReturnService.java:68,73,84,136,166,225-232,261-266` |
| Image deletion endpoint exists | `controller/storefront/TryOnController.java:55`; purge `service/TryOnService.java:376-404` |

### Not implemented — removed from the diagrams

| Removed claim | Evidence |
|---|---|
| Purchase-order document retrieval | 0 occurrences of "purchase order" in `backend/src/main/java`; `StockIntakeRequest` carries only variant, quantity, reference code, note |
| Barcode label printing | 0 occurrences of "barcode" in the backend; intake response is a stock movement only (`service/InventoryService.java:39-55`) |
| Excel / XLSX export | 0 occurrences of "excel"/"xlsx" in the backend; only `GET /api/v1/admin/reports/export.csv` (`controller/admin/AdminReportController.java:31`) |
| Editing AI API keys or VNPay merchant credentials in the UI | no such keys in `system_configs` (`config/DataSeeder.java:298-303`); secrets are `${AI_API_KEY}` / `${VNPAY_*}` (`application.yml:42-45,49`) |
| Carrier API integration and automatic delivery webhook completion | `adapter/delivery/**` is a manual stub with no caller; completion is a staff action (`service/OrderService.java:335-380`) |
| Live carrier milestone query on the tracking page | `service/OrderService.java:264-283` returns the stored carrier and tracking number only |
| Generic marketing-attribution log | `controller/storefront/ReferralController.java:19-27` echoes the payload and persists nothing; attribution lives on `Order.utmSource/utmCampaign` |
| "Discount coupon configurations" / category-scoped promotions | `dto/request/PromotionRequest.java` has code, name, discount %, start, end only; `service/PromotionService.java:64-68` |

### Notes for the report owner

* All 21 sources parse and render with PlantUML 1.2026.8; no PNG is at the 4096 px
  canvas limit, so nothing is clipped.
* Widest swimlane is `uc05_checkout.png` at 2084 px; every swimlane is ≤ 2099 px,
  so all of them stay legible as a full-width portrait figure or on a landscape
  page.
* `figures/usecase/**` and `figures/activity/**` were re-rendered in place; no
  source file was renamed and no `.tex` file was modified.
