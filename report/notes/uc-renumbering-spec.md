# Canonical 19 use-case mapping (AUTHORITATIVE — read-only for workers)

> **Internal working note.** This file records source-level inventories, capture mechanics or diagram build data for the report team. It is not report content: the report is a pre-implementation design specification, and report prose must not cite these counts, test results or capture details. See `report/README.md` for the Report Editorial Contract.

Every `.puml` name, `.tex` section title, table, caption and cross-reference must use this
table. The old `UC-04` is split into `UC-04` (register/OTP) and `UC-05` (log in/out) so that
multiple roles never draw an association straight into Login; the login use case is reached
through the `«abstract» Authenticated User` actor instead.

| New ID | Old ID | Use Case Name (canonical wording) | Direct actor(s) |
| :--- | :--- | :--- | :--- |
| `UC-01` | `UC-01` | Browse, search and filter catalogue | `Guest` |
| `UC-02` | `UC-02` | View product and variant details | `Guest` |
| `UC-03` | `UC-03` | Manage shopping cart | `Guest` |
| `UC-04` | `UC-04` (part) | Register and verify phone OTP | `Guest` |
| `UC-05` | `UC-04` (part) | Log in and log out | `«abstract» Authenticated User` |
| `UC-06` | `UC-05` | Checkout and place order | `Guest` (+ `Payment Gateway`) |
| `UC-07` | `UC-06` | Track order status | `Guest` |
| `UC-08` | `UC-07` | Generate virtual try-on | `Registered Customer` (+ `AI Try-On Service`) |
| `UC-09` | `UC-08` | Purchase credits or monthly plan | `Registered Customer` (+ `Payment Gateway`) |
| `UC-10` | `UC-09` | Manage consent and try-on images | `Registered Customer` |
| `UC-11` | `UC-10` | Manage products and variants | `Manager` (inherited by `Administrator`; `Staff` may edit the catalogue and submit price approvals) |
| `UC-12` | `UC-11` | Receive stock and record movement | `Staff` |
| `UC-13` | `UC-12` | Fulfil order and update shipment | `Staff` (+ `Delivery Provider`) |
| `UC-14` | `UC-13` | Process exchange or refund case | `Registered Customer`, `Staff` |
| `UC-15` | `UC-14` | Approve sensitive managerial actions | `Manager` |
| `UC-16` | `UC-15` | Manage VIP tiers and promotions | `Manager` |
| `UC-17` | `UC-16` | Review business reports | `Manager` |
| `UC-18` | `UC-17` | Manage users and system configuration | `Administrator` |
| `UC-19` | `UC-18` | Open referral or catalogue link | `Guest` (+ `Facebook Page`) |

## Naming rule for prose

- Use the canonical wording above for the use-case *name*; the short title may be capitalised
  as a heading (`UC-04: Register and Verify Phone OTP`).
- Table captions: `UC-04: Register and Verify Phone OTP` etc. Table labels:
  `tab:uc04`, `tab:uc05`, `tab:uc06`, `tab:uc08`, `tab:uc09`, `tab:uc13`, `tab:uc14`, `tab:uc15`.
- Activity subsubsection groups in Chapter 3 §3.6 become:
  - `Customer and Storefront Subsystem (UC-01 to UC-07 and UC-19)` — order UC-01, 02, 03, 04, 05, 06, 07, 19
  - `AI Virtual Try-On and Credit Billing Subsystem (UC-08 to UC-10)`
  - `Back-Office and Fulfilment Operations (UC-11 to UC-18)`
  - intro sentence says **nineteen** activity diagrams.
- Chapter 3 §3.7 keeps 12 sequence diagrams (4 flows in two parts + 4 single diagrams).

## PlantUML file names (final, no old numbers left)

`report/plantuml/activity/`:
`uc01_browse`, `uc02_view_variant`, `uc03_manage_cart`, `uc04_register_otp`,
`uc05_login_logout`, `uc06_checkout`, `uc07_track_order`, `uc08_virtual_tryon`,
`uc09_purchase_credits`, `uc10_manage_images`, `uc11_manage_products`,
`uc12_receive_stock`, `uc13_fulfill_shipment`, `uc14_exchange_refund`,
`uc15_approve_actions`, `uc16_vip_promotions`, `uc17_business_reports`,
`uc18_users_config`, `uc19_referral_link`.

`report/plantuml/sequence/`:
`seq_uc04_register_a`, `seq_uc04_register_b`, `seq_uc05_login`, `seq_uc06_checkout_a`,
`seq_uc06_checkout_b`, `seq_uc08_tryon_a`, `seq_uc08_tryon_b`, `seq_uc09_credits`,
`seq_uc13_fulfillment_a`, `seq_uc13_fulfillment_b`, `seq_uc14_return`, `seq_uc15_approval`.

`report/figures/activity/` and `report/figures/sequence/` must contain exactly the
matching `.png` files and **no** stale old-numbered PNG.

## Actors (use-case diagrams)

```
actor "Guest" as guest
actor "Registered\nCustomer" as cust
actor "Authenticated\nUser" as auth <<abstract>>
actor "Staff" as staff
actor "Manager" as manager
actor "Administrator" as admin
```

Generalizations: `cust -up-|> guest`, `cust -up-|> auth`, `staff -up-|> auth`,
`manager -up-|> staff`, `admin -up-|> manager`.

Rules: human actors always point *into* use cases (`actor --> UC`), external actors always
receive dashed `..>` (`UC ..> ext : <<uses>>`). Only `auth` links to `UC-05`. `cust` links
directly only to `UC-08`, `UC-09`, `UC-10`, `UC-14`. `Staff` → `UC-12`, `UC-13`, `UC-14`;
`Manager` → `UC-11`, `UC-15`, `UC-16`, `UC-17`; `Administrator` → `UC-18`.

## PlantUML global rules

- `skinparam defaultFontName "Liberation Sans"` (never `Arial`).
- `skinparam pageMargin 12` in every file.
- No `title` line (captions come from LaTeX).
- ASCII only in diagram text.
- Behaviour diagrams: dashed `..>` for `<<include>>`, `<<extend>>`, `<<uses>>`.
