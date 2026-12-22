# Design diagrams — inventory (Chapter 4)

> **Internal working note.** This file records source-level inventories, capture mechanics or diagram build data for the report team. It is not report content: the report is a pre-implementation design specification, and report prose must not cite these counts, test results or capture details. See `report/README.md` for the Report Editorial Contract.

All figures derived from the implemented source, not from the architecture document alone.
PlantUML sources: `report/plantuml/design/`; PNG renders: `report/figures/design/`
(200 dpi, Arial, no `title`, ASCII only).

`eff_pt` is the effective printed type size if the figure is scaled to the stated
placement: `eff = font_pt × displayed_width_in / (width_px / 200)`, with portrait text
width 6.6 in (height limit 9.2 in) and landscape 9.7 × 6.4 in.

| # | PlantUML source | PNG | Pixel size | Aspect | Recommended LaTeX placement | eff (pt) | Content (2 lines) |
|---|---|---|---|---|---|---|---|
| 1 | `pkg_backend.puml` | `pkg_backend.png` | 2525 × 1818 | 1.39 | landscape, `width=0.95\textwidth` | 9.2 (portrait 6.8) | Spring Boot layered packages with labelled dependency directions: controllers → dto/service, services → repository/domain/adapters, security → repository, scheduler → service. |
| | | | | | | | Covers `config`, `security`, `common`, `controller.{storefront,admin,webhook}`, `service`, `repository`, `domain.{entity,enums}`, `dto.{request,response}`, the five `adapter.*` packages, `scheduler`; legend states the "no controller touches a repository" rule and where adapter impls are selected. |
| 2 | `pkg_frontend.puml` | `pkg_frontend.png` | 2746 × 1870 | 1.47 | landscape, `width=0.95\textwidth` | 8.9 (portrait 6.3) | React package diagram: `App.tsx` lazy routes → `app` providers/guards → `features/*` → `components/*` → `lib` → `types` → REST `/api/v1`. |
| | | | | | | | Covers `app` (AuthProvider, CartProvider, ProtectedRoute, ScrollToTop), features auth/catalog/cart/checkout/credits/tryon/account/admin, `components/{ui,shared,layout}`, `lib` (api, format, media, utils, utm, query-client), `types`; legend states the data-flow rule (single fetch boundary, TanStack Query server state, localStorage cart). |
| 3 | `pkg_adapters.puml` | `pkg_adapters.png` | 2854 × 921 | 3.10 | landscape, full `\textwidth` | 8.2 | Hexagonal ports: five interfaces, eight implementations, five external systems, realization and external-call arrows. |
| | | | | | | | Ports `AiTryOnAdapter`, `PaymentGatewayAdapter`, `StorageAdapter`, `SmsOtpAdapter`, `DeliveryAdapter`; impls `Mock/HttpAiTryOnAdapter`, `MockPaymentAdapter`, `VnPaySandboxAdapter`, `InMemory/S3StorageAdapter`, `MockSmsOtpAdapter`, `ManualDeliveryAdapter`; legend lists the real selection mechanism and the config keys consumed. |
| 4 | `class_domain_core.puml` | `class_domain_core.png` | 1974 × 2256 | 0.88 | portrait, `width=0.95\textwidth` | 8.7 | Core aggregates with real fields/types: `User`, `OtpVerification`, `Product`, `ProductVariant`, `StockMovement`, `Order`, `OrderItem`. |
| | | | | | | | Multiplicities `Product 1–0..* ProductVariant`, `Order 1 *–0..* OrderItem`, `ProductVariant 1–0..* OrderItem`, `ProductVariant 1–0..* StockMovement`; notes carry `@Version`, `uk_variant_product_size_color`, and the `@Check` predicates. |
| 5 | `class_domain_payments.puml` | `class_domain_payments.png` | 1474 × 1613 | 0.91 | portrait, `width=0.9\textwidth` | 11.6 | Payment/credit/try-on entities: `PaymentTransaction`, `CreditOffer`, `CreditLedgerEntry`, `TryOnSession`, `ConsentRecord` (+ `User` reference). |
| | | | | | | | Shows `TryOnSession → CreditLedgerEntry` (`creditLedgerId`), `TryOnSession → ConsentRecord`, polymorphic `targetType/targetId`; `CreditLedgerEntry` is marked «append-only». |
| 6 | `class_domain_governance.puml` | `class_domain_governance.png` | 1396 × 1239 | 1.13 | portrait, `width=0.85\textwidth` | 12.3 | Returns/approvals/config entities: `ReturnCase`, `ApprovalRequest`, `Promotion`, `VipTierConfig`, `SystemConfig` (+ `Order` reference). |
| | | | | | | | `ReturnCase → Order` physical FK; `ApprovalRequest` polymorphic target note; `VipTierConfig` enum PK; `SystemConfig` key-value; promotion `@Check` and `PENDING_APPROVAL` default. |
| 7a | `class_services_a.puml` | `class_services_a.png` | 1186 × 797 (1266 × 877 with border) | 1.49 | portrait, `width=0.92\linewidth` in Figure 44(a)–(c) | 10.1 | Slice (a) "identity, catalogue and inventory": 16 beans, 15 edges, left-to-right layers. |
| | | | | | | | Controllers `Auth/Product/AdminUser/AdminCredit/AdminProduct/AdminInventory` → `Auth/Otp/AdminUser/Product/ProductAdmin/InventoryService` → `User/Product/ProductVariantRepository` + `SmsOtpAdapter`. |
| 7b | `class_services_b.puml` | `class_services_b.png` | 1209 × 893 (1289 × 973 with border) | 1.35 | portrait, `width=0.92\linewidth` in Figure 44(a)–(c) | 10.1 | Slice (b) "checkout, payments, returns and reporting": 16 beans, 15 edges. |
| | | | | | | | Controllers `Order/Credit/AdminOrder/AdminReturn/AdminReport/PaymentWebhook` → `Order/Return/Report/Credit/PaymentService` → `Order/CreditLedger/PaymentTransactionRepository` + `Delivery/PaymentGatewayAdapter`. |
| 7c | `class_services_c.puml` | `class_services_c.png` | 1219 × 645 (1299 × 725 with border) | 1.79 | portrait, `width=0.92\linewidth` in Figure 44(a)–(c) | 10.1 | Slice (c) "virtual try-on, media, governance and loyalty": 15 beans, 12 edges. |
| | | | | | | | Controllers `TryOn/Privacy/AdminApproval/AdminPromotion/AdminConfig` → `TryOn/Media/Approval/Promotion/SystemConfig/LoyaltyService` → `TryOnSession/ApprovalRequestRepository` + `AiTryOn/StorageAdapter`; `LoyaltyService` is drawn with no controller or repository edge. |
| 8 | `erd_core.puml` | `erd_core.png` | 2466 × 1970 | 1.25 | landscape, `width=0.95\textwidth` | 8.4 | Core ERD: `users`, `products`, `product_variants`, `stock_movements`, `orders`, `order_items` with PK `*`, FK `+`, UQ markers and per-table notes. |
| | | | | | | | Physical FKs `product_variants.product_id`, `stock_movements.variant_id`, `order_items.order_id`, `order_items.variant_id`; `orders.customer_id` is a logical reference to `users.id`. |
| 9 | `erd_commerce.puml` | `erd_commerce.png` | 1358 × 2038 | 0.67 | portrait, `width=0.85\textwidth` | 12.6 | Payment/credit/try-on ERD: `payment_transactions`, `credit_offers`, `credit_ledger`, `tryon_sessions`, `consent_records`. |
| | | | | | | | Per-table notes with unique keys, indexes and check/append-only rules; cross-figure note points at `users.id` and `orders.id` in the other ERDs. |
| 10 | `erd_governance.puml` | `erd_governance.png` | 1478 × 2029 | 0.73 | portrait, `width=0.85\textwidth` | 11.6 | Returns/approvals/promotions/config ERD: `return_cases`, `approval_requests`, `promotions`, `vip_tier_configs`, `system_configs` (+ `orders` reference). |
| | | | | | | | `return_cases.order_id` physical FK; `approval_requests.target_entity + target_id` polymorphic; `tier` and `config_key` are non-UUID PKs. |
| 11 | `arch_overview.puml` | `arch_overview.png` | 2322 × 2001 | 1.16 | landscape, `width=0.95\textwidth` | 7.7 | System component diagram: Browser SPA → nginx → Spring Boot API → PostgreSQL / object storage, with external providers behind ports. |
| | | | | | | | Shows filters, controllers, services, repositories/JPA, `@Scheduled` jobs, `GlobalExceptionHandler`; connectors labelled HTTPS/JSON `/api/v1`, proxy `/api/`, JDBC, S3 API, HMAC-SHA512 callback, multipart, HttpOnly cookie; legend documents the private bucket and the two image-proxy endpoints. |
| 12 | `deploy_topology.puml` | `deploy_topology.png` | 2849 × 1781 | 1.60 | landscape, full `\textwidth` | 8.2 | Deployment diagram: pilot host compose project (`db`, `rustfs`, `backend`, `frontend`, volumes `pg_data`/`rustfs_data`) next to the production variant. |
| | | | | | | | Ports 3000/8080/5432/9000/9001, healthchecks, env-var-only secrets; production drops RustFS, publishes no backend port, uses managed S3/R2 behind TLS. |
| 13 | `flow_storefront.puml` | `flow_storefront.png` | 2218 × 2206 | 1.01 | portrait, `width=0.95\textwidth` | 7.7 | Storefront screen flow with real routes: `/` → `/products/:slug` → `/cart` → `/checkout` → confirmation or `/payment/mock/:txnId` → `/payment/result` → `/track`. |
| | | | | | | | Also `/login`, `/register` → phone OTP → `/account` (profile/orders/try-on/privacy), `/credits` → payment, and the try-on consent → upload → PROCESSING → result chain; notes mark guest vs customer boundaries and that credits are granted by the callback only. |
| 14 | `flow_backoffice.puml` | `flow_backoffice.png` | 2830 × 1841 | 1.54 | landscape, `width=0.95\textwidth` | 8.9 | Back-office screen flow using the real sidebar labels and routes: `/admin` dashboard → Orders → order detail drawer (confirm/prepare/ship/complete), Products → product form → variant matrix, Inventory → intake → movement log, Returns → inspection, Approvals, Promotions/VIP, Users, System settings. |
| | | | | | | | Role gates labelled STAFF / MANAGER / ADMIN; shows where an approval request is created (refund, stock adjustment, price change, promotion activation, credit adjustment) and where it is decided; `reviewed_by ≠ requested_by` enforced by `ApprovalService`. |

## Deliberate splits (and why)

| Original request | What was produced | Reason |
|---|---|---|
| `class_services.puml` (47 beans, 42 edges) | `class_services_{a,b,c}.puml` | One 1952 × 1952 render printed the method signatures at 5.2 pt and class names at 7.1 pt. The 47 beans form six disjoint connected components, so they were grouped into three edge-disjoint slices (no cross-slice edge, no duplicated bean) and drawn left-to-right without method signatures, which live in Table 34. Each panel now prints at ≈ 10 pt. The superseded source and PNG were deleted so the folder has no ambiguity. |
| `class_domain_commerce.puml` (10 entities) | `class_domain_payments.puml` + `class_domain_governance.puml` | One 10-class diagram rendered 2399 × 3136 (eff ≈ 6.1 pt at portrait width). Split by cohesion (money/credits/try-on vs returns/approvals/config); both now ≥ 11 pt. The superseded source and PNG were deleted so the folder has no ambiguity. |
| `erd.puml` (17 tables) | `erd_core.puml` + `erd_commerce.puml` + `erd_governance.puml` | A single 17-table ERD cannot be legible on A4 (the first attempt exceeded 4000 px and 3300 px tall). Three ERDs of 6 / 5 / 5 tables stay ≤ 2466 px and ≥ 8.4 pt. Cross-figure references are stated in each legend: `orders.customer_id → users.id`, `payment_transactions.payer_user_id → users.id`, `credit_ledger.user_id → users.id`, `tryon_sessions.product_id → products.id`, `return_cases.order_id → orders.id`, `payment_transactions.target_id → orders.id (ORDER)`. |
| — | 4 extra figures (`arch_overview`, `deploy_topology`, `flow_storefront`, `flow_backoffice`) | Requested by the Chapter 4 lead after the initial package/class/ERD set. |

No `\begin{landscape}` is strictly required if the suggested `width=` is honoured; figures 1–3 and 8–14 are more readable on a landscape page.

## Entity mappings that were ambiguous and how they were drawn

1. **`StorageAdapter` selection is not `@ConditionalOnProperty`.** `InMemoryStorageAdapter` is `@Profile("test")`, `S3StorageAdapter` is `@Profile("!test")`; only AI and OTP use `@ConditionalOnProperty` (`app.ai.provider`, `app.otp.provider` with `matchIfMissing = true`). The old design doc's "storage provider property" wording does not exist in code (`StorageProperties` has no `provider` field) — the diagram shows the profile switch.
2. **Payment adapters are unconditional beans.** `MockPaymentAdapter` and `VnPaySandboxAdapter` are both `@Service`; there is no `@ConditionalOnProperty` on either. `PaymentService` chooses per request from `app.payment.provider` (and rejects a mock callback when the provider is `vnpay`). Drawn accordingly.
3. **`DeliveryAdapter` is a dead port.** `ManualDeliveryAdapter` is a `@Service`, but no service injects `DeliveryAdapter` (shipment data is captured directly on `Order`). It is shown and flagged as unused rather than omitted.
4. **`Order.customerId` and `OtpVerification.userId` are plain `UUID` columns, not JPA relations** — no FK exists. Drawn as a dashed logical association, not a physical one; guest checkout is why `customer_id` is nullable.
5. **Polymorphic references.** `PaymentTransaction.targetType/targetId` and `ApprovalRequest.targetEntity/targetId` have no FK. The class diagrams draw representative dashed links and a note listing the allowed targets; the ERDs show the same with `..o{`.
6. **Unique-constraint names differ from the task brief.** The real name is `uk_variant_product_size_color` (not `uq_product_variants_product_size_color`); `User`/`Product`/`Order` etc. rely on JPA `unique = true`, which Hibernate auto-names. Notes use the real explicit names and mark column-level uniqueness with `UQ`.
7. **`VipTierConfig` primary key is the enum `VipTier`** persisted as `varchar(20)` (`@Enumerated(EnumType.STRING)` on `@Id`), and **`SystemConfig` PK is `config_key`** (`String`) — no UUIDs.
8. **`TryOnSession.product_id` is a nullable FK** (`@ManyToOne(optional = true)`), unlike every other FK in the schema; the ERD shows `|o--o{`.
9. **Text columns.** `description`, `size_chart_json`, `raw_callback_json`, `evidence_urls_json`, `payload_json` are `columnDefinition = "TEXT"`; all other strings have explicit `length`, shown as `varchar(n)`.
10. **Timestamps.** All JPA `Instant` fields map to `timestamp with time zone` (shown as `timestamptz`); `spring.jpa.properties.hibernate.jdbc.time_zone=UTC`.
