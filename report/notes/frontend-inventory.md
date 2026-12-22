# Frontend Inventory — Online Clothing Store

> **Internal working note.** This file records source-level inventories, capture mechanics or diagram build data for the report team. It is not report content: the report is a pre-implementation design specification, and report prose must not cite these counts, test results or capture details. See `report/README.md` for the Report Editorial Contract.

Implementation facts extracted from `frontend/src/**` plus the build/deploy configuration files.
Every statement below is read from source; anything absent is marked **not implemented**.
Baseline: repository HEAD `667424f`, frontend sources dated 2026-11-27.

Scope read: `frontend/src/**` (83 files), `frontend/package.json`, `frontend/vite.config.ts`,
`frontend/vitest.config.ts`, `frontend/tsconfig.json`, `frontend/nginx.conf`, `frontend/Dockerfile`,
`frontend/index.html`, `frontend/.dockerignore`. Backend `DataSeeder.java` was read only to describe
seeded screenshot state.

---

## 1. Stack & tooling

### 1.1 Runtime dependencies (exact, `frontend/package.json`)

| Package | Version | Role in the code |
|---|---|---|
| `react` | 19.3.0 | UI runtime |
| `react-dom` | 19.3.0 | `createRoot`, `createPortal` for Dialog/Sheet |
| `react-router` | 7.18.7 | `BrowserRouter`, `Routes`, `Route`, `Link`, `NavLink`, `Outlet`, `useParams`, `useSearchParams`, `useNavigate`, `useLocation`, `Navigate` |
| `@tanstack/react-query` | 5.108.4 | all server state (`useQuery`, `useMutation`, `useQueryClient`, `QueryClientProvider`) |
| `react-hook-form` | 7.92.0 | Login, Register, Checkout forms |
| `@hookform/resolvers` | 7.0.9 | `zodResolver` for the three forms above |
| `zod` | 3.25.76 | form schemas (login, register, checkout only) |
| `class-variance-authority` | 0.7.1 | `buttonVariants`, `badgeVariants` |
| `clsx` | 2.1.1 | `cn()` |
| `tailwind-merge` | 3.4.0 | `cn()` conflict resolution |
| `lucide-react` | 1.80.0 | every icon; no emoji, no image icons |

### 1.2 Dev dependencies

| Package | Version |
|---|---|
| `vite` | 8.3.8 |
| `@vitejs/plugin-react` | 6.0.1 |
| `@tailwindcss/vite` | 4.3.5 |
| `tailwindcss` | 4.3.5 |
| `typescript` | 5.8.3 |
| `vitest` | 5.1.1 |
| `jsdom` | 28.0.0 |
| `@types/react` | 19.2.7 |
| `@types/react-dom` | 19.2.3 |
| `@types/node` | 24.10.1 |

**Not present:** `@radix-ui/*`, `tailwindcss-animate`, `axios`, `zustand`, `redux`, `react-query-devtools`,
`@testing-library/*`, ESLint, Prettier, Storybook, MSW. The "shadcn-style" primitives in
`components/ui/*` are hand-written local components (Dialog/Sheet via `createPortal`), not generated
Radix wrappers. There is no ESLint/Prettier config file and no CI workflow in `frontend/`.

### 1.3 Scripts

| Script | Command | Effect |
|---|---|---|
| `dev` | `vite` | dev server, port 5173 |
| `build` | `tsc --noEmit && vite build` | type-check gate, then bundle to `dist/` |
| `preview` | `vite preview` | static preview of `dist/` |
| `test` | `vitest run` | one-shot unit tests |

Only one test file exists: `src/lib/format.test.ts` (3 cases: VND grouping, percent/formatNumber,
`humanize`).

### 1.4 TypeScript

Single `frontend/tsconfig.json`; there is **no** `tsconfig.app.json` / `tsconfig.node.json` split.

| Option | Value |
|---|---|
| `target` / `lib` | `ES2022` / `["ES2022","DOM","DOM.Iterable"]` |
| `module` / `moduleResolution` | `ESNext` / `bundler` |
| `jsx` | `react-jsx` |
| `strict` | `true` |
| `noEmit` | `true` |
| `noUnusedLocals` / `noUnusedParameters` | `false` (deliberately relaxed) |
| `noFallthroughCasesInSwitch` | `true` |
| `isolatedModules`, `esModuleInterop`, `allowSyntheticDefaultImports`, `resolveJsonModule`, `skipLibCheck` | `true` |
| `allowImportingTsExtensions` | `false` |
| `baseUrl` / `paths` | `.` / `{"@/*": ["src/*"]}` |
| `types` | `["vite/client"]` |
| `include` | `["src", "vite.config.ts", "vitest.config.ts"]` |

### 1.5 Vite (`vite.config.ts`)

- Plugins: `react()`, `tailwindcss()`.
- Alias: `@` → `fileURLToPath(new URL('./src', import.meta.url))`.
- Dev server: `port: 5173`, proxy `'/api'` → `http://localhost:8080`, `changeOrigin: true`
  (so `/api/v1/...` reaches the Spring Boot backend in development).
- Build: `outDir: 'dist'`, `sourcemap: false`.
- Vitest (`vitest.config.ts`): alias `@`, `environment: 'jsdom'`, `include: ['src/**/*.test.{ts,tsx}']`.

### 1.6 Nginx (`frontend/nginx.conf`) — production container

| Directive | Value | Behaviour |
|---|---|---|
| `listen` | `80`, `server_name _` | single default vhost |
| `root` / `index` | `/usr/share/nginx/html` / `index.html` | built SPA |
| `client_max_body_size` | `14m` | matches the 8 MB portrait upload plus multipart overhead |
| `gzip` | on, level 5, `min_length 256`, `proxied any` | types: js, json, xml, svg, css, plain |
| `location /api/` | `proxy_pass http://backend:8080` (no URI part) | original URI is forwarded, so `/api/v1/x` → `backend:8080/api/v1/x`; sets `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`, `Connection ""`; `proxy_read_timeout`/`proxy_send_timeout` `75s`; `proxy_buffering off` |
| `location /assets/` | `try_files $uri =404`; `expires 1y` + `Cache-Control: public, immutable` | hashed Vite assets |
| `location = /index.html` | `Cache-Control: no-store` | shell never cached |
| `location /` | `try_files $uri $uri/ /index.html` | SPA history fallback |

No `X-Frame-Options`/CSP/HSTS headers, no separate cache header for other static files, no `/swagger`
proxy (removed per README).

### 1.7 Dockerfile & index.html

- Build stage `node:24.22.3-alpine`: `npm ci --no-audit --no-fund`, then `npm run build`.
- Runtime `nginx:alpine`: copies `nginx.conf` → `/etc/nginx/conf.d/default.conf` and `dist/` →
  `/usr/share/nginx/html`; `EXPOSE 80`; healthcheck `wget -q -O /dev/null http://localhost/`
  every 15 s (5 s timeout, 10 s start period, 5 retries).
- `.dockerignore`: `node_modules/`, `dist/`, `.git/`, logs, `coverage/`, `.idea/`, `.vscode/`, `.env*`.
- `index.html`: `lang="en"`, viewport meta, `theme-color #18181b`, description
  "Modern wardrobe essentials, online clothing store with virtual try-on.", title
  **"Northline Studio | Clothing Store"**, single `#root`, module script `/src/main.tsx`.
  **No webfont `<link>`** — the `"Inter"` family named in `index.css` is never loaded, so the rendered
  face falls back to Segoe UI / Helvetica Neue / Arial.

---

## 2. Application shell & routing

### 2.1 Provider tree (`src/main.tsx`)

```
StrictMode
└─ QueryClientProvider (client = queryClient from lib/query-client.ts)
   └─ AuthProvider
      └─ CartProvider
         └─ ToastProvider
            └─ BrowserRouter
               └─ App
```

`ScrollToTop` is **not** a provider: it is a render-null component mounted first inside `App.tsx`
(`src/app/scroll-to-top.tsx`), subscribing to `useLocation().pathname` and calling
`window.scrollTo({ top: 0, behavior: 'auto' })` on every pathname change.

`ToastProvider` (`components/ui/toast.tsx`) owns the toast queue: `toast({ title, description?, variant? })`
where `variant` is `default | success | error | info`; auto-dismiss after **4800 ms**; max stack unbounded;
portal-less fixed container `bottom-4 right-4 z-[100]`; each item has `role="status"`.

### 2.2 Lazy loading strategy (`src/App.tsx`)

21 route components are code-split with `React.lazy` and the named-export adapter:

```ts
const LoginPage = lazy(() => import('@/features/auth/login-page').then((m) => ({ default: m.LoginPage })));
```

A single `<Suspense fallback={<LoadingState label="Loading" className="py-32" />}>` wraps the whole
`<Routes>` tree. Layouts (`StorefrontLayout`, `AdminLayout`) are **eagerly** imported, as are
`ProtectedRoute`, `ScrollToTop`, `LoadingState`, `buttonVariants`. `NotFoundPage` is declared inline in
`App.tsx`. No route-level error boundary, no route-level suspense boundaries, no prefetching.

### 2.3 Route table (exact, in declaration order)

| Path | Component (file) | Layout | Guard |
|---|---|---|---|
| `/login` | `LoginPage` (`features/auth/login-page.tsx`) | none — full-screen split panel | public (redirects if already authed) |
| `/register` | `RegisterPage` (`features/auth/register-page.tsx`) | none | public (redirects if already authed) |
| `/payment/mock/:txnId` | `MockPaymentPage` (`features/checkout/mock-payment-page.tsx`) | none | public |
| `/` (index) | `CatalogPage` (`features/catalog/catalog-page.tsx`) | `StorefrontLayout` | public |
| `/products/:slug` | `ProductDetailPage` | `StorefrontLayout` | public |
| `/cart` | `CartPage` | `StorefrontLayout` | public |
| `/checkout` | `CheckoutPage` | `StorefrontLayout` | public (guest checkout) |
| `/credits` | `CreditShopPage` | `StorefrontLayout` | public (balance/purchase need auth) |
| `/track` | `OrderTrackingPage` | `StorefrontLayout` | public |
| `/payment/result` | `PaymentResultPage` | `StorefrontLayout` | public |
| `/orders/confirmation/:orderCode` | `OrderConfirmationPage` | `StorefrontLayout` | public |
| `/account` | `AccountPage` | `StorefrontLayout` + `ProtectedRoute` (no `roles`) | any authenticated user |
| `*` (inside storefront) | `NotFoundPage` (inline) | `StorefrontLayout` | public |
| `/admin` (index) | `AnalyticsReportPage` | `/admin` guard + `AdminLayout` + nested `MANAGER/ADMIN` guard | `STAFF/MANAGER/ADMIN` then `MANAGER/ADMIN` |
| `/admin/orders` | `FulfillmentQueuePage` | `AdminLayout` | `STAFF/MANAGER/ADMIN` |
| `/admin/products` | `AdminProductListPage` | `AdminLayout` | `STAFF/MANAGER/ADMIN` |
| `/admin/inventory` | `StockIntakePage` | `AdminLayout` | `STAFF/MANAGER/ADMIN` |
| `/admin/returns` | `ReturnInspectionPage` | `AdminLayout` | `STAFF/MANAGER/ADMIN` |
| `/admin/promotions` | `VipAndPromotionsPage` | `AdminLayout` | `STAFF/MANAGER/ADMIN` |
| `/admin/approvals` | `ManagerApprovalQueuePage` | `AdminLayout` + `MANAGER/ADMIN` guard | `MANAGER/ADMIN` |
| `/admin/users` | `UsersAndRolesPage` | `AdminLayout` + `ADMIN` guard | `ADMIN` |
| `/admin/configs` | `SystemConfigPage` | `AdminLayout` + `ADMIN` guard | `ADMIN` |

Notes:
- The `*` wildcard lives **inside** the `StorefrontLayout` branch, so an unmatched `/admin/...` path renders
  `NotFoundPage` wrapped in the storefront header/footer, not the admin shell.
- Layout hierarchy for admin: `<Route path="/admin" element={<ProtectedRoute roles={...}/>}>` →
  `<Route element={<AdminLayout/>}>` → child routes. `ProtectedRoute` renders `<Outlet/>`.
- Only one catch-all exists; there is no `/admin/*` fallback inside `AdminLayout`.

### 2.4 Post-login landing logic (`LoginPage`)

`submit` computes the target from `loggedIn.role`:

