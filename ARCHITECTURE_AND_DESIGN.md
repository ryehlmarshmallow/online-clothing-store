# Online Clothing Store System — Architecture & Detailed Design Specification

**Course / Group Reference:** System Analysis & Design (Course ID: 175881 / IT3120E) — Group 04  
**Architecture Style:** Layered REST API + Single-Page Application (SPA) with Hexagonal External Adapters  
**Repository Structure:** Monorepo (`backend/`, `frontend/`, `docker-compose.yml`, `docker-compose.prod.yml`)

> **Report framing.** The SAD report under `report/` is a pre-implementation design specification, not an as-built record of this repository. This document is the engineering design reference; the *Report Editorial Contract (Design-First Framing)* in `report/README.md` governs what may be cited in the report.

---

## 1. Verified Stable Tech Stack (November 2026)

All versions below are verified stable releases chosen for mutual compatibility and long-term maintenance:

| Layer | Technology | Pinned Version | Notes / Conflict Prevention |
| :--- | :--- | :--- | :--- |
| **Backend Runtime** | Eclipse Temurin JDK | `25` (LTS) | `eclipse-temurin:25-jdk-alpine` (build) / `25-jre-alpine` (runtime). |
| **Backend Framework** | Spring Boot | `4.1.3` | Recommended production branch (OSS support through July 31, 2027). Built on Spring Framework 7.0.x, Spring Security 7, Hibernate 7, and **Jackson 3 (`tools.jackson.*`)**. |
| **Build Tool** | Apache Maven | `3.9.9` | Use Maven Wrapper (`./mvnw`) inside `backend/`. |
| **Persistence & Schema** | Spring Data JPA + Hibernate 7 | Managed by Boot `4.1.3` | `spring.jpa.hibernate.ddl-auto=update` (no Flyway). Entities act as the single source of truth; demo data inserted by an idempotent `ApplicationRunner` startup seeder. |
| **Database** | PostgreSQL | `postgres:18-alpine` | Stable PostgreSQL 18.7 line. If any local environment or driver compatibility issue occurs, safely fall back to `postgres:17-alpine`. |
| **Authentication** | Spring Security 7 + OAuth2 JOSE | Managed by Boot `4.1.3` | Stateless HS256 JWT issued via BOM-managed `NimbusJwtEncoder`/`NimbusJwtDecoder` stored in an `HttpOnly`, `SameSite=Lax` cookie (also accepts `Authorization: Bearer` for Swagger UI). Avoids Jackson 2/3 transitive clashes from third-party JWT libraries. |
| **Object Storage (Code)** | AWS SDK for Java v2 (`s3`) | `software.amazon.awssdk:s3:2.59.6` | Single `S3StorageAdapter` (`forcePathStyle(true)` for local S3 endpoints) + `InMemoryStorageAdapter` for unit tests. Auto-creates the bucket on startup if missing. |
| **Object Storage (Local Demo)** | RustFS | `rustfs/rustfs:latest` | Apache 2.0 drop-in S3-compatible server (replaces discontinued MinIO Community Docker images). Runs **only** in `docker-compose.yml` (`:9000` API, `:9001` Console). Production (`docker-compose.prod.yml`) omits RustFS and connects directly to AWS S3 / Cloudflare R2. |
| **API Docs** | SpringDoc OpenAPI | `org.springdoc:springdoc-openapi-starter-webmvc-ui:3.2.1` | Native Spring Boot 4 + Jackson 3 support. Exposes `/v3/api-docs` and `/swagger-ui.html`. |
| **Frontend Runtime** | Node.js | `node:24-alpine` (`24.22.3` LTS) | Broad native/plugin compatibility across Vite 8, Tailwind v4, and Vitest. |
| **Frontend Framework** | React + TypeScript | `react@19.3.0`, `typescript@5.8.3` | Strict TypeScript (`"strict": true`). |
| **Frontend Bundler** | Vite | `vite@8.3.8` | Latest stable Vite 8 (unified Rolldown bundler, actively patched). |
| **Styling & UI** | Tailwind CSS + shadcn/ui + Lucide | `tailwindcss@4.3.5`, `@tailwindcss/vite@4.3.5`, `lucide-react` | CSS-first Tailwind v4 (`@import "tailwindcss";`, no legacy v3 `tailwind.config.js`). |
| **Client State & Forms** | TanStack Query + React Router + RHF + Zod | `@tanstack/react-query@5`, `react-router@7`, `react-hook-form@7`, `zod@3` | Server-state caching, role-guarded routing, schema-validated forms. Guest cart persisted in `localStorage` and revalidated server-side at checkout. |
| **Testing** | JUnit 5 + Testcontainers + Vitest | Managed by Boot / `vitest@5.1.1` | Covers $N=20$ concurrent stock reservation, duplicate webhook idempotency, operating-hours expiry, and zero-charge AI failure reversal. |

