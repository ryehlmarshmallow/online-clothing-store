# Backend Inventory — Verified Implementation Facts

> **Internal working note.** This file records source-level inventories, capture mechanics or diagram build data for the report team. It is not report content: the report is a pre-implementation design specification, and report prose must not cite these counts, test results or capture details. See `report/README.md` for the Report Editorial Contract.

Scope: `backend/` only (Spring Boot API). Every statement below was read from the committed sources at commit `667424f` ("fix: harden payments, credits, returns, and reporting"). No class, field, endpoint, constant or property in this file is inferred; where something is absent the text says **not implemented**.

Paths are relative to `backend/src/main/java/com/store/clothing/` unless prefixed otherwise. Citation form `File.java:12-34` refers to that file in the package named by the section. Config files are cited as `resources/application.yml`.

Verified test evidence: `backend/target/surefire-reports/` (run timestamp 2026-11-28 10:06) contains 18 report files totalling **40 tests, 0 failures, 0 errors, 0 skipped**.

---

## 1. Stack & configuration facts
### 1.1 Runtime / framework versions
| Item | Value | Evidence |
| :--- | :--- | :--- |
| Java | 25 (`<java.version>25</java.version>`) | `backend/pom.xml:20` |
| Spring Boot | 4.1.3 (`spring-boot-starter-parent`) | `backend/pom.xml:9-13` |
| Maven modules | **one** module, `com.store:clothing-store-backend:1.0.0` (no parent aggregator, no submodules) | `backend/pom.xml:15-18` |
| Hibernate | managed by Boot 4.1.3 (Hibernate 7 line; no explicit version) | pom has no Hibernate pin |
| Spring Security | managed by Boot 4.1.3 (Security 7; lambda DSL, `@EnableMethodSecurity`) | `config/SecurityConfig.java:27-29` |
| Jackson | Jackson 3 (`tools.jackson.databind.ObjectMapper` imported by `PaymentService`) | `service/PaymentService.java:35` |
| Spring Data JPA | `spring-boot-starter-data-jpa` | `backend/pom.xml:37-40` |
| Bean Validation | `spring-boot-starter-validation` (Jakarta Validation) | `backend/pom.xml:49-52` |
| JOSE/JWT | `spring-boot-starter-oauth2-resource-server` (`NimbusJwtEncoder`/`NimbusJwtDecoder`) | `backend/pom.xml:53-56`, `config/JwtConfig.java` |
| Database driver | `org.postgresql:postgresql` (runtime, version managed) | `backend/pom.xml:58-62` |
| Object storage SDK | `software.amazon.awssdk:s3:2.59.6` | `backend/pom.xml:21,64-68` |
| API docs | `org.springdoc:springdoc-openapi-starter-webmvc-ui:3.2.1` | `backend/pom.xml:22,70-74` |
| Lombok | managed by Boot (no explicit version; `proc=full` + `annotationProcessorPaths`) | `backend/pom.xml:76-82,100-112` |
| Test | `spring-boot-starter-test`; `org.testcontainers:testcontainers-postgresql:2.0.5` | `backend/pom.xml:28,84-95` |
| Build image | `eclipse-temurin:25-jdk-alpine`, runtime `eclipse-temurin:25-jre-alpine` | `backend/Dockerfile:3,17` |
| Container port | 8080, `EXPOSE 8080`, healthcheck `GET /api/v1/products` | `backend/Dockerfile:29-32` |

Deliberate note in the POM: Testcontainers 2.x artifact is `org.testcontainers:testcontainers-postgresql` because the legacy 1.x `org.testcontainers:postgresql` cannot talk to Docker Engine 29+ (`backend/pom.xml:23-27`). Integration tests launch `postgres:18-alpine` (`src/test/java/com/store/clothing/AbstractIntegrationTest.java:16`).

### 1.2 Dependencies (complete list from `backend/pom.xml`)
| GroupId:ArtifactId | Version | Scope |
| :--- | :--- | :--- |
| `org.springframework.boot:spring-boot-starter-web` | Boot-managed | compile |
| `org.springframework.boot:spring-boot-starter-data-jpa` | Boot-managed | compile |
| `org.springframework.boot:spring-boot-starter-security` | Boot-managed | compile |
| `org.springframework.boot:spring-boot-starter-validation` | Boot-managed | compile |
| `org.springframework.boot:spring-boot-starter-oauth2-resource-server` | Boot-managed | compile |
| `org.postgresql:postgresql` | Boot-managed | runtime |
| `software.amazon.awssdk:s3` | 2.59.6 | compile |
| `org.springdoc:springdoc-openapi-starter-webmvc-ui` | 3.2.1 | compile |
| `org.projectlombok:lombok` | Boot-managed | optional |
| `org.springframework.boot:spring-boot-starter-test` | Boot-managed | test |
| `org.testcontainers:testcontainers-postgresql` | 2.0.5 | test |

No other dependencies exist: no Flyway/Liquibase, no MapStruct, no Redis, no Actuator, no spring-boot-starter-mail, no SMS SDK.

### 1.3 `app.*` properties — `resources/application.yml`
| Key | Value / env reference | Default | Bound by |
| :--- | :--- | :--- | :--- |
| `app.jwt.secret` | `${JWT_SECRET:...}` | `local-development-only-secret-change-me-please-32bytes` | `JwtProperties.secret` |
| `app.jwt.ttl-hours` | `24` (literal) | 24 | `JwtProperties.ttlHours` |
| `app.jwt.cookie-secure` | `${COOKIE_SECURE:false}` | `false` | `JwtProperties.cookieSecure` |
| `app.otp.provider` | `${OTP_PROVIDER:mock}` | `mock` | `OtpProperties.provider` |
| `app.otp.ttl-minutes` | `5` (literal) | 5 | `OtpProperties.ttlMinutes` |
| `app.storage.endpoint` | `${S3_ENDPOINT:http://localhost:9000}` | `http://localhost:9000` | `StorageProperties.endpoint` |
| `app.storage.region` | `${S3_REGION:us-east-1}` | `us-east-1` | `StorageProperties.region` |
| `app.storage.bucket` | `${S3_BUCKET:clothing-store-media}` | `clothing-store-media` | `StorageProperties.bucket` |
| `app.storage.access-key` | `${S3_ACCESS_KEY:rustfsadmin}` | `rustfsadmin` | `StorageProperties.accessKey` |
| `app.storage.secret-key` | `${S3_SECRET_KEY:rustfsadmin}` | `rustfsadmin` | `StorageProperties.secretKey` |
| `app.storage.path-style` | `${S3_PATH_STYLE:true}` | `true` | `StorageProperties.pathStyle` |
| `app.payment.provider` | `${PAYMENT_PROVIDER:mock}` | `mock` | `PaymentProperties.provider` |
| `app.payment.vnpay.tmn-code` | `${VNPAY_TMN_CODE:DEMO}` | `DEMO` | `PaymentProperties.Vnpay.tmnCode` |
| `app.payment.vnpay.hash-secret` | `${VNPAY_HASH_SECRET:DEMO}` | `DEMO` | `PaymentProperties.Vnpay.hashSecret` |
| `app.payment.vnpay.pay-url` | `${VNPAY_PAY_URL:https://sandbox.vnpayment.vn/paymentv2/vpcpay.html}` | sandbox URL | `PaymentProperties.Vnpay.payUrl` |
| `app.payment.vnpay.return-url` | `${VNPAY_RETURN_URL:http://localhost:3000/payment/result}` | `http://localhost:3000/payment/result` | `PaymentProperties.Vnpay.returnUrl` |
| `app.ai.provider` | `${AI_PROVIDER:mock}` | `mock` | `AiProperties.provider` |
| `app.ai.endpoint` | `${AI_ENDPOINT:}` | empty | `AiProperties.endpoint` |
| `app.ai.api-key` | `${AI_API_KEY:}` | empty | `AiProperties.apiKey` |
| `app.ai.timeout-seconds` | `45` (literal) | 45 | `AiProperties.timeoutSeconds` |
| `app.tryon.monthly-spend-cap-vnd` | `${AI_MONTHLY_SPEND_CAP_VND:5000000}` | 5000000 | **nothing — unbound, see §11** |
| `app.scheduling.enabled` | `${SCHEDULING_ENABLED:true}` | `true` | `@ConditionalOnProperty` on both jobs |
| `app.seed.demo-users` | `${SEED_DEMO_USERS:true}` | `true` | read via `Environment` in `DataSeeder` |
| `app.cors.allowed-origins` | `${CORS_ALLOWED_ORIGINS:http://localhost:5173,http://localhost:3000}` | 2 origins | `CorsProperties.allowedOrigins` |

Non-`app` config in the same file: `spring.application.name=clothing-store`; `spring.datasource.url=${DB_URL:jdbc:postgresql://localhost:5432/clothing_store}`, `username=${DB_USERNAME:clothing}`, `password=${DB_PASSWORD:clothing}`; `spring.jpa.hibernate.ddl-auto=update`, `open-in-view=false`, `hibernate.jdbc.time_zone=UTC`; `spring.servlet.multipart.max-file-size=12MB`, `max-request-size=14MB`; `server.port=${SERVER_PORT:8080}`; `springdoc.api-docs.path=/v3/api-docs`, `springdoc.swagger-ui.path=/swagger-ui.html`.

`@ConfigurationPropertiesScan` on `ClothingStoreApplication` (`ClothingStoreApplication.java:8-11`) registers the records `AiProperties`, `CorsProperties`, `JwtProperties`, `OtpProperties`, `PaymentProperties`, `StorageProperties` (all in `config/`). There is **no** `TryOnProperties`.

### 1.4 `docker` profile overrides — `resources/application-docker.yml`
Activated by `spring.config.activate.on-profile: docker` (compose sets `SPRING_PROFILES_ACTIVE: docker`).

| Key | Docker value |
| :--- | :--- |
| `spring.datasource.url` | `${DB_URL:jdbc:postgresql://db:5432/clothing_store}` |
| `spring.datasource.username` | `${DB_USERNAME:clothing}` |
| `spring.datasource.password` | `${DB_PASSWORD:clothing}` |
| `app.storage.endpoint` | `${S3_ENDPOINT:http://rustfs:9000}` |

Everything else is inherited from `application.yml`.

### 1.5 Environment variables consumed by `application.yml`
`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `SERVER_PORT`, `JWT_SECRET`, `COOKIE_SECURE`, `OTP_PROVIDER`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_PATH_STYLE`, `PAYMENT_PROVIDER`, `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_PAY_URL`, `VNPAY_RETURN_URL`, `AI_PROVIDER`, `AI_ENDPOINT`, `AI_API_KEY`, `AI_MONTHLY_SPEND_CAP_VND`, `SCHEDULING_ENABLED`, `SEED_DEMO_USERS`, `CORS_ALLOWED_ORIGINS`.

Compose additionally passes `SPRING_PROFILES_ACTIVE=docker` (`docker-compose.yml:48`) and forces `SCHEDULING_ENABLED: "true"` and `S3_PATH_STYLE: "true"` in the dev stack (`docker-compose.yml:59,66`); the prod stack defaults `COOKIE_SECURE=true`, `S3_PATH_STYLE=false`, `SEED_DEMO_USERS=false`, `S3_REGION=ap-southeast-1` (`docker-compose.prod.yml:30,32,36,40`).

---

## 2. Package tree (193 `.java` files incl. `ClothingStoreApplication`)
| Package | Files | Responsibility (one line) |
| :--- | ---: | :--- |
| `com.store.clothing` (`ClothingStoreApplication`) | 1 | `@SpringBootApplication` + `@ConfigurationPropertiesScan` + `@EnableScheduling`; `main()` only. |
| `config` | 11 | `SecurityConfig`, `JwtConfig`, `S3Config` (+`@Profile("!test")`), `OpenApiConfig`, `DataSeeder` (`ApplicationRunner`, `@Order(10)`), and six `@ConfigurationProperties` records (`AiProperties`, `CorsProperties`, `JwtProperties`, `OtpProperties`, `PaymentProperties`, `StorageProperties`). |
| `common` | 14 | `ApiException` + 6 typed subclasses (`BadRequest`, `Conflict`, `Forbidden`, `InsufficientStock`, `NotFound`, `Unauthorized`, `RateLimit`), `ApiError`, `GlobalExceptionHandler`, `PageResponse`, `OperatingHoursCalculator`, `PlaceholderImageFactory`, `SecurityUtils` (unused). |
| `security` | 6 | `JwtService`, `JwtCookieAuthFilter`, `AuthCookieService`, `UserPrincipal`, `RateLimitFilter`, `RateLimitService`. |
| `domain.entity` | 17 | JPA entities, one per table (§3). |
| `domain.enums` | 18 | Enum types (`ApprovalStatus`, `ApprovalType`, `CreditOfferType`, `InspectionStatus`, `LedgerEntryType`, `OrderStatus`, `PaymentMethod`, `PaymentStatus`, `PaymentTargetType`, `PaymentTxnStatus`, `ProductStatus`, `PromotionStatus`, `ReturnCaseStatus`, `ReturnCaseType`, `Role`, `StockMovementType`, `TryOnStatus`, `VipTier`). |
| `repository` | 17 | Spring Data JPA interfaces, one per entity; raw SQL for stock/order/report aggregates (§5). |
| `dto.request` | 24 | Immutable records with Jakarta Validation annotations; `ConfigUpdateRequest` is unused. |
| `dto.response` | 26 | Immutable response records; several carry static `from(...)` mappers. |
| `service` | 17 | `OrderService`, `PaymentService`, `CreditService`, `TryOnService`, `ReturnService`, `ApprovalService`, `InventoryService`, `ProductAdminService`, `ProductService`, `ReportService`, `LoyaltyService`, `PromotionService`, `SystemConfigService`, `AuthService`, `OtpService`, `AdminUserService`, `MediaService`. |
| `controller.storefront` | 10 | `AuthController`, `CreditController`, `MediaController`, `OrderController`, `PaymentMockController`, `PrivacyController`, `ProductController`, `PromotionController`, `ReferralController`, `TryOnController`. |
| `controller.admin` | 10 | `AdminApprovalController`, `AdminConfigController`, `AdminCreditController`, `AdminInventoryController`, `AdminOrderController`, `AdminProductController`, `AdminPromotionController`, `AdminReportController`, `AdminReturnController`, `AdminUserController`. |
| `controller.webhook` | 1 | `PaymentWebhookController`. |
| `adapter.ai` | 7 | `AiTryOnAdapter` + `MockAiTryOnAdapter` + `HttpAiTryOnAdapter`, `TryOnRequest`, `TryOnResult`, `TryOnProviderException`, `TryOnTimeoutException`. |
| `adapter.payment` | 5 | `PaymentGatewayAdapter`, `MockPaymentAdapter`, `VnPaySandboxAdapter`, `PaymentInitCommand`, `PaymentInitResult`. |
| `adapter.storage` | 3 | `StorageAdapter`, `S3StorageAdapter` (`@Profile("!test")`), `InMemoryStorageAdapter` (`@Profile("test")`). |
| `adapter.otp` | 2 | `SmsOtpAdapter`, `MockSmsOtpAdapter`. |
| `adapter.delivery` | 2 | `DeliveryAdapter`, `ManualDeliveryAdapter` — **no consumer anywhere**. |
| `scheduler` | 2 | `StockReservationExpiryJob`, `TryOnImageRetentionJob`. |