| Role | Target |
|---|---|
| `CUSTOMER` | `redirect` query param, default `/account` |
| `ADMIN` | `/admin/users` |
| `MANAGER` | `/admin` |
| `STAFF` | `/admin/orders` |

`ProtectedRoute` builds `redirect` as `encodeURIComponent(pathname + search)` and sends unauthenticated
users to `/login?redirect=...`. A `STAFF` user hitting exactly `/admin` is redirected to `/admin/orders`;
a role mismatch on any other path redirects to `/` (storefront).

---

## 3. Provider / state modules

### 3.1 `AuthProvider` (`src/app/auth-provider.tsx`)

| Aspect | Implementation |
|---|---|
| Session source | `useQuery({ queryKey: ['auth','me'], queryFn: api.auth.me, retry: false, staleTime: 60_000 })` |
| Context value | `{ user: User \| null, isLoading: boolean, login, register, logout, refresh }` |
| `user` | `meQuery.data ?? null` — a 401 from `/auth/me` leaves `data` undefined, so the app treats it as signed out (no explicit 401 handling) |
| `login(input)` | `api.auth.login` → `queryClient.setQueryData(['auth','me'], user)` → returns user |
| `register(input)` | `api.auth.register` → same `setQueryData` → returns user |
| `logout()` | `await api.auth.logout()` in `try`, then in `finally`: `setQueryData(['auth','me'], null)` and `removeQueries` for prefixes `['orders']`, `['credits']`, `['tryon']`, `['privacy']`, `['admin']` (all `exact: false`) |
| `refresh()` | `meQuery.refetch()` — used after OTP verification and after changing your own role |
| Hook | `useAuth()` throws `"useAuth must be used inside AuthProvider"` outside the provider |

Session transport is **not** client-managed: no token in JS. `api.ts` always sends
`credentials: 'include'`; the JWT lives in an HttpOnly cookie (the Profile tab states
"Session JWT stored in an HttpOnly, SameSite=Lax cookie."). There is no token refresh timer and no
cross-tab auth sync.

### 3.2 `CartProvider` (`src/app/cart-provider.tsx`)

| Aspect | Implementation |
|---|---|
| Storage key | `northline.cart.v1` (module constant `STORAGE_KEY`) |
| Initial state | lazy `readCart()` from `localStorage`, guarded by try/catch and a runtime shape filter |
| Persistence | `useEffect` on `items` writes `JSON.stringify(items)`; quota/blocked-storage failures swallowed |
| Schema validation | keeps only entries where `variantId` is string, `name` is string, `unitPriceVnd` is number, `quantity` is number `> 0`; non-array JSON → `[]` |
| Line item | `CartItem` = `{ variantId, productId, slug, name, size, color, colorHex, unitPriceVnd, thumbnailKey, quantity, maxQty }` |
| `addItem(input)` | quantity clamped `Math.max(1, Math.min(input.quantity ?? 1, maxQty \|\| 10))`; if the `variantId` exists, quantities are summed and clamped to `maxQty \|\| 10`; otherwise appended; **opens the cart drawer** (`setIsOpen(true)`) |
| `updateQuantity(variantId, q)` | clamps to `1 … (maxQty \|\| 10)` |
| `removeItem(variantId)` | filters out the line |
| `clearCart()` | `setItems([])` — called by checkout success |
| `count` / `subtotal` | derived: sum of quantities / sum of `unitPriceVnd * quantity` |
| Drawer state | `isOpen`, `openCart`, `closeCart` (client-only) |
| Hook | `useCart()` throws `"useCart must be used inside CartProvider"` |

Deliberate limitations: the cart is **device-local even for signed-in users** — no server cart, no merge on
login/logout, no stock re-validation until checkout (server revalidates price/stock atomically). `maxQty` is
fixed when the item is added (`Math.min(10, availableQty)` on PDP).

### 3.3 `ProtectedRoute` (`src/app/protected-route.tsx`)

```
isLoading → <LoadingState label="Checking your session" />
!user     → <Navigate to={`/login?redirect=${encodeURIComponent(pathname + search)}`} replace />
roles && !roles.includes(user.role):
    STAFF && pathname === '/admin' → /admin/orders
    otherwise                     → /
else      → <Outlet />
```

### 3.4 `queryClient` defaults (`src/lib/query-client.ts`)

| Option | Value |
|---|---|
| `queries.staleTime` | `30_000` ms |
| `queries.refetchOnWindowFocus` | `false` |
| `queries.retry` | function: never retry `ApiError` with status `401`/`403`; otherwise retry once (`failureCount < 1`) |
| `mutations.retry` | `false` |
| `retryDelay`, `gcTime`, `refetchOnReconnect`, `networkMode` | defaults (untouched) |

No `QueryCache`/`MutationCache` global error handler; failures surface per-page via `ErrorState` or toasts.

### 3.5 Server-state vs client-state split

| State | Owner | Keys / storage |
|---|---|---|
| Session user | TanStack Query | `['auth','me']` |
| Catalog + product | TanStack Query | `['products', {q,category,size,color,sort,page,minPrice,maxPrice}]`, `['product', slug]`, `['products','related',category,id]` |
| Active promotions | TanStack Query | `['promotions','active']` |
| Customer orders / public tracking | TanStack Query | `['orders','my']`, `['track-order', {orderCode, phone}]` |
| Credits | TanStack Query | `['credits','offers']`, `['credits','balance']` |
| Consent + try-on history | TanStack Query | `['privacy','consent']`, `['tryon','history']` |
| Mock payment session | TanStack Query | `['mock-payment', txnId]` |
| Back office | TanStack Query | `['admin','products']`, `['admin','product',id]`, `['admin','orders']`, `['admin','order',id]`, `['admin','returns']`, `['admin','approvals',status]`, `['admin','promotions']`, `['admin','vip-tiers']`, `['admin','users']`, `['admin','configs']`, `['admin','reports','summary',days]`, `['admin','inventory','movements',{page,variantId}]`, `['admin','products','intake-options']` |
| Cart | React state + `localStorage` | `northline.cart.v1` |
| UTM | `localStorage` | `northline.utm.v1`, `northline.session.v1` |
| Cart drawer open | React state (`CartProvider`) | none |
| Filters / pagination / tab | URL search params | `/` catalog query string, `/account?tab=`, `/track?orderCode=` |
| Form drafts | `react-hook-form` (3 forms) or local `useState` (admin forms) | none |

No Redux/Zustand/Context beyond Auth + Cart + Toast. Admin forms keep draft state locally and only send on
save; `SystemConfigPage` and `VipAndPromotionsPage` implement explicit dirty tracking + Reset.

---

## 4. API client (`src/lib/api.ts`)

### 4.1 `request<T>(path, init)` pipeline

1. `BASE = '/api/v1'`; final URL is `${BASE}${path}`.
2. A `Headers` copy of `init.headers`; if `init.body` exists, is **not** `FormData`, and no `Content-Type`
   is set, `Content-Type: application/json` is added (multipart upload therefore leaves the boundary to the
   browser).
3. `fetch(url, { ...init, headers, credentials: 'include' })` — cookie auth on every call, including
   cross-container via Nginx.
4. `status === 204` → returns `undefined as T` (no body parse).
5. Body parsing by `Content-Type: application/json` → `response.json()`, otherwise `response.text()`.
6. `!response.ok` → throws
   `new ApiError(response.status, code ?? 'REQUEST_FAILED', message ?? 'Something went wrong. Please try again.', details ?? {})`.
   The raw text body of a non-JSON error is discarded (details default `{}`).
7. Success returns `payload as T` (unchecked cast — no runtime validation).

Not implemented: request cancellation/`AbortSignal`, fetch-level timeout, client-side retry, request
interceptors, refresh-token flow, upload progress events, typed field-error mapping beyond
`ApiError.details`.

### 4.2 `ApiError`

```ts
class ApiError extends Error {
  status: number;                        // HTTP status
  code: string;                          // backend error code
  details: Record<string, string>;       // field -> message
}
```

Consumers branch on `error instanceof ApiError` to render `error.message`; `ProductFormModal` additionally
feeds `error.details` into its per-field error map.

### 4.3 `query(params)` helper

Non-exported. Iterates `Object.entries`, skips `undefined`, `null`, and `''`, writes
`search.set(key, String(value))`, and returns `''` or `'?...'`. So `page: 0` **is** serialised, and booleans
become `"true"`/`"false"`.

### 4.4 Parameter interfaces

| Interface | Fields |
|---|---|
| `ProductListParams` | `q?`, `category?`, `size?`, `color?`, `minPrice?: number`, `maxPrice?: number`, `sort?`, `page?`, `pageSize?` |
| `AdminProductListParams` | `q?`, `status?: ProductStatus`, `page?`, `size?` |
| `AdminOrderListParams` | `status?`, `q?`, `page?`, `size?` |

### 4.5 Complete `api.*` surface (58 members)