---

## 2. Monorepo Directory Structure

```text
online-clothing-store/
├── docker-compose.yml                 # Local & demo stack: db, rustfs (S3), backend, frontend
├── docker-compose.prod.yml            # Production stack: db, backend, frontend (connects to external S3/R2)
├── .env.example                       # Environment variables template (dev & prod S3 settings)
├── README.md                          # Startup, demo credentials, and troubleshooting guide
├── backend/
│   ├── Dockerfile                     # Multi-stage Maven build -> Temurin 25 JRE Alpine
│   ├── pom.xml
│   └── src/
│       ├── main/
│       │   ├── java/com/store/clothing/
│       │   │   ├── ClothingStoreApplication.java
│       │   │   ├── config/            # SecurityConfig, JwtConfig, S3Config, OpenApiConfig, DataSeeder
│       │   │   ├── common/            # ApiError, PageResponse, GlobalExceptionHandler, OperatingHoursCalculator
│       │   │   ├── security/          # JwtCookieAuthFilter, AuthCookieService, RateLimitFilter, UserPrincipal
│       │   │   ├── domain/
│       │   │   │   ├── entity/        # JPA @Entity classes (source of truth for Hibernate ddl-auto=update)
│       │   │   │   └── enums/         # Role, OrderStatus, PaymentMethod, LedgerEntryType, ApprovalType, etc.
│       │   │   ├── repository/        # Spring Data JPA repositories + atomic conditional @Modifying SQL
│       │   │   ├── dto/
│       │   │   │   ├── request/       # Jakarta Validation (@NotBlank, @Min, @Pattern) request records
│       │   │   │   └── response/      # Clean response records
│       │   │   ├── service/           # Business logic & @Transactional boundaries
│       │   │   ├── controller/
│       │   │   │   ├── storefront/    # Public, Auth, Catalog, Orders, TryOn, Credits, Media proxy (/api/v1/...)
│       │   │   │   ├── admin/         # Back-office REST controllers (/api/v1/admin/...)
│       │   │   │   └── webhook/       # Payment & Delivery callbacks (/api/v1/webhooks/...)
│       │   │   ├── adapter/
│       │   │   │   ├── ai/            # AiTryOnAdapter + MockAiTryOnAdapter + HttpAiTryOnAdapter
│       │   │   │   ├── payment/       # PaymentGatewayAdapter + MockPaymentAdapter + VnPaySandboxAdapter
│       │   │   │   ├── storage/       # StorageAdapter + S3StorageAdapter (+ InMemoryStorageAdapter for tests)
│       │   │   │   ├── otp/           # SmsOtpAdapter + MockSmsOtpAdapter
│       │   │   │   └── delivery/      # DeliveryAdapter + ManualDeliveryAdapter
│       │   │   └── scheduler/         # StockReservationExpiryJob, TryOnImageRetentionJob
│       │   └── resources/
│       │       ├── application.yml
│       │       └── application-docker.yml
│       └── test/
│           └── java/com/store/clothing/
│               ├── InventoryConcurrencyTest.java     # N=20 concurrent reservation test (NFR-07)
│               ├── PaymentIdempotencyTest.java       # Duplicate webhook callback test (NFR-07)
│               ├── OperatingHoursCalculatorTest.java # 09:00-21:00 carry-over hold test (FR-13)
│               └── TryOnCreditReversalTest.java      # Zero-charge on AI failure/timeout test (FR-23)
└── frontend/
    ├── Dockerfile                     # Multi-stage Node 24 Vite build -> Nginx Alpine SPA + /api proxy
    ├── nginx.conf                     # SPA history fallback + reverse proxy /api/ -> http://backend:8080/api/
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── app/                       # Router, QueryClientProvider, AuthProvider, CartProvider (localStorage)
        ├── lib/                       # apiClient (credentials: 'include'), formatters (VND, dates), utils
        ├── types/                     # TypeScript interfaces matching backend DTOs
        ├── components/
        │   ├── ui/                    # shadcn/ui primitives (Button, Dialog, Table, Badge, Tabs, Sheet, etc.)
        │   ├── layout/                # StorefrontHeader, MobileNavDrawer, AdminSidebar
        │   └── shared/                # StatusBadge, PriceDisplay, EmptyState, ConfirmDialog
        └── features/
            ├── auth/                  # LoginPage, RegisterPage, PhoneOtpModal, ProtectedRoute
            ├── catalog/               # CatalogPage, ProductDetailPage, VariantMatrixSelector, SizeGuideModal
            ├── cart/                  # CartDrawer, CartPage
            ├── checkout/              # CheckoutPage, MockPaymentPage, OrderConfirmationPage, OrderTrackingPage
            ├── tryon/                 # VirtualTryOnModal, ConsentGateStep, TryOnHistoryTab
            ├── credits/               # CreditShopPage, CreditLedgerTable
            ├── account/               # ProfilePage, CustomerOrdersPage, ReturnRequestModal
            └── admin/
                ├── dashboard/         # AnalyticsReportPage (KPI cards, revenue vs AI cost 40% alert, CSV export)
                ├── products/          # AdminProductListPage, ProductFormModal, VariantMatrixEditor
                ├── inventory/         # StockIntakePage, StockMovementLogPage
                ├── orders/            # FulfillmentQueuePage, OrderDetailDrawer
                ├── returns/           # ReturnInspectionPage
                ├── approvals/         # ManagerApprovalQueuePage
                ├── promotions/        # VipAndPromotionsPage
                └── system/            # UsersAndRolesPage, SystemConfigPage
```

