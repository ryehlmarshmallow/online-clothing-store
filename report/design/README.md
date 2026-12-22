# Section 4.4 low-fidelity wireframe source

The Section 4.4 figures are pre-implementation, low-fidelity wireframes authored in **Penpot** in the file **`New File 1`** and exported to `report/figures/ui/`.

The Penpot workspace has three pages:

1. `Storefront Mobile (390px)` — 14 boards, Figures 48–59
2. `Back-Office Desktop (1440px)` — 13 boards, Figures 60–72
3. `Storefront Desktop Responsive (1440px)` — 2 boards, Figures 75–76

Every board includes a wireframe header (`Wireframe NN — …`), a monochrome palette, crossed image placeholders, schematic data tokens and two dashed layout notes. The board name is the figure number plus the viewport width.

## Board export mapping

| Fig. | Penpot board | Exported file |
|---|---|---|
| 48 | `48 - Catalogue (390px)` | `figures/ui/m01-catalog.png` |
| 49 | `49 - Product Detail (390px)` | `figures/ui/m02-product-detail.png` |
| 50 | `50 - Cart (390px)` | `figures/ui/m03-cart.png` |
| 51 | `51 - Checkout (390px)` | `figures/ui/m04-checkout.png` |
| 52 | `52 - Sign In (390px)` | `figures/ui/m05-login.png` |
| 53 | `53 - Phone OTP Dialog (390px)` | `figures/ui/m06-otp.png` |
| 54 | `54 - Try-On Consent Dialog (390px)` | `figures/ui/m07-tryon-consent.png` |
| 55 | `55 - Try-On Result Dialog (390px)` | `figures/ui/m08-tryon-result.png` |
| 56a | `56a - Credit Shop Balance & Pack 1 (390px)` | `figures/ui/m09-credit-shop.png` |
| 56b | `56b - Credit Shop Packs 2 & Monthly (390px)` | `figures/ui/m09b-credit-offers.png` |
| 56c | `56c - Credit Shop Ledger (390px)` | `figures/ui/m09c-credit-ledger.png` |
| 57 | `57 - Public Order Tracking (390px)` | `figures/ui/m10-order-tracking.png` |
| 58 | `58 - Account Order History (390px)` | `figures/ui/m11-account-orders.png` |
| 59 | `59 - Sandbox Payment Simulator (390px)` | `figures/ui/m12-mock-payment.png` |
| 60 | `60 - Admin Products List (1440px)` | `figures/ui/d01-admin-products.png` |
| 61 | `61 - Product Editor & Variant Matrix (1440px)` | `figures/ui/d02-admin-product-form.png` |
| 62 | `62 - Stock Intake (1440px)` | `figures/ui/d03-stock-intake.png` |
| 63 | `63 - Stock Movement Log (1440px)` | `figures/ui/d03b-stock-movements.png` |
| 64 | `64 - Fulfilment Queue (1440px)` | `figures/ui/d04-fulfillment-queue.png` |
| 65 | `65 - Order Detail Drawer & Ship Form (1440px)` | `figures/ui/d05-order-detail.png` |
| 66 | `66 - Return Inspection Queue & Modal (1440px)` | `figures/ui/d06-return-inspection.png` |
| 67 | `67 - Manager Approval Queue (1440px)` | `figures/ui/d07-approvals.png` |
| 68 | `68 - Promotions & VIP Tiers (1440px)` | `figures/ui/d08-promotions-vip.png` |
| 69 | `69 - Analytics Dashboard & AI Cost Guardrail (1440px)` | `figures/ui/d09-analytics.png` |
| 70 | `70 - Users & Roles (1440px)` | `figures/ui/d10-users-roles.png` |
| 71 | `71 - System Settings (1440px)` | `figures/ui/d11-system-config.png` |
| 72 | `72 - Role-Filtered Desktop Shell (1440px)` | `figures/ui/d12-admin-sidebar.png` |
| 75 | `75 - Desktop Storefront Catalogue (1440px)` | `figures/ui/s01-desktop-catalog.png` |
| 76 | `76 - Desktop Product Detail (1440px)` | `figures/ui/s02-desktop-product-detail.png` |

Exports were made at 2× for 390 px mobile boards (780 × 1688 px) and 1.5× for 1440 px desktop boards (2160 × 1350 px).

## Archived source

Save the Penpot file as `report/design/wireframes.penpot` from the Penpot file menu (Download `.penpot` file). The live file is `New File 1` in the connected Penpot workspace; its file id is `6609c272-5279-8153-8009-1b3b75d4ee8d`. The two portal overview contact sheets live at `figures/ui/storefront-wireframes-overview.png` and `figures/ui/backoffice-wireframes-overview.png`.

## Manual export fallback

If a board needs to be re-exported without the internal automation, select the board in Penpot, add a PNG export preset (2× for 390 px boards, 1.5× for 1440 px boards) and save it under the file name in the mapping table above. Keep unrelated Figures 73–74 (`figures/design/flow_storefront.png` and `flow_backoffice.png`) untouched.