| Group | Method | Signature | HTTP |
|---|---|---|---|
| auth | `register` | `(input: { email; password; fullName; phone }) => Promise<User>` | `POST /auth/register` |
| auth | `login` | `(input: { email; password }) => Promise<User>` | `POST /auth/login` |
| auth | `logout` | `() => Promise<{ loggedOut: boolean }>` | `POST /auth/logout` |
| auth | `me` | `() => Promise<User>` | `GET /auth/me` |
| auth | `sendOtp` | `(phone: string) => Promise<OtpSendResult>` | `POST /auth/otp/send` |
| auth | `verifyOtp` | `(phone, otpCode) => Promise<OtpVerifyResult>` | `POST /auth/otp/verify` |
| products | `list` | `(params: ProductListParams = {}) => Promise<PageResponse<ProductSummary>>` | `GET /products?…` |
| products | `get` | `(slug: string) => Promise<ProductDetail>` | `GET /products/{slug}` (encodeURIComponent) |
| promotions | `active` | `() => Promise<Promotion[]>` | `GET /promotions/active` |
| orders | `checkout` | `(input: CheckoutInput) => Promise<CheckoutResult>` | `POST /orders/checkout` |
| orders | `track` | `(orderCode, phone) => Promise<PublicOrder>` | `GET /orders/track?orderCode=&phone=` |
| orders | `my` | `() => Promise<Order[]>` | `GET /orders/my` |
| orders | `get` | `(id: string) => Promise<Order>` | `GET /orders/{id}` (**unused in UI**) |
| orders | `cancel` | `(id: string) => Promise<Order>` | `POST /orders/{id}/cancel` |
| orders | `createReturn` | `(id, { caseType: 'EXCHANGE'\|'REFUND'; reasonCode; customerNote?; evidenceUrls? }) => Promise<ReturnCase>` | `POST /orders/{id}/returns` |
| orders | `returns` | `(id: string) => Promise<ReturnCase[]>` | `GET /orders/{id}/returns` (**unused in UI**) |
| privacy | `consent` | `() => Promise<Consent>` | `GET /privacy/consent` |
| privacy | `giveConsent` | `({ policyVersion; disclaimerAccepted; purpose? }) => Promise<Consent>` | `POST /privacy/consent` |
| privacy | `withdraw` | `() => Promise<Consent>` | `POST /privacy/consent/withdraw` |
| tryon | `generate` | `(productId: string, file: File) => Promise<TryOnSession>` | `POST /tryon/generate` (FormData) |
| tryon | `history` | `() => Promise<TryOnSession[]>` | `GET /tryon/history` |
| tryon | `deleteImages` | `(id: string) => Promise<TryOnSession>` | `DELETE /tryon/sessions/{id}/images` |
| credits | `offers` | `() => Promise<CreditOffer[]>` | `GET /credits/offers` |
| credits | `balance` | `() => Promise<CreditBalance>` | `GET /credits/balance` |
| credits | `purchase` | `(offerCode, paymentMethod: PaymentMethod) => Promise<CreditPurchaseResult>` | `POST /credits/purchase` |
| mockPayment | `info` | `(transactionId: string) => Promise<MockPaymentInfo>` | `GET /payments/mock/{transactionId}` |
| mockPayment | `confirm` | `({ idempotencyKey; success; gatewayTxnRef?; note? }) => Promise<MockPaymentResult>` | `POST /webhooks/payment/mock-confirm` |
| admin.products | `list` | `(params: AdminProductListParams = {}) => Promise<PageResponse<ProductSummary>>` | `GET /admin/products?…` |
| admin.products | `get` | `(id) => Promise<ProductDetail>` | `GET /admin/products/{id}` |
| admin.products | `create` | `(input: ProductUpsertInput) => Promise<ProductDetail>` | `POST /admin/products` |
| admin.products | `update` | `(id, input: ProductUpsertInput) => Promise<ProductDetail>` | `PUT /admin/products/{id}` |
| admin.products | `addVariant` | `(id, input: VariantInput) => Promise<ProductDetail>` | `POST /admin/products/{id}/variants` (**unused in UI**) |
| admin.products | `updateVariant` | `(id, variantId, input: VariantInput) => Promise<ProductDetail>` | `PUT /admin/products/{id}/variants/{variantId}` (**unused in UI**) |
| admin.inventory | `intake` | `({ variantId; quantity; referenceCode?; note? }) => Promise<StockMovement>` | `POST /admin/inventory/intake` |
| admin.inventory | `adjust` | `({ variantId; quantityDelta; reason; justification }) => Promise<Approval>` | `POST /admin/inventory/adjustments` (**unused in UI**) |
| admin.inventory | `movements` | `({ page?; size?; variantId? } = {}) => Promise<PageResponse<StockMovement>>` | `GET /admin/inventory/movements?…` |
| admin.orders | `list` | `(params: AdminOrderListParams = {}) => Promise<PageResponse<Order>>` | `GET /admin/orders?…` |
| admin.orders | `get` | `(id) => Promise<Order>` | `GET /admin/orders/{id}` |
| admin.orders | `confirm` | `(id) => Promise<Order>` | `PATCH /admin/orders/{id}/confirm` |
| admin.orders | `prepare` | `(id) => Promise<Order>` | `PATCH /admin/orders/{id}/prepare` |
| admin.orders | `ship` | `(id, { carrierName; trackingNumber }) => Promise<Order>` | `PATCH /admin/orders/{id}/ship` |
| admin.orders | `complete` | `(id) => Promise<Order>` | `PATCH /admin/orders/{id}/complete` |
| admin.orders | `cancel` | `(id) => Promise<Order>` | `PATCH /admin/orders/{id}/cancel` |
| admin.returns | `list` | `() => Promise<ReturnCase[]>` | `GET /admin/returns` |
| admin.returns | `inspect` | `(id, { inspectionStatus: 'PASSED'\|'FAILED'; inspectionNote?; replacementVariantId?; refundAmountVnd? }) => Promise<ReturnCase>` | `PATCH /admin/returns/{id}/inspect` |
| admin.approvals | `list` | `(status: ApprovalStatus = 'PENDING') => Promise<Approval[]>` | `GET /admin/approvals?status=` |
| admin.approvals | `approve` | `(id, note?) => Promise<Approval>` | `POST /admin/approvals/{id}/approve` |
| admin.approvals | `reject` | `(id, note?) => Promise<Approval>` | `POST /admin/approvals/{id}/reject` |
| admin.promotions | `list` | `() => Promise<Promotion[]>` | `GET /admin/promotions` |
| admin.promotions | `create` | `({ code; name; discountPercent; startsAt; endsAt }) => Promise<Promotion>` | `POST /admin/promotions` |
| admin.vipTiers | `list` | `() => Promise<VipTierConfig[]>` | `GET /admin/vip-tiers` |
| admin.vipTiers | `update` | `(input: VipTierConfig[]) => Promise<VipTierConfig[]>` | `PUT /admin/vip-tiers` |
| admin.reports | `summary` | `(days = 30) => Promise<ReportSummary>` | `GET /admin/reports/summary?days=` |
| admin.reports | `exportUrl` | `(days = 30) => string` (**not** a fetch) | returns `/api/v1/admin/reports/export.csv?days=` |
| admin.users | `list` | `() => Promise<User[]>` | `GET /admin/users` |
| admin.users | `updateRole` | `(id, role: Role) => Promise<User>` | `PATCH /admin/users/{id}/role` |
| admin.configs | `list` | `() => Promise<SystemConfig[]>` | `GET /admin/configs` |
| admin.configs | `update` | `({ configKey; configValue }[]) => Promise<SystemConfig[]>` | `PUT /admin/configs` |
| admin.credits | `adjust` | `({ userId; creditsDelta; justification }) => Promise<Approval>` | `POST /admin/credits/adjustments` |

The only backend call that bypasses `request()` is `captureUtm()` in `src/lib/utm.ts`, which calls
`fetch('/api/v1/referrals/track', { method: 'POST', credentials: 'include', ... })` and `.catch(() => undefined)`,
plus the CSV `exportUrl` anchor described in §6.17.

---

## 5. Types (`src/types/index.ts`)

### 5.1 Enums / string unions

| Type | Values |
|---|---|
| `Role` | `CUSTOMER`, `STAFF`, `MANAGER`, `ADMIN` |
| `VipTier` | `STANDARD`, `SILVER`, `GOLD`, `DIAMOND` |
| `ProductStatus` | `ACTIVE`, `HIDDEN` |
| `OrderStatus` | `NEW`, `CONFIRMED`, `PREPARING`, `SHIPPED`, `COMPLETED`, `CANCELLED`, `EXPIRED` |
| `PaymentStatus` | `PENDING`, `PAID`, `FAILED`, `REFUNDED` |
| `PaymentMethod` | `COD`, `BANK_TRANSFER_QR`, `VNPAY` |
| `PaymentTxnStatus` | `INITIATED`, `SUCCESS`, `FAILED` |
| `CreditOfferType` | `PACK`, `SUBSCRIPTION` |
| `LedgerEntryType` | `GRANT_FREE`, `PURCHASE_PACK`, `PURCHASE_MONTHLY`, `CONSUME_TRYON`, `REVERSAL_FAILURE`, `EXPIRE`, `MANAGER_ADJUSTMENT` |
| `TryOnStatus` | `PROCESSING`, `SUCCEEDED`, `FAILED`, `TIMEOUT`, `DELETED` |
| `ReturnCaseType` | `EXCHANGE`, `REFUND` |
| `InspectionStatus` | `PENDING`, `PASSED`, `FAILED` |
| `ReturnCaseStatus` | `OPEN`, `AWAITING_MANAGER`, `APPROVED`, `REJECTED`, `CLOSED` |
| `ApprovalType` | `REFUND`, `STOCK_ADJUSTMENT`, `PRICE_CHANGE`, `PROMOTION_ACTIVATION`, `CREDIT_ADJUSTMENT` |
| `ApprovalStatus` | `PENDING`, `APPROVED`, `REJECTED` |
| `PromotionStatus` | `PENDING_APPROVAL`, `ACTIVE`, `INACTIVE` |
| `StockMovement.movementType` (inline) | `INTAKE`, `RESERVE`, `RELEASE`, `FULFILL_DEDUCT`, `RETURN_RESTOCK`, `MANAGER_ADJUST` |

### 5.2 Identity, catalog, and inventory

| Interface | Fields |
|---|---|
| `PageResponse<T>` | `content: T[]`, `page: number`, `size: number`, `totalElements: number`, `totalPages: number` |
| `User` | `id`, `email`, `phone`, `phoneVerified: boolean`, `fullName`, `role: Role`, `vipTier: VipTier`, `freeTryOnGranted: boolean`, `cumulativeSpendVnd: number`, `active: boolean`, `createdAt: string` |
| `Variant` | `id`, `sku`, `size`, `color`, `colorHex`, `priceVnd`, `stockQty`, `availableQty`, `active` |
| `ProductSummary` | `id`, `slug`, `name`, `category`, `basePriceVnd`, `minPriceVnd`, `thumbnailKey: string\|null`, `status`, `totalAvailableQty`, `colors: string[]`, `sizes: string[]` |
| `ProductDetail` | `id`, `slug`, `name`, `category`, `description: string\|null`, `fabricSpecs: string\|null`, `sizeChartJson: string\|null`, `basePriceVnd`, `minPriceVnd`, `thumbnailKey`, `garmentTryOnKey`, `status`, `variants: Variant[]`, `colors`, `sizes`, `totalAvailableQty`, `createdAt` |
| `StockMovement` | `id`, `variantId`, `sku`, `productName`, `size`, `color`, `movementType`, `quantityDelta`, `referenceCode: string\|null`, `note: string\|null`, `performedBy: string\|null`, `createdAt` |

### 5.3 Orders & payment

| Interface | Fields |
|---|---|
| `OrderItem` | `id`, `variantId`, `productName`, `productSlug`, `thumbnailKey`, `sku`, `size`, `color`, `unitPriceVnd`, `quantity`, `lineTotalVnd` |
| `Order` | `id`, `orderCode`, `customerId: string\|null`, `customerEmail: string\|null`, `recipientName`, `recipientPhone`, `shippingAddress`, `paymentMethod`, `paymentStatus`, `status`, `subtotalVnd`, `discountVnd`, `totalVnd`, `reservationExpiresAt: string\|null`, `carrierName`, `trackingNumber`, `utmSource`, `utmCampaign`, `createdAt`, `updatedAt`, `completedAt: string\|null`, `items: OrderItem[]`, `canCancel: boolean`, `canReturn: boolean` |
| `PaymentInit` | `transactionId`, `idempotencyKey`, `provider`, `amountVnd`, `status: PaymentTxnStatus`, `paymentUrl: string\|null`, `mockSimulator: boolean` |
| `CheckoutResult` | `order: Order`, `payment: PaymentInit \| null`, `paymentRequired: boolean` |
| `PublicOrder` | `orderCode`, `status`, `paymentStatus`, `totalVnd`, `recipientName`, `maskedPhone`, `maskedAddress`, `carrierName`, `trackingNumber`, `reservationExpiresAt`, `createdAt`, `items: OrderItem[]` |
| `MockPaymentInfo` | `transactionId`, `idempotencyKey`, `amountVnd`, `status: PaymentTxnStatus`, `targetType: 'ORDER' \| 'CREDIT_OFFER'`, `targetReference`, `provider` |
| `MockPaymentResult` | `transactionId`, `status`, `duplicate: boolean`, `message`, `targetReference` |
| `CheckoutInput` | `items: {variantId; quantity}[]`, `recipientName`, `recipientPhone`, `shippingAddress`, `paymentMethod`, `promotionCode?`, `utmSource?`, `utmCampaign?` |
| `CartItem` | `variantId`, `productId`, `slug`, `name`, `size`, `color`, `colorHex`, `unitPriceVnd`, `thumbnailKey`, `quantity`, `maxQty` |

### 5.4 Returns, credits, try-on, privacy

| Interface | Fields |
|---|---|
| `ReturnCase` | `id`, `caseCode`, `orderId`, `orderCode`, `caseType`, `reasonCode`, `customerNote: string\|null`, `inspectionStatus`, `inspectionNote`, `refundAmountVnd: number\|null`, `replacementVariantId: string\|null`, `status: ReturnCaseStatus`, `createdAt`, `updatedAt` |
| `CreditOffer` | `id`, `code`, `name`, `offerType`, `credits`, `priceVnd`, `validityDays`, `active`, `pricePerCreditVnd` |
| `CreditLedgerEntry` | `id`, `entryType`, `creditsDelta`, `expiresAt`, `referenceId`, `note`, `createdAt` |
| `CreditBalance` | `balance`, `freeGranted`, `consumedThisMonth`, `recentLedger: CreditLedgerEntry[]` |
| `CreditPurchaseResult` | `payment: PaymentInit`, `offer: CreditOffer` |
| `Consent` | `id: string\|null`, `policyVersion: string\|null`, `purpose: string\|null`, `consentedAt: string\|null`, `withdrawnAt: string\|null`, `active: boolean` |
| `TryOnSession` | `id`, `productId`, `productName`, `status`, `providerName`, `latencyMs: number\|null`, `estimatedCostVnd`, `errorMessage`, `inputAvailable`, `outputAvailable`, `inputUrl`, `outputUrl`, `inputExpiresAt`, `outputExpiresAt`, `createdAt` |
| `OtpSendResult` | `sent: boolean`, `devOtpCode: string\|null`, `expiresInSeconds: number` |
| `OtpVerifyResult` | `verified: boolean`, `user: User \| null`, `freeTryOnsGranted: number` |

### 5.5 Governance, promotions, reporting, admin write models

| Interface | Fields |
|---|---|
| `Approval` | `id`, `requestType: ApprovalType`, `targetEntity`, `targetId: string\|null`, `payloadJson: string\|null`, `justification`, `requestedBy`, `status: ApprovalStatus`, `reviewedBy: string\|null`, `reviewNote: string\|null`, `reviewedAt: string\|null`, `createdAt` |
| `Promotion` | `id`, `code`, `name`, `discountPercent`, `startsAt`, `endsAt`, `status: PromotionStatus` |
| `VipTierConfig` | `tier: VipTier`, `minSpendVnd`, `discountPercent` |
| `SystemConfig` | `configKey`, `configValue`, `description: string\|null`, `updatedAt` |
| `DailyRevenue` | `date`, `revenueVnd`, `orders` |
| `TopProduct` | `name`, `units`, `revenueVnd` |
| `ReportSummary` | `from`, `to`, `revenueVnd`, `paidOrders`, `unitsSold`, `inventoryTurnover`, `stockOnHand`, `aiCostVnd`, `aiCostRatioPercent`, `aiCostThresholdPercent`, `aiCostAlert`, `tryOnSessions`, `tryOnSuccessRatePercent`, `cancelledOrders`, `dailyRevenue: DailyRevenue[]`, `topProducts: TopProduct[]` |
| `ProductUpsertInput` | `slug`, `name`, `category`, `description?`, `fabricSpecs?`, `sizeChartJson?`, `basePriceVnd`, `thumbnailKey?`, `garmentTryOnKey?`, `status`, `variants: VariantInput[]` |
| `VariantInput` | `id?`, `sku`, `size`, `color`, `colorHex?`, `priceOverrideVnd?: number\|null`, `stockQty`, `active` |

---

## 6. Feature modules

### 6.1 Auth — `/login` (`features/auth/login-page.tsx`)

| Aspect | Detail |
|---|---|
| Purpose | email/password sign-in with role-based landing |
| Key components | `Input`, `Label`, `Button`, `LockKeyhole/Eye/EyeOff/ArrowRight` icons |
| Form | `react-hook-form` + `zodResolver`; schema: `email` non-empty ("Enter your email"), `password` non-empty |
| API | `useAuth().login` → `POST /auth/login` |
| States | server error banner (`ApiError.message`), `loading` on submit button, password visibility toggle |
| Demo affordance | four clickable account rows (`customer/staff/manager/admin@store.local`) that fill the form and password `Demo@12345`; copy "Demo accounts · password Demo@12345" |
| Redirect | already-authed users `<Navigate to={redirect}>`; after login the role table in §2.4 |
| Responsive | `lg:grid-cols-[1.05fr_0.95fr]`; the dark editorial panel is `hidden … lg:block`, mobile shows only the form |

### 6.2 Auth — `/register` (`features/auth/register-page.tsx`)

| Aspect | Detail |
|---|---|
| Form | `fullName` ≥ 2, `email` email, `phone` `/^0\d{9}$/`, `password` 8–72, `confirmPassword` matching (`.refine`) |
| API | `useAuth().register` → `POST /auth/register`; on success `setOtpPhone(values.phone)` and a success toast ("Verify your phone number to unlock three free try-ons.") |
| Sub-components | `PhoneOtpModal` opened by `Boolean(otpPhone)`; closing without verifying navigates `/account` |
| States | inline field errors, red server-error panel, submit `loading` |
| Responsive | mirrored split panel (`lg:grid-cols-[0.95fr_1.05fr]`); form fields `sm:grid-cols-2` |

### 6.3 Auth — `PhoneOtpModal` (`features/auth/phone-otp-modal.tsx`)

| Aspect | Detail |
|---|---|
| Purpose | six-digit SMS verification that unlocks 3 free try-ons |
| API | `api.auth.sendOtp(phone)`, `api.auth.verifyOtp(phone, code)`, `useAuth().refresh()` on success |
| Behaviour | send button reads "Send code" then "Resend code"; verify disabled until `code.length === 6 && sent`; input strips non-digits and caps 6 chars; `maxLength={6}`, `inputMode="numeric"`, `font-mono tracking-[0.4em]` |
| Dev affordance | sky panel shows `devOtpCode` from the API and states the universal demo code `123456` is also accepted |
| Reset | `useEffect` on `open` clears `sent`, `code`, `devCode`, `error` |
| Reuse | also mounted from the Profile tab, so it is not login/register-only |

### 6.4 Catalog — `/` (`features/catalog/catalog-page.tsx`)

| Aspect | Detail |
|---|---|
| Query | `['products', {q,category,size,color,sort,page,minPrice,maxPrice}]` → `api.products.list({..., pageSize: 12})` (page size hardcoded 12) |
| URL as state | reads `q`, `category`, `size`, `color`, `sort` (default `featured`), `page` (default 0), `minPrice`, `maxPrice`; every filter change writes params and deletes `page` for non-page keys |
| Filters | hardcoded `categories = ['Tops','Bottoms','Outerwear','Dresses']`, `sizes = ['S','M','L','XL']`, six `colours` with hex swatches, five `priceRanges` (under 300k, 300–500k, 500–700k, above 700k) |
| Sort options | `featured`, `newest`, `price_asc`, `price_desc`, `name_asc` |
| Key components | `ProductCard`, `ProductImage` (hero), `Skeleton`, `Pagination`, `EmptyState`, `ErrorState`, `Badge`, `Select`, `Button` |
| Sections | hero ("Essentials, considered." + hardcoded badges/stats "8 core styles", "4 sizes per style", "2 year fabric guarantee", "Autumn / Winter 2026"); trust strip (delivery/returns/try-on); `#collection` grid |
| Grid / responsive | filters in a `hidden lg:block` sticky sidebar; on `<lg` a "Filters" button toggles the same panel above the grid; grid `grid-cols-2 sm:grid-cols-3 xl:grid-cols-4`; hero image panel `hidden … lg:block` |
| States | 8 skeleton cards while loading; `ErrorState` "The collection could not load" + retry; `EmptyState` "No pieces match those filters" + Clear filters; result count `formatNumber(totalElements) pieces` |
| Side effects | `captureUtm(window.location.search)` once on mount (fires `/referrals/track` only if `utm_source`/`utm_campaign` present) |

### 6.5 Catalog — `ProductCard` (`features/catalog/product-card.tsx`)

`Link` to `/products/{slug}`. Shows thumbnail (`aspect-[4/5]`, hover `scale-[1.03]`), badges: "Sold out"
when `totalAvailableQty <= 0`, "Low stock" when `1…6`, always "Try-on ready" (Sparkles). Price uses
`minPriceVnd`. Colour dots use the local `colorHex(name)` map (11 hardcoded names, fallback `#d4d4d8`), max 5
dots then `+n`. Size range label e.g. `S–XL`.

### 6.6 Catalog — `/products/:slug` (`features/catalog/product-detail-page.tsx`)

| Aspect | Detail |
|---|---|
| Queries | `['product', slug]` → `api.products.get(slug)` (`enabled: Boolean(slug)`); `['products','related',category,id]` → `api.products.list({ category, pageSize: 4 })` |
| Variant matrix | inline logic (no separate component): `product.colors` swatch buttons; `sizesForColor` derived from active variants of the selected colour; size buttons disabled + line-through when no variant or `availableQty <= 0`; selection auto-heals on colour change; `selectedVariant` = active colour+size |
| Initialisation | `useEffect` on `[slug, productId]` picks first active variant with stock, else first active, sets colour/size, resets quantity |
| Add to bag | `useCart().addItem(...)` with `maxQty = Math.min(10, availableQty)`; toast "Added to bag"; sold-out toast "Sold out in this size" |
| Sub-components | `SizeGuideModal` (parses `sizeChartJson`), `TryOnModal`, `ProductImage`, `PriceDisplay`, `QuantityStepper`, `Badge`, `Separator`, related `ProductCard`s |
| Content | breadcrumb, price + "VAT included", description, fabric "Studio note" + "Preview it on you" link, delivery/returns/privacy panel, "Fabric and construction" / "Fit notes" / "Care" (hardcoded care text), "You may also like" |
| Responsive | two-column `lg:grid-cols-[1.08fr_0.92fr]` with sticky right column; mobile: single column, `sm:hidden` fixed bottom action bar (`fixed inset-x-0 bottom-0 z-30`), and the two desktop buttons are `hidden … sm:flex`; page body has `pb-24 lg:pb-0` to clear the bar |
| States | `LoadingState` "Loading the piece" (`py-24`); `ErrorState` "This piece is not available" + retry + back link |

### 6.7 Catalog — `SizeGuideModal` (`features/catalog/size-guide-modal.tsx`)

`Dialog` (`sm:max-w-xl`). `parseChart()` accepts `{ unit?: string; rows?: SizeRow[] }`, default unit `cm`,
returns empty rows on invalid JSON. Renders a `Table` with a Size column plus every other key of the first row;
falls back to "A detailed size chart is not available for this piece." Footer note: model 178 cm, wears M,
"Virtual try-on is a visual preview, not a guaranteed fit."

### 6.8 Cart — `/cart` (`features/cart/cart-page.tsx`) and `CartDrawer`

| Aspect | Detail |
|---|---|
| Data | `useCart()` only — no API call, no React Query |
| Empty | `EmptyState` "Your bag is empty" + Continue shopping |
| Line items | thumbnail, name link, `colour / size`, "In stock · ships in 24 hours", `QuantityStepper` (max `maxQty`), remove button with `aria-label="Remove {name}"`, line total, `qty × unit` breakdown when qty > 1 |
| Summary | Subtotal, "Shipping — Calculated at checkout", "Discount — Applied at checkout", Estimated total = subtotal, Checkout button, note "Prices and stock are revalidated on the server… Guest checkout is available." |
| Responsive | `lg:grid-cols-[1fr_360px]`; summary sticky only on desktop |
| `CartDrawer` | `components/layout/cart-drawer.tsx`, `Sheet side="right"`, mounted once in `StorefrontLayout`; empty state; per-line stepper/remove; subtotal; "Checkout" and "View bag" actions; closes before navigating |

### 6.9 Checkout — `/checkout` (`features/checkout/checkout-page.tsx`)

| Aspect | Detail |
|---|---|
| Guard | none — guest checkout allowed; prefill from `useAuth().user` (effect sets `recipientName`, `recipientPhone`) |
| Form | zod: name ≥ 2, phone `/^0\d{9}$/`, address ≥ 10, `paymentMethod` enum, `promotionCode` ≤ 40 optional |
| Queries | `['promotions','active']` → `api.promotions.active`; the typed code is matched case-insensitively to compute an estimated discount (`Math.floor(subtotal * discountPercent / 100)`) |
| Mutation | `api.orders.checkout(payload)` with cart items, UTM from `readUtm()`; on success `clearCart()`, then `paymentUrl` starts with `http` → `window.location.assign`, else `navigate(url)`; without `paymentUrl` → `/orders/confirmation/{orderCode}` with `state.order` |
| Payment methods | `COD` "Cash on delivery", `BANK_TRANSFER_QR` "Bank transfer QR", `VNPAY` "VNPay sandbox"; non-COD shows the sandbox-simulator note |
| Affordances | "Back to bag" link, "Server-side price and stock validation" indicator, promotion hint (green when matched), sticky summary on `lg` |
| Errors | `ApiError.message` into an error toast "Checkout could not be completed"; no inline field mapping |
| States | empty-cart `EmptyState`; submit `loading`; no skeleton (cart data is local) |
| Responsive | `lg:grid-cols-[1fr_380px]`; summary column is `sticky top-24`; on mobile the summary follows the form (DOM order, no sticky bar) |

### 6.10 Checkout — `/payment/mock/:txnId` (`features/checkout/mock-payment-page.tsx`)

| Aspect | Detail |
|---|---|
| Layout | standalone (no storefront chrome); own header with `NORTHLINE` + "Sandbox" badge |
| Query | `['mock-payment', txnId]` → `api.mockPayment.info` |
| Mutation | `api.mockPayment.confirm({ idempotencyKey, success, note })`; on success refetch info, invalidate `['orders']` and `['credits']`, toast duplicate vs processed |
| Display | dark card with amount (`formatVnd`), target `Order` or `Credit offer` with `{targetReference}`, transaction id + idempotency key in `font-mono break-all`, `StatusBadge` for `INITIATED/SUCCESS/FAILED` |
| Actions | "Simulate payment success" (disabled once success), "Simulate payment failure" (disabled after terminal), "Send duplicate callback" (enabled only after success); success → "View order" (`/orders/confirmation/{ref}?paid=1`) or "View credits" |
| Bank transfer | when `provider === 'bank-transfer'` shows illustrative Vietcombank details (account `0123 456 789`, holder `NORTHLINE STUDIO`) |
| States | `LoadingState` "Loading payment session"; `ErrorState` "Payment session not found" + retry |

### 6.11 Checkout — `/orders/confirmation/:orderCode`