---

## 3. JPA Entity Model & Constraints (Source of Truth for Hibernate `ddl-auto: update`)

Because Hibernate auto-creates and updates PostgreSQL tables from `@Entity` classes, every entity must explicitly declare `@Table(name = ..., uniqueConstraints = ...)`, `@Column(nullable = false, unique = ...)`, and Hibernate `@Check` constraints where needed. All monetary amounts use `Long` (integer VND, e.g., `20000L`). All timestamps use `Instant`.

### Core Entities (`com.store.clothing.domain.entity`)
1. **`User` (`users`)**
   * `UUID id` (`@GeneratedValue(strategy = GenerationType.UUID)`), `String email` (unique), `String phone` (unique, not null), `boolean phoneVerified`, `String passwordHash` (BCrypt), `String fullName`, `Role role` (`CUSTOMER`, `STAFF`, `MANAGER`, `ADMIN`), `boolean freeTryOnGranted`, `long cumulativeSpendVnd`, `VipTier vipTier` (`STANDARD`, `SILVER`, `GOLD`, `DIAMOND`), `boolean active`, `Instant createdAt`, `Instant updatedAt`.
2. **`OtpVerification` (`otp_verifications`)**
   * `UUID id`, `UUID userId`, `String phone`, `String otpCode`, `int attempts`, `Instant expiresAt`, `Instant verifiedAt`, `Instant createdAt`.
3. **`Product` (`products`)**
   * `UUID id`, `String slug` (unique), `String name`, `String category`, `String description` (`@Column(columnDefinition = "TEXT")`), `String fabricSpecs`, `String sizeChartJson` (`@Column(columnDefinition = "TEXT")`), `long basePriceVnd` (`@Check(constraints = "base_price_vnd >= 0")`), `String thumbnailKey`, `String garmentTryOnKey`, `ProductStatus status` (`ACTIVE`, `HIDDEN`), `Instant createdAt`, `Instant updatedAt`.
