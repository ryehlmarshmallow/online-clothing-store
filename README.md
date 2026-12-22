# Online Clothing Store System

A runnable, production-shaped monorepo for a contemporary clothing store: Spring Boot 4 API, React 19 storefront, back-office portal, virtual try-on with zero-charge guarantee, idempotent payments, and a private S3-compatible media pipeline.

The implementation follows `ARCHITECTURE_AND_DESIGN.md` (Course ID 175881 / IT3120E, Group 04). The design document remains the source of truth for scope and invariants.

The SAD report under `report/` is a **pre-implementation design specification**, not an as-built record of this codebase. Its editorial rules are defined in the *Report Editorial Contract (Design-First Framing)* in `report/README.md`; report chapters and captions must not cite source counts, test-run totals, capture mechanics or implementation bug anecdotes.

## Stack

| Layer | Version |
| :--- | :--- |
| Java (Temurin) | 25 |
| Spring Boot | 4.1.3 |
| Spring Security | 7 (lambda DSL) |
| Hibernate | 7 with `ddl-auto=update` |
| PostgreSQL | 18 Alpine |
| Object storage | AWS SDK for Java v2 S3 2.59.6, RustFS locally |
| API docs | SpringDoc OpenAPI 3.2.1 |
| React / TypeScript | 19.3.0 / 5.8.3 strict |
| Vite | 8.3.8 |
| Tailwind CSS | 4.3.5 via `@tailwindcss/vite` |
| TanStack Query / React Router | 5 / 7 |
| React Hook Form / Zod | 7 / 3 |
| Tests | JUnit 5, Testcontainers 2, Vitest 5 |

Spring Boot 4 uses Jackson 3 (`tools.jackson.databind.*`), Jakarta EE 11, and Spring Security 7. There is no Flyway; entities create and update the schema.

Backend boilerplate is generated with Lombok: JPA entities use `@Getter`, `@Setter`, `@NoArgsConstructor`, `@AllArgsConstructor`, and `@Builder` with `@Builder.Default` for initialized fields; services, controllers, adapters, and configuration use `@RequiredArgsConstructor`; loggers use `@Slf4j`. Request and response DTOs are immutable Java records with Jakarta Validation annotations on their components. `backend/lombok.config` carries Spring annotations through generated constructors, and the Maven compiler plugin declares Lombok in `annotationProcessorPaths` for reliable Java 25 builds.

## Repository layout

```text
online-clothing-store/
├── backend/                 Spring Boot API, Maven wrapper, Dockerfile
├── frontend/                Vite SPA, Nginx config, Dockerfile
├── docker-compose.yml       db + rustfs + backend + frontend
├── docker-compose.prod.yml  db + backend + frontend with external S3
├── .env.example
└── README.md
```

## Quick start with Docker

Requirements: Docker Engine with Compose v2 and roughly 3 GB of free memory.

```bash
cp .env.example .env
docker compose up --build
```

Default mode uses the mock try-on adapter and generated placeholder product art. The optional
local sd-cpp demo keeps the same command plus one override file:

```bash
docker compose -f docker-compose.yml -f docker-compose.sd-cpp.yml up --build
```

The override expects a local `sd-server` on `0.0.0.0:1234`, passes
`AI_ENDPOINT=http://host.docker.internal:1234` and `AI_API_KEY=sd-tryon-local-key` by default,
sets `AI_ESTIMATED_COST_VND=0`, and mounts `./demo-media` read-only for seeding. The twelve
catalogue photographs and the try-on portraits ship with the repository, with every source and
SHA-256 listed in `demo-media/SOURCES.txt`; the celebrity sample portraits stay local. `sd-server`
validates the Host header, so it must also allow the Docker bridge origin:
`--cors-origins http://host.docker.internal:1234`.