---

## 3. Entity catalogue (17 `@Entity` classes — source of truth for the ERD)
All ids are `UUID` with `@GeneratedValue(strategy = GenerationType.UUID)` unless stated. All timestamps are `Instant`. "NO" in *null* means `@Column(nullable = false)`.

### 3.1 `User` → `users` (`domain/entity/User.java`)
| Field | Java type | Column | Null | Constraints / notes |
| :--- | :--- | :--- | :--- | :--- |
| id | UUID | `id` | NO | PK |
| email | String | `email` | NO | unique, len 190 |
| phone | String | `phone` | NO | unique, len 20 |
| phoneVerified | boolean | `phone_verified` | NO | default `false` |
| passwordHash | String | `password_hash` | NO | len 100, BCrypt |
| fullName | String | `full_name` | NO | len 120 |
| role | `Role` | `role` | NO | `@Enumerated(STRING)`, len 20, default `CUSTOMER` |
| freeTryOnGranted | boolean | `free_try_on_granted` | NO | default `false` |
| cumulativeSpendVnd | long | `cumulative_spend_vnd` | NO | drives VIP tier |
| vipTier | `VipTier` | `vip_tier` | NO | `STRING`, len 20, default `STANDARD` |
| active | boolean | `active` | NO | default `true` |
| createdAt | Instant | `created_at` | NO | set in `@PrePersist` |
| updatedAt | Instant | `updated_at` | NO | set in `@PrePersist`/`@PreUpdate` |

No relationships. No indexes beyond the two unique constraints.

### 3.2 `OtpVerification` → `otp_verifications` (`OtpVerification.java`)
Indexes: `idx_otp_phone(phone)`, `idx_otp_expires(expires_at)`.

| Field | Type | Column | Null | Notes |
| :--- | :--- | :--- | :--- | :--- |
| id | UUID | `id` | NO | PK |
| userId | UUID | `user_id` | YES | plain UUID, no FK mapping |
| phone | String | `phone` | NO | len 20 |
| otpCode | String | `otp_code` | NO | len 10, 6 digits |
| attempts | int | `attempts` | NO | lockout at 5 |
| expiresAt | Instant | `expires_at` | NO | |
| verifiedAt | Instant | `verified_at` | YES | |
| createdAt | Instant | `created_at` | NO | default `Instant.now()` |

### 3.3 `Product` → `products` (`Product.java`)
`@Check(constraints = "base_price_vnd >= 0")`.

| Field | Type | Column | Null | Notes |
| :--- | :--- | :--- | :--- | :--- |
| id | UUID | `id` | NO | PK |
| slug | String | `slug` | NO | unique, len 160 |
| name | String | `name` | NO | len 200 |
| category | String | `category` | NO | len 40 |
| description | String | `description` | YES | `TEXT` |
| fabricSpecs | String | `fabric_specs` | YES | len 500 |
| sizeChartJson | String | `size_chart_json` | YES | `TEXT` |
| basePriceVnd | long | `base_price_vnd` | NO | |
| thumbnailKey | String | `thumbnail_key` | YES | len 300, storage key |
| garmentTryOnKey | String | `garment_try_on_key` | YES | len 300, storage key |
| status | `ProductStatus` | `status` | NO | `STRING`, len 20, default `ACTIVE` |
| createdAt | Instant | `created_at` | NO | |
| updatedAt | Instant | `updated_at` | NO | |
| variants | `List<ProductVariant>` | — | — | `@OneToMany(mappedBy="product", cascade=ALL, orphanRemoval=true, fetch=LAZY)`, `@OrderBy("size ASC, color ASC")` |

### 3.4 `ProductVariant` → `product_variants` (`ProductVariant.java`)
`@UniqueConstraint(name="uk_variant_product_size_color", columnNames={"product_id","size","color"})`; `@Check(constraints = "stock_qty >= 0 AND reserved_qty >= 0 AND reserved_qty <= stock_qty")`.

| Field | Type | Column | Null | Notes |
| :--- | :--- | :--- | :--- | :--- |
| id | UUID | `id` | NO | PK |
| product | `Product` | `product_id` | NO | `@ManyToOne(fetch=LAZY, optional=false)` |
| sku | String | `sku` | NO | unique, len 80 |
| size | String | `size` | NO | len 10 |
| color | String | `color` | NO | len 40 |
| colorHex | String | `color_hex` | YES | len 10 |
| priceOverrideVnd | `Long` | `price_override_vnd` | YES | null ⇒ use `Product.basePriceVnd` |
| stockQty | int | `stock_qty` | NO | |
| reservedQty | int | `reserved_qty` | NO | |
| active | boolean | `active` | NO | default `true` |
| version | long | `version` | NO | `@Version` optimistic lock (also incremented by the raw SQL) |

No `@OneToMany` back-reference to `OrderItem`/`StockMovement` (those are unidirectional `@ManyToOne`).

### 3.5 `Order` → `orders` (`Order.java`, entity name `"Order"`)
Indexes: `idx_orders_status(status)`, `idx_orders_customer(customer_id)`, `idx_orders_reservation(reservation_expires_at)`.

| Field | Type | Column | Null | Notes |
| :--- | :--- | :--- | :--- | :--- |
| id | UUID | `id` | NO | PK |
| orderCode | String | `order_code` | NO | unique, len 32, `ORD-yyMMdd-XXXXXX` |
| customerId | UUID | `customer_id` | YES | null ⇒ guest order; plain UUID, no FK |
| recipientName | String | `recipient_name` | NO | len 120 |
| recipientPhone | String | `recipient_phone` | NO | len 20 |
| shippingAddress | String | `shipping_address` | NO | len 500 |
| paymentMethod | `PaymentMethod` | `payment_method` | NO | `STRING`, len 30 |
| paymentStatus | `PaymentStatus` | `payment_status` | NO | `STRING`, len 20, default `PENDING` |
| status | `OrderStatus` | `status` | NO | `STRING`, len 20, default `NEW` |
| subtotalVnd | long | `subtotal_vnd` | NO | |
| discountVnd | long | `discount_vnd` | NO | |
| totalVnd | long | `total_vnd` | NO | |
| reservationExpiresAt | Instant | `reservation_expires_at` | YES | operating-hours hold |
| carrierName | String | `carrier_name` | YES | len 80 |
| trackingNumber | String | `tracking_number` | YES | len 80 |
| utmSource | String | `utm_source` | YES | len 80 |
| utmCampaign | String | `utm_campaign` | YES | len 80 |
| completedAt | Instant | `completed_at` | YES | drives return window |
| createdAt | Instant | `created_at` | NO | |
| updatedAt | Instant | `updated_at` | NO | |
| items | `List<OrderItem>` | — | — | `@OneToMany(mappedBy="order", cascade=ALL, orphanRemoval=true, fetch=LAZY)`; helper `addItem()` sets both sides |

### 3.6 `OrderItem` → `order_items` (`OrderItem.java`)
`@Check(constraints = "quantity > 0")`.

| Field | Type | Column | Null | Notes |
| :--- | :--- | :--- | :--- | :--- |
| id | UUID | `id` | NO | PK |
| order | `Order` | `order_id` | NO | `@ManyToOne(LAZY, optional=false)` |
| variant | `ProductVariant` | `variant_id` | NO | `@ManyToOne(LAZY, optional=false)` |
| productNameSnapshot | String | `product_name_snapshot` | NO | len 200 |
| skuSnapshot | String | `sku_snapshot` | NO | len 80 |
| sizeSnapshot | String | `size_snapshot` | NO | len 10 |
| colorSnapshot | String | `color_snapshot` | NO | len 40 |
| unitPriceVnd | long | `unit_price_vnd` | NO | price at checkout |
| quantity | int | `quantity` | NO | `> 0`, DTO caps at 10 |

### 3.7 `PaymentTransaction` → `payment_transactions` (`PaymentTransaction.java`)
Index: `idx_payment_target(target_type,target_id)`.

| Field | Type | Column | Null | Notes |
| :--- | :--- | :--- | :--- | :--- |
| id | UUID | `id` | NO | PK |
| idempotencyKey | String | `idempotency_key` | NO | unique, len 160 |
| targetType | `PaymentTargetType` | `target_type` | NO | `STRING`, len 20 |
| targetId | UUID | `target_id` | NO | order id or offer id |
| payerUserId | UUID | `payer_user_id` | YES | |
| provider | String | `provider` | NO | len 40: `mock` / `vnpay` / `bank-transfer` |
| gatewayTxnRef | String | `gateway_txn_ref` | YES | unique, len 120 |
| amountVnd | long | `amount_vnd` | NO | |
| status | `PaymentTxnStatus` | `status` | NO | `STRING`, len 20, default `INITIATED` |
| rawCallbackJson | String | `raw_callback_json` | YES | `TEXT` |
| createdAt | Instant | `created_at` | NO | |
| updatedAt | Instant | `updated_at` | NO | |

### 3.8 `Promotion` → `promotions` (`Promotion.java`)
`@Check(constraints = "discount_percent BETWEEN 1 AND 90")`.

| Field | Type | Column | Null | Notes |
| :--- | :--- | :--- | :--- | :--- |
| id | UUID | `id` | NO | PK |
| code | String | `code` | NO | unique, len 40, stored upper-case |
| name | String | `name` | NO | len 160 |
| discountPercent | int | `discount_percent` | NO | 1..90 (DB check + DTO) |
| startsAt | Instant | `starts_at` | NO | |
| endsAt | Instant | `ends_at` | NO | must be after `starts_at` (service check) |
| status | `PromotionStatus` | `status` | NO | `STRING`, len 30, default `PENDING_APPROVAL` |
| createdAt | Instant | `created_at` | NO | |
| updatedAt | Instant | `updated_at` | NO | |

### 3.9 `VipTierConfig` → `vip_tier_configs` (`VipTierConfig.java`)
| Field | Type | Column | Null | Notes |
| :--- | :--- | :--- | :--- | :--- |
| tier | `VipTier` | `tier` | NO | **PK**, `@Id @Enumerated(STRING)`, len 20 |
| minSpendVnd | long | `min_spend_vnd` | NO | |
| discountPercent | int | `discount_percent` | NO | 0..50 (DTO `@Max(50)`) |

### 3.10 `CreditOffer` → `credit_offers` (`CreditOffer.java`)
| Field | Type | Column | Null | Notes |
| :--- | :--- | :--- | :--- | :--- |
| id | UUID | `id` | NO | PK |
| code | String | `code` | NO | unique, len 40 |
| name | String | `name` | NO | len 120 |
| offerType | `CreditOfferType` | `offer_type` | NO | `STRING`, len 20 |
| credits | int | `credits` | NO | |
| priceVnd | long | `price_vnd` | NO | |
| validityDays | int | `validity_days` | NO | |
| active | boolean | `active` | NO | default `true` |

### 3.11 `CreditLedgerEntry` → `credit_ledger` (`CreditLedgerEntry.java`)
Indexes: `idx_credit_user(user_id)`, `idx_credit_expires(expires_at)`. Append-only in practice (no entity is ever deleted or updated by the services; the only updates happen in the test fixture).

| Field | Type | Column | Null | Notes |
| :--- | :--- | :--- | :--- | :--- |
| id | UUID | `id` | NO | PK |
| userId | UUID | `user_id` | NO | |
| entryType | `LedgerEntryType` | `entry_type` | NO | `STRING`, len 30 |
| creditsDelta | int | `credits_delta` | NO | negative for consumption |
| expiresAt | Instant | `expires_at` | YES | null = never expires |
| idempotencyKey | String | `idempotency_key` | NO | unique, len 160 |
| referenceId | String | `reference_id` | YES | len 80 |
| note | String | `note` | YES | len 300 |
| createdAt | Instant | `created_at` | NO | default `Instant.now()` |

### 3.12 `ConsentRecord` → `consent_records` (`ConsentRecord.java`)
Index: `idx_consent_user(user_id)`.

| Field | Type | Column | Null | Notes |
| :--- | :--- | :--- | :--- | :--- |
| id | UUID | `id` | NO | PK |
| userId | UUID | `user_id` | NO | |
| policyVersion | String | `policy_version` | NO | len 30 |
| purpose | String | `purpose` | NO | len 80 |
| consentedAt | Instant | `consented_at` | NO | default now |
| withdrawnAt | Instant | `withdrawn_at` | YES | null = active consent |

### 3.13 `TryOnSession` → `tryon_sessions` (`TryOnSession.java`)
Indexes: `idx_tryon_user(user_id)`, `idx_tryon_input_expiry(input_expires_at)`, `idx_tryon_output_expiry(output_expires_at)`.

| Field | Type | Column | Null | Notes |
| :--- | :--- | :--- | :--- | :--- |
| id | UUID | `id` | NO | PK |
| userId | UUID | `user_id` | NO | |
| product | `Product` | `product_id` | YES | `@ManyToOne(fetch=LAZY)` (optional) |
| consentId | UUID | `consent_id` | NO | plain UUID |
| inputStorageKey | String | `input_storage_key` | YES | len 300 |
| inputExpiresAt | Instant | `input_expires_at` | YES | now + 24 h |
| outputStorageKey | String | `output_storage_key` | YES | len 300 |
| outputExpiresAt | Instant | `output_expires_at` | YES | now + 7 d |
| status | `TryOnStatus` | `status` | NO | `STRING`, len 20, default `PROCESSING` |
| providerName | String | `provider_name` | YES | len 60 |
| latencyMs | `Integer` | `latency_ms` | YES | |
| estimatedCostVnd | int | `estimated_cost_vnd` | NO | |
| creditLedgerId | UUID | `credit_ledger_id` | YES | |
| errorMessage | String | `error_message` | YES | len 500 |
| createdAt | Instant | `created_at` | NO | default now |

### 3.14 `ReturnCase` → `return_cases` (`ReturnCase.java`)
Index: `idx_return_status(status)`.