4. **`ProductVariant` (`product_variants`)**
   * `UUID id`, `@ManyToOne Product product`, `String sku` (unique), `String size`, `String color`, `String colorHex`, `Long priceOverrideVnd`, `int stockQty`, `int reservedQty`, `boolean active`, `@Version long version`.
   * Constraints: `@Table(uniqueConstraints = @UniqueConstraint(columnNames = {"product_id", "size", "color"}))` and `@Check(constraints = "stock_qty >= 0 AND reserved_qty >= 0 AND reserved_qty <= stock_qty")`.
5. **`StockMovement` (`stock_movements`)**
   * `UUID id`, `@ManyToOne ProductVariant variant`, `StockMovementType movementType` (`INTAKE`, `RESERVE`, `RELEASE`, `FULFILL_DEDUCT`, `RETURN_RESTOCK`, `MANAGER_ADJUST`), `int quantityDelta`, `String referenceCode`, `String note`, `UUID performedBy`, `Instant createdAt`.
6. **`Promotion` (`promotions`) & `VipTierConfig` (`vip_tier_configs`)**
   * `Promotion`: `UUID id`, `String code` (unique), `String name`, `int discountPercent` (`@Check(constraints = "discount_percent BETWEEN 1 AND 90")`), `Instant startsAt`, `Instant endsAt`, `PromotionStatus status` (`PENDING_APPROVAL`, `ACTIVE`, `INACTIVE`).
   * `VipTierConfig`: `@Id VipTier tier`, `long minSpendVnd`, `int discountPercent`.
7. **`Order` (`orders`) & `OrderItem` (`order_items`)**
   * `Order`: `UUID id`, `String orderCode` (unique), `UUID customerId` (nullable for Guest), `String recipientName`, `String recipientPhone`, `String shippingAddress`, `PaymentMethod paymentMethod` (`COD`, `BANK_TRANSFER_QR`, `VNPAY`), `PaymentStatus paymentStatus` (`PENDING`, `PAID`, `FAILED`, `REFUNDED`), `OrderStatus status` (`NEW`, `CONFIRMED`, `PREPARING`, `SHIPPED`, `COMPLETED`, `CANCELLED`, `EXPIRED`), `long subtotalVnd`, `long discountVnd`, `long totalVnd`, `Instant reservationExpiresAt`, `String carrierName`, `String trackingNumber`, `String utmSource`, `String utmCampaign`, `Instant createdAt`, `Instant updatedAt`.
   * `OrderItem`: `UUID id`, `@ManyToOne Order order`, `@ManyToOne ProductVariant variant`, `String productNameSnapshot`, `String skuSnapshot`, `String sizeSnapshot`, `String colorSnapshot`, `long unitPriceVnd`, `int quantity` (`@Check(constraints = "quantity > 0")`).
8. **`PaymentTransaction` (`payment_transactions`)**
   * `UUID id`, `String idempotencyKey` (unique, not null), `PaymentTargetType targetType` (`ORDER`, `CREDIT_OFFER`), `UUID targetId`, `String provider`, `String gatewayTxnRef` (unique), `long amountVnd`, `PaymentTxnStatus status` (`INITIATED`, `SUCCESS`, `FAILED`), `String rawCallbackJson` (`@Column(columnDefinition = "TEXT")`), `Instant createdAt`, `Instant updatedAt`.
9. **`CreditOffer` (`credit_offers`) & `CreditLedgerEntry` (`credit_ledger`)**
   * `CreditOffer`: `UUID id`, `String code` (unique: `PACK_20`, `PACK_60`, `MONTHLY_150`), `String name`, `CreditOfferType offerType` (`PACK`, `SUBSCRIPTION`), `int credits`, `long priceVnd`, `int validityDays`, `boolean active`.
   * `CreditLedgerEntry` *(append-only)*: `UUID id`, `UUID userId`, `LedgerEntryType entryType` (`GRANT_FREE`, `PURCHASE_PACK`, `PURCHASE_MONTHLY`, `CONSUME_TRYON`, `REVERSAL_FAILURE`, `EXPIRE`, `MANAGER_ADJUSTMENT`), `int creditsDelta`, `Instant expiresAt`, `String idempotencyKey` (unique), `String referenceId`, `String note`, `Instant createdAt`. A `CONSUME_TRYON` row carries the `expiresAt` of the lot that funded it (null for non-expiring free/manager credits), so an expired pack and the consumptions it paid for leave the active balance together.