| Service | URL |
| :--- | :--- |
| Storefront | http://localhost:3000 |
| Back-office | http://localhost:3000/admin |
| API | http://localhost:8080/api/v1 |
| Swagger UI | http://localhost:8080/swagger-ui.html |
| OpenAPI JSON | http://localhost:8080/v3/api-docs |
| RustFS S3 API | http://localhost:9000 |
| RustFS console | http://localhost:9001 |

The backend waits for PostgreSQL and RustFS health checks, auto-creates the `clothing-store-media` bucket, and seeds demo data on first boot. Product lookbook images are generated and uploaded during seeding, so the catalog renders without manual setup.

To stop and keep data:

```bash
docker compose down
```

To reset the demo database and object storage:

```bash
docker compose down -v
```

## Demo accounts

All seeded accounts use the password `Demo@12345`.

Demo accounts are seeded by default for the course demo. `docker-compose.prod.yml` sets
`SEED_DEMO_USERS=false`, so a production pilot starts without the shared-password accounts; set
`SEED_DEMO_USERS=true` explicitly (or provision users another way) if the pilot needs them. The
catalog, offers, VIP tiers, promotion, and system configs are still seeded either way.

| Role | Email | Phone | Purpose |
| :--- | :--- | :--- | :--- |
| ADMIN | `admin@store.local` | `0900000001` | Users, system configs, full access |
| MANAGER | `manager@store.local` | `0900000002` | Approvals, reports, VIP tiers, catalog |
| STAFF | `staff@store.local` | `0900000003` | Orders, inventory, returns, catalog |
| CUSTOMER | `customer@store.local` | `0901234567` | Storefront, orders, 3 free try-ons |

The customer account is phone-verified and receives exactly three free try-on credits from `credit_ledger`.

## Local development

### Backend

Requirements: JDK 25 and a reachable PostgreSQL. Docker can provide PostgreSQL and RustFS:

```bash
docker compose up -d db rustfs
cd backend
DB_URL=jdbc:postgresql://localhost:5432/clothing_store \
DB_USERNAME=clothing DB_PASSWORD=clothing \
S3_ENDPOINT=http://localhost:9000 \
./mvnw spring-boot:run
```

The Maven wrapper pins Maven 3.9.9. The API runs on `http://localhost:8080`.

For the opt-in local `sd-cpp` demo (with `sd-server` on `http://127.0.0.1:1234` and the
PostgreSQL/RustFS containers above already running):

```bash
cd backend
DB_URL=jdbc:postgresql://localhost:5432/clothing_store \
DB_USERNAME=clothing DB_PASSWORD=clothing \
S3_ENDPOINT=http://localhost:9000 \
AI_PROVIDER=sd-cpp AI_ENDPOINT=http://127.0.0.1:1234 \
AI_API_KEY=sd-tryon-local-key AI_TIMEOUT_SECONDS=90 \
AI_ESTIMATED_COST_VND=0 DEMO_MEDIA_DIR=../demo-media \
./mvnw spring-boot:run
```

Leave `AI_PROVIDER=mock` for the default placeholder demo.

### Frontend

```bash
cd frontend
npm ci
npm run dev
```

Vite runs on `http://localhost:5173` and proxies `/api` to `http://localhost:8080`. Cookies are sent with every API call through `credentials: 'include'`.

### Test and build commands

```bash
# Backend unit + integration tests (requires a working Docker daemon for Testcontainers)
cd backend
./mvnw test

# Frontend type check, production build, and unit tests
cd frontend
npx tsc --noEmit
npm run build
npm test

# Validate Compose files
docker compose config
# The production file intentionally fails fast unless the required values are set.
docker compose -f docker-compose.prod.yml config
```

### Testcontainers module note

Spring Boot 4.1 manages Testcontainers 2.x. In the 2.x line the PostgreSQL module is published as `org.testcontainers:testcontainers-postgresql`; the legacy 1.x `org.testcontainers:postgresql` artifact pins Docker API v1.32 and cannot start against Docker Engine 29+. The backend POM uses the supported 2.x module and starts a `postgres:18-alpine` container in tests.