| Field | Type | Column | Null | Notes |
| :--- | :--- | :--- | :--- | :--- |
| id | UUID | `id` | NO | PK |
| caseCode | String | `case_code` | NO | unique, len 32, `RET-yyMMdd-XXXXX` |
| order | `Order` | `order_id` | NO | `@ManyToOne(LAZY, optional=false)` |
| caseType | `ReturnCaseType` | `case_type` | NO | `STRING`, len 20 |
| reasonCode | String | `reason_code` | NO | len 60 |
| customerNote | String | `customer_note` | YES | len 1000 |
| evidenceUrlsJson | String | `evidence_urls_json` | YES | `TEXT` (hand-built JSON array) |
| inspectionStatus | `InspectionStatus` | `inspection_status` | NO | `STRING`, len 20, default `PENDING` |
| inspectionNote | String | `inspection_note` | YES | len 1000 |
| inspectedBy | UUID | `inspected_by` | YES | |
| replacementVariantId | UUID | `replacement_variant_id` | YES | exchange target |
| refundAmountVnd | `Long` | `refund_amount_vnd` | YES | |
| status | `ReturnCaseStatus` | `status` | NO | `STRING`, len 30, default `OPEN` |
| createdAt | Instant | `created_at` | NO | |
| updatedAt | Instant | `updated_at` | NO | |

### 3.15 `StockMovement` → `stock_movements` (`StockMovement.java`)
Indexes: `idx_stock_movement_created(created_at)`, `idx_stock_movement_variant(variant_id)`.

| Field | Type | Column | Null | Notes |
| :--- | :--- | :--- | :--- | :--- |
| id | UUID | `id` | NO | PK |
| variant | `ProductVariant` | `variant_id` | NO | `@ManyToOne(LAZY, optional=false)` |
| movementType | `StockMovementType` | `movement_type` | NO | `STRING`, len 30 |
| quantityDelta | int | `quantity_delta` | NO | signed |
| referenceCode | String | `reference_code` | YES | len 80 (order/case code or `ADJ-…`) |
| note | String | `note` | YES | len 500 |
| performedBy | UUID | `performed_by` | YES | |
| createdAt | Instant | `created_at` | NO | default now |

### 3.16 `ApprovalRequest` → `approval_requests` (`ApprovalRequest.java`)
Index: `idx_approval_status(status)`.

| Field | Type | Column | Null | Notes |
| :--- | :--- | :--- | :--- | :--- |
| id | UUID | `id` | NO | PK |
| requestType | `ApprovalType` | `request_type` | NO | `STRING`, len 30 |
| targetEntity | String | `target_entity` | NO | len 60: `ORDER` / `RETURN_CASE` / `VARIANT` / `PRODUCT` / `PROMOTION` / `USER` |
| targetId | UUID | `target_id` | YES | |
| payloadJson | String | `payload_json` | YES | `TEXT`, hand-built JSON |
| justification | String | `justification` | NO | len 1000 |
| requestedBy | UUID | `requested_by` | NO | independence rule |
| status | `ApprovalStatus` | `status` | NO | `STRING`, len 20, default `PENDING` |
| reviewedBy | UUID | `reviewed_by` | YES | |
| reviewNote | String | `review_note` | YES | len 1000 |
| reviewedAt | Instant | `reviewed_at` | YES | |
| createdAt | Instant | `created_at` | NO | default now |

### 3.17 `SystemConfig` → `system_configs` (`SystemConfig.java`)
| Field | Type | Column | Null | Notes |
| :--- | :--- | :--- | :--- | :--- |
| configKey | String | `config_key` | NO | **PK** (`@Id`, no generation), len 80 |
| configValue | String | `config_value` | NO | len 500 |
| description | String | `description` | YES | len 500 |
| updatedAt | Instant | `updated_at` | NO | default now, touched by `update()` |

**Relationship summary for the ERD:** `Product 1—N ProductVariant`, `ProductVariant 1—N OrderItem`, `Order 1—N OrderItem`, `ProductVariant 1—N StockMovement`, `Order 1—N ReturnCase`, `Product 1—N TryOnSession`. Every other "foreign key" (`User` refs, `Order.customerId`, `CreditLedgerEntry.userId`, `ApprovalRequest.requestedBy`, `TryOnSession.consentId`, `ReturnCase.replacementVariantId`, `PaymentTransaction.targetId`, `OtpVerification.userId`) is a plain `UUID` column with **no JPA association**.

### 3.18 Enum types and constants (`domain/enums/`)
| Enum | Constants |
| :--- | :--- |
| `Role` | `CUSTOMER`, `STAFF`, `MANAGER`, `ADMIN` |
| `VipTier` | `STANDARD`, `SILVER`, `GOLD`, `DIAMOND` |
| `ProductStatus` | `ACTIVE`, `HIDDEN` |
| `OrderStatus` | `NEW`, `CONFIRMED`, `PREPARING`, `SHIPPED`, `COMPLETED`, `CANCELLED`, `EXPIRED` |
| `PaymentMethod` | `COD`, `BANK_TRANSFER_QR`, `VNPAY` |
| `PaymentStatus` | `PENDING`, `PAID`, `FAILED`, `REFUNDED` |
| `PaymentTargetType` | `ORDER`, `CREDIT_OFFER` |
| `PaymentTxnStatus` | `INITIATED`, `SUCCESS`, `FAILED` |
| `PromotionStatus` | `PENDING_APPROVAL`, `ACTIVE`, `INACTIVE` |
| `CreditOfferType` | `PACK`, `SUBSCRIPTION` |
| `LedgerEntryType` | `GRANT_FREE`, `PURCHASE_PACK`, `PURCHASE_MONTHLY`, `CONSUME_TRYON`, `REVERSAL_FAILURE`, `EXPIRE`, `MANAGER_ADJUSTMENT` |
| `TryOnStatus` | `PROCESSING`, `SUCCEEDED`, `FAILED`, `TIMEOUT`, `DELETED` |
| `InspectionStatus` | `PENDING`, `PASSED`, `FAILED` |
| `ReturnCaseType` | `EXCHANGE`, `REFUND` |
| `ReturnCaseStatus` | `OPEN`, `AWAITING_MANAGER`, `APPROVED`, `REJECTED`, `CLOSED` |
| `StockMovementType` | `INTAKE`, `RESERVE`, `RELEASE`, `FULFILL_DEDUCT`, `RETURN_RESTOCK`, `MANAGER_ADJUST` |
| `ApprovalType` | `REFUND`, `STOCK_ADJUSTMENT`, `PRICE_CHANGE`, `PROMOTION_ACTIVATION`, `CREDIT_ADJUSTMENT` |
| `ApprovalStatus` | `PENDING`, `APPROVED`, `REJECTED` |

`LedgerEntryType.REVERSAL_FAILURE` and `LedgerEntryType.EXPIRE` are **declared but never written** by any service (see §11). `ReturnCaseStatus.APPROVED` is never assigned (`inspect`/`finalizeRefund` go `AWAITING_MANAGER → CLOSED`, rejections go to `REJECTED`).

---

## 4. REST API catalogue (64 endpoints)
Auth column is the effective rule: `permitAll` / `authenticated` / role. Role inference comes from `SecurityConfig.authorizeHttpRequests` (`config/SecurityConfig.java:52-75`) combined with the class/method `@PreAuthorize` on each admin controller. `/api/v1/admin/**` is granted to `STAFF,MANAGER,ADMIN` at the filter chain, so the `@PreAuthorize` value is the narrower truth and is what the table lists. All handlers are `@RestController`; request/response types are the record DTOs.