10. **`ConsentRecord` (`consent_records`) & `TryOnSession` (`tryon_sessions`)**
    * `ConsentRecord`: `UUID id`, `UUID userId`, `String policyVersion`, `String purpose`, `Instant consentedAt`, `Instant withdrawnAt`.
    * `TryOnSession`: `UUID id`, `UUID userId`, `@ManyToOne Product product`, `UUID consentId`, `String inputStorageKey`, `Instant inputExpiresAt`, `String outputStorageKey`, `Instant outputExpiresAt`, `TryOnStatus status` (`PROCESSING`, `SUCCEEDED`, `FAILED`, `TIMEOUT`, `DELETED`), `String providerName`, `Integer latencyMs`, `int estimatedCostVnd`, `UUID creditLedgerId`, `String errorMessage`, `Instant createdAt`.
11. **`ReturnCase` (`return_cases`)**
    * `UUID id`, `String caseCode` (unique), `@ManyToOne Order order`, `ReturnCaseType caseType` (`EXCHANGE`, `REFUND`), `String reasonCode`, `String customerNote`, `String evidenceUrlsJson`, `InspectionStatus inspectionStatus` (`PENDING`, `PASSED`, `FAILED`), `String inspectionNote`, `UUID inspectedBy`, `UUID replacementVariantId`, `Long refundAmountVnd`, `ReturnCaseStatus status` (`OPEN`, `AWAITING_MANAGER`, `APPROVED`, `REJECTED`, `CLOSED`), `Instant createdAt`, `Instant updatedAt`.
    * A passed `REFUND` moves to `AWAITING_MANAGER` with a bounded refund amount (`0..order.totalVnd`). A passed `EXCHANGE` is finalized at inspection: returned items are restocked, one unit of the replacement variant is deducted, both movements are recorded, and the case closes.
12. **`ApprovalRequest` (`approval_requests`) & `SystemConfig` (`system_configs`)**
    * `ApprovalRequest`: `UUID id`, `ApprovalType requestType` (`REFUND`, `STOCK_ADJUSTMENT`, `PRICE_CHANGE`, `PROMOTION_ACTIVATION`, `CREDIT_ADJUSTMENT`), `String targetEntity`, `UUID targetId`, `String payloadJson` (`@Column(columnDefinition = "TEXT")`), `String justification`, `UUID requestedBy`, `ApprovalStatus status` (`PENDING`, `APPROVED`, `REJECTED`), `UUID reviewedBy`, `String reviewNote`, `Instant reviewedAt`, `Instant createdAt`. A reviewer must be independent: `requestedBy` may not approve or reject their own request. STAFF base-price and variant `priceOverrideVnd` changes create `PRICE_CHANGE` requests instead of applying immediately.
    * `SystemConfig`: `@Id String configKey`, `String configValue`, `String description`, `Instant updatedAt`.

---

## 4. Storage, Image Proxying & Privacy Architecture

* **Single Bucket & Single Adapter:** `S3StorageAdapter` connects to RustFS in `docker-compose.yml` (`S3_ENDPOINT=http://rustfs:9000`, `S3_PATH_STYLE=true`) and to AWS S3 / Cloudflare R2 in production (`docker-compose.prod.yml`) via environment variables only. On startup, `S3StorageAdapter` ensures the configured bucket (`clothing-store-media`) exists.
* **Key Namespaces:**
  * `public/products/{slug}/...` — product catalog thumbnails and garment lookbook images.
  * `private/tryon/{userId}/{sessionId}/input.jpg` — customer portrait photo (TTL: 24 hours).
  * `private/tryon/{userId}/{sessionId}/output.jpg` — AI try-on visualization (TTL: 7 days).