## Seeded data

- Four role accounts with BCrypt password hashes (suppressed when `SEED_DEMO_USERS=false`).
- Eight products across Tops, Bottoms, Outerwear, and Dresses, each with S/M/L/XL variants, multiple colours, SKUs, realistic VND prices (250,000 to 890,000), stock, fabric specs, and size charts.
- Generated PNG lookbook and flat garment images in `public/products/{slug}/`.
- Credit offers: `PACK_20` (20 credits / 20,000 VND / 180 days), `PACK_60` (60 / 50,000 / 180 days), `MONTHLY_150` (150 / 99,000 / 30 days, no auto-renewal).
- VIP tiers: STANDARD 0 / 0%, SILVER 2,000,000 / 3%, GOLD 5,000,000 / 5%, DIAMOND 10,000,000 / 8%.
- One active promotion: `WELCOME10`.
- System configs: `operating_hours_start=09:00`, `operating_hours_end=21:00`, `reservation_hold_minutes=120`, `ai_timeout_seconds=90`, `ai_monthly_spend_cap_vnd=5000000`, plus `return_window_days=7`. The return window and operating hours are validated on update and are read by checkout, return intake, and `canReturn`.

The seeder is idempotent and checks each table or slug before inserting, so it is safe on every boot.

## Core flows to evaluate

### Guest checkout and atomic stock reservation

1. Add a product to the bag. The cart is stored in `localStorage` by `CartProvider`.
2. Go to checkout and choose Cash on delivery, Bank transfer QR, or VNPay.
3. The server revalidates live prices, promotion validity, and variant availability.
4. Each line reserves stock with one conditional SQL update:

```sql
UPDATE product_variants
   SET reserved_qty = reserved_qty + :qty, version = version + 1
 WHERE id = :variantId
   AND active = TRUE
   AND (stock_qty - reserved_qty) >= :qty
```

If any line returns zero updated rows, the transaction rolls back with `409 Conflict` (`INSUFFICIENT_STOCK`). The hold expires after two operating hours, counted strictly inside 09:00-21:00 and carried to 09:00 the next day.

### Payment sandbox and idempotency

Online checkout returns a `paymentUrl` to `/payment/mock/{transactionId}`. The page exposes three live actions:

- Simulate payment success
- Simulate payment failure
- Send duplicate callback

The webhook locks `payment_transactions` by `idempotency_key` using `PESSIMISTIC_WRITE`. A second callback for a terminal transaction returns `duplicate=true` and changes nothing. Credit pack purchases use the same lock and a unique ledger idempotency key, so credits are granted exactly once.

The mock simulator and `POST /webhooks/payment/mock-confirm` are only available when `PAYMENT_PROVIDER=mock`; a mock callback can never confirm a VNPay-provider transaction. With `PAYMENT_PROVIDER=vnpay`, use the VNPay redirect/callback path. Bank-transfer QR still has no real confirmation adapter, so its mock simulator is disabled in VNPay mode rather than letting a buyer self-confirm a transfer.

VNPay sandbox support signs callbacks with HMAC-SHA512. Set `PAYMENT_PROVIDER=vnpay` and the `VNPAY_*` variables to use the real sandbox redirect URL; mock mode remains the default for the course demo.

### Virtual try-on and zero-charge guarantee

1. Sign in as the customer (verified phone).
2. Open a product and choose Virtual try-on.
3. Accept privacy consent and the AI fit disclaimer.
4. Upload a portrait. The mock provider composites a deterministic annotated preview from the portrait and garment image.

The credit ledger is appended only after successful inference and output storage. A provider error, an unreadable portrait, or a 90-second timeout stores `FAILED` or `TIMEOUT` with zero credit deducted. Credit consumption locks the user row and the `-1` row inherits the funding pack's expiry, so a purchase that expires takes its own consumptions with it instead of reducing a later pack. To demonstrate zero-charge live, name the portrait file so that it contains:

- `fail` - provider error
- `timeout` - provider timeout

Images are private. The browser only sees `/api/v1/tryon/sessions/{id}/image?type=input|output`, which checks `session.userId == currentUser.id` and streams with `Cache-Control: private, no-store`. Public catalog images use `/api/v1/media/public/{key}` with `Cache-Control: public, max-age=86400`. The bucket never needs a public policy.

Retention jobs run hourly. Inputs expire after 24 hours, outputs after 7 days. Users can delete individual images or withdraw consent to purge every image immediately.

### Back-office

Sign in as STAFF, MANAGER, or ADMIN and open `/admin`.

- STAFF: orders, products, inventory, returns, promotion requests.
- MANAGER: all operational screens plus approvals, reports, VIP tiers.
- ADMIN: all screens plus users and system configs.

Orders follow a linear transition: `NEW -> CONFIRMED -> PREPARING -> SHIPPED -> COMPLETED`. Cancellation is blocked after shipment. Returns are accepted within the configured `return_window_days` (default seven) after completion and require staff inspection. Refunds, stock adjustments, base-price changes, variant price overrides by STAFF, promotion activation, and credit adjustments flow through the Manager Approval Queue. A reviewer cannot approve or reject a request they created.

A passed `EXCHANGE` return is finalized at inspection: the returned items are restocked, one unit of the selected replacement variant is deducted, both movements are recorded in the stock audit log, and the case closes. Without a valid in-stock replacement variant the exchange is rejected before any stock moves. Refund amounts are bounded to `0..order.totalVnd`; an approved refund marks the order `REFUNDED` and reverses the customer's VIP spend and tier. A rejected cancellation refund remains a deferred dispute scenario.

The reports screen shows revenue, paid orders, units sold, inventory turnover, try-on usage, and AI unit economics. Cancelled orders are excluded from paid revenue and top products. It raises a visible alert when AI cost exceeds 40 percent of effective revenue and exports a CSV; daily CSV rows carry revenue only, while the summary row carries the window AI totals.

## API surface

All routes are under `/api/v1`.