| Controller | Base path | Method | Path | Auth | Request DTO | Response DTO | Notable validation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `AuthController` | `/api/v1/auth` | POST | `/register` | permitAll | `RegisterRequest` | `UserResponse` (201) + `Set-Cookie` | `@Valid`; `@Email`, `@Size(max=190)`, password `@Size(8..72)`, fullName `@Size(max=120)`, phone `@Pattern(^0\d{9}$)` |
| `AuthController` | `/api/v1/auth` | POST | `/login` | permitAll | `LoginRequest` | `UserResponse` + cookie | `@Valid`; `@NotBlank` on `email`, `password` |
| `AuthController` | `/api/v1/auth` | POST | `/logout` | permitAll | — | `Map{loggedOut:true}` + cleared cookie | — |
| `AuthController` | `/api/v1/auth` | POST | `/otp/send` | permitAll | `OtpSendRequest` | `OtpSendResponse` | `@Valid`; phone `@Pattern(^0\d{9}$)` |
| `AuthController` | `/api/v1/auth` | POST | `/otp/verify` | permitAll | `OtpVerifyRequest` | `OtpVerifyResponse` | `@Valid`; phone pattern, `otpCode` `@Size(6,6)` + `@Pattern(^\d{6}$)` |
| `AuthController` | `/api/v1/auth` | GET | `/me` | authenticated | — | `UserResponse` | principal non-null implicit |
| `CreditController` | `/api/v1/credits` | GET | `/offers` | permitAll | — | `List<CreditOfferResponse>` | — |
| `CreditController` | `/api/v1/credits` | GET | `/balance` | authenticated | — | `CreditBalanceResponse` | — |
| `CreditController` | `/api/v1/credits` | POST | `/purchase` | authenticated | `CreditPurchaseRequest` | `CreditPurchaseResponse` (201) | `@Valid`; `offerCode @NotBlank`, `paymentMethod @NotNull` |
| `MediaController` | `/api/v1/media` | GET | `/public/{*key}` | permitAll | — | `byte[]` | none; `Cache-Control: public, max-age=86400`, `X-Content-Type-Options: nosniff` |
| `OrderController` | `/api/v1/orders` | POST | `/checkout` | permitAll | `CheckoutRequest` | `CheckoutResponse` (201) | `@Valid`; `items @NotEmpty @Size(max=30)` + each `@Valid`; `variantId @NotNull`, `quantity @Min(1) @Max(10)`; `recipientName @NotBlank @Size(120)`; `recipientPhone @Pattern(^0\d{9}$)`; `shippingAddress @NotBlank @Size(500)`; `paymentMethod @NotNull`; `promotionCode @Size(40)`; utm `@Size(80)` |
| `OrderController` | `/api/v1/orders` | GET | `/track` | permitAll | query `orderCode`, `phone` | `PublicOrderResponse` | required query params; service masks phone/address |
| `OrderController` | `/api/v1/orders` | GET | `/my` | authenticated | — | `List<OrderResponse>` | — |
| `OrderController` | `/api/v1/orders` | GET | `/{id}` | authenticated | — | `OrderResponse` | UUID path binding (`MethodArgumentTypeMismatch` → 400) |
| `OrderController` | `/api/v1/orders` | POST | `/{id}/cancel` | authenticated | — | `OrderResponse` | ownership enforced in service |
| `OrderController` | `/api/v1/orders` | POST | `/{id}/returns` | authenticated | `ReturnCreateRequest` | `ReturnResponse` (201) | `@Valid`; `caseType @NotNull`, `reasonCode @NotBlank @Size(60)`, `customerNote @Size(1000)`, `evidenceUrls @Size(max=8)` each `@Size(500)` |
| `OrderController` | `/api/v1/orders` | GET | `/{id}/returns` | authenticated | — | `List<ReturnResponse>` | — |
| `PaymentMockController` | `/api/v1/payments/mock` | GET | `/{transactionId}` | permitAll (but rejects unless `app.payment.provider=mock`) | — | `MockPaymentInfoResponse` | guard `MOCK_PAYMENT_DISABLED` |
| `PrivacyController` | `/api/v1/privacy` | GET | `/consent` | authenticated | — | `ConsentResponse` (inactive stub when none) | — |
| `PrivacyController` | `/api/v1/privacy` | POST | `/consent` | authenticated | `ConsentRequest` | `ConsentResponse` | `@Valid`; `policyVersion @NotBlank @Size(30)`, `purpose @Size(80)`, `disclaimerAccepted` checked in service |
| `PrivacyController` | `/api/v1/privacy` | POST | `/consent/withdraw` | authenticated | — | `ConsentResponse` | — |
| `ProductController` | `/api/v1/products` | GET | `` (list) | permitAll | query `q,category,size,color,minPrice,maxPrice,sort,page,pageSize` | `PageResponse<ProductSummaryResponse>` | defaults `sort=featured`, `page=0`, `pageSize=12` (clamped 1..48) |
| `ProductController` | `/api/v1/products` | GET | `/{slug}` | permitAll | — | `ProductDetailResponse` | only `ACTIVE` products |
| `PromotionController` | `/api/v1/promotions` | GET | `/active` | permitAll | — | `List<PromotionResponse>` | — |
| `ReferralController` | `/api/v1/referrals` | POST | `/track` | permitAll | `ReferralTrackRequest` | `Map{tracked,sessionId,utmSource,utmCampaign}` | `@Valid`; `sessionId @NotBlank @Size(80)`, utm `@Size(80)`, `landingPath @Size(300)`; **echo only, no persistence** |
| `TryOnController` | `/api/v1/tryon` | POST | `/generate` | authenticated | multipart `productId` (UUID) + `file` | `TryOnResponse` (**202 Accepted**) | file type/size validated in service (JPEG/PNG/WebP, ≤ 8 MB) |
| `TryOnController` | `/api/v1/tryon` | GET | `/history` | authenticated | — | `List<TryOnResponse>` | — |
| `TryOnController` | `/api/v1/tryon` | GET | `/sessions/{id}/image` | authenticated | query `type` (default `output`) | `byte[]` | `Cache-Control: private, no-store`, `nosniff` |
| `TryOnController` | `/api/v1/tryon` | DELETE | `/sessions/{id}/images` | authenticated | — | `TryOnResponse` | — |
| `PaymentWebhookController` | `/api/v1/webhooks/payment` | POST | `/mock-confirm` | permitAll | `MockPaymentRequest` | `MockPaymentResultResponse` | `@Valid`; `idempotencyKey @NotBlank @Size(160)`, `gatewayTxnRef @Size(120)`, `note @Size(500)` |
| `PaymentWebhookController` | `/api/v1/webhooks/payment` | GET | `/vnpay` | permitAll | query `Map<String,String>` | `MockPaymentResultResponse` | signature + amount verified in service |
| `PaymentWebhookController` | `/api/v1/webhooks/payment` | POST | `/vnpay` | permitAll | query `Map<String,String>` | `MockPaymentResultResponse` | same as GET |
| `AdminApprovalController` | `/api/v1/admin/approvals` | GET | `` | MANAGER, ADMIN | query `status` (default `PENDING`) | `List<ApprovalResponse>` | — |
| `AdminApprovalController` | `/api/v1/admin/approvals` | POST | `/{id}/approve` | MANAGER, ADMIN | `ApprovalDecisionRequest` (optional body) | `ApprovalResponse` | `@Valid`; `note @Size(1000)` |
| `AdminApprovalController` | `/api/v1/admin/approvals` | POST | `/{id}/reject` | MANAGER, ADMIN | `ApprovalDecisionRequest` (optional body) | `ApprovalResponse` | `@Valid`; `note @Size(1000)` |
| `AdminConfigController` | `/api/v1/admin/configs` | GET | `` | ADMIN | — | `List<ConfigResponse>` | — |
| `AdminConfigController` | `/api/v1/admin/configs` | PUT | `` | ADMIN | `List<SystemConfigUpdateRequest>` | `List<ConfigResponse>` | `@Valid` on list elements; `configKey @NotBlank @Size(80)`, `configValue @NotBlank @Size(500)` |
| `AdminCreditController` | `/api/v1/admin/credits` | POST | `/adjustments` | STAFF, MANAGER, ADMIN | `CreditAdjustmentRequest` | `ApprovalResponse` (201) | `@Valid`; `userId @NotNull`, `creditsDelta @NotNull`, `justification @NotBlank @Size(1000)` |
| `AdminInventoryController` | `/api/v1/admin/inventory` | POST | `/intake` | STAFF, MANAGER, ADMIN | `StockIntakeRequest` | `StockMovementResponse` (201) | `@Valid`; `variantId @NotNull`, `quantity @Min(1)`, `referenceCode @Size(80)`, `note @Size(500)` |
| `AdminInventoryController` | `/api/v1/admin/inventory` | POST | `/adjustments` | STAFF, MANAGER, ADMIN | `StockAdjustmentRequest` | `ApprovalResponse` (201) | `@Valid`; `variantId @NotNull`, `quantityDelta @NotNull`, `reason @NotBlank @Size(300)`, `justification @NotBlank @Size(1000)` |
| `AdminInventoryController` | `/api/v1/admin/inventory` | GET | `/movements` | STAFF, MANAGER, ADMIN | query `page`(0), `size`(30), `variantId` | `PageResponse<StockMovementResponse>` | size clamped 1..100 |
| `AdminOrderController` | `/api/v1/admin/orders` | GET | `` | STAFF, MANAGER, ADMIN | query `status`, `q`, `page`(0), `size`(20) | `PageResponse<OrderResponse>` | size clamped 1..100 |
| `AdminOrderController` | `/api/v1/admin/orders` | GET | `/{id}` | STAFF, MANAGER, ADMIN | — | `OrderResponse` | — |
| `AdminOrderController` | `/api/v1/admin/orders` | PATCH | `/{id}/confirm` | STAFF, MANAGER, ADMIN | — | `OrderResponse` | requires `NEW`; online orders must be `PAID` |
| `AdminOrderController` | `/api/v1/admin/orders` | PATCH | `/{id}/prepare` | STAFF, MANAGER, ADMIN | — | `OrderResponse` | requires `CONFIRMED` |
| `AdminOrderController` | `/api/v1/admin/orders` | PATCH | `/{id}/ship` | STAFF, MANAGER, ADMIN | `ShipOrderRequest` | `OrderResponse` | `@Valid`; `carrierName @NotBlank @Size(80)`, `trackingNumber @NotBlank @Size(80)` |
| `AdminOrderController` | `/api/v1/admin/orders` | PATCH | `/{id}/complete` | STAFF, MANAGER, ADMIN | — | `OrderResponse` | requires `SHIPPED` |
| `AdminOrderController` | `/api/v1/admin/orders` | PATCH | `/{id}/cancel` | STAFF, MANAGER, ADMIN | — | `OrderResponse` | blocked after `SHIPPED`/`COMPLETED` |
| `AdminProductController` | `/api/v1/admin/products` | GET | `` | STAFF, MANAGER, ADMIN | query `q`, `status`, `page`(0), `size`(20) | `PageResponse<ProductSummaryResponse>` | includes `HIDDEN` and inactive variants |
| `AdminProductController` | `/api/v1/admin/products` | GET | `/{id}` | STAFF, MANAGER, ADMIN | — | `ProductDetailResponse` | — |
| `AdminProductController` | `/api/v1/admin/products` | POST | `` | STAFF, MANAGER, ADMIN | `ProductUpsertRequest` | `ProductDetailResponse` (201) | `@Valid`; slug `@Pattern(^[a-z0-9]+(?:-[a-z0-9]+)*$)` `@Size(160)`, name `@Size(200)`, category `@Size(40)`, description `@Size(5000)`, `basePriceVnd @Min(0)`, `thumbnailKey/garmentTryOnKey @Size(300)`, `status @NotNull`, `variants @NotEmpty` |
| `AdminProductController` | `/api/v1/admin/products` | PUT | `/{id}` | STAFF, MANAGER, ADMIN | `ProductUpsertRequest` | `ProductDetailResponse` | same as POST; STAFF price change → approval |
| `AdminProductController` | `/api/v1/admin/products` | POST | `/{id}/variants` | STAFF, MANAGER, ADMIN | `VariantUpsertRequest` | `ProductDetailResponse` (201) | `@Valid`; `sku @NotBlank @Size(80)`, size `@Pattern(^(XS\|S\|M\|L\|XL\|XXL)$)`, color `@Size(40)`, `colorHex @Pattern(^#([0-9a-fA-F]{6})$)`*`, priceOverride `@Min(0)`, stockQty `@Min(0)`, active `@NotNull` |
| `AdminProductController` | `/api/v1/admin/products` | PUT | `/{id}/variants/{variantId}` | STAFF, MANAGER, ADMIN | `VariantUpsertRequest` | `ProductDetailResponse` | same as add; duplicate SKU/size+colour rejected |
| `AdminPromotionController` | `/api/v1/admin` | GET | `/promotions` | STAFF, MANAGER, ADMIN | — | `List<PromotionResponse>` | — |
| `AdminPromotionController` | `/api/v1/admin` | POST | `/promotions` | STAFF, MANAGER, ADMIN | `PromotionRequest` | `PromotionResponse` (201) | `@Valid`; `code @NotBlank @Size(40)`, `name @Size(160)`, `discountPercent @Min(1) @Max(90)`, `startsAt/endsAt @NotNull` |
| `AdminPromotionController` | `/api/v1/admin` | GET | `/vip-tiers` | STAFF, MANAGER, ADMIN | — | `List<VipTierResponse>` | — |
| `AdminPromotionController` | `/api/v1/admin` | PUT | `/vip-tiers` | MANAGER, ADMIN (method-level) | `List<VipTierUpdateRequest>` | `List<VipTierResponse>` | `@Valid`; `tier @NotNull`, `minSpendVnd @Min(0)`, `discountPercent @Min(0) @Max(50)` |
| `AdminReportController` | `/api/v1/admin/reports` | GET | `/summary` | MANAGER, ADMIN | query `days` (default 30) | `ReportSummaryResponse` | window clamped 1..365 |
| `AdminReportController` | `/api/v1/admin/reports` | GET | `/export.csv` | MANAGER, ADMIN | query `days` (default 30) | `byte[]` (`text/csv;charset=UTF-8`, `Content-Disposition: attachment; filename="store-report-{days}d.csv"`) | window clamped 1..365 |
| `AdminReturnController` | `/api/v1/admin/returns` | GET | `` | STAFF, MANAGER, ADMIN | — | `List<ReturnResponse>` | all cases, newest first |
| `AdminReturnController` | `/api/v1/admin/returns` | PATCH | `/{id}/inspect` | STAFF, MANAGER, ADMIN | `ReturnInspectRequest` | `ReturnResponse` | `@Valid`; `inspectionStatus @NotNull`, `inspectionNote @Size(1000)`, `replacementVariantId`, `refundAmountVnd @Min(0)` |
| `AdminUserController` | `/api/v1/admin/users` | GET | `` | ADMIN | — | `List<UserResponse>` | sorted by `createdAt` asc |
| `AdminUserController` | `/api/v1/admin/users` | PATCH | `/{id}/role` | ADMIN | `UserRoleUpdateRequest` | `UserResponse` | `@Valid`; `role @NotNull`; last-admin guard |

\* `colorHex` `@Pattern` allows null (Jakarta `@Pattern` skips null), which the seeder uses for variants without a hex.

Error contract: every typed exception extends `ApiException(status, code, message)` handled by `GlobalExceptionHandler` → `ApiError{timestamp,status,code,message,path,details}`. Codes in use: `BAD_REQUEST`, `CONFLICT`, `INSUFFICIENT_STOCK` (409), `FORBIDDEN`, `NOT_FOUND`, `UNAUTHORIZED`, `RATE_LIMITED` (429), plus domain codes such as `VARIANT_UNAVAILABLE`, `PROMOTION_INVALID`, `QUANTITY_LIMIT`, `PAYMENT_REQUIRED`, `RETURN_WINDOW_CLOSED`, `RETURN_EXISTS`, `INSPECTION_REQUIRED`, `REFUND_AMOUNT_INVALID`, `REPLACEMENT_VARIANT_REQUIRED`, `MOCK_PAYMENT_DISABLED`, `INVALID_SIGNATURE`, `AMOUNT_MISMATCH`, `VALIDATION_FAILED`, `MALFORMED_REQUEST`, `DATA_CONFLICT`, `FILE_TOO_LARGE` (413).

---

## 5. Service layer (17 classes)
Conventions: `@Transactional` read-only methods are marked `readOnly`; writes are plain `@Transactional`. All services are `@RequiredArgsConstructor` with constructor injection.

### 5.1 `OrderService` (`service/OrderService.java`) — 14 `@Transactional` annotations
Purpose: checkout, reservation lifecycle, order state machine, public tracking, admin listing.

Public API: `checkout(CheckoutRequest, UUID customerId)`, `customerOrders(UUID)`, `getForCustomer(UUID,UUID)`, `track(String orderCode,String phone)`, `cancelByCustomer(UUID,UUID)`, `cancelByStaff(UUID,UUID)`, `confirm(UUID)`, `prepare(UUID)`, `ship(UUID,ShipOrderRequest)`, `complete(UUID)`, `adminList(OrderStatus,String,int,int)`, `adminGet(UUID)`, `toResponse(Order)`, `expireOverdueReservations()`.

**checkout — exact behaviour** (`OrderService.java:93-188`), all inside one `@Transactional`:

1. `mergeItems` collapses duplicate `variantId`s into a `LinkedHashMap` and rejects a merged quantity `> 10` with `BadRequestException("QUANTITY_LIMIT")` (`:190-199`).
2. **Price revalidation**: loads each variant by id (`NotFoundException("A cart item is no longer available")`); rejects inactive variant or non-`ACTIVE` product with `ConflictException("VARIANT_UNAVAILABLE")`; unit price = `priceOverrideVnd ?? basePriceVnd`; rejects `stockQty - reservedQty < quantity` with `InsufficientStockException` (`:99-117`). There is no client-supplied price to compare — the server price is authoritative.
3. **Promotion**: if `promotionCode` present, `findByCodeIgnoreCase(trim)` filtered to `status == ACTIVE` and `now ∈ [startsAt, endsAt]`, else `BadRequestException("PROMOTION_INVALID")`; `promotionDiscount = subtotal * discountPercent / 100` (integer arithmetic) (`:119-126`).
4. **VIP**: if `customerId != null` and the user exists, `vipDiscount = (subtotal - promotionDiscount) * loyaltyService.discountPercentFor(vipTier) / 100` (`:127-134`).
5. `discount = min(subtotal, promotionDiscount + vipDiscount)`; `total = subtotal - discount` (`:135-136`).
6. **Conditional stock UPDATE**: for each line `variantRepository.reserveStock(variantId, qty)` (native `UPDATE … WHERE active = TRUE AND (stock_qty - reserved_qty) >= :qty`); `0` rows ⇒ `InsufficientStockException("… just sold out. Please review your cart.")` which rolls back the whole order (`:138-144`).
7. Builds `Order` (`orderCode = nextOrderCode()`, `paymentStatus=PENDING`, `status=NEW`, subtotal/discount/total, `reservationExpiresAt=calculateReservationExpiry()`, `utmSource/utmCampaign` trimmed to null) and saves (`:146-161`).
8. For each line creates an `OrderItem` (name/SKU/size/colour snapshots + unit price) and a `StockMovement{RESERVE, +qty, referenceCode=orderCode, note="Stock reserved at checkout", performedBy=customerId}` (`:163-183`).
9. Calls `paymentService.initiateOrderPayment(order, paymentMethod)` and returns `CheckoutResponse(order, payment, payment != null)` — so `paymentRequired=false` for `COD` (`:186-187`).

Supporting algorithms:

- `calculateReservationExpiry()` (`:201-207`): reads `operating_hours_start` (default `"09:00"`), `operating_hours_end` (`"21:00"`), `reservation_hold_minutes` (default `120`) from `SystemConfigService`, then `OperatingHoursCalculator.calculateExpiry(ZonedDateTime.now(Asia/Ho_Chi_Minh), Duration.ofMinutes(hold), open, close)`.
- `nextOrderCode()` (`:209-221`): up to 5 attempts; `"ORD-" + yyMMdd(Asia/Ho_Chi_Minh) + "-"` + 6 chars from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` via `SecureRandom`; uniqueness checked with `orderRepository.findByOrderCode(code).isEmpty()`; exhausted attempts throw `IllegalStateException("Could not generate a unique order code")`.
- `cancel` (`:275-315`): refuses `SHIPPED`/`COMPLETED` and already `CANCELLED`/`EXPIRED`; releases stock per item and logs `RELEASE` movements; if `paymentStatus == PAID` it creates a `REFUND` approval targeting `ORDER` with payload `{"orderId":…,"amount":totalVnd}`; sets `CANCELLED` and, when payment was `PENDING`, `paymentStatus=FAILED`.
- `confirm` (`:317-325`): requires `NEW`; non-`COD` orders must already be `PAID` else `PAYMENT_REQUIRED`; sets `CONFIRMED`.
- `prepare` requires `CONFIRMED`; `ship` requires `PREPARING`, calls `fulfillStock` per item (`0` rows ⇒ `STOCK_FULFILLMENT_FAILED`), logs `FULFILL_DEDUCT` with `-qty`, stores carrier/tracking, sets `SHIPPED`; `complete` requires `SHIPPED`, sets `COMPLETED` + `completedAt`, and for `COD` unpaid orders marks `PAID` and calls `loyaltyService.recordSpend`.
- `requireStatus`/`cancel*` take a row lock via `entityManager.lock(order, LockModeType.PESSIMISTIC_WRITE)` after `findById` (`:86-91`, `:371-378`).
- `track` (`:241-259`): requires both `orderCode` and `recipientPhone`; masks phone as `first3 + "***" + last3` and address as `first6 + "..."`.
- `expireOverdueReservations` (`:447-478`): finds `NEW` orders with `reservationExpiresAt < now`, locks each, releases stock, logs `RELEASE` `"Reservation expired"`, sets `EXPIRED` (+`paymentStatus=FAILED` if `PENDING`); returns the number of candidates processed.
- `toResponse` computes `canCancel = status ∈ {NEW, CONFIRMED}` and `canReturn = status == COMPLETED && completedAt > now - returnWindowDays` (`:410-445`).