* **Backend Image Proxy (Why No Direct Browser-to-RustFS URLs):**
  * **Private try-on images:** Served strictly via `GET /api/v1/tryon/sessions/{id}/image?type=input|output`. Spring Boot verifies `session.userId == currentUser.id`, streams the object bytes from S3/RustFS with `Cache-Control: private, no-store`, and prevents Docker DNS (`rustfs:9000`) or CORS failures in the browser.
  * **Public product images:** Served via `GET /api/v1/media/public/{*key}` with `Cache-Control: public, max-age=86400`, keeping the S3 bucket completely private with zero public bucket policies required.

---

## 5. Critical Domain Algorithms & Invariants

1. **Atomic Inventory Reservation (`UC-05`, `NFR-07`):**
   * Execute single-statement conditional JPQL/SQL inside `@Transactional`:
     ```sql
     UPDATE product_variants
     SET reserved_qty = reserved_qty + :qty, version = version + 1
     WHERE id = :variantId AND active = TRUE AND (stock_qty - reserved_qty) >= :qty
     ```
   * If updated row count `== 0`, throw `InsufficientStockException` (`409 Conflict`) to roll back the entire order transaction.
2. **2-Operating-Hour Hold Calculator (`FR-13`, `09:00–21:00`):**
   * `OperatingHoursCalculator.calculateExpiry(ZonedDateTime start, Duration holdDuration, LocalTime open, LocalTime close)`:
     * Clamps timestamps before `09:00` to `09:00` today; clamps timestamps at/after `21:00` to `09:00` tomorrow.
     * Consumes available operating minutes until `21:00` and carries remaining minutes to `09:00` the next day.
   * `StockReservationExpiryJob` runs every 60 seconds (`@Scheduled(fixedDelay = 60000)`), expires overdue `NEW` orders, decrements `reserved_qty`, and records `RELEASE` stock movements.
3. **Zero-Charge Try-On Execution (`UC-07`, `FR-23`, `NFR-02`):**
   * Enforce: verified phone $\rightarrow$ active consent record $\rightarrow$ rate limit $\rightarrow$ active credit balance $\ge 1$.
   * Upload portrait to S3 (`inputExpiresAt = now + 24h`).
   * Call `AiTryOnAdapter.generate(...)` with a configurable timeout (default `90s`, `ai_timeout_seconds`) using a virtual-thread `Future.get(timeout, TimeUnit.SECONDS)`.
   * Deduct 1 credit (`CONSUME_TRYON`, `creditsDelta = -1`) in `credit_ledger` **only after** generation succeeds and output is saved (`outputExpiresAt = now + 7d`). On any failure or timeout, store `FAILED`/`TIMEOUT` with **0 credit deducted**. Consumption locks the user row, re-checks the balance under the lock, and attributes the `-1` row to the funding lot's expiry; if no credit can be charged the session is stored `FAILED` with no ledger row.
   * **Demo Testing Hook:** In `MockAiTryOnAdapter`, if the uploaded filename contains `fail` (simulates provider error) or `timeout` (simulates timeout), throw cleanly so evaluators can live-test the zero-charge guarantee. An unreadable portrait also fails cleanly without charging.
4. **Idempotent Payment Callbacks (`UC-05`, `UC-08`, `NFR-07`):**
   * Lock `payment_transactions` row by `idempotency_key` (`@Lock(LockModeType.PESSIMISTIC_WRITE)`). If already `SUCCESS`, return `200 OK` immediately without duplicating order transitions or credit grants.
   * `POST /webhooks/payment/mock-confirm` and the mock simulator are only honored when `app.payment.provider=mock`, and a mock callback may never transition a transaction whose `provider` is `vnpay`. VNPay callbacks always require a valid HMAC-SHA512 signature and an amount match.
5. **Retention Cleanup Job (`NFR-05`, `UC-09`):**
   * `TryOnImageRetentionJob` runs hourly (`@Scheduled(fixedDelay = 3600000)`), deletes expired input/output objects from S3/RustFS via `StorageAdapter.deleteObject`, clears storage keys, and marks purged sessions cleanly.

---

## 6. REST API Surface (`/api/v1`)