Reads `location.state.order` only; renders a green check, "Order received", order code chip, and — **only when
state exists** — the item list and total. `paid` is true when `?paid=1` or `paymentStatus === 'PAID'`.
Actions: "Track this order" (`/track?orderCode=…`), "Continue shopping". Direct navigation/refresh therefore
shows the code and copy but no summary (no fetch by code).

### 6.12 Checkout — `/track` (`features/checkout/order-tracking-page.tsx`)

Form: `orderCode` (uppercased on input, placeholder `ORD-261125-ABC123`) + `phone` (local regex `^0\d{9}$` gate
in `submit`). Query `['track-order', {orderCode, phone}]` → `api.orders.track`, `retry: false`, enabled only
after submit. Shows `StatusBadge` for order + payment status, a 5-step progress rail
(`NEW → CONFIRMED → PREPARING → SHIPPED → COMPLETED`) with check icons, cancelled/expired notice, masked
address/phone, carrier + tracking, item list, total. States: `LoadingState`, `ErrorState` "No matching order"
+ retry, `EmptyState` "No order found". Note in the form: "Demo guest order phone: 0901234567".

### 6.13 Checkout — `/payment/result`

Pure query-string screen: `vnp_ResponseCode`, `vnp_TransactionStatus`, `vnp_TxnRef` (fallback `orderCode`).
`success = responseCode === '00' && (transactionStatus === null || transactionStatus === '00')`. Renders
success/failure icon, copy, a definition list of the three gateway fields (`Not provided` fallback) and links
to `/track` and `/`. No API call.

### 6.14 Credits — `/credits` (`features/credits/credit-shop-page.tsx`)

| Aspect | Detail |
|---|---|
| Queries | `['credits','offers']` → `api.credits.offers` (public); `['credits','balance']` → `api.credits.balance` (`enabled: Boolean(user)`) |
| Mutation | `api.credits.purchase(offer.code, paymentMethod)`; on success invalidate `['credits']`, toast "Payment session created", then navigate/assign `payment.paymentUrl` |
| Hero | "Try before you commit, without wasting credits." + three checks (zero-charge failures, private images, no auto-renewal) |
| Balance card | `balance`, `freeGranted`, `consumedThisMonth` in `tabular-nums`; signed-out variant prompts sign-in with `/login?redirect=/credits` |
| Offers | grid `sm:grid-cols-2 lg:grid-cols-3`; `PACK_60` gets a dark "Best value" badge and dark border; `SUBSCRIPTION` gets "Monthly"; per-offer price, price-per-credit, `validityDays`; button "Purchase pack" / "Sign in to buy" |
| "How credits work" | three cards (Generate / Only pay on success / Delete anytime) |
| Ledger | `balance.recentLedger.slice(0, 10)` table: Date, Type (`humanize`), Note (truncated), Credits (signed, emerald for positive) — only when signed in and non-empty |
| Purchase dialog | `Dialog` with `VNPAY` / `BANK_TRANSFER_QR` radio cards, Cancel, "Continue to payment" (`loading`) |
| States | `LoadingState` "Loading offers", `ErrorState` "Offers could not load" + retry, "Loading balance" text |

### 6.15 Try-on — `TryOnModal` (`features/tryon/try-on-modal.tsx`)

Not a page: opened from PDP (both "Virtual try-on" and "Preview it on you"). Step machine
`'consent' | 'upload' | 'processing' | 'result' | 'error'`.

| Gate | Behaviour |
|---|---|
| Not signed in | lock panel "Sign in to use the fitting room" + Sign in link (closes modal) |
| Phone unverified | amber panel "Verify your phone first" + `/account` link |
| Consent | `['privacy','consent']`; if `active` the step auto-jumps to `upload`; otherwise policy v1.0 bullets + `Checkbox` + "Accept and continue" → `api.privacy.giveConsent({ policyVersion: 'v1.0', disclaimerAccepted: true })` |
| Credits | `['credits','balance']`; `balance < 1` shows "No try-on credits remaining" + link to `/credits`; the Generate button is disabled when `balance < 1` or no file |
| Upload | hidden `<input type="file" accept="image/jpeg,image/png,image/webp">` triggered by a dashed drop-zone button; object URL preview (revoked on change); copy "JPEG, PNG, or WebP · up to 8MB"; "Change" link; demo hook: file name containing `fail` / `timeout` |
| Generate | `api.tryon.generate(product.id, file)`; `ProcessingState` spinner "Compositing your preview" with "The provider has up to 45 seconds"; on `SUCCEEDED` invalidate `['credits','balance']` + `['tryon','history']`, toast "Preview ready"; on non-success step `error` with `errorMessage` and "No credit was deducted." |
| Result | output image (`result.outputUrl`), badges, provider / latency / `estimatedCostVnd`, "Try another photo", "Manage try-on history" → `/account` |
| Reset | `useEffect` on `open` resets step, accepted, file, preview, result, error |

### 6.16 Account — `/account` (`features/account/account-page.tsx`)

Tabs driven by `?tab=` (`profile` default; `orders`, `tryon`, `privacy`). Header shows `user.fullName`,
subtitle, and `{user.vipTier} member`. `TabsList` scrolls horizontally on mobile
(`w-full justify-start overflow-x-auto sm:w-auto`). Each tab is a separate file below.

**`ProfileTab`** — queries `['credits','balance']`. Identity card with initials avatar, role line
(`CUSTOMER` → "Member"), phone-verified badge, email/phone, "Verify phone" CTA when unverified (opens
`PhoneOtpModal`), Buy credits link, Sign out. Membership card: `vipTier` badge + `vipCopy` text with the tier
thresholds (0 / 2.000.000 / 5.000.000 / 10.000.000 đ, 0/3/5/8 %), lifetime spend, free-grant state, and a
progress bar (`width: cumulativeSpendVnd / 100000` clamped 4–100 %). Credits card (`balance`, `freeGranted`,
`consumedThisMonth`) and "Account security" bullet list (HttpOnly cookie, authenticated image proxy, consent
withdrawal).

**`CustomerOrdersTab`** — query `['orders','my']`. Card per order: `orderCode` mono, order + payment
`StatusBadge`s, placed date, payment method (`replaceAll('_',' ')`), Track / Cancel / Return buttons gated by
`order.canCancel` and `order.canReturn`; item list with thumbnails; total; carrier line; reservation-hold
amber note for `NEW` orders. Cancel → `ConfirmDialog` → `api.orders.cancel` → invalidate `['orders']`.
Return → `ReturnRequestModal`. States: `LoadingState`, `ErrorState`, `EmptyState` "No orders yet".

**`ReturnRequestModal`** — REFUND/EXCHANGE toggle cards, reason `Select` with six codes
(`SIZE_MISMATCH`, `FIT_ISSUE`, `COLOR_DIFFERENCE`, `DAMAGED`, `WRONG_ITEM`, `OTHER`), note `Textarea`,
optional single evidence URL `Input`; `api.orders.createReturn(order.id, {...})`; success toast with
`caseCode`, invalidate `['orders']`.

**`TryOnHistoryTab`** — query `['tryon','history']`. Card grid `sm:grid-cols-2`; thumbnail prefers
`outputUrl` then `inputUrl` then `ImageOff`; product name, `formatDateTime`, `StatusBadge`, latency or
"No inference cost", "Credits −1/0 · render cost", error text (line-clamp-2); footer provider badge,
Input/Preview external links (`target="_blank" rel="noreferrer"`), Delete → `ConfirmDialog` →
`api.tryon.deleteImages(id)`. States: loading, error, empty ("No try-on sessions yet").

**`PrivacyTab`** — query `['privacy','consent']`. Active state shows policy version, purpose "Virtual try-on",
granted timestamp, "Withdrawn: Not withdrawn", amber purge warning, and "Withdraw consent and delete images"
→ `ConfirmDialog` → `api.privacy.withdraw()` (also invalidates `['tryon','history']`). Inactive state shows a
checkbox + policy v1.0 text + "Grant consent" (`api.privacy.giveConsent`). Right column: hardcoded retention
policy (24 h input, 7 days output, private bucket, immutable consent audit) and cache note.

### 6.17 Admin — `/admin` analytics (`features/admin/dashboard/AnalyticsReportPage.tsx`)

| Aspect | Detail |
|---|---|
| Guard | route is `MANAGER/ADMIN`; page re-checks `canView` and shows `EmptyState` "Manager access required" otherwise, with the query disabled |
| Query | `['admin','reports','summary',days]` → `api.admin.reports.summary(days)`; windows `7`, `30`, `90` via `Tabs` (default 30) |
| KPI grid | 8 `KpiCard`s: Revenue, Paid orders, Units sold, Inventory turnover (`{n}x`), Stock on hand, Try-on sessions, Try-on success rate, AI cost (`sm:grid-cols-2 xl:grid-cols-4`) |
| AI economics | `AiEconomicsCard`: red alert variant when `summary.aiCostAlert` ("AI cost is above the {threshold}% effective revenue threshold", AI cost / threshold amount / over-by) or neutral variant with headroom |
| Chart | daily revenue as flex `div` bars (`role="img"`, `aria-label`, per-bar `title` tooltip), peak label, empty-window copy; no chart library |
| Top products | `Table` Product / Units / Revenue, or `EmptyState` "No paid units yet" |
| CSV export | `<a href={api.admin.reports.exportUrl(days)} download={`northline-report-${days}-days.csv`} className={buttonVariants({variant:'outline',size:'sm'})}>Export CSV</a>` — a direct browser navigation to `/api/v1/admin/reports/export.csv?days=N`, not a `request()` call, so no `ApiError` handling |
| States | `LoadingState` "Loading the report", `ErrorState` + retry |

### 6.18 Admin — `/admin/products` (`features/admin/products/AdminProductListPage.tsx`)

| Aspect | Detail |
|---|---|
| Query | `['admin','products',{q,status,page}]` → `api.admin.products.list({ q, status, page, size: 12 })`; search debounced 300 ms |
| Toolbar | search `Input` (`aria-label="Search products"`), status `Select` (All/Active/Hidden, `aria-label`), count label `"{n} products"` |
| Table | `min-w-[920px]` inside scroll wrapper; columns Product (thumb/name/slug), Category badge, Price + "From …" when min < base, Availability badge (danger 0 / warning ≤ 10 / success), Status, Actions; whole row is clickable (`cursor-pointer`, `onClick`) plus an Edit button with `event.stopPropagation()` |
| Edit flow | `queryClient.fetchQuery(['admin','product',id], staleTime: 0)` then open `ProductFormModal`; failure toast |
| Create | "Create product" in `PageHeader` actions and in the empty state |
| States | `LoadingState`, `ErrorState` + retry, `EmptyState` with either Clear filters or Create product, `Pagination` (`page`, `totalPages`, `totalElements`) |

### 6.19 Admin — `ProductFormModal` (`features/admin/products/ProductFormModal.tsx`)

`Dialog` `sm:max-w-5xl`. Fields: slug (kebab-case regex `^[a-z0-9]+(?:-[a-z0-9]+)*$`), name, category, base
price (`type=number`, step 1000), status `Select`, thumbnail key, garment try-on key, description, fabric
specs, size-chart JSON, and `VariantMatrixEditor`. Client `validate()` checks required slug/name/category,
whole VND base price ≥ 0, variant SKUs non-empty + unique, colour required, `#RRGGBB` hex when present,
numeric overrides ≥ 0, opening stock integer ≥ 0 for new rows, unique `size|colour`, and at least one active
variant. Mutation `create` or `update` (whole product, including variants), then
`setQueryData(['admin','product',id])`, invalidate `['admin','products']` and `['products']`, toast; STAFF
base-price change surfaces "pending manager approval" copy (`previousBasePrice !== null && user.role === 'STAFF' && changed`).
`ApiError.details` is piped into the field error map; general failure in a red `role="alert"`.
No image upload — storage keys are typed manually. No size-chart builder — raw JSON textarea.

### 6.20 Admin — `VariantMatrixEditor` (`features/admin/products/VariantMatrixEditor.tsx`)

Local (non-API) editor. Constants: `VARIANT_SIZES = ['XS','S','M','L','XL','XXL']`. Draft shape
`{ key, id?, sku, size, color, colorHex, priceOverrideVnd, stockQty, active }`; `createVariantDraft()`
increments a module counter for stable keys. Fixed 8-column CSS grid
(`grid-cols-[minmax(148px,1.5fr)_88px_minmax(116px,1fr)_116px_116px_108px_62px_36px]`, `min-w-[900px]`).
Per-row SKU input, size select, colour input, hex input with live swatch, price override, stock (read-only
"`n` on hand" panel for saved variants, editable opening stock for new ones), active checkbox, remove button.
All controls carry `aria-label` with the row number; header has an `sr-only` "Remove". Footer copy explains
saved stock is managed via intake. Empty state "No variants yet".

### 6.21 Admin — `/admin/inventory` (`features/admin/inventory/StockIntakePage.tsx`)

| Aspect | Detail |
|---|---|
| Queries | `['admin','products','intake-options']` → `api.admin.products.list({page:0,size:100})`; `['admin','product',productId]` → `api.admin.products.get` (enabled by product) |
| Form | product `Select`, "Find by SKU" input (filters variants by SKU/colour/size; exact SKU auto-selects via effect), variant `Select` (disabled until product loads), quantity (integer ≥ 1), reference code (`PO-2026-018` placeholder), note |
| Mutation | `api.admin.inventory.intake({variantId, quantity, referenceCode?, note?})`; on success invalidate `['admin','inventory','movements']`, `['admin','products']`, `['admin','product',productId]`; toast `"{n} units added to {sku}."`; clears quantity/reference/note |
| Selected variant panel | SKU, colour/size, available now, unit price, full variant id (`font-mono truncate`) |
| Validation | client-side `productId`/`variantId`/`quantity`; server error into `errors.form` red alert + error toast |
| Notes | "Intake entries cannot be edited. Corrections require a manager-approved stock adjustment."; when > 100 products: "Showing the first N of M products." |
| States | `LoadingState` "Loading products", `ErrorState` "Products could not load", `EmptyState` "No products to receive" |
| Embedded log | renders `<StockMovementLogPage embedded />` below the card |

### 6.22 Admin — `StockMovementLogPage` (`.../StockMovementLogPage.tsx`)

| Aspect | Detail |
|---|---|
| Query | `['admin','inventory','movements',{page,variantId:'all'}]` → `api.admin.inventory.movements({page,size:10,variantId})` |
| Table | `min-w-[920px]`: Type `StatusBadge`, Change (signed, emerald/red/neutral `tabular-nums`), Variant (SKU + product · colour/size), Reference (+ truncated note with `title`), Actor (`shortId` or "System"), When (`formatDateTime`) |
| Controls | Refresh button (spins when fetching), optional "Filtered variant" chip when `variantId` prop given, `Pagination` |
| States | loading, error + retry, `EmptyState` "No stock movements" |
| Reuse | exported with optional `variantId` + `embedded`; only the embedded usage exists today (no standalone route) |

### 6.23 Admin — `/admin/orders` (`features/admin/orders/FulfillmentQueuePage.tsx`)

| Aspect | Detail |
|---|---|
| Query | `['admin','orders',{status,q,page}]` → `api.admin.orders.list({status,q,page,size:12})`, search debounced 300 ms |
| Table | `min-w-[1040px]`: Order (code mono + UTM source/campaign), Customer (name + phone), Items (unit count + line count), Total, Payment (`StatusBadge` + humanised method), Status, Placed, Action |
| Quick actions | map `NEW → Confirm`, `CONFIRMED → Prepare`, `SHIPPED → Complete`; `PREPARING → "Ship"` opens the drawer with the ship form pre-opened (`autoShip`) |
| Cancel | icon button only for `NEW/CONFIRMED/PREPARING`, opens `ConfirmDialog` ("If the order was paid, a refund approval is created for a manager.") |
| Mutation | `api.admin.orders.confirm/prepare/complete/cancel`; `setQueryData(['admin','order',id])`, invalidate `['admin','orders']`, success toast per action |
| Row click | opens `OrderDetailDrawer` (`{orderId, autoShip:false}`) |
| States | loading, error, `EmptyState` with filter-aware copy + Clear filters, `Pagination` |

### 6.24 Admin — `OrderDetailDrawer` (`features/admin/orders/OrderDetailDrawer.tsx`)

`Sheet` `max-w-xl`, right side. Query `['admin','order',orderId]` enabled when open. Sections: header (code,
status + payment badges, placed/updated), Customer (recipient, phone, email or "Guest checkout", address),
Payment (method label map, status badge), Items (thumb, name, SKU mono, colour/size/qty, unit price, line
total; subtotal/discount/total panel), amber stock-reservation banner when `reservationExpiresAt`, carrier
card when present. Footer action bar is status-dependent: `NEW` → Confirm order; `CONFIRMED` → Start
preparing; `PREPARING` → Mark shipped (reveals inline carrier + tracking form, both required, error text);
`SHIPPED` → Complete order; plus Cancel order (allowed `NEW/CONFIRMED/PREPARING`) → `ConfirmDialog`. A static
note documents the flow. Errors: `ErrorState` in body, toasts for mutations, inline `shipError`.

### 6.25 Admin — `/admin/returns` (`features/admin/returns/ReturnInspectionPage.tsx`)

| Aspect | Detail |
|---|---|
| Query | `['admin','returns']` → `api.admin.returns.list` (no pagination; client filter) |
| Filter | `Tabs` `OPEN` (default, "Awaiting inspection") vs `ALL` ("All cases"); counter `"{n} awaiting · {m} open"` / `"{n} total · {m} open"` |
| Table | `min-w-[980px]`: Case (code + created), Order code, Type badge, Reason (+ truncated customer note), Inspection `StatusBadge`, Status `StatusBadge`, Refund ("Pending" or `formatVnd`), Action ("Inspect" only when `status === 'OPEN'`, else "Reviewed") |
| Info cards | seven-day return window, physical inspection required |
| Inspect dialog | summary tile (case type, reason, customer note), Passed/Failed toggle buttons with `aria-pressed`, inspection note (required when failed), plus conditional fields: replacement variant ID (EXCHANGE + passed) or refund amount in VND, optional (REFUND + passed) |
| Mutation | `api.admin.returns.inspect`; invalidate `['admin','returns']` + `['admin','approvals']`; outcome-specific toast (rejected / awaiting manager refund approval / exchange recorded) |
| States | `LoadingState`, `ErrorState` + retry, `EmptyState` per filter |

### 6.26 Admin — `/admin/approvals` (`features/admin/approvals/ManagerApprovalQueuePage.tsx`)

| Aspect | Detail |
|---|---|
| Guard | route `MANAGER/ADMIN`; page also checks `canReview` and renders `EmptyState` "Manager access required" |
| Query | `['admin','approvals',status]` → `api.admin.approvals.list(status)`; tabs `PENDING/APPROVED/REJECTED` (default `PENDING`); count label `"{n} pending"` |
| Layout | card grid `xl:grid-cols-2`; each card shows request-type + status badges, created time, Target (humanised entity + short id), Requester (`shortId`), Justification, pretty-printed JSON payload in a scrollable `<pre>` (`prettifyJson`), review block for non-pending rows (status, timestamp, reviewer, note), footer actions only when `PENDING` |
| Decision dialog | title Approve/Reject, description per decision, optional review note `Textarea`, confirm button variant `default`/`destructive`, `loading` |
| Mutation | `api.admin.approvals.approve/reject`; invalidates `approvals`, `returns`, `orders`, `promotions`, `vip-tiers`, `products` |
| States | loading, error + retry, `EmptyState` per status |

### 6.27 Admin — `/admin/promotions` (`features/admin/promotions/VipAndPromotionsPage.tsx`)

| Aspect | Detail |
|---|---|
| Queries | `['admin','promotions']`, `['admin','vip-tiers']` |
| Info banner | managers/admins activate immediately; STAFF submissions become `PENDING_APPROVAL`; activating one promotion deactivates the others |
| Promotions table | `min-w-[820px]`: Code (mono + Tag icon), Name, Discount (`formatPercent`), Window (from/to `formatDateTime`), `StatusBadge` |
| Create dialog | code (uppercased, `/^[A-Z0-9][A-Z0-9_-]{1,39}$/`), name, whole discount 1–90, two `datetime-local` fields with end > start validation, `toIsoString` conversion; success toast distinguishes ACTIVE vs pending approval |
| VIP tiers | four cards in `sm:grid-cols-2 xl:grid-cols-4`, each with min-spend + discount `Input`s, formatted previews, `tierBadgeVariant`; `canEditTiers` (`MANAGER/ADMIN`) gates editing, otherwise "Read-only" badge and disabled inputs |
| Tier save | validates whole numbers, discount 0–50, monotonic minimum spend by tier order; Reset + Save tiers enabled only when dirty |
| States | loading/error per card, `EmptyState` "No promotions yet" |

### 6.28 Admin — `/admin/users` (`features/admin/system/UsersAndRolesPage.tsx`)

| Aspect | Detail |
|---|---|
| Guard | route `ADMIN`; page re-checks `canManage` → `EmptyState` "Admin access required" |
| Query | `['admin','users']` → `api.admin.users.list` (all users; **no pagination, client-side search** over name/email/phone) |
| Table | `min-w-[1020px]`: Account (initials avatar, name, "You" chip, Inactive badge, email), Phone (+ Verified/Unverified badge), Role (badge + per-row `Select` with `aria-label`), VIP tier + lifetime spend, Joined, Credits ("Adjust" button) |
| Role change | selecting a different role stores `pending` and opens `ConfirmDialog`; changing your own role away from ADMIN shows the destructive "Remove your own admin access?" copy; confirm → `PATCH /admin/users/{id}/role`, invalidate `['admin','users']` + `['auth','me']`, `refresh()` if self |
| Credit dialog | credit delta (digits + minus only), justification, submit disabled unless integer non-zero delta and justification ≥ 4 chars; `api.admin.credits.adjust` → toast "A manager must approve it in the approval queue before credits change." |
| States | loading, error + retry, empty with search-aware copy |

### 6.29 Admin — `/admin/configs` (`features/admin/system/SystemConfigPage.tsx`)

| Aspect | Detail |
|---|---|
| Guard | `ADMIN` route + `canManage` re-check → "Admin access required" empty state |
| Query | `['admin','configs']` → `api.admin.configs.list`; drafts copied into local state on data change |
| Grouping | `groupForKey`: `operating_hours*` / `reservation_hold_minutes` → "Operating hours and stock holds"; `ai_*` → "AI try-on guardrails"; `return_*` → "Returns"; else "Other settings"; rendered in `GROUP_ORDER` |
| Labels | `SETTING_LABELS` for the six seeded keys; unknown keys `humanize(configKey)` |
| Editing | one `Input` per key (`type=number` + `inputMode=numeric` for `NUMERIC_KEYS`), `aria-invalid`, inline error or amber "Unsaved change"; `Save changes (n)` disabled unless dirty; `Reset` restores server values |
| Validation | non-empty; `HH:MM` 24-hour for operating hours; integer ≥ 0 for numeric keys; closing time must be later than opening; aggregate error banner `role="alert"` |
| Mutation | `api.admin.configs.update(all configs)`; `setQueryData(['admin','configs'])`; success/failure toasts |
| States | loading, error + retry, `EmptyState` "No configuration keys" |
| Note | No create/delete of config keys — update-only UI. |

---

## 7. UI component system

### 7.1 `components/ui/*` primitives

| File | Exports | Variants / props | Notes |
|---|---|---|---|
| `button.tsx` | `buttonVariants`, `Button` | variant: `default, secondary, outline, ghost, destructive, link`; size: `default, sm, lg, icon`; `loading` | `forwardRef`; `disabled={disabled \|\| loading}`; spinner is `aria-hidden`; focus ring `focus-visible:ring-2` |
| `badge.tsx` | `badgeVariants`, `Badge` | `default, neutral, success, warning, danger, info, dark` | `<span>`, `text-[11px]`, pill `rounded-full` |
| `card.tsx` | `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` | — | `rounded-lg border-zinc-200 bg-white`; title is `<h3>` |
| `dialog.tsx` | `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter`, `DialogClose` | `showClose` on content | `createPortal` to body; `role="dialog" aria-modal="true"`; Escape closes; body scroll locked; overlay click closes; mobile bottom-sheet (`items-end`, `rounded-t-xl`) → desktop centered (`sm:items-center sm:rounded-xl`); **no focus trap / initial focus / focus restore**; `DialogClose` is a `span` with `onClick` (not keyboard-focusable) |
| `sheet.tsx` | `Sheet` | `side: 'right' \| 'left'`, `widthClassName` | portal, `role="dialog" aria-modal="true"`, Escape closes, body scroll lock, close button `aria-label="Close panel"`, slide-in `animate-drawer-in`; same focus-management gap |
| `input.tsx` / `textarea.tsx` | `Input`, `Textarea` | native props | `forwardRef`; focus ring zinc |
| `label.tsx` | `Label` | native label props | `text-xs uppercase tracking-[0.08em]` |
| `select.tsx` | `Select` | native select props | wraps native `<select>` with a `ChevronDown` overlay; no listbox customisation |
| `checkbox.tsx` | `Checkbox` | native input props | `accent-zinc-900` |
| `table.tsx` | `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`, `TableCaption` | — | `Table` wraps in `overflow-x-auto`, so every table is horizontally scrollable on mobile; head `text-[11px] uppercase`; row hover |
| `tabs.tsx` | `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` | controlled `value`/`onValueChange` | `role="tablist"`, `role="tab"`, `aria-selected`, `role="tabpanel"`; **no arrow-key roving focus** |
| `separator.tsx` | `Separator` | `orientation` | `role="separator" aria-orientation` |
| `skeleton.tsx` | `Skeleton` | `className` | `animate-pulse` |
| `toast.tsx` | `ToastProvider`, `useToast`, `ToastInput` | `default, success, error, info` | auto-dismiss 4800 ms; `role="status"`; dismiss button `aria-label="Dismiss notification"`; no provider limit on stack |

### 7.2 `components/shared/*`

| Component | Contract | Notes |
|---|---|---|
| `StatusBadge` | `{ status: string; label?: string }` | 31-entry `tones` map (order/payment/inspection/approval/promotion/stock types) → `Badge` variant; falls back to `default`, text `humanize(status)` |
| `PriceDisplay` | `{ value, className?, suffix? }` | `formatVnd` + `tabular-nums tracking-tight`; suffix in small muted text |
| `EmptyState` | `{ icon: LucideIcon, title, description?, action?, className? }` | dashed border, circular icon, centred |
| `ErrorState` | `{ title?, description?, onRetry? }` | red icon, "Try again" with `RefreshCw` |
| `LoadingState` | `{ label?, className? }` | `Loader2` spinner + label |
| `Pagination` | `{ page, totalPages, onPageChange, totalElements? }` | returns `null` when `totalPages <= 1`; "Page {p+1} of {n} · {m} items"; Previous/Next |
| `ConfirmDialog` | `{ open, title, description?, confirmLabel?, cancelLabel?, destructive?, loading?, onConfirm, onOpenChange }` | wraps `Dialog` with `showClose={false}` |
| `QuantityStepper` | `{ value, onChange, max = 10, min = 1, className? }` | minus/plus `aria-label`s, value `tabular-nums`, disabled at bounds |
| `PageHeader` | `{ eyebrow?, title, description?, actions?, className? }` | admin page header; `flex-col → sm:flex-row sm:items-end` |
| `SectionHeading` | `{ title, description?, action? }` | `h2` + optional action |
| `ProductImage` | `{ storageKey, alt, className?, imageClassName? }` | `mediaUrl(key)` = `/api/v1/media/public/{key}`; `loading="lazy"`; on load error swaps to a gradient "Lookbook" `ImageOff` placeholder |

### 7.3 `components/layout/*`

| Component | Behaviour |
|---|---|
| `StorefrontLayout` | `min-h-screen` flex column on `#fafaf9`: header, `<main><Outlet/></main>`, footer, `CartDrawer` |
| `StorefrontHeader` | announcement bar "Complimentary shipping on orders over 500.000 đ"; sticky `top-0 z-40` header with `backdrop-blur-md`; mobile menu button (`lg:hidden`, `aria-label="Open menu"`); wordmark link (`aria-label="Northline Studio home"`); desktop nav `aria-label="Primary"` (New arrivals + 4 categories + Try-on credits); search toggle (`aria-label="Search"`) reveals an inline `autoFocus` search form that navigates `/?q=…`; account link (`aria-label="Account"`/`"Sign in"`); bag button `aria-label="Shopping bag with {count} items"` with numeric badge |
| `MobileNav` | `Sheet side="left" max-w-[300px]`; categories list, credits, track, bag, account/sign-out or sign-in/create-account, support hours |
| `StorefrontFooter` | four-column footer (brand, Shop, Support, "Studio notes" newsletter with `preventDefault` fake submit and `aria-label="Join the newsletter"`), contact lines, legal row with non-link Privacy/Terms/Shipping text |
| `AdminLayout` | `min-h-screen bg-zinc-50`; fixed sidebar `hidden … lg:block` with width `68px`/`w-64` + width transition; mobile `Sheet side="left" max-w-[280px]`; sticky `h-14` header with mobile menu (`aria-label="Open navigation"`), collapse toggle (`aria-label` Expand/Collapse sidebar), current section label from a 9-entry `titles` array, role label, "Storefront" link, initials avatar; `<main className="mx-auto w-full max-w-[1420px] p-4 lg:p-6">`. Returns `null` if no user. Collapse state is local only (not persisted) |
| `AdminSidebar` | `NavLink` groups: Overview (`Dashboard`, MANAGER/ADMIN), Store operations (Orders, Products, Inventory, Returns, Promotions — STAFF+), Governance (Approvals MANAGER/ADMIN, Users and roles ADMIN, System settings ADMIN); each item filtered by `roles.includes(user.role)`; active item `bg-zinc-900 text-white`; collapsed mode shows icons with `title` tooltips; footer with "View storefront", avatar, role, sign-out (`aria-label="Sign out"` → `logout()` then `/login`) |
| `CartDrawer` | see §6.8 |

Accessibility inventory (grep counts across `src`): 41 `aria-label`, 4 `aria-hidden`, 2 `aria-modal`,
2 `aria-pressed`, 1 each `aria-selected`, `aria-invalid`, `aria-orientation`; 2 `sr-only` labels.
Global `:focus-visible` outline (`2px solid var(--color-ring)`, offset 2px) in `index.css`.
Known gaps: no focus trap in Dialog/Sheet, no `aria-labelledby`/`aria-describedby` wiring from
`DialogTitle`/`DialogDescription`, clickable table rows and `DialogClose` are mouse-only, tabs lack
keyboard arrow navigation.

---

## 8. Design system (`src/index.css` + observed classes)

### 8.1 Tailwind v4 setup

- `@import "tailwindcss";` only — **no** `tailwind.config.js`, no `postcss.config.js`, no `@plugin` directives.
- `@theme` block declares the design tokens below.
- Custom utilities via `@utility`: `tabular-nums`, `container-page`, `text-balance`, and four animation
  utilities.
- `@layer base` sets border colour, `-webkit-text-size-adjust`, body background/foreground/font, font
  synthesis off, antialiasing, heading `text-wrap: balance`, paragraph `text-wrap: pretty`, `::selection`
  inverted, and the global focus ring.

### 8.2 Tokens

| Token | Value | Actually used? |
|---|---|---|
| `--font-sans` | `"Inter", "Segoe UI", "Helvetica Neue", Arial, sans-serif` | applied to `body`; Inter is never loaded (see §1.7) |
| `--font-serif` | `"Georgia", "Times New Roman", serif` | declared only; no `font-serif` class in components |
| `--color-background` | `#fafaf9` | used by body and `bg-[#fafaf9]` literals |
| `--color-foreground` | `#18181b` | body text |
| `--color-card` | `#ffffff` | unused token (components use `bg-white`) |
| `--color-muted` | `#f4f4f5` | unused token (components use `bg-zinc-100`/`zinc-50`) |
| `--color-muted-foreground` | `#71717a` | unused token |
| `--color-border` / `--color-input` | `#e4e4e7` | border base colour |
| `--color-primary` | `#18181b` | **no** `bg-primary`/`text-primary` usage anywhere |
| `--color-primary-foreground` | `#fafafa` | unused |
| `--color-secondary` / `--color-accent` | `#f4f4f5` | unused |
| `--color-destructive` | `#b42318` | unused (destructive button uses `bg-red-700`) |
| `--color-ring` | `#a1a1aa` | global focus outline |
| `--radius-sm/md/lg/xl` | `0.25 / 0.375 / 0.5 / 0.75 rem` | components use `rounded-md/lg/full` utilities instead |

So the semantic token layer exists but the UI is authored almost entirely with **zinc / white / emerald /
amber / red / sky** utilities (`bg-zinc-900`, `text-zinc-500`, `border-zinc-200`, …). This is a naming/
portability gap worth recording for the design chapter.

### 8.3 Layout, type, motion

- `container-page`: `width: 100%`, `margin-inline: auto`, `max-width: 82rem`, `padding-inline: 1rem`, and
  `2rem` from `768px`. Used in 22 places (all storefront pages + header/footer).
- Admin content width is a separate hard cap: `max-w-[1420px]`.
- Type scale in practice: micro-labels `text-[9px]/[10px]/[11px]` uppercase with
  `tracking-[0.08em]…[0.3em]`; body `text-sm`; page titles `text-2xl sm:text-3xl` (admin `PageHeader`);
  hero `text-4xl sm:text-5xl` with `tracking-[-0.03em]`.
- Radii: pills (`rounded-full`) for badges/avatars, `rounded-md` controls, `rounded-lg` cards/panels,
  `rounded-t-xl` for the mobile dialog sheet.
- Shadows are sparse: `shadow-sm` (active tab, floating chips), `shadow-lg` (toast), `shadow-xl` (dialog),
  `shadow-2xl` (sheet). Cards are border-only (`shadow-none` inputs).
- `tabular-nums` (custom utility = `font-variant-numeric: tabular-nums`) appears in **30 files**, on all
  VND/quantity/latency/date counters.
- Motion: `overlay-in` 160 ms ease-out, `panel-in` 180 ms ease-out (8 px rise + 0.985 scale),
  `drawer-in` 220 ms `cubic-bezier(0.32,0.72,0,1)`, `toast-in` 180 ms ease-out; plus
  `transition-colors`, `transition-[width]`/`transition-[padding]` on the admin sidebar, `animate-pulse`
  skeletons, `animate-spin` loaders, `duration-500` image hover scale. No reduced-motion guards.
- Breakpoints actually used in class names: `sm:` 134 occurrences, `lg:` 47, `xl:` 14, `md:` 1
  (Tailwind defaults 640/768/1024/1280 px); `2xl:` never used. Mobile-first with a 375 px baseline and
  desktop layouts at 1024–1280 px.
- Tone: clean retail/operational, neutral zinc surfaces, hairline borders, uppercase micro-labels, no
  gradients except two decorative auth-panel radial gradients and the image placeholder gradient, no emoji
  (verified by Unicode-range grep across `.tsx`/`.ts`/`.css` — zero matches), only lucide icons.

---

## 9. Behaviour notes for screenshots

### 9.1 Access requirements

| Route / action | Requirement |
|---|---|
| Catalog, product detail, cart, checkout, tracking, credits browsing, payment result, mock payment | public |
| Cart drawer / add to bag | public (client state only) |
| `/account` (all four tabs) | any authenticated role |
| Cancel order, request return | authenticated owner (button visibility from `canCancel`/`canReturn`) |
| `POST /credits/purchase` | authenticated (button redirects to login otherwise) |
| Try-on generate | authenticated **and** `phoneVerified` **and** active consent **and** balance ≥ 1 |
| Consent grant / withdraw | authenticated |
| `/admin/orders`, `/admin/products`, `/admin/inventory`, `/admin/returns`, `/admin/promotions` | `STAFF`, `MANAGER`, or `ADMIN` |
| `/admin` analytics, `/admin/approvals` | `MANAGER` or `ADMIN` (STAFF is bounced to `/admin/orders`) |
| `/admin/users`, `/admin/configs` | `ADMIN` |
| Role change / credit adjustment | `ADMIN` page; adjustment creates a `CREDIT_ADJUSTMENT` approval |
| Promotion create | STAFF+ (STAFF result is `PENDING_APPROVAL`); VIP tier save MANAGER/ADMIN |
| Product base-price change as STAFF | saved, but price change is queued as `PRICE_CHANGE` approval |

### 9.2 Seeded vs empty state (backend `DataSeeder`)

| Data | Seeded? | Consequence |
|---|---|---|
| 4 demo users with password `Demo@12345` | yes (`SEED_DEMO_USERS=true` default; `false` in prod compose) | login screen demo rows work; users page shows 4 rows |
| 8 products (2 per category) with S/M/L/XL variants, colours, SKUs, prices 250,000–890,000 đ, fabric specs, size charts, generated PNG lookbook/garment images | yes | catalog grid is populated, PDP has real variants/images |
| 3 credit offers `PACK_20` / `PACK_60` / `MONTHLY_150` | yes | credit shop has 3 cards, `PACK_60` badged |
| 4 VIP tiers (0/3 %, 2M/3 %, 5M/5 %, 10M/8 %) | yes | promotions page tier cards populated |
| 1 promotion `WELCOME10` | yes | checkout can match the code; promotions table has 1 row |
| 6 system configs (hours 09:00–21:00, hold 120 min, AI timeout 45 s, cap 5,000,000 đ, return window 7 d) | yes | configs page renders 3 group cards: operating hours 3 keys, AI guardrails 2, returns 1 |
| 3 free try-on credits for `customer@store.local` | yes (`grantCustomerCredits`) | try-on upload is reachable immediately |
| Orders, order items, returns, approvals, try-on sessions, stock movements | **no** | these screens start empty; each must be produced by exercising a flow first |

### 9.3 Realistic populated screens

- **Catalog** — populated hero image (first product), count e.g. "8 pieces", 2/3/4-column grid of cards with
  "Try-on ready" chips and colour dots; price filter sidebar on desktop; URL e.g. `/?category=Tops&sort=price_asc`.
- **Product detail** — breadcrumb, large 4:5 image + square garment image, "Studio note", colour pills, size
  grid (some sizes struck through when a colour lacks stock), "Only N left" badge for ≤ 5, sticky right column,
  related pieces row. The try-on dialog is a click away ("Virtual try-on" / "Preview it on you").
- **Admin products** — 8 rows, thumbnail + slug, price with "From …" when overrides exist, availability badge
  ("N units", warning ≤ 10), status ACTIVE; clicking a row opens the 5xl product dialog with the variant matrix
  (saved rows show read-only "N on hand").
- **Stock intake** — choose a product, then variant; the selected-variant tile shows SKU/colour/size/available/
  price/id; the movement log below typically shows `INTAKE` rows for the seeded opening stock and
  `RESERVE`/`FULFILL_DEDUCT` rows after checkouts. Page size 10.
- **Fulfilment queue** — 12/page; each row shows UTM (e.g. `facebook · autumn`), units vs lines, payment badge,
  status badge, per-status action button, cancel icon. Clicking a row opens the right-hand drawer; the
  `PREPARING` "Ship" action opens the drawer with the carrier/tracking form already visible.
- **Return inspection** — initially "No returns awaiting inspection"; after a customer return request the
  "OPEN" tab shows case code, order, REFUND/EXCHANGE badge, reason, PENDING inspection, OPEN status, "Pending"
  refund, and an "Inspect" button that opens the outcome dialog.
- **Approvals queue** — initially "No requests awaiting review"; rows appear after a STAFF price change, a
  refund-passed return, a credit adjustment request, or a STAFF promotion. Cards show the JSON payload block.
  Tabs `Pending / Approved / Rejected` retain reviewed items as an audit trail.
- **Analytics** — KPIs render even with zero revenue (Revenue 0 đ, Paid orders 0, turnover `0x`, AI cost 0 đ,
  ratio 0 %); the AI economics card is the neutral green variant with "No paid revenue or AI spend was recorded
  in this window."; daily chart shows flat 2 px bars; "Top products" empty state. After paying orders the red
  alert variant appears only when `aiCostAlert` is true.
- **Users & roles** — 4 seeded rows (Admin/Manager/Staff/Customer), initials avatars, Verified phone badges,
  role badges + role selects, STANDARD tier, join dates; "Adjust" opens the credit dialog.
- **System settings** — three cards ("Operating hours and stock holds" 3 keys, "AI try-on guardrails" 2 keys,
  "Returns" 1 key — `return_window_days`); every row shows label, mono key, description, editable input,
  updated timestamp; Save shows a dirty count.
- **Credit shop** — three offer cards with `PACK_60` emphasised ("Best value", 60 credits, 50.000 đ,
  833 đ/credit), balance card `3 credits available` for the demo customer, ledger table (seeded `GRANT_FREE`
  +3 followed by `CONSUME_TRYON` −1 after a preview), how-it-works trio.
- **Account** — header "Demo Customer" + "STANDARD member"; Profile tab with verified badge, VIP ladder,
  3 credits; Orders tab populated only after checkout; Try-on history populated after a preview (thumbnail,
  status, latency, render cost, Input/Preview links); Privacy tab shows active v1.0 consent after granting.
- **Try-on** — the modal is a four-step wizard: consent (policy bullets + checkbox), upload (dashed drop zone),
  processing (spinner + "up to 45 seconds"), result (image + credits/provider/latency/cost). Failure is a red
  panel with "No credit was deducted."

### 9.4 Affordances that need a click to see

- Search field in the storefront header (icon toggles it).
- Cart drawer (bag icon) and mobile navigation (`Sheet`).
- Catalog filters on mobile ("Filters" button; desktop sidebar is always visible).
- Size guide dialog, try-on dialog (PDP).
- Account tabs (`?tab=` changes the URL; deep-linkable).
- Admin sidebar collapse/mobile sheet; current page label in the header.
- Product create/edit dialog, variant matrix add/remove rows.
- Order detail drawer (row click or chevron), inline ship form.
- Return inspect dialog, approval approve/reject dialog, promotion create dialog, credit adjustment dialog,
  role-change confirm dialog, consent-withdraw confirm dialog, cancel-order confirm dialogs.
- Mock payment "duplicate callback" flow (button enabled only after success).
- CSV export (plain download link, no dialog).

---

## 10. Discrepancies vs `ARCHITECTURE_AND_DESIGN.md`

The document has sections **1–8**; there is no section 9. Claims below are cited by line.

| # | Architecture doc claim | Implementation | Evidence |
|---|---|---|---|
| 1 | §7 line 216 and stack table line 27: UI built with `shadcn/ui` | No `@radix-ui/*`, no shadcn CLI artefacts; primitives are local hand-written components (`Dialog`/`Sheet` use `createPortal`, `cva` for variants) | `frontend/package.json`; `src/components/ui/dialog.tsx:1-46` |
| 2 | Directory listing line 94: `VariantMatrixSelector` | No such component. Variant selection is inline `useMemo` logic inside `ProductDetailPage`; the only "matrix" component is the admin `VariantMatrixEditor` | `features/catalog/product-detail-page.tsx:66-93`; `features/admin/products/VariantMatrixEditor.tsx:46` |
| 3 | line 97: `VirtualTryOnModal`, `ConsentGateStep`, `TryOnHistoryTab` all under `tryon/` | Actual: `TryOnModal` in `features/tryon/try-on-modal.tsx`; the consent gate is an inline `step === 'consent'` branch, not a component; history is `features/account/try-on-history-tab.tsx` | `features/tryon/try-on-modal.tsx:27,183`; `features/account/try-on-history-tab.tsx:18` |
| 4 | line 98: `CreditLedgerTable` | Not a component; the ledger table is inline in `CreditShopPage` and limited to 10 rows from `balance.recentLedger` | `features/credits/credit-shop-page.tsx:186-214` |
| 5 | line 99: `ProfilePage`, `CustomerOrdersPage` in `account/` | They are `ProfileTab` and `CustomerOrdersTab`, rendered inside the tabbed `AccountPage`; no standalone pages/routes | `features/account/account-page.tsx:10-15,45-48` |
| 6 | line 95: `CartDrawer` under `features/cart/` | Lives in `components/layout/cart-drawer.tsx`, mounted by `StorefrontLayout` | `components/layout/cart-drawer.tsx:12`; `components/layout/storefront-layout.tsx:14` |
| 7 | line 90: `MobileNavDrawer` | Actual component name `MobileNav` | `components/layout/mobile-nav.tsx:11` |
| 8 | line 93: `ProtectedRoute` under `features/auth/` | Lives in `app/protected-route.tsx` | `src/app/protected-route.tsx:6` |
| 9 | line 85: `app/` holds "Router" | There is no router module; the route tree is declared directly in `App.tsx`, and `BrowserRouter` is mounted in `main.tsx` | `src/App.tsx:52-99`; `src/main.tsx:18` |
| 10 | line 86: `lib/apiClient` | The module is `src/lib/api.ts` exporting `api`, `ApiError`, `request` internals | `src/lib/api.ts:34,121` |
| 11 | §7 line 219: "sticky action bar on Product Detail **& Checkout**" | Product detail has a `sm:hidden` fixed bottom bar; Checkout has **no** sticky action bar — only a `sticky top-24` summary column on `lg+` | `product-detail-page.tsx:363-373`; `checkout-page.tsx:219-221` |
| 12 | §7 line 220: "slide-over drawers for order fulfillment, **return inspection, and approval review**" | Only the order drawer is a `Sheet`. Return inspection and approvals use centred `Dialog` modals | `OrderDetailDrawer.tsx:142`; `ReturnInspectionPage.tsx:261-267`; `ManagerApprovalQueuePage.tsx:243-248` |
| 13 | §6 API list line 200-213 does not include `PATCH /admin/orders/{id}/cancel` or `GET /orders/{id}/returns` | Both are implemented in the client (the latter unused in UI) | `lib/api.ts:151,156` |
| 14 | §6 lists `POST /admin/inventory/adjustments`; UI must expose stock adjustment | The API wrapper exists but **no screen calls it** — there is no stock-adjustment form; adjustments can only enter the approval queue through the API directly. Manager stock corrections are therefore "not implemented" in the UI | `lib/api.ts:215-220` (zero call sites); `StockIntakePage.tsx:325` text promises "manager-approved stock adjustment" |
| 15 | Product variant endpoints `POST/PUT /admin/products/{id}/variants` | Wrappers `addVariant`/`updateVariant` exist but are unused; the form always sends the whole product via `PUT /admin/products/{id}` | `lib/api.ts:201-210`; `ProductFormModal.tsx:240-244` |
| 16 | §6 `GET /admin/reports/export.csv` + line 101 "CSV export" | Implemented, but as a raw `<a href download>` to `/api/v1/admin/reports/export.csv?days=N`; it bypasses `request()`, has no `ApiError` path, and relies on the cookie being sent by browser navigation | `AnalyticsReportPage.tsx:238-245`; `lib/api.ts:276` |
| 17 | Directory listing implies a page per concern (`ProfilePage`, `CustomerOrdersPage`, `TryOnHistoryTab`, `CreditLedgerTable`) | Customer returns have **no page** — only `ReturnRequestModal` from the orders tab; returns are never listed to the customer (`api.orders.returns` unused); the credit ledger is only summarised on `/credits`, not a route | `features/account/return-request-modal.tsx`; `lib/api.ts:156` |
| 18 | Doc does not document the STAFF landing behaviour | `ProtectedRoute` sends `STAFF` from `/admin` to `/admin/orders`, and a role mismatch elsewhere to `/`; `LoginPage` sends STAFF to `/admin/orders` | `app/protected-route.tsx:18-21`; `auth/login-page.tsx:40-48` |
| 19 | Doc does not document that `/admin` index is manager-only | The dashboard route is nested under a `MANAGER/ADMIN` guard while the sidebar shows "Dashboard" only to those roles | `App.tsx:79-81`; `admin-sidebar.tsx:31` |
| 20 | Doc §2 lists no image-upload UI; PDP/admin copy implies media keys | Media is always a **storage-key text input** in the product form; there is no file upload, picker, or preview in admin, and no `/media` upload endpoint in the client | `ProductFormModal.tsx:365-383`; `lib/api.ts` (no upload method) |
| 21 | Doc §7 line 219 expects a 375→1280 responsive storefront | Implemented, but the storefront header's desktop nav only appears at `lg` (1024 px), so 768–1023 px tablets get the mobile menu; `md:` is used exactly once in the entire codebase | `storefront-header.tsx:38-49`; grep counts §8.3 |
| 22 | Doc §7 line 216 implies a token-driven palette | `@theme` tokens are declared but components use raw zinc/white/emerald/amber/red/sky utilities; `bg-primary`, `text-foreground`, `border-input` have zero usages | `index.css:3-26`; grep §8.2 |

Things checked and **not** discrepant: no emoji anywhere (matches the strict no-slop rule); VND/stock values
use `tabular-nums`; `/admin` sidebar is role-filtered and collapsible; the catalog/product grid is mobile-first;
CSV export does exist; `client_max_body_size` comfortably covers the documented portrait limit; Nginx performs
SPA fallback and proxies `/api/` (mechanism differs from the doc's wording — `proxy_pass` has no URI part, so
the original `/api/...` path is preserved rather than rewritten to `/api/...`).