### 5.2 `PaymentService` (`service/PaymentService.java`) — 6 `@Transactional`
Purpose: payment transaction lifecycle for orders and credit packs, mock + VNPay callbacks.

Public API: `initiateOrderPayment(Order, PaymentMethod)`, `purchaseCredits(UUID, CreditPurchaseRequest)`, `handleMockCallback(MockPaymentRequest)`, `handleVnPayCallback(Map<String,String>)`, `mockInfo(UUID)`, `refundOrder(Order)`.

- **Idempotency key creation** (`:68`, `:103`): orders use deterministic `"ORDER:" + order.getOrderCode() + ":" + method.name()` (so a retried checkout reuses the transaction and returns it with `paymentUrl=null` via `toResponse`); credit purchases use `"CREDIT:" + userId + ":" + offer.getCode() + ":" + UUID.randomUUID()` (intentionally new per attempt — idempotency is enforced later by the ledger key `PAYMENT:{transactionId}`).
- **Provider selection** (`:73-75`, `:104-112`): `useVnPay = method == VNPAY && "vnpay".equalsIgnoreCase(properties.provider())`. Otherwise `MockPaymentAdapter` is used even for `BANK_TRANSFER_QR`, which is only *labelled* `"bank-transfer"`. `COD` order payment returns `null` and credit packs reject `COD` with `BadRequestException("Credit packs require an online payment method")`.
- **Transaction creation**: persists `PaymentTransaction{targetType, targetId, payerUserId, provider, amountVnd, status=INITIATED}` *before* calling the gateway, then stores `gatewayTxnRef` from `PaymentInitResult` (`:76-90`, `:106-122`).
- **Callback verification**: `handleVnPayCallback` (`:144-177`) first calls `vnPaySandboxAdapter.verifyCallback(parameters)` (HMAC-SHA512, constant-time compare) and throws `BadRequestException("INVALID_SIGNATURE")`; parses `vnp_TxnRef` as the transaction UUID (`INVALID_TRANSACTION`); requires `vnp_Amount == amountVnd * 100` when present (`AMOUNT_MISMATCH` / `INVALID_AMOUNT`); `success = "00".equals(vnp_ResponseCode)`; serialises the parameter map into `rawCallbackJson` with Jackson 3.
- **Pessimistic lock on the transaction**: `processCallback` (`:179-206`) uses `transactionRepository.findByIdempotencyKeyForUpdate(...)`, i.e. `@Lock(PESSIMISTIC_WRITE)` on `PaymentTransactionRepository` (plus `entityManager.lock(order, PESSIMISTIC_WRITE)` inside `applySuccess`/`applyFailure`).
- **Duplicate handling**: after the lock, `status != INITIATED` ⇒ returns `MockPaymentResultResponse(..., duplicate=true, "Callback already processed. No state was changed.")`.
- **Mock-vs-VNPay guards** (`:183-186`): a mock callback is rejected with `MOCK_PAYMENT_DISABLED` unless `app.payment.provider == mock` **and** the transaction's own `provider != "vnpay"`.
- **Order effects** (`applySuccess` `:208-226`): if the order is `EXPIRED` or `CANCELLED` → `paymentStatus=REFUNDED` and return; else if not already `PAID` → `PAID`, and if the status was `NEW` → `CONFIRMED`, then `loyaltyService.recordSpend(customerId, totalVnd)`.
- **Credit effects** (`:227-234`): loads the `CreditOffer` and calls `creditService.grantPurchasedCredits(payerUserId, offer, transaction.getId())`, which is idempotent on `PAYMENT:{transactionId}`.
- **Failure** (`:237-245`): order target → `paymentStatus=FAILED` only when currently `PENDING`.
- `refundOrder` (`:271-275`) only sets `paymentStatus=REFUNDED`.

### 5.3 `CreditService` (`service/CreditService.java`) — 7 `@Transactional`
Purpose: append-only credit ledger, balance, lots, grants, consumption, manager adjustment.

Public API: `balance(UUID)`, `grantFreeTryOns(User)`, `offers()`, `balanceDetails(UUID)`, `consumeTryOn(UUID, UUID sessionId)`, `grantPurchasedCredits(UUID, CreditOffer, UUID transactionId)`, `adjust(UUID userId, int delta, UUID performedBy, String justification)`.

- `FREE_TRY_ONS = 3` (`:35`).
- **Balance** (`:42-46`): `sumActiveCredits(userId, now)` = SQL `SUM(creditsDelta)` where `expiresAt IS NULL OR expiresAt > now`; result floored at 0 and cast to `int`. This is a pure ledger projection — there is **no expiry job and no `EXPIRE` row**; expiry is implicit.
- **Grant free tries** (`:48-70`): idempotency key `"FREE_TRYON:" + user.getPhone()`. If it already exists → returns `0` (and syncs `freeTryOnGranted` if needed). Otherwise writes `GRANT_FREE, +3, expiresAt = null, referenceId = phone`, sets `user.freeTryOnGranted = true`, returns `3`.
- **Purchase grant** (`:151-167`): key `"PAYMENT:" + transactionId`; entry type `PURCHASE_MONTHLY` for `SUBSCRIPTION`, else `PURCHASE_PACK`; `creditsDelta = offer.credits`; `expiresAt = now + validityDays * 86400 s`; `referenceId = offer.code`.
- **Consume with user row lock** (`:96-123`): loads `User` (`NotFoundException`), then `entityManager.lock(user, PESSIMISTIC_WRITE)`; key `"TRYON_CONSUME:" + sessionId`; if the key exists returns the existing entry; if `balance < 1` returns `null`; otherwise calls `selectActiveLot` and, on empty, returns `null`; on success inserts `CONSUME_TRYON, -1`, `expiresAt = lot.expiresAt`, `referenceId = sessionId`, `note = "Virtual try-on generation"`.
- **Lot selection / expiry attribution** (`:131-146`): groups *all* ledger rows of the user by `expiresAt`, skipping lots already expired (`expiresAt != null && expiresAt <= now`), sums `creditsDelta` per lot (consumptions already netted), keeps lots with a positive remainder, sorts by expiry ascending with `null` **last** and returns the first. Consequence: a `-1` row carries the funding lot's expiry so an expired pack removes its own consumptions from the active sum.
- `balanceDetails` (`:78-94`): `balance`, `freeGranted` = Σ `GRANT_FREE` deltas, `consumedThisMonth` = `abs(sumConsumedBetween(monthStart UTC, now))` (only `CONSUME_TRYON`), `recentLedger` = first 30 rows newest-first.
- `adjust` (`:169-182`): `MANAGER_ADJUSTMENT`, key `"ADJUST:" + UUID.randomUUID()` (non-idempotent by design), `expiresAt = null`, note = justification.
- **Reversal: not implemented.** No method writes `REVERSAL_FAILURE`; the zero-charge guarantee is achieved by charging only after success (§5.4). **Expiry job: not implemented** (no scheduler references the ledger).

### 5.4 `TryOnService` (`service/TryOnService.java`) — 9 `@Transactional`
Purpose: privacy consent, virtual try-on execution, private image retrieval/deletion, retention.

Constants: `CONSENT_PURPOSE = "VIRTUAL_TRY_ON"`, `POLICY_VERSION = "v1.0"`, `MAX_BYTES = 8 MiB` (`:52-54`).

`generate(userId, productId, MultipartFile)` (`:135-287`), gating order — all failures before the adapter call throw `BadRequestException`/`NotFoundException` and leave no session row:

1. User must exist; `phoneVerified` required (`PHONE_NOT_VERIFIED`).
2. Active consent (`findFirstByUserIdAndWithdrawnAtIsNullOrderByConsentedAtDesc`) required (`CONSENT_REQUIRED`); `purpose` must contain `"TRY_ON"` (`CONSENT_SCOPE`).
3. `rateLimitService.check("tryon:user:" + userId, 10, Duration.ofHours(1))`.
4. `creditService.balance(userId) >= 1` else `NO_CREDITS`.
5. Monthly AI spend guard: `monthlyCost = sessionRepository.sumEstimatedCost(monthStart(Vietnam), now)`; cap = `configService.getInt("ai_monthly_spend_cap_vnd", 5_000_000)`; `cap > 0 && cost >= cap` ⇒ `AI_SPEND_CAP_REACHED`.
6. Product must exist and be `ACTIVE`; file must be non-null, `image/jpeg|png|webp` or a matching extension, non-empty, ≤ 8 MiB (`FILE_TOO_LARGE`, `UNSUPPORTED_IMAGE`, `INVALID_FILE`).
7. Creates the session (`PROCESSING`, `estimatedCostVnd = 0`), then uploads the portrait to `private/tryon/{userId}/{sessionId}/input.{ext}` with `inputExpiresAt = now + 24 h`. Storage failure ⇒ session `FAILED` `"Could not store the portrait image"` + `STORAGE_ERROR` throw.
8. Loads the garment image (`product.garmentTryOnKey`) if set; a read failure is swallowed (placeholder colour is used instead).
9. **Adapter call with timeout** (`:215-249`): `Executors.newVirtualThreadPerTaskExecutor()`, `future.get(timeoutSeconds, SECONDS)` where `timeoutSeconds = max(1, configService.getInt("ai_timeout_seconds", 45))`. Outcomes: `TimeoutException` → `TIMEOUT` "…timed out after N seconds. No credit was charged."; `InterruptedException` → re-interrupt + `TIMEOUT`; `ExecutionException` with `TryOnTimeoutException` → `TIMEOUT`, with `TryOnProviderException` → `FAILED` (provider message), otherwise `FAILED` "The AI provider failed. No credit was charged.". All return the response without charging. Executor is `shutdownNow()` in `finally`.
10. Stores the output at `private/tryon/{userId}/{sessionId}/output.{ext}`, `outputExpiresAt = now + 7 d`, sets `SUCCEEDED`, provider, latency, estimated cost; a storage failure ⇒ `FAILED` "Could not store the generated preview. No credit was charged.".
11. **Credit deduction timing** (`:270-286`): only *after* the output is stored, calls `creditService.consumeTryOn(userId, sessionId)`. `null`/exception ⇒ deletes the output object, clears the key, sets `FAILED` "Credit could not be charged. No credit was deducted." and returns; otherwise stores `creditLedgerId`.

Other methods: `activeConsent` (read-only), `giveConsent` (`disclaimerAccepted` required `DISCLAIMER_REQUIRED`; withdraws any existing active record first; blank `policyVersion` → `v1.0`, blank purpose → `VIRTUAL_TRY_ON`), `withdrawConsent` (withdraws all open records, purges every input+output object, marks sessions `DELETED`, `NotFoundException` if no record), `history` (read-only, newest first), `image(userId, sessionId, type)` (ownership via `findByIdAndUserId`; `type` must be `input`/`output`; null key ⇒ `NotFoundException`), `deleteImages` (purges both objects, status `DELETED`), `purgeExpiredInputs`/`purgeExpiredOutputs` (delete objects whose TTL passed, null the key, `DELETED` only when both keys are gone; return count).

### 5.5 `ReturnService` (`service/ReturnService.java`) — 7 `@Transactional`
`create(customerId, orderId, request)` (`:60-87`): the order must exist **and** belong to the customer (`NotFoundException` otherwise); must be `COMPLETED` with non-null `completedAt` (`RETURN_NOT_ALLOWED`); `completedAt >= now - return_window_days` (default 7, floored at 0) else `RETURN_WINDOW_CLOSED`; `existsByOrderId` ⇒ `ConflictException("RETURN_EXISTS")` — **one case per order, no partial-line returns**. `caseCode = "RET-" + yyMMdd + "-" + 5 chars` from the same 32-char alphabet, uniqueness checked by scanning `findAll()` (`:103-115`). Status `OPEN`, inspection `PENDING`, evidence URLs hand-serialised to a JSON array.

`inspect(returnId, request, inspectorId)` (`:132-156`): status must be `OPEN` (`INSPECTION_CLOSED`); `inspectionStatus == PENDING` rejected (`INSPECTION_REQUIRED`); stores inspection fields; then:
- `FAILED` → status `REJECTED`, returns (no stock/refund effects).
- `PASSED` + `REFUND` → `inspectRefund` (`:158-178`): `refundAmount = request.refundAmountVnd ?? order.totalVnd`; must be `0..order.totalVnd` (`REFUND_AMOUNT_INVALID`); status `AWAITING_MANAGER`; creates `ApprovalRequest{REFUND, targetEntity="RETURN_CASE", payload={"returnId","orderId","amount"}}`.
- `PASSED` + `EXCHANGE` → `inspectExchange` (`:180-222`): requires `replacementVariantId` (`REPLACEMENT_VARIANT_REQUIRED`), variant must exist, be active and have `stockQty - reservedQty >= 1` (`REPLACEMENT_VARIANT_UNAVAILABLE`); restocks **every order item** with `restock(variantId, qty)` and a `RETURN_RESTOCK` `+qty` movement; then `adjustStock(replacementVariantId, -1)`; `0` rows ⇒ `EXCHANGE_STOCK_UNAVAILABLE` (rolls back the restocks); records `FULFILL_DEDUCT` `-1`; sets `refundAmountVnd = null`, status `CLOSED`.

`finalizeRefund(returnCase, reviewerId, note)` (`:224-254`): no-op unless status is `AWAITING_MANAGER` (idempotent — the test asserts a duplicate call does nothing); restocks each item with `RETURN_RESTOCK`; `paymentService.refundOrder(order)`; if the order was `PAID` and has a customer, `loyaltyService.reverseSpend(customerId, order.totalVnd)`; status `CLOSED`; appends the review note to `inspectionNote`. `finalizeExchange` **always throws** `ConflictException("EXCHANGE_FINALIZED_AT_INSPECTION")` (`:260-265`). `reject` sets `REJECTED` and appends the note. `adminList`/`customerList` are read-only.

### 5.6 `ApprovalService` (`service/ApprovalService.java`) — 3 `@Transactional`
`list(status)`: null ⇒ all newest-first; non-null ⇒ `findByStatusOrderByCreatedAtAsc`.

`approve(approvalId, reviewerId, note)` (`:59-69`): `requirePending` (must be `PENDING` else `APPROVAL_CLOSED`), then `requireIndependentReviewer` (`:97-101`) — `requestedBy.equals(reviewerId)` ⇒ `ForbiddenException("You cannot review an approval request you created")`. Marks `APPROVED`/`reviewedBy`/`reviewNote`/`reviewedAt`, then `apply` (`:103-121`):

| Type | Side effect |
| :--- | :--- |
| `REFUND` | `applyRefund` (`:123-148`): target `RETURN_CASE` ⇒ load case; if not `CLOSED`, `EXCHANGE` → `finalizeExchange` (throws), else `finalizeRefund`; target otherwise (order) ⇒ if `paymentStatus != REFUNDED`, `refundOrder` and reverse VIP spend once. |
| `STOCK_ADJUSTMENT` | `applyStockAdjustment` (`:150-160`): reads `variantId`/`delta` from `payloadJson` (regex JSON parsing), falls back to `targetId`; incomplete ⇒ `APPROVAL_PAYLOAD_INVALID`; calls `inventoryService.applyAdjustment`. |
| `PRICE_CHANGE` | `applyPriceChange` (`:162-181`): price from `"price"` or `"basePrice"`; `targetEntity=="VARIANT"` ⇒ set `priceOverrideVnd`; else set `Product.basePriceVnd`. |
| `PROMOTION_ACTIVATION` | `promotionService.activate(targetId)` (deactivates all other active promotions). |
| `CREDIT_ADJUSTMENT` | `creditService.adjust(userId, delta, reviewerId, justification)` when both payload values parse. |

`reject` (`:71-86`): same pending + independence checks; sets `REJECTED`; for `REFUND` + `RETURN_CASE` also calls `returnService.reject(...)`. No other reversal on reject.

Payload parsing is regex-based, not Jackson: `"key"\s*:\s*"value"` for strings and `"key"\s*:\s*(-?\d+)` for numbers (`:183-214`).

### 5.7 `InventoryService` (`service/InventoryService.java`) — 4 `@Transactional`
- `intake(request, actorId)` (`:38-51`): variant must exist; `restock(variantId, quantity)` (unconditional `stock_qty += qty`); movement `INTAKE, +quantity, referenceCode=request.referenceCode, note = request.note ?? "Warehouse stock intake"`.
- `requestAdjustment(request, actorId)` (`:53-71`): `quantityDelta == 0` ⇒ `BadRequestException("Adjustment must change stock by at least 1")`; creates a pending `STOCK_ADJUSTMENT` approval with `targetEntity="VARIANT"`, `targetId=variantId`, payload `{"variantId","delta","reason"}`. Does **not** change stock.
- `applyAdjustment(variantId, delta, reviewerId, note)` (`:73-90`): conditional `adjustStock` (`stock_qty + delta >= reserved_qty AND >= 0`); `0` rows ⇒ `ConflictException("STOCK_ADJUSTMENT_FAILED")`; movement `MANAGER_ADJUST, +delta, referenceCode = "ADJ-" + UUID[0..8]`.
- `movements(page, pageSize, variantId)` (`:92-99`): read-only, newest first, page size clamped 1..100.

### 5.8 `ProductAdminService` (`service/ProductAdminService.java`) — 5 `@Transactional`
- `create` (`:48-83`): slug trimmed, `SLUG_EXISTS` on duplicate; `validateVariants` (non-empty, unique SKU and unique `size|lower(color)` inside the request, per-SKU DB check); `ensureImages` uploads `public/products/{slug}/main.png` and `/tryon.png` from `PlaceholderImageFactory` when no thumbnail is supplied (storage failure ignored, keys still set); saves product, creates variants with the given `stockQty`, then `recordIntake(... "INITIAL" ...)` per variant with `stock > 0`.
- `update` (`:85-161`): **price-change routing** — `priceChanged = request.basePriceVnd() != product.basePriceVnd()`; if `priceChanged && actorRole == STAFF` it saves a `PRICE_CHANGE` approval (`targetEntity="PRODUCT"`, payload `{"productId","price"}`) and **keeps the old price**; otherwise it applies the new price directly (`:94-109`). Variants with `id` are updated in place, variants without `id` are created and intaken with reference `"PRODUCT_UPDATE"`, existing variants missing from the payload are deactivated (`active=false`, never deleted); at least one active variant must remain (`BadRequestException`). Thumbnail/garment keys are only replaced when the incoming value is non-blank.
- `addVariant` (`:163-184`): `SKU_EXISTS`, duplicate size+colour (`VARIANT_EXISTS`), intake reference `"VARIANT_ADDED"`.
- `updateVariant` (`:186-211`): SKU/size+colour uniqueness excluding self; then `applyVariantForActor` (`:229-242`) — for `STAFF`, if `priceOverrideVnd` changed, the previous value is restored and a `PRICE_CHANGE` approval targeting `VARIANT` is created; a STAFF attempt to *remove* an override (`null`) throws `PRICE_CHANGE_APPROVAL_REQUIRED`. Managers/ADMINs apply immediately.
- `validateVariants`/`validateVariant` (`:257-291`): blank SKU and negative stock rejected.
- `get` read-only.

### 5.9 `ProductService` (`service/ProductService.java`) — 5 `@Transactional`
`list(q, category, size, color, minPrice, maxPrice, sort, page, pageSize)` (`:36-53`): `page = max(0, page)`, `pageSize = clamp(1..48)`. Sort switch (`:42-48`): `price_asc` → `basePriceVnd ASC`; `price_desc` → `basePriceVnd DESC`; `name_asc` → `name ASC`; `newest` → `createdAt DESC`; anything else (incl. `featured`) → `createdAt DESC` (so `featured` and `newest` are identical). Specification (`:86-119`): always `status = ACTIVE`; `q` → `lower(name) OR lower(slug) OR lower(category) LIKE %q%`; `category` → case-insensitive equality, ignored when blank or `"all"`; `minPrice`/`maxPrice` on `basePriceVnd`; `size`/`color` → correlated `EXISTS` subquery over **active** variants with case-insensitive equality (`:121-132`); `query.distinct(true)`. `getBySlug`/`getEntityBySlug` require `ACTIVE`; `getEntity(UUID)` does not filter status. `adminList(q, status, page, pageSize)` (`:75-84`): `updatedAt DESC`, pageSize clamped 1..100, optional status filter, no active-only predicate, includes inactive variants in the summary.

### 5.10 `ReportService` (`service/ReportService.java`) — 2 `@Transactional(readOnly=true)`
`summary(days)` (`:33-82`): `window = clamp(1..365)`; `from = startDate.atStartOfDay(Asia/Ho_Chi_Minh)`, `toExclusive = endDate+1 atStartOfDay`, `to = toExclusive.minusNanos(1)`; `AI_COST_THRESHOLD = 40.0`.

| Metric | Exact computation |
| :--- | :--- |
| `revenueVnd` | `SUM(orders.total_vnd)` where `payment_status='PAID' AND status <> 'CANCELLED'` and `created_at ∈ [from,to)` |
| `paidOrders` | `COUNT(*)` same predicate |
| `unitsSold` | `SUM(order_items.quantity)` where order `payment_status='PAID' AND status IN ('SHIPPED','COMPLETED')` |
| `stockOnHand` | `SUM(product_variants.stock_qty)` — all variants, active or not |
| `inventoryTurnover` | `stock == 0 ? 0 : round(unitsSold * 100.0 / stock) / 100.0` (percent of stock sold, **not** a turnover ratio) |
| `aiCostVnd` | `SUM(tryon_sessions.estimated_cost_vnd)` in window |
| `tryOnSessions` | `COUNT(tryon_sessions)` in window |
| `tryOnSuccessRatePercent` | `round(SUCCEEDED * 10000.0 / count) / 100.0`, 0 when count 0 |
| `aiCostRatioPercent` | `revenue == 0 ? (aiCost > 0 ? 100.0 : 0.0) : round(aiCost * 10000.0 / revenue) / 100.0` |
| `aiCostAlert` | `aiCost > revenue * 0.40` |
| `cancelledOrders` | `COUNT(status='CANCELLED')` in window |
| `dailyRevenue` | one `DailyRevenue(date, revenueVnd, orders)` per day of the window, including zeros |
| `topProducts` | top 5 by `SUM(quantity * unit_price_vnd)`, grouped by `product_name_snapshot`, same paid/non-cancelled predicate |

`exportCsv(days)` (`:84-108`) — exact header: `section,date,revenue_vnd,paid_orders,units_sold,ai_cost_vnd,ai_cost_ratio_percent,tryon_sessions`. Row 2 is `summary,{from} to {to},{revenue},{paidOrders},{unitsSold},{aiCost},{ratio},{sessions}`. Then one `daily,{date},{revenue},{orders},,,,` row per day (columns 5–7 empty). **Excel/xlsx export: not implemented.**

### 5.11 `LoyaltyService` (`service/LoyaltyService.java`) — 4 `@Transactional`
`recordSpend(userId, amountVnd)` (`:23-34`): adds `max(0, amount)` to `cumulativeSpendVnd`, resolves tier, persists, returns the tier (or `null` if the user is gone). `reverseSpend` (`:36-47`): subtracts `max(0, amount)` floored at 0, re-resolves tier. `resolveTier(cumulative)` (`:49-59`): iterates `vip_tier_configs` ordered by `minSpendVnd ASC`, chooses the last config whose `minSpendVnd <= cumulative`, default `STANDARD`. `discountPercentFor(tier)` (`:61-67`): `vipTierConfigs[tier].discountPercent`, else 0.

Thresholds are **data**, not constants: seeded `STANDARD 0/0%`, `SILVER 2,000,000/3%`, `GOLD 5,000,000/5%`, `DIAMOND 10,000,000/8%` (`config/DataSeeder.java` `seedVipTiers`); editable via `PUT /admin/vip-tiers`. Discount is applied only inside `OrderService.checkout` step 4.

### 5.12 `PromotionService` (`service/PromotionService.java`) — 6 `@Transactional`
- `create(request, actorRole, actorId)` (`:50-83`): `endsAt` must be after `startsAt` (`BadRequestException`); code unique case-insensitively (`PROMOTION_CODE_EXISTS`); code stored `toUpperCase()`; `MANAGER`/`ADMIN` ⇒ status `ACTIVE` and `deactivateOthers(id)`; otherwise status `PENDING_APPROVAL` plus an approval `PROMOTION_ACTIVATION` targeting `PROMOTION`.
- `active()` (`:42-48`): `status == ACTIVE` **and** `startsAt <= now <= endsAt`.
- `activate(promotionId)` (`:85-92`): deactivates every other `ACTIVE` promotion, then sets this one `ACTIVE` — the model permits at most one active promotion, enforced by this service only.
- `list()`: all, newest first. `vipTiers()`: ordered by `minSpendVnd`.
- `updateVipTiers(requests)` (`:99-113`): upsert per tier (`findById` else new), no cross-tier ordering validation; validation is only the DTO's `@Min(0)`/`@Max(50)`.

Checkout discount use: `OrderService` validates status/window and applies `subtotal * discountPercent / 100` (§5.1 step 3).

### 5.13 `SystemConfigService` (`service/SystemConfigService.java`) — 4 `@Transactional`
Keys and validation (`:62-73`):

| Key | Validation on update | Consumer(s) |
| :--- | :--- | :--- |
| `operating_hours_start` | strict `HH:mm` (`ResolverStyle.STRICT`), must be **before** `operating_hours_end` when that value parses | `OrderService.calculateReservationExpiry` |
| `operating_hours_end` | strict `HH:mm`, must be **after** `operating_hours_start` when that value parses | same |
| `reservation_hold_minutes` | integer `>= 0` | same |
| `return_window_days` | integer `>= 0` | `ReturnService.create`, `OrderService.toResponse().canReturn` |
| `ai_monthly_spend_cap_vnd` | integer `>= 0` | `TryOnService.generate` guard (0 disables the guard) |
| `ai_timeout_seconds` | integer `>= 1` | `TryOnService.generate` future timeout |
| others | none | — |

`update(key, value)` (`:48-60`): rejects blank; **key must already exist** (`NotFoundException`); trims; validates; persists with `updatedAt = now`. `get(key, fallback)` and `getInt(key, fallback)` (falls back on `NumberFormatException`) are read-only. `list()` ordered by key. There is no create/delete endpoint — the six keys are created by `DataSeeder`.

### 5.14 `AuthService` + `OtpService`
`AuthService.register` (`:29-48`): email trimmed + lower-cased; `existsByEmailIgnoreCase` ⇒ `EMAIL_IN_USE`; `existsByPhone` ⇒ `PHONE_IN_USE`; BCrypt hash; role `CUSTOMER`, tier `STANDARD`, `active=true`; returns `AuthResult(UserResponse, jwt)`. `AuthService.login` (`:50-63`): identifier = `request.email().trim()`; lookup `findByEmailIgnoreCase(...).or(() -> findByPhone(...))`; inactive ⇒ `UNAUTHORIZED` "This account is disabled"; BCrypt mismatch ⇒ `UNAUTHORIZED` "Invalid email or password". `me(userId)` read-only. `logout` is cookie-clearing only (no server-side session or denylist).

`OtpService.send(phone, currentUserId)` (`:40-63`): rate limits `otp-send:phone:{phone}` 5/10 min and, when authenticated, `otp-send:user:{userId}` 5/10 min; code = `String.format("%06d", SecureRandom.nextInt(1_000_000))`; `expiresAt = now + ttlMinutes*60`; `userId` = current user, else the user owning the phone, else null; returns `OtpSendResponse(sent=true, devOtpCode = mock ? code : null, expiresInSeconds = ttl*60)`. `devOtpCode` is only populated when `app.otp.provider == mock`.

`OtpService.verify(phone, code, currentUserId)` (`:67-113`), annotated `@Transactional(noRollbackFor = BadRequestException.class)` so the attempt counter commits: rate limit `otp-verify:phone:{phone}` 10/10 min; latest OTP by phone (`OTP_NOT_FOUND`); already verified (`OTP_ALREADY_USED`); expired (`OTP_EXPIRED`); `attempts >= 5` (`OTP_LOCKED`); match if `otpCode.equals(code)` **or** (`mock` provider **and** code == `123456`) — `MOCK_UNIVERSAL_CODE` (`:31`); mismatch increments `attempts` then throws `OTP_INVALID`. On success: sets `verifiedAt`; resolves the user from `currentUserId` → user owning the phone → `otp.userId`; if none, returns `OtpVerifyResponse(true, null, 0)` (**new user: no account created, no credits, `user=null`**); if a user is found and the phone already belongs to a *different* account → `ConflictException("PHONE_IN_USE")` (rolls back); otherwise sets `phone`, `phoneVerified=true` and calls `creditService.grantFreeTryOns(user)`, returning `OtpVerifyResponse(true, UserResponse.from(user), granted)` where `granted ∈ {0, 3}`.

### 5.15 `AdminUserService` (`service/AdminUserService.java`) — 3 `@Transactional`
`list()`: all users sorted by `createdAt ASC` (in-memory sort). `updateRole(userId, role)` (`:36-45`): `LAST_ADMIN` `ConflictException` when demoting the only remaining `ADMIN`. `requestCreditAdjustment(request, requestedBy)` (`:47-65`): validates the user exists, creates a `CREDIT_ADJUSTMENT` approval with `targetEntity="USER"`, payload `{"userId","delta"}`; does not touch the ledger (that happens on approval).

### 5.16 `MediaService` (`service/MediaService.java`) — no `@Transactional`, no caching
`normalizePublicKey(requestedKey)` (`:19-25`): null → `"public/"`; strips one leading `/`; prefixes `"public/"` unless already present. `getPublicObject(key)` → `storageAdapter.getObject(normalized)`. `contentType(key)` (`:27-42`): `.png` → `image/png`, `.jpg/.jpeg` → `image/jpeg`, `.webp` → `image/webp`, `.svg` → `image/svg+xml`, else `application/octet-stream`. **Caching is not in this class**: `MediaController` applies `Cache-Control: public, max-age=86400` (`controller/storefront/MediaController.java:25-29`) and `TryOnController` applies `Cache-Control: private, no-store` for private images (`controller/storefront/TryOnController.java:48-52`). There is no private path in `MediaService`; private bytes are streamed by `TryOnService.image`.

---

## 6. Adapters
| Interface | Methods | Implementations | Selection mechanism |
| :--- | :--- | :--- | :--- |
| `AiTryOnAdapter` | `String providerName()`; `TryOnResult generate(TryOnRequest) throws TryOnProviderException, TryOnTimeoutException` | `MockAiTryOnAdapter`, `HttpAiTryOnAdapter` | `@ConditionalOnProperty(name="app.ai.provider", havingValue="mock", matchIfMissing=true)` / `havingValue="http"` |
| `PaymentGatewayAdapter` | `String provider()`; `PaymentInitResult initialize(PaymentInitCommand)`; `boolean verifyCallback(Map<String,String>)` | `MockPaymentAdapter` (`"mock"`), `VnPaySandboxAdapter` (`"vnpay"`) | **none** — both are unconditional `@Service`; `PaymentService` picks at runtime via `app.payment.provider` + requested `PaymentMethod` |
| `StorageAdapter` | `putObject(String,byte[],String)`, `getObject(String)`, `deleteObject(String)`, `exists(String)`, `providerName()` | `S3StorageAdapter` (`@Profile("!test")`), `InMemoryStorageAdapter` (`@Profile("test")`) | Spring **profile**, not a property |
| `SmsOtpAdapter` | `String providerName()`; `Optional<String> send(String phone, String otpCode)` | `MockSmsOtpAdapter` only | `@ConditionalOnProperty(name="app.otp.provider", havingValue="mock", matchIfMissing=true)` |
| `DeliveryAdapter` | `String providerName()`; `String createTrackingNumber(String orderCode)` | `ManualDeliveryAdapter` (`"manual"`, returns `MAN-` + alphanumerics) | unconditional, but **never injected anywhere** |

Behaviour details:

- `MockAiTryOnAdapter`: `providerName() = "mock-tryon-v1"`, `estimatedCostVnd = 1200`, renders an 800×1000 annotated JPEG composite (portrait + garment, or a colour placeholder when the garment is unreadable), `Thread.sleep(300)`. **Simulation hooks**: filename (lower-cased) containing `"timeout"` ⇒ `TryOnTimeoutException`; containing `"fail"` ⇒ `TryOnProviderException`; unreadable portrait bytes ⇒ `TryOnProviderException("The uploaded portrait could not be read as an image")`.
- `HttpAiTryOnAdapter`: requires `app.ai.endpoint` else `TryOnProviderException("AI_ENDPOINT is not configured")`; `HttpClient` with 10 s connect timeout; request timeout = `properties.timeoutSeconds() > 0 ? that : 45`; POSTs the raw portrait bytes with headers `Content-Type: application/octet-stream`, `X-Garment-Name`, `X-Session-Id`, `Authorization: Bearer {api-key}`; non-2xx ⇒ `TryOnProviderException("AI provider returned HTTP N")`; non-image body ⇒ `TryOnProviderException`; `HttpTimeoutException` ⇒ `TryOnTimeoutException`; interrupted ⇒ re-interrupt + `TryOnTimeoutException`; anything else ⇒ `TryOnProviderException("AI provider call failed")`. Fixed `estimatedCostVnd = 1500`; latency measured in-process.
- `MockPaymentAdapter`: `paymentUrl = "/payment/mock/{transactionId}?key={idempotencyKey}"`, `mockSimulator=true`, `gatewayTxnRef = "MOCK-{transactionId}"`, `verifyCallback` always `true`.
- `VnPaySandboxAdapter`: builds a sorted `TreeMap` with `vnp_Version=2.1.0`, `vnp_Command=pay`, `vnp_TmnCode`, `vnp_Amount = amountVnd * 100`, `vnp_CurrCode=VND`, `vnp_TxnRef=transactionId`, `vnp_OrderInfo`, `vnp_OrderType=other`, `vnp_Locale=vn`, `vnp_ReturnUrl`, `vnp_IpAddr=127.0.0.1`, `vnp_CreateDate`/`vnp_ExpireDate` (`yyyyMMddHHmmss`, Vietnam, +15 min), appends `vnp_SecureHash` = HMAC-SHA512 hex. `verifyCallback` removes `vnp_SecureHash`/`vnp_SecureHashType`, rebuilds the URL-encoded sorted query and compares in constant time (`MessageDigest.isEqual`). Note both adapters are injected into `PaymentService` directly (no `Map<String, PaymentGatewayAdapter>` lookup).
- `S3StorageAdapter`: `@PostConstruct ensureBucket()` head-bucket → create on `NoSuchBucket`/404; other `S3Exception`/`RuntimeException` logs a warning and startup continues; `getObject` maps 404/`NoSuchKey`/`NoSuchBucket` to `NotFoundException("Media object not found")`; `deleteObject` swallows and logs `S3Exception`; `exists` returns `statusCode != 404`. Path-style enforced by `S3Config` (`app.storage.path-style`), static credentials from `StorageProperties`.
- `MockSmsOtpAdapter`: logs `MOCK SMS OTP for {phone} is {code}` and returns `Optional.of(code)`.
- `ManualDeliveryAdapter`: unused; shipping is entered manually by staff via `ShipOrderRequest`.

---

## 7. Security
### 7.1 `SecurityConfig` (`config/SecurityConfig.java:36-79`)
CSRF disabled; CORS `withDefaults()`; form login / HTTP basic / logout disabled; stateless sessions; JSON 401 `{"status":401,"code":"UNAUTHORIZED",...}` and 403 `{"status":403,"code":"FORBIDDEN",...}` written directly. `BCryptPasswordEncoder` bean. `@EnableMethodSecurity` enables `@PreAuthorize`.

Matcher order (first match wins):

| # | Matcher | Rule |
| ---: | :--- | :--- |
| 1 | `OPTIONS /**` | permitAll |
| 2 | `/api/v1/auth/register`, `/api/v1/auth/login`, `/api/v1/auth/logout`, `/api/v1/auth/otp/send`, `/api/v1/auth/otp/verify`, `/error`, `/v3/api-docs/**`, `/swagger-ui/**`, `/swagger-ui.html`, `/webjars/**` | permitAll |
| 3 | `GET /api/v1/products`, `GET /api/v1/products/**` | permitAll |
| 4 | `/api/v1/media/public/**` | permitAll (any method) |
| 5 | `GET /api/v1/orders/track` | permitAll |
| 6 | `POST /api/v1/orders/checkout` | permitAll |
| 7 | `GET /api/v1/credits/offers` | permitAll |
| 8 | `GET /api/v1/promotions/active` | permitAll |
| 9 | `/api/v1/referrals/track` | permitAll (any method) |
| 10 | `/api/v1/webhooks/**` | permitAll |
| 11 | `/api/v1/payments/mock/**` | permitAll |
| 12 | `/api/v1/admin/**` | `hasAnyRole("STAFF","MANAGER","ADMIN")` |
| 13 | `anyRequest()` | `authenticated()` |

Filters: `rateLimitFilter` before `jwtCookieAuthFilter`, which is before `UsernamePasswordAuthenticationFilter`; both are also registered as disabled `FilterRegistrationBean`s so they do not run twice in the servlet container (`:76-77`, `:105-117`).

CORS (`:88-103`): origins = `app.cors.allowed-origins` (fallback `http://localhost:5173`, `http://localhost:3000`); methods `GET, POST, PUT, PATCH, DELETE, OPTIONS`; headers `*`; exposed `Set-Cookie`; `allowCredentials=true`; `maxAge=3600`; pattern `/**`.

### 7.2 `JwtCookieAuthFilter` (`security/JwtCookieAuthFilter.java`)
`OncePerRequestFilter`; runs only when the security context has no authentication. Token resolution (`:45-54`): `Authorization: Bearer <token>` first, else the `ACCESS_TOKEN` cookie. It decodes with `JwtDecoder`, parses `sub` as the user UUID, **reloads the user from the DB**, drops the token if the user is missing or `active == false`, then sets a `UsernamePasswordAuthenticationToken` whose principal is `UserPrincipal(UUID id, String email, String fullName, Role role)` and whose single authority is `ROLE_{role}` (`:56-73`). Any exception is swallowed and the request continues unauthenticated (the entry point then returns 401). No token revocation/denylist exists.

### 7.3 `AuthCookieService` (`security/AuthCookieService.java`)
Cookie name `ACCESS_TOKEN` (`:20`). Attributes: `httpOnly=true`, `secure=app.jwt.cookie-secure`, `sameSite="Lax"`, `path="/"`, `maxAge = ttl-hours` (login/register) or `maxAge=ZERO` (logout, value `""`). No `domain` attribute. `readAccessToken` returns the first non-blank matching cookie.

### 7.4 `JwtService` (`security/JwtService.java:24-37`)
HS256 (`JwsHeader.with(MacAlgorithm.HS256)`), issuer `clothing-store`, `sub = user.id`, `iat = now`, `exp = now + ttl-hours`, claims `email`, `name`, `role` (enum name). Encoder/decoder are `NimbusJwtEncoder`/`NimbusJwtDecoder` over a `SecretKey` built from `app.jwt.secret`; `JwtConfig` throws `IllegalStateException("JWT_SECRET must be at least 32 bytes for HS256")` when the secret is shorter than 32 bytes (`config/JwtConfig.java`).

### 7.5 `RateLimitFilter` / `RateLimitService`
In-memory sliding window, per-key `Deque<Instant>` in a `ConcurrentHashMap`; `check(key, limit, window)` evicts timestamps older than `now - window`, throws `RateLimitException` (429 `RATE_LIMITED`) when `size >= limit`, else records `now` (`security/RateLimitService.java:25-38`). Cleanup: every 256 checks or above 10 000 keys, buckets idle for 24 h are purged.

Filter-level (IP) limits — `POST` only, path equality (`RateLimitFilter.java:29-49`):

| Path | Bucket | Limit | Window |
| :--- | :--- | ---: | :--- |
| `/api/v1/auth/otp/send` | `otp-send-ip` | 12 | 5 min |
| `/api/v1/auth/otp/verify` | `otp-verify-ip` | 20 | 5 min |
| `/api/v1/auth/login` | `login-ip` | 10 | 5 min |
| `/api/v1/orders/checkout` | `checkout-ip` | 20 | 1 h |
| `/api/v1/tryon/generate` | `tryon-ip` | 20 | 1 h |

On rejection the filter writes HTTP 429 with `Retry-After: 60` and body `{"status":429,"code":"RATE_LIMITED","message":"Too many requests. Please wait and try again."}`. Client IP = **rightmost** `X-Forwarded-For` entry (trusts only the nearest proxy), then `X-Real-IP`, then `request.getRemoteAddr()` (`:67-86`).

Service-level (per phone/user) limits: OTP send 5/10 min per phone (+5/10 min per user when authenticated), OTP verify 10/10 min per phone (`service/OtpService.java:42-44,69`), try-on 10/h per user (`service/TryOnService.java:149`).

---

## 8. Schedulers
Both are `@Component`, `@ConditionalOnProperty(name="app.scheduling.enabled", havingValue="true", matchIfMissing=true)`, and `@Scheduled(fixedDelay = …)`. `@EnableScheduling` is on `ClothingStoreApplication:10`.

| Class | Fixed delay | Exact logic |
| :--- | ---: | :--- |
| `StockReservationExpiryJob.expireOverdueReservations()` | `60000` ms (60 s) | Calls `orderService.expireOverdueReservations()`; logs `"Expired {} overdue stock reservations"` when the count is > 0. |
| `TryOnImageRetentionJob.purgeExpiredImages()` | `3600000` ms (1 h) | Calls `tryOnService.purgeExpiredInputs()` then `purgeExpiredOutputs()`; logs `"Purged {} expired try-on inputs and {} expired outputs"` when the sum is > 0. |

No cron expressions, no credit-expiry job, no promotion auto-start/auto-end job.

---

## 9. Tests
Setup: `AbstractIntegrationTest` is `@SpringBootTest` + `@ActiveProfiles("test")` with a static `PostgreSQLContainer("postgres:18-alpine")` (database `clothing_store_test`, user/password `clothing`) wired through `@DynamicPropertySource` (`AbstractIntegrationTest.java:9-29`). `src/test/resources/application-test.yml` disables scheduling, forces OTP/payment/AI to `mock`, sets `ddl-auto=update`, a Hikari pool of 25 and a test-only JWT secret; the `test` profile replaces S3 storage with `InMemoryStorageAdapter`.

Command (README `:119-124`): `cd backend && ./mvnw test` (requires a working Docker daemon for Testcontainers). Prior recorded run in `backend/target/surefire-reports/` (2026-11-28 10:06): **40 tests, 0 failures, 0 errors, 0 skipped**. This inventory session did not re-run Maven (builds are owned elsewhere); the counts above come from those existing Surefire reports, and the "what it asserts" column reproduces each test source.

| Test file | Tests | What it asserts | Setup notes | Recorded result |
| :--- | ---: | :--- | :--- | :--- |
| `OperatingHoursCalculatorTest` | 8 | 2 h hold at 10:15→12:15; 08:00→11:00; 21:00→next day 11:00; 20:30→next day 10:30; 09:00→11:00; 15 h from 20:00→+2 days 11:00; zero hold→09:00; 20:59→next day 10:59 | pure unit test, no Spring | pass |
| `InventoryConcurrencyTest` | 1 | 20 concurrent checkouts against stock 10 ⇒ exactly 10 succeed, 10 `InsufficientStockException`, `stockQty=10`, `reservedQty=10`, 10 orders | 20-thread pool + latches, COD checkout, no user | pass |
| `PaymentIdempotencyTest` | 2 | 6 concurrent mock callbacks on an order ⇒ exactly 1 non-duplicate, order `PAID`+`CONFIRMED`, txn `SUCCESS`; 6 concurrent callbacks on a credit purchase ⇒ credits `+20` once, one `PURCHASE_PACK` row | `handleMockCallback` fired from 6 threads | pass |
| `PaymentMockGuardTest` | 1 | a mock callback on a transaction whose `provider` was switched to `vnpay` throws `BadRequestException` code `MOCK_PAYMENT_DISABLED`; order stays `PENDING`, txn stays `INITIATED` | direct repo mutation of provider | pass |
| `CreditExpiryTest` | 1 | a `CONSUME_TRYON` row inherits the pack's `expiresAt`; balance 19 after 1 consumption of 20; forcing both rows past `expiresAt` drops balance to 0; a fresh pack then reads 20 | direct ledger mutation | pass |
| `TryOnCreditRaceTest` | 1 | 2 concurrent `consumeTryOn` with 1 credit ⇒ exactly 1 charged, balance 0, 3 `CONSUME_TRYON` rows total (2 earlier + 1) | 2-thread latch | pass |
| `TryOnCreditReversalTest` | 1 | filename `fail.png` ⇒ `FAILED` + 0 credits; `timeout.png` ⇒ `TIMEOUT` + 0 credits; normal file ⇒ `SUCCEEDED` + 1 credit, output object exists, `creditLedgerId` set | `MockAiTryOnAdapter`, `InMemoryStorageAdapter`, real consent + product rows | pass |
| `TryOnUnreadableImageTest` | 1 | corrupt bytes named `.png` ⇒ `FAILED`, message contains `"could not be read as an image"`, balance unchanged, 0 consume rows | mock AI adapter | pass |
| `ReturnWindowConfigTest` | 1 | with `return_window_days=1` a 3-day-old completed order is rejected `RETURN_WINDOW_CLOSED` ("within 1 days") and `canReturn=false`; with 7 the same order is accepted and a case is created `OPEN` | mutates `system_configs` and restores in `finally` | pass |
| `ReturnExchangeInventoryTest` | 3 | passed exchange restocks returned (+1 `RETURN_RESTOCK`) and deducts replacement (−1 `FULFILL_DEDUCT`), status `CLOSED`, `refundAmountVnd` null; missing replacement ⇒ `BadRequestException`, no stock change, case stays `OPEN`; sold-out replacement ⇒ `ConflictException`, no stock change | manual order/variant fixtures | pass |
| `RefundIntegrityTest` | 3 | refund amount > order total or < 0 ⇒ `BadRequestException` and case stays `OPEN`/`refundAmountVnd` null; `finalizeRefund` restocks, sets `REFUNDED`, `CLOSED`, reverses VIP spend (5.1M→1.9M, GOLD→STANDARD) and a duplicate call is a no-op; an `ORDER`-target refund approval reverses spend exactly once | `@Transactional` on one test, direct order fixtures | pass |
| `ApprovalGovernanceTest` | 3 | STAFF variant price change keeps the old price and creates exactly 1 `PRICE_CHANGE` approval (`targetEntity=VARIANT`, payload contains the new price); manager applies 150 000 directly with no new approval; requester cannot approve/reject own request (`ForbiddenException`, status stays `PENDING`); blank SKU ⇒ `BadRequestException`, duplicate size+colour ⇒ `ConflictException` | service-level calls with explicit roles | pass |
| `PromotionWindowTest` | 1 | `active()` returns only the promotion inside its time window even when both rows are `ACTIVE` | forces status via repo | pass |
| `ProductVariantVisibilityTest` | 2 | storefront detail/summary include only active variants (`totalAvailableQty=4`, `minPrice=200 000`, colours `[Olive]`), admin list sees both (`13`, `100 000`); a product whose only variant is inactive yields empty variants, `minPrice=300 000`, qty 0 | fixtures via repositories | pass |
| `ReportMetricsTest` | 1 | a paid `COMPLETED` order adds exactly 500 000 revenue / 1 paid order while a paid `CANCELLED` order adds 0; `to` is today, `from` is today; CSV header starts `section,date,`; summary row columns 5–7 equal AI cost/ratio/sessions; each daily row has 8 fields with columns 5–7 empty | inserts orders only | pass |
| `SystemConfigValidationTest` | 4 | `25:00`/`24:00` rejected (message contains `HH:mm`) and value unchanged; start ≥ end rejected; valid `08:00` applied; `return_window_days=-1`, `ai_timeout_seconds=0`, non-integer `reservation_hold_minutes` rejected | resets operating hours around each test | pass |
| `OtpAttemptCounterTest` | 1 | 5 wrong codes each throw `OTP_INVALID` and persist `attempts=5`; the 6th throws `OTP_LOCKED` | `@Transactional(noRollbackFor)` behaviour | pass |
| `RateLimitTest` | 5 | rightmost `X-Forwarded-For` wins; `X-Real-IP` then remote addr fallback; 3rd call over a limit of 2 throws; `purgeStale` keeps fresh buckets and clears all at zero age; 10 logins pass and the 11th returns 429 + `Retry-After: 60` with the chain invoked only 10 times | plain JUnit, `MockHttpServletRequest`, `ReflectionTestUtils` for private methods | pass |

Not covered by any test: VNPay signature verification, CORS, `AdminUserService` last-admin guard, `DataSeeder` idempotency, media proxy, `HttpAiTryOnAdapter`.

---

## 10. Config/secrets boundary (for UC-17)
**DB-editable operational values — table `system_configs`, managed by `GET/PUT /api/v1/admin/configs` (ADMIN only), validated by `SystemConfigService`:**

| `config_key` | Seeded value | Effect |
| :--- | :--- | :--- |
| `operating_hours_start` | `09:00` | reservation hold window start (checkout) |
| `operating_hours_end` | `21:00` | reservation hold window end (checkout) |
| `reservation_hold_minutes` | `120` | hold length counted inside operating hours |
| `ai_timeout_seconds` | `45` | wrapper timeout for one try-on generation |
| `ai_monthly_spend_cap_vnd` | `5000000` | monthly AI cost ceiling; `0` disables |
| `return_window_days` | `7` | return intake window and `canReturn` |

Seeded by `DataSeeder.seedConfigs()` only when the key is absent; there is no create/delete API and `update` rejects unknown keys. Descriptions are stored in `system_configs.description`.

**Environment / secret values (never in the DB, never editable through the API):** `JWT_SECRET` (signing key, min 32 bytes), `DB_URL`/`DB_USERNAME`/`DB_PASSWORD`, `S3_ENDPOINT`/`S3_REGION`/`S3_BUCKET`/`S3_ACCESS_KEY`/`S3_SECRET_KEY`/`S3_PATH_STYLE`, `VNPAY_TMN_CODE`/`VNPAY_HASH_SECRET`/`VNPAY_PAY_URL`/`VNPAY_RETURN_URL`, `AI_ENDPOINT`/`AI_API_KEY`, `OTP_PROVIDER`/`PAYMENT_PROVIDER`/`AI_PROVIDER`, `COOKIE_SECURE`, `CORS_ALLOWED_ORIGINS`, `SCHEDULING_ENABLED`, `SEED_DEMO_USERS`, `SERVER_PORT`.

Consequence for the report: provider *selection* (mock vs vnpay vs http AI) and all credentials are deployment-time only; business guardrails and operating policy are runtime-editable by an ADMIN. `AI_MONTHLY_SPEND_CAP_VND` is declared in `application.yml` but has no effect (§11).

---

## 11. Discrepancies vs `ARCHITECTURE_AND_DESIGN.md` / `README.md`
1. **`CreditService` reversal is not implemented.** `ARCHITECTURE_AND_DESIGN.md:184` describes "Deduct 1 credit … only after generation succeeds"; the enum `LedgerEntryType.REVERSAL_FAILURE` exists (`domain/enums/LedgerEntryType.java:8`) but no code writes it and `CreditService` has no reversal method. Zero-charge is structural (charge after success), not a compensating row.
2. **No credit-expiry job.** `LedgerEntryType.EXPIRE` is unused; expiry is only the `expiresAt > now` predicate in `CreditLedgerRepository.sumActiveCredits`. No scheduler touches `credit_ledger` (`scheduler/` contains exactly two jobs).
3. **`app.tryon.monthly-spend-cap-vnd` is dead configuration.** It is declared in `resources/application.yml` and documented as `AI_MONTHLY_SPEND_CAP_VND`, but no `@ConfigurationProperties` record binds `app.tryon` (only `AiProperties` for `app.ai`). The effective cap is the DB key `ai_monthly_spend_cap_vnd` (`service/TryOnService.java:157`), so the env var cannot change the guardrail.
4. **`app.ai.timeout-seconds` vs `ai_timeout_seconds`.** Two independent timeouts: `TryOnService` wraps the call in a future with the DB value (`ai_timeout_seconds`, default 45), while `HttpAiTryOnAdapter` sets its own HTTP request timeout from `app.ai.timeout-seconds` (`adapter/ai/HttpAiTryOnAdapter.java:39`). ARCHITECTURE §5.3 mentions only one.
5. **The credit-adjustment endpoint is undocumented.** `AdminCreditController` exposes only `POST /api/v1/admin/credits/adjustments` (`controller/admin/AdminCreditController.java:27`) and there is no list/GET endpoint; neither ARCHITECTURE §6 nor README's API list mentions the POST at all.
6. **ARCHITECTURE §6 omits implemented endpoints**: `GET /orders/{id}`, `GET /orders/{id}/returns`, `GET /admin/orders/{id}`, `PATCH /admin/orders/{id}/cancel`, `GET /admin/products/{id}`, `POST /admin/credits/adjustments`, `GET /api/v1/payments/mock/{transactionId}`. Its path notation is also wrong: it says `GET/POST/PUT /admin/products` and `POST/PUT /admin/products/{id}/variants`, but the real routes are `PUT /admin/products/{id}`, `POST /admin/products/{id}/variants` and `PUT /admin/products/{id}/variants/{variantId}` (`ARCHITECTURE_AND_DESIGN.md:203`).
7. **`ARCHITECTURE_AND_DESIGN.md:75-78` lists only 4 test classes**; there are 18 test classes / 40 tests (§9). Also `TryOnCreditReversalTest` does *not* test a reversal ledger row — it tests zero-charge.
8. **"All monetary amounts use `Long`"** (`ARCHITECTURE_AND_DESIGN.md:115`) is inaccurate: entity amounts are primitive `long`; `Long` is used only for nullable `priceOverrideVnd` and `refundAmountVnd`.
9. **Order entity field list is incomplete** in `ARCHITECTURE_AND_DESIGN.md:133`: `completedAt` is omitted, although it drives the return window and `canReturn`.
10. **The reservation SQL is native SQL, not JPQL** as the doc's "JPQL/SQL" wording implies: all stock mutations live in `repository/ProductVariantRepository.java` with `nativeQuery = true`.
11. **`ProductVariantRepository.findByIdForUpdate`**, **`OrderRepository.countFulfilled`**, **`OrderRepository.countByStatus`**, **`ProductRepository.countByStatus`**, **`ReturnCaseRepository.findByIdAndOrderCustomerId`**, **`ReturnCaseRepository.findByStatus`**, **`VipTierConfigRepository.findByTier`**, **`SecurityUtils`**, **`ConfigUpdateRequest`** and the whole **`adapter.delivery`** package (`DeliveryAdapter`, `ManualDeliveryAdapter`) are declared but never used by production code.
12. **Referral tracking is a no-op echo.** `POST /referrals/track` validates and returns the payload (`controller/storefront/ReferralController.java:18-26`); nothing is persisted, no attribution is written to `orders`. UTM values only reach `orders.utm_source` / `utm_campaign` if the client resends them in `CheckoutRequest`.
13. **`ReturnCaseStatus.APPROVED` is unreachable**; refunds go `OPEN → AWAITING_MANAGER → CLOSED` (or `REJECTED`), exchanges go `OPEN → CLOSED` at inspection.
14. **`MockPaymentAdapter` is used for `BANK_TRANSFER_QR` too** (`service/PaymentService.java:75,112`), only the label differs (`bank-transfer`). README `:183` states bank transfer has no real confirmation adapter — accurate — but the code still returns a mock `/payment/mock/{id}` URL for it, and in `PAYMENT_PROVIDER=vnpay` mode that URL is unusable because mock callbacks are disabled.
15. **`PaymentMockController` is publicly reachable** (`/api/v1/payments/mock/**` is permitAll, `SecurityConfig.java:73`); its only protection is the `provider == mock` check (`controller/storefront/PaymentMockController.java:27-29`). ARCHITECTURE §6 does not list it.
16. **`Invoice`/`Excel`/`PDF` export: not implemented.** Only `GET /admin/reports/export.csv` exists; README `:215` and ARCHITECTURE `:101` correctly say CSV, but the design doc's report screen wording ("exports a CSV") should not be expanded to Excel.
17. **`ProductService` sort `featured` behaves exactly like `newest`** (`createdAt DESC`, `service/ProductService.java:42-48`); there is no curated/featured ordering field.
18. **`ReportSummaryResponse.inventoryTurnover` is a percentage**, not turnover: `unitsSold * 100 / stockOnHand` (`service/ReportService.java:46-47`); the UI label should say so.
19. **The `docker` profile only overrides datasource + S3 endpoint**; ARCHITECTURE §8 implies more divergence than exists (`resources/application-docker.yml` is 10 lines).
20. **`OTP_PROVIDER` / `AI_PROVIDER` values other than the implemented ones fail startup**, not at first use: only `MockSmsOtpAdapter` (`mock`) exists, and `AiTryOnAdapter` has beans only for `mock`/`http`, so e.g. `AI_PROVIDER=openai` leaves `TryOnService` without an adapter. README `:242` says this for OTP; it is equally true for AI. In contrast, payments never fail startup because both payment adapters are unconditional beans.
21. **`TryOnService.generate` is a single `@Transactional` method that performs the remote AI call and file uploads while the transaction is open** (up to `ai_timeout_seconds`), so a slow provider holds a DB connection/transaction for the whole call (`service/TryOnService.java:135-287`). The design doc does not mention this.
22. **`StockMovement.quantityDelta` has no uniform sign convention.** `INTAKE`, `RESERVE`, `RELEASE` and `RETURN_RESTOCK` are recorded as positive; `FULFILL_DEDUCT` is always `-qty`; `MANAGER_ADJUST` carries the requested delta as given, so it can be positive or negative (`service/InventoryService.java:85`). Any ERD/report text should not assume a sign.
