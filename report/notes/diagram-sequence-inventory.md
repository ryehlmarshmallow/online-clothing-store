# Sequence diagrams — 12 figures (UC-04 a/b1/b2, UC-05 a/b, UC-07 a/b, UC-08, UC-12 a/b, UC-13, UC-14)

> **Internal working note.** This file records source-level inventories, capture mechanics or diagram build data for the report team. It is not report content: the report is a pre-implementation design specification, and report prose must not cite these counts, test results or capture details. See `report/README.md` for the Report Editorial Contract.

Sources: `report/plantuml/sequence/*.puml` · Figures: `report/figures/sequence/*.png`

```bash
cd report/plantuml/sequence
plantuml -tpng -Sdpi=200 -o ../figures/sequence <file>.puml
```

All figures: Arial, `defaultFontSize 14`, `dpi 200`, `shadowing false`, `maxMessageSize 70`,
`wrapWidth 200`, `<<layer>>` stereotypes, `autonumber` (continues across the parts of a split),
`hide footbox`, no `title`, **no `scale`** — so the pixel size is the layout and `eff_pt` is the
true print size at 6.6 in wide.

`eff_pt = 14 * 6.6 / (width_px / 200)`.
Placement: every figure has ratio ≥ 0.85 except the three explicitly kept full-height
(UC-08 0.65, UC-13 0.60, UC-14 0.66); all are portrait, width ≤ 2300 px, height ≤ 2400 px
except those three.

## Inventory

| # | PlantUML source | PNG figure | W×H (px) | ratio | eff_pt @6.6 in | placement |
|---|---|---|---:|---:|---:|---|
| 1a | `seq_uc04_auth_a.puml` | `seq_uc04_auth_a.png` | 1892×1590 | 1.19 | **9.77** | portrait, `\linewidth`, can share a page |
| 1b¹ | `seq_uc04_auth_b1.puml` | `seq_uc04_auth_b1.png` | 1701×1891 | 0.90 | **10.86** | portrait, `\linewidth` |
| 1b² | `seq_uc04_auth_b2.puml` | `seq_uc04_auth_b2.png` | 1867×2156 | 0.87 | **9.90** | portrait, `\linewidth` |
| 2a | `seq_uc05_checkout_a.puml` | `seq_uc05_checkout_a.png` | 2062×1968 | 1.05 | **8.96** | portrait, `\linewidth` |
| 2b | `seq_uc05_checkout_b.puml` | `seq_uc05_checkout_b.png` | 2078×2233 | 0.93 | **8.89** | portrait, `\linewidth` |
| 3a | `seq_uc07_tryon_a.puml` | `seq_uc07_tryon_a.png` | 2007×2308 | 0.87 | **9.21** | portrait, `\linewidth` |
| 3b | `seq_uc07_tryon_b.puml` | `seq_uc07_tryon_b.png` | 1985×2221 | 0.89 | **9.31** | portrait, `\linewidth` |
| 4 | `seq_uc08_credits.puml` | `seq_uc08_credits.png` | 2194×3393 | 0.65 | **8.42** | portrait, full page height |
| 5a | `seq_uc12_fulfillment_a.puml` | `seq_uc12_fulfillment_a.png` | 2196×1691 | 1.30 | **8.42** | portrait, `\linewidth` |
| 5b | `seq_uc12_fulfillment_b.puml` | `seq_uc12_fulfillment_b.png` | 1910×2179 | 0.88 | **9.68** | portrait, `\linewidth` |
| 6 | `seq_uc13_return.puml` | `seq_uc13_return.png` | 2244×3722 | 0.60 | **8.24** | portrait, full page height |
| 7 | `seq_uc14_approval.puml` | `seq_uc14_approval.png` | 2250×3399 | 0.66 | **8.21** | portrait, full page height |

¹ part 1 of UC-04b · ² part 2 of UC-04b.

Verification: 92–354 KB, mean luminance ≥ 0.972, white 3 px border on all four sides (no
clipping), no PlantUML warning banner. Every part is ≤ 2400 px tall (max 2317 px) and
≤ 2300 px wide (max 2244 px).

## Split map — files removed, use these instead

| Removed (superseded) | Replaced by |
|---|---|
| `seq_uc04_auth_b.puml` / `.png` | `seq_uc04_auth_b1` (register + OTP send) → `seq_uc04_auth_b2` (verify → grant) |
| `seq_uc05_checkout.puml` / `.png` | `seq_uc05_checkout_a` (reserve → hold → order NEW) → `seq_uc05_checkout_b` (payment → callback → COD → expiry) |
| `seq_uc07_tryon.puml` / `.png` | `seq_uc07_tryon_a` (consent → guards → upload) → `seq_uc07_tryon_b` (provider → consume → failure exits) |
| `seq_uc12_fulfillment.puml` / `.png` | `seq_uc12_fulfillment_a` (queue → confirm → prepare) → `seq_uc12_fulfillment_b` (ship → complete → cancel) |

Each part keeps the **same participant list**, opens with `note over … : continued from part N`
(except part 1) and closes with `note over … : continued in part N+1` (except the last), and the
`autonumber` continues across the parts (b1 1–13 → b2 14–28; 05a 1–11 → 05b 12–26; 07a 1–18 →
07b 19–35; 12a 1–14 → 12b 15–32).

## What each figure proves

**1a — log in, cookie, no OTP (UC-04).** `LoginPage + api.ts` → `AuthController.login` →
`AuthService.login` → `UserRepository.findByEmailIgnoreCase` → `passwordEncoder.matches` →
`AuthCookieService.attachAccessToken` (`ACCESS_TOKEN`, HttpOnly, SameSite=Lax, 24 h). Note: a
verified returning account never repeats the OTP step.

**1b¹ — register + send OTP.** `register` saves the user with `phoneVerified = false` and already
sets the cookie; `OtpService.send` stores a 6-digit code with a **5 min** TTL via `SmsOtpAdapter`
(mock) under `RateLimitFilter` (12 / 5 min / IP) and `RateLimitService` (5 / 10 min / phone).

**1b² — verify OTP, bind phone, grant credits.** Bad code → `attempts++` (`noRollbackFor`, cap 5,
400 `OTP_INVALID`); success → `phoneVerified = true`, then `CreditService.grantFreeTryOns`
(`FREE_TRYON:<phone>`, **+3**, once — `freeTryOnGranted`).

**2a — revalidate, reserve, 2-op-hour hold, order NEW (UC-05).** Conditional
`UPDATE … WHERE stock_qty - reserved_qty >= :qty`; 0 rows → `InsufficientStockException` → 409 +
rollback. `OperatingHoursCalculator.calculateExpiry` gives a **2 operating-hour** hold counted only
inside **09:00–21:00** with carry-over; the order is saved `NEW` with item snapshots.

**2b — payment init, callback, COD, expiry sweep (UC-05).** `initiateOrderPayment` (`ORDER:<code>:<method>`)
→ `PaymentAdapter.initialize` → redirect; webhook (`handleMockCallback` / `handleVnPayCallback`,
HMAC-SHA512 + amount) flips the order to `PAID`/`CONFIRMED` or leaves it `NEW`; COD creates no
gateway transaction; `StockReservationExpiryJob` (60 s) releases the hold and sets `EXPIRED`.

**3a — consent, guards, upload (UC-07).** Consent gate, then `phoneVerified`, consent scope, rate
limit (10 / h), the monthly AI cap (5,000,000 VND) and `CreditService.balance`; `S3StorageAdapter`
stores the portrait under a private key with a **24 h** TTL. Insufficient credit → 400 with no
upload and no ledger row.

**3b — provider call, timeout, consume, zero-charge exits (UC-07).** `AiTryOnAdapter` runs under
`Future.get(45 s)`; success stores the preview (**7 d**) and only then `CreditService.consumeTryOn`
(user row lock, **−1** inheriting the lot expiry, session `SUCCEEDED`); timeout → `TIMEOUT`,
provider error → `FAILED`, both with zero ledger rows — no provisional deduction, nothing to
reverse.

**4 — credit purchase, idempotent webhook, append-only ledger (UC-08).** Unique `idempotencyKey`,
`findByIdempotencyKeyForUpdate` under `@Lock(PESSIMISTIC_WRITE)`, duplicate callback returns 200
with no second grant, otherwise `grantPurchasedCredits` appends `PURCHASE_PACK` (**+180 d**) or
`PURCHASE_MONTHLY` (**+30 d**) under `PAYMENT:<txnId>`; bad signature/amount → 400.

**5a — queue, confirm, prepare (UC-12).** `adminList(status)` for the fulfillment queue, a COD order
is confirmed (`NEW → CONFIRMED`), then `prepare` locks the order and requires `CONFIRMED` →
`PREPARING`; the reserved rows are the pick list.

**5b — ship, deduct, complete, cancel (UC-12).** `fulfillStock` drops `stock_qty` and
`reserved_qty` together (0 rows → 409) and writes `FULFILL_DEDUCT`; `ship()` stores the staff-typed
carrier and tracking (`ManualDeliveryAdapter` can mint one) and the customer sees it through
`GET /orders/track`; `complete` moves to `COMPLETED` (COD becomes `PAID`); cancel releases the
reservation with `releaseStock` + `RELEASE` and files a refund approval when already paid.

**6 — exchange/refund with inspection + manager approval (UC-13).** Only a `COMPLETED` order
inside `return_window_days = 7`, one case per order; `FAILED → REJECTED`, `PASSED + REFUND →
AWAITING_MANAGER` with `0..order.totalVnd` and a `REFUND` approval, `PASSED + EXCHANGE → CLOSED`
with `RETURN_RESTOCK` + `FULFILL_DEDUCT`; the reviewer must differ from the requester (403).

**7 — sensitive actions need an independent manager (UC-14).** Price change
(`ProductAdminService.update`), stock adjustment (`InventoryService.requestAdjustment`) and credit
adjustment (`AdminUserService.requestCreditAdjustment`) each persist a `PENDING` `ApprovalRequest`
with a JSON payload snapshot — there is **no `ApprovalService.request()`** in the code.
`ApprovalService.approve` enforces `requestedBy != reviewer`, applies the action and stamps
`APPROVED` + `reviewNote` + `reviewedAt`; reject changes nothing.

## Where the diagrams follow the code instead of the brief

| Brief says | Code actually has |
|---|---|
| `AuthCookieService.issue` | `attachAccessToken(response, token)` |
| `CreditService.grantPurchase` / `.consume` | `grantPurchasedCredits(...)` / `consumeTryOn(...)` |
| `PaymentService.initiate` | `initiateOrderPayment(order, method)` / `purchaseCredits(...)` |
| `PaymentService.handleCallback` | `handleMockCallback` / `handleVnPayCallback` + private `processCallback` |
| `ApprovalService.request` | does not exist; each requesting service saves its own `ApprovalRequest` |
| `ReturnService.approveRefund` | `ApprovalService.applyRefund` → `ReturnService.finalizeRefund` |
| `DeliveryAdapter` used by `ship` | `ship()` stores the staff-entered carrier/tracking; `ManualDeliveryAdapter` is not wired |
| cookie issued after OTP verify | `verify` returns the user only; the modal calls `AuthProvider.refresh()` |

## Residual notes

- UC-08, UC-13 and UC-14 are kept whole (as instructed) at 3393–3722 px tall; at 6.6 in wide they
  are ~8.2 pt but occupy a full page height. If the report cannot give them a full page, they are
  the next candidates for the same vertical split (natural cut: UC-08 offers/purchase → callback/
  balance; UC-13 create/inspect → approval; UC-14 request → approve/reject).
- UC-05b (2233 px) and UC-07a (2308 px) are the closest to the 2400 px ceiling; add text only by
  trimming an equal amount first.
- `seq_uc12_fulfillment_b` is 1910 px wide (ratio 0.88); the ship response row and the actor click
  were dropped to meet the 2400 px / 0.85 ratio pair — the transitions themselves are unchanged.