- Auth: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/otp/send`, `POST /auth/otp/verify`, `GET /auth/me`
- Catalog: `GET /products`, `GET /products/{slug}`, `GET /media/public/{*key}`, `POST /referrals/track`
- Orders: `POST /orders/checkout`, `GET /orders/track`, `GET /orders/my`, `GET /orders/{id}`, `POST /orders/{id}/cancel`, `POST /orders/{id}/returns`, `GET /orders/{id}/returns`
- Privacy and try-on: `GET /privacy/consent`, `POST /privacy/consent`, `POST /privacy/consent/withdraw`, `POST /tryon/generate`, `GET /tryon/history`, `GET /tryon/sessions/{id}/image`, `DELETE /tryon/sessions/{id}/images`
- Credits: `GET /credits/offers`, `GET /credits/balance`, `POST /credits/purchase`
- Webhooks: `POST /webhooks/payment/mock-confirm`, `GET|POST /webhooks/payment/vnpay`
- Admin: products, variants, inventory intake and adjustments, movement audit, order transitions, returns, approvals, promotions, VIP tiers, reports and CSV export, users, and configs under `/admin/**`

Swagger UI includes cookie and Bearer security schemes. The API also accepts `Authorization: Bearer <jwt>` for tooling, while the browser uses the `ACCESS_TOKEN` HttpOnly, SameSite=Lax cookie.

## Configuration

See `.env.example`. Important settings:

| Variable | Default | Notes |
| :--- | :--- | :--- |
| `JWT_SECRET` | local development value | At least 32 bytes; replace in production |
| `COOKIE_SECURE` | `false` locally, `true` in prod compose | Set true behind HTTPS |
| `S3_ENDPOINT` | `http://rustfs:9000` in dev | External S3/R2 endpoint in production |
| `S3_PATH_STYLE` | `true` locally | Set `false` for AWS S3/R2 |
| `S3_BUCKET` | `clothing-store-media` | Auto-created if missing |
| `OTP_PROVIDER` | `mock` | Mock returns `devOtpCode` and accepts `123456`. No real SMS adapter ships yet, so a non-mock value currently fails startup. |
| `PAYMENT_PROVIDER` | `mock` | Set `vnpay` for HMAC-SHA512 sandbox URLs. Mock callbacks/simulator are disabled unless this is `mock`. |
| `AI_PROVIDER` | `mock` | Default mock demo. Use the `docker-compose.sd-cpp.yml` override for local `sd-cpp`, or `http` plus `AI_ENDPOINT` for a remote provider |
| `AI_TIMEOUT_SECONDS` | `90` | Provider deadline; an old DB value of `45` is upgraded for `sd-cpp` when this is higher |
| `AI_ESTIMATED_COST_VND` | `400` | Use `0` for local GPU runs so the AI-cost alert stays quiet |
| `DEMO_MEDIA_DIR` | empty | Optional folder of real product photos; seeded only when set. The bundled `demo-media/` catalogue is ready to use |
| `SCHEDULING_ENABLED` | `true` | Disable jobs in tests and local debugging |
| `SEED_DEMO_USERS` | `true` | Seed the four demo accounts. Production compose defaults it to `false`. |

Mock OTP accepts the generated six-digit code and the universal demo code `123456`. The API response includes `devOtpCode` when the mock provider is active, so evaluators do not need to read container logs.

## Production pilot

`docker-compose.prod.yml` runs only PostgreSQL, the backend, and Nginx. It has no RustFS container. It fails fast unless `.env` provides `DB_PASSWORD`, `JWT_SECRET`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `OTP_PROVIDER`, `PAYMENT_PROVIDER`, and `AI_PROVIDER`; there are no committed fallback secrets or silent mock providers. Then:

```bash
docker compose -f docker-compose.prod.yml up --build -d
```

`SEED_DEMO_USERS` defaults to `false` in production, so the shared-password demo accounts are not created unless explicitly enabled. The backend is not published directly; Nginx proxies `/api/` to `http://backend:8080`, and the production Nginx image no longer proxies Swagger/OpenAPI. Put TLS termination in front of the frontend service and set `COOKIE_SECURE=true`.

## Troubleshooting

**The catalog loads but images are missing.** Confirm RustFS is healthy and that the backend started after it. The bucket is created automatically on startup. On a partial first boot, reset with `docker compose down -v` and start again.

**Backend tests cannot find Docker.** The integration tests use Testcontainers. Start Docker and verify `docker info` succeeds. If the daemon only exposes a non-default socket, set `DOCKER_HOST`. Use Docker Engine 20.10 or newer.

**Port already in use.** Change `FRONTEND_PORT`, `BACKEND_PORT`, `DB_PORT`, `S3_PORT`, or `S3_CONSOLE_PORT` in `.env`.

**`./mvnw test` fails with a Docker API version error.** Ensure the POM is on Testcontainers 2.x (`testcontainers-postgresql`). The legacy 1.x PostgreSQL artifact cannot talk to Docker Engine 29+.

**Cookie is not stored through a proxy.** The frontend and API must be same-origin (Docker Nginx does this). For local Vite, use the provided `/api` proxy instead of calling the backend on a different port.

**VNPay signature rejection.** Verify that `VNPAY_HASH_SECRET` matches the sandbox terminal and that the return URL is exact. The callback verification recomputes the signature over sorted, URL-encoded parameters.

## Design references

- `ARCHITECTURE_AND_DESIGN.md` - architecture, entity model, invariants, API surface
- `report/README.md` - report build guide and the Report Editorial Contract (design-first framing)
- `backend/src/main/java/com/store/clothing` - layered API, adapters, schedulers, seeder
- `frontend/src/features` - storefront flows and back-office portal
- Swagger UI - interactive contract for all endpoints