* **Auth & OTP:** `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/otp/send`, `POST /auth/otp/verify`, `GET /auth/me`
* **Catalog & Media:** `GET /products` (q, category, size, color, minPrice, maxPrice, sort, page), `GET /products/{slug}`, `GET /media/public/{*key}`, `POST /referrals/track`
* **Orders & Returns:** `POST /orders/checkout`, `GET /orders/track?orderCode=...&phone=...`, `GET /orders/my`, `POST /orders/{id}/cancel`, `POST /orders/{id}/returns`
* **Virtual Try-On & Privacy:** `GET /privacy/consent`, `POST /privacy/consent`, `POST /privacy/consent/withdraw`, `POST /tryon/generate` (`multipart/form-data`), `GET /tryon/history`, `GET /tryon/sessions/{id}/image?type=input|output`, `DELETE /tryon/sessions/{id}/images`
* **Credits & Billing:** `GET /credits/offers`, `GET /credits/balance`, `POST /credits/purchase`
* **Webhooks:** `GET|POST /webhooks/payment/vnpay`, `POST /webhooks/payment/mock-confirm` (mock-confirm is rejected unless `app.payment.provider=mock`)
* **Back-Office (`/admin`):**
  * `GET/POST/PUT /admin/products`, `POST/PUT /admin/products/{id}/variants`
  * `POST /admin/inventory/intake`, `POST /admin/inventory/adjustments`, `GET /admin/inventory/movements`
  * `GET /admin/orders`, `PATCH /admin/orders/{id}/confirm`, `PATCH /admin/orders/{id}/prepare`, `PATCH /admin/orders/{id}/ship`, `PATCH /admin/orders/{id}/complete`
  * `GET /admin/returns`, `PATCH /admin/returns/{id}/inspect`
  * `GET /admin/approvals`, `POST /admin/approvals/{id}/approve`, `POST /admin/approvals/{id}/reject`
  * `GET/POST /admin/promotions`, `GET/PUT /admin/vip-tiers`
  * `GET /admin/reports/summary`, `GET /admin/reports/export.csv`
  * `GET /admin/users`, `PATCH /admin/users/{id}/role`, `GET/PUT /admin/configs`

---

## 7. UI & UX Design Rules (Clean Retail & Operational Standard)

* **Visual Style:** Clean, normal contemporary retail and admin UI built with `shadcn/ui`, neutral zinc/slate surface palette, crisp `1px` borders, clear typographic hierarchy, and `tabular-nums` for all VND prices and stock counters.
* **Strict No-Slop Rule:** Zero emojis anywhere in UI components, headings, buttons, badges, toast messages, empty states, or seed data. Use consistent `lucide-react` icons (`16px`–`20px`) only.
* **Responsive Layouts:**
  * Storefront: mobile-first (`375px` product grid, clean size/color swatches, sticky action bar on Product Detail & Checkout, slide-over Cart Drawer) scaling seamlessly to desktop (`1280px`).
  * Back-Office (`/admin`): collapsible role-filtered sidebar (`STAFF`, `MANAGER`, `ADMIN`), filterable tables, and slide-over drawers for order fulfillment, return inspection, and approval review.

---

## 8. Docker Topology (`docker-compose.yml` vs. `docker-compose.prod.yml`)

* **`docker-compose.yml` (Localhost / Course Demo):**
  1. `db`: `postgres:18-alpine` (port `5432`, healthcheck `pg_isready`, named volume `pg_data`)
  2. `rustfs`: `rustfs/rustfs:latest` (port `9000` S3 API, port `9001` Console, healthcheck `curl -f http://localhost:9000/health`, named volume `rustfs_data`)
  3. `backend`: `./backend/Dockerfile` (port `8080`, depends on `db` & `rustfs` healthy, points `S3_ENDPOINT=http://rustfs:9000`)
  4. `frontend`: `./frontend/Dockerfile` (port `3000`, Nginx serves built Vite SPA and reverse-proxies `/api/` to `http://backend:8080/api/`)
* **`docker-compose.prod.yml` (Production Pilot):**
  * Runs `db`, `backend`, and `frontend` only—no `rustfs` container. Reads real cloud S3 / Cloudflare R2 credentials (`S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`) from `.env`.