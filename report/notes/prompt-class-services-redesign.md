# Prompt: redesign `class_services.png` (Figure 44)

> **Internal working note.** This file records source-level inventories, capture mechanics or diagram build data for the report team. It is not report content: the report is a pre-implementation design specification, and report prose must not cite these counts, test results or capture details. See `report/README.md` for the Report Editorial Contract.

Copy the block below into another chat model. It is self-contained: it carries the
measured defects, the hard constraints of the report build, and the complete class
inventory + edge list from `report/plantuml/design/class_services.puml`.
Attach `report/figures/design/class_services.png` if the target chat accepts images.

---

You are a diagram-design reviewer and PlantUML expert. I need a concrete redesign for a
single figure in an academic software-design report. It currently looks bad: at print size
the text is unreadable and the 42 dependency arrows read as spaghetti. Diagnose it and give
me a better design, not general advice.

## Context

- Report: "System Analysis and Design Report" for a real Spring Boot 3 + React e-commerce
  application (Vietnamese clothing store). The figure is Figure 44, Section 4.2.2 ("Service
  Layer Specifications"), page 92 of the built PDF.
- Generated from PlantUML with Graphviz dot, rendered by a build script:
  `plantuml -tpng -Sdpi=200`, then ImageMagick adds a 40 px white border.
- Placed in LaTeX with `\reportfigure[\linewidth]{...}{caption}{label}`: portrait A4
  (210 x 297 mm), text block 160 mm wide and 250 mm tall, figure height capped at
  0.82\textheight = 205 mm. No landscape environment is loaded, so it must work on a
  portrait page.
- Sibling figures in the same chapter (3 domain class diagrams, 3 ERDs, 2 package diagrams)
  are legible at 8-12 pt effective type. This figure is the outlier and must not introduce
  a new visual language.

## What the figure must show (content is fixed by the surrounding text)

47 boxes in 5 frames:

| Frame | Contents |
|---|---|
| `controller.storefront` | 6 controllers |
| `controller.admin` | 10 controllers |
| `controller.webhook` | 1 controller |
| `service` | 17 services |
| `repository (Spring Data JPA)` | 8 interfaces |
| `adapter ports` | 5 interfaces |

42 dependency arrows, listed in the appendix. One representative method signature per box.
The same section already contains Table 34, which lists every service method with its
transactional or algorithmic property, so the signatures inside the boxes are partly
redundant. The caption promises "controllers delegate to transactional services, which use
repositories and adapter ports", so the three-layer flow must stay readable as a flow, and
the 8 drawn repositories are the subset of the 17 real ones (the other 9 are named in the
body text).

## Measured numbers for the current render

- PNG 1952 x 1952 px; 47 nodes, 42 edges; ink covers 6% of the canvas.
- Printed at 160 mm wide => scale factor 0.645 (natural size at 200 dpi is 248 mm).
- Effective print type: frame titles 8.4 pt, class names 7.1 pt, method signatures 5.2 pt,
  edge labels 5.8 pt.
- On page 92 of `main.pdf` the method compartment is a grey smudge; not one signature is
  readable.

## What looks bad, ranked (from inspecting the render)

1. **Signatures at 5.2 pt.** Box widths are dictated by the longest signature
   (`+create(ProductUpsertRequest, actorId) : ProductDetail`), so the widest box sets the
   scale and everything else shrinks with it.
2. **42 edges in one left-to-right pass.** All controller->service edges enter in a single
   bundle from the left; all service->repository edges cross the `service` frame and
   converge into stacked arrowheads. `UserRepository`, `OrderRepository` and
   `ApprovalRequestRepository` each receive 3 near-parallel edges that overlap into one
   thick double-headed blob within a few pixels of the same border point.
3. **Arrows land on frames, not classes.** `TryOnService --> repository` (labelled
   "session rows") and `OtpService --> ports` target the package rectangle, so their
   arrowheads sit in mid-air and the "session rows" label floats unanchored, hundreds of
   pixels from its own line, in blank space between two frames.
4. **No vertical alignment.** Every service box has a different width and a different left
   x, so the column is a staircase. Top-to-bottom order matches no grouping
   (`LoyaltyService` sits between `ProductAdminService` and `OtpService`).
5. **Unused page.** The whole upper-right sixth of the canvas is empty (0.09% ink) while the
   centre is saturated.
6. **No visual hierarchy.** The three edge kinds (controller->service, service->repository,
   service->port) look identical; there is no legend; frame borders are drawn with the same
   weight as class borders.
7. **`LoyaltyService` has zero edges** (a real bean with no dependency drawn) yet gets a box
   as large as `OrderService`.
8. Repository and port interfaces render italic (PlantUML's `interface` default), which is
   illegible at this size.

Already tried and does not solve it: compressing `nodesep`/`ranksep` to 2/8, shrinking fonts
to 13/11/8, switching to `left to right direction`. "Increase the spacing" is not an option:
the page size is fixed.

## What I want from you

**A. Diagnosis.** Which of the above is the root cause and which are symptoms, and what a
legible version can realistically carry on one portrait page. If 47 boxes cannot be legible
at 160 mm, say so plainly and show the arithmetic.

**B. Alternative strategies (2-3), each with trade-offs**, all implementable in
PlantUML + Graphviz without absolute coordinates. Consider at least: splitting into an
upstream figure (controllers->services) and a downstream one (services->repositories/ports);
splitting into 3 vertical feature slices (catalogue / checkout+payment / after-sales+admin),
each self-contained; one figure with signatures removed and only grouped packages;
orthogonal or matrix layout; replacing the figure with a table.

**C. For your recommended option, a complete ready-to-render `.puml`** using exactly the
names and edges in the appendix, with no invented classes or edges. State the expected PNG
pixel size and the resulting effective point sizes at 160 mm width. Use
`eff_pt = font_pt * 6.30 in / (width_px / 200)`.

**D. LaTeX advice.** Keep `\reportfigure[\linewidth]` or change the width; whether to
recommend a full-page float, a split figure with sub-captions (a/b/c), or moving the detail
to an appendix, given a 160 x 250 mm text block and the 205 mm height cap.

**E. A 30-second verification checklist** I can apply to the new render: effective type size,
arrowheads landing on classes rather than frames, no floating labels, no node overlap, ink
coverage in a plausible 15-35% band, and anything else that distinguishes "legible" from
"dense".

## Constraints

- PlantUML (>= 1.2024) through `plantuml -tpng -Sdpi=200` with Graphviz dot. Neither the
  `smetana` nor the `elk` layout engine can be assumed; state which engine your layout
  depends on.
- ASCII only, font "Liberation Sans", no external images, no HTML inside labels, no `title`
  in the image (the caption comes from LaTeX).
- Palette must stay muted and consistent with the other figures: borders `#334155`, class
  fill `#F1F5F9`, frame fill `#F8FAFC`, arrows `#475569`, no shadows.
- Technically accurate: every alias below is a real Spring bean, and the frames are the real
  Java packages. Do not add infrastructure nodes (database, HTTP, browser) to this figure.
- Do not silently drop content: if you recommend removing the signatures or splitting the
  figure, say what the caption and the surrounding sentence must then promise instead.

## Appendix — current skinparams, class inventory, and every edge

```plantuml
left to right direction
skinparam dpi 200
skinparam defaultFontName "Liberation Sans"
skinparam pageMargin 12
skinparam defaultFontSize 13
skinparam shadowing false
skinparam roundcorner 6
skinparam backgroundColor #FFFFFF
skinparam classAttributeIconSize 0
skinparam nodesep 2
skinparam ranksep 8
skinparam ArrowColor #475569
skinparam ArrowFontColor #334155
skinparam ArrowFontSize 9
skinparam classBorderColor #334155
skinparam classBackgroundColor #F1F5F9
skinparam classFontSize 11
skinparam classAttributeFontSize 8
skinparam rectangleBorderColor #334155
skinparam rectangleFontColor #1E293B
skinparam rectangleBackgroundColor #F8FAFC
hide circle
hide empty members
```

Class inventory (frame -> class -> the one signature drawn):

```text
[controller.storefront]
  ProductController       +list(q, category, size, color) : Page
  AuthController          +register(RegisterRequest) : UserResponse
  OrderController         +checkout(CheckoutRequest) : CheckoutResponse
                          +track(code, phone) : PublicOrder
  PrivacyController       +giveConsent(ConsentRequest) : ConsentResponse
  CreditController        +purchase(CreditPurchaseRequest) : CreditPurchase
  TryOnController         +generate(productId, file) : TryOnResponse

[controller.admin]
  AdminProductController  +create(ProductUpsertRequest) : ProductDetail
  AdminCreditController   +requestAdjustment(CreditAdjustmentRequest) : Approval
  AdminUserController     +updateRole(id, Role) : UserResponse
  AdminInventoryController +intake(StockIntakeRequest) : StockMovement
  AdminReturnController   +inspect(id, ReturnInspectRequest) : Return
  AdminReportController   +summary(days) : ReportSummary
  AdminOrderController    +ship(id, ShipOrderRequest) : OrderResponse
  AdminConfigController   +update(ConfigUpdateRequest) : Config
  AdminApprovalController +approve(id, note) : ApprovalResponse
  AdminPromotionController +create(PromotionRequest) : Promotion

[controller.webhook]
  PaymentWebhookController +vnpay(Map<String,String>) : void

[service]
  AuthService             +login(LoginRequest) : AuthResult
  ProductService          +list(...) : PageResponse
  CreditService           +balance(userId) : int
  ProductAdminService     +create(ProductUpsertRequest, actorId) : ProductDetail
  LoyaltyService          +recordSpend(userId, amountVnd) : VipTier
  OtpService              +send(phone, userId) : OtpSendResponse
  AdminUserService        +list() : List<UserResponse>
  InventoryService        +intake(StockIntakeRequest, actorId) : StockMovement
  ReturnService           +create(customerId, orderId, req) : ReturnResponse
  ReportService           +summary(days) : ReportSummary
  OrderService            +checkout(CheckoutRequest, customerId) : CheckoutResponse
  TryOnService            +generate(userId, productId, portrait) : TryOnResponse
  SystemConfigService     +get(key, fallback) : String
  PaymentService          +initiateOrderPayment(Order, PaymentMethod) : PaymentInit
  ApprovalService         +approve(approvalId, reviewerId, note) : ApprovalResponse
  PromotionService        +create(PromotionRequest, Role, actorId) : Promotion
  MediaService            +getPublicObject(key) : byte[]

[repository (Spring Data JPA)]   (interfaces)
  UserRepository
  TryOnSessionRepository
  ProductRepository
  CreditLedgerRepository
  ProductVariantRepository
  OrderRepository
  PaymentTransactionRepository
  ApprovalRequestRepository

[adapter ports]   (interfaces)
  DeliveryAdapter
  SmsOtpAdapter
  AiTryOnAdapter
  StorageAdapter
  PaymentGatewayAdapter
```

All 42 edges (real class names, direction as drawn):

```text
ProductController        --> ProductService
AuthController           --> AuthService
AuthController           --> OtpService
OrderController          --> OrderService
OrderController          --> ReturnService
PrivacyController        --> TryOnService
CreditController         --> CreditService
CreditController         --> PaymentService
TryOnController          --> TryOnService
AdminProductController   --> ProductAdminService
AdminProductController   --> ProductService
AdminUserController      --> AdminUserService
AdminCreditController    --> AdminUserService      (second edge onto the same box)
AdminInventoryController --> InventoryService
AdminReturnController    --> ReturnService
AdminReportController    --> ReportService
AdminOrderController     --> OrderService
AdminConfigController    --> SystemConfigService
AdminApprovalController  --> ApprovalService
AdminPromotionController --> PromotionService
PaymentWebhookController --> PaymentService

AuthService              --> UserRepository
OtpService               --> UserRepository
ProductService           --> ProductRepository
ProductAdminService      --> ProductVariantRepository
OrderService             --> OrderRepository
PaymentService           --> PaymentTransactionRepository
CreditService            --> CreditLedgerRepository
TryOnService             --> repository frame, label "session rows"   (intended: TryOnSessionRepository)
ReturnService            --> OrderRepository
ApprovalService          --> ApprovalRequestRepository
InventoryService         --> ProductVariantRepository
PromotionService         --> ApprovalRequestRepository
ReportService            --> OrderRepository
SystemConfigService      --> ApprovalRequestRepository
AdminUserService         --> UserRepository
MediaService             --> StorageAdapter

TryOnService             --> AiTryOnAdapter
TryOnService             --> StorageAdapter
PaymentService           --> PaymentGatewayAdapter
OtpService               --> adapter-ports frame              (intended: SmsOtpAdapter)
OrderService             --> DeliveryAdapter
```

Note: `LoyaltyService` has no edge in the source, and the last two frame-targeting edges are
what produce the floating arrowheads and the "session rows" label in the middle of the
canvas.
