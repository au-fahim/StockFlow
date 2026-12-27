# StockFlow Backend — Full Context (for AI handoff)

> Generated from code inspection on 2026-04-10 (workspace state as-is).  
> Repo root: `E:\StockFlow`  
> Backend root: `E:\StockFlow\backend`  
> Current git branch: `hasib/branches` (latest commit: `ad8025d feat: add branch management endpoints`)  
> Unrelated dirty file not part of this work: `../docs/api-documentation.md` (modified).

This document explains how the backend is structured, how startup/auth/authorization work, what business rules are enforced, how APIs connect, and what is currently mounted vs. incomplete. Paste this into another AI as project context.

---

## 1) Tech stack / runtime

- Node.js 24, TypeScript (ESM, `"type": "module"`), Express 5.
- PostgreSQL 17 + Prisma ORM 7 (`@prisma/adapter-pg`, generated client at `src/generated/prisma`).
- Redis 8 (`ioredis`) for OTP/pending-registration state, refresh lock/grace, rate-limit counters, and catalog cache.
- Nodemailer for SMTP email (Mailpit locally).
- Socket.IO for realtime notifications (JWT auth on handshake).
- Validation: Zod.
- Security/util: bcrypt, jsonwebtoken (HS256), cookie-parser, cors, http-status.
- Tests/tooling: Vitest, Biome, tsc.

Key scripts (`backend/package.json`): `dev` (tsx watch), `build` (`tsc -p tsconfig.json`), `start`, `typecheck`, `lint`/`lint:fix`/`format` (Biome), `db:generate`, `db:migrate`, `db:deploy`, `db:studio`, `bootstrap`.

---

## 2) Startup / bootstrap flow

Entry: `src/server.ts`
1. Loads env (`dotenv/config`).
2. Validates `PORT` (integer 1..65535).
3. Calls `ensureBusiness()` (DB bootstrap) before listening.
4. Starts HTTP server (`app.listen`) and then attaches Socket.IO via `startRealtime(server)`.

`src/app.ts` builds the Express app (middlewares + routes + global error handler). `server.ts` is the local listener; `app.ts` is also the Vercel-compatible exported app.

### Bootstrap (`src/app/utils/ensureBusiness.ts`)
- Runs only when no business exists (`prisma.business.findFirst`).
- Reads required envs: `BUSINESS_NAME`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (min 8). If missing/invalid and no business exists, throws a clear error.
- Uses PostgreSQL advisory xact lock (`pg_advisory_xact_lock`) to prevent two instances creating the business concurrently.
- In one transaction:
  - Creates `Business` (`name`, `slug` from name).
  - Upserts admin `User` by email (bcrypt hash, status ACTIVE).
  - Creates `BusinessMember` (role ADMIN, status ACTIVE).
  - Writes audit log (`BUSINESS_CREATED`).
- If a business already exists, it does nothing.

**Business rule enforced:** StockFlow is a single-business app (bootstrap creates the first/only business). `storeBusiness()` also assumes a single active store.

---

## 3) Configuration (`src/app/config/index.ts`)

- Loads `backend/.env`.
- Validates SMTP settings:
  - `SMTP_PORT` numeric if present.
  - `SMTP_USER` and `SMTP_PASS` must be set together.
  - `SMTP_SECURE` / `SMTP_REQUIRE_TLS` booleans; cannot both be true.
  - `MAIL_FROM` (or fallback `SMTP_FROM`) must be a valid address.
  - In production: SMTP host/port/secure/from required and must not point to local Mailpit.
- Requires strong secrets: `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` must exist and be >= 16 chars.
- Exports config: env, db url, port, frontend url, redis url, JWT secrets, SMTP, `store_slug` (`STORE_BUSINESS_SLUG`), AI config (`AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`).

`src/app/lib/prisma.ts`: Prisma client with PG adapter; singleton in non-production. Throws if `DATABASE_URL` missing.  
`src/app/lib/redis.ts`: ioredis client (`maxRetriesPerRequest: 1`), logs Redis errors; throws if `REDIS_URL` missing.

---

## 4) Global request lifecycle / middleware

`src/app.ts` middleware order:
1. `cors({ origin: config.frontend_url, credentials: true })`
2. `trust proxy = 1`
3. `cookieParser()`
4. `originGuard` (CSRF-style guard for cookie auth)
5. `express.json({ limit: '100kb' })`
6. `express.urlencoded({ extended: true })`
7. Health routes
8. API routes
9. `errorHandler` (global)

### `originGuard` (`middlewares/originGuard.ts`)
- Allows `GET/HEAD/OPTIONS`.
- For write methods: if `Origin` header is present it must equal configured `frontend_url`; otherwise 403.
- If request has content-length > 0, content-type must be JSON (`application/json`), else 415.
- Protects cookie-based session endpoints against cross-origin/browser form-post CSRF.

### `validateRequest` (`middlewares/validateRequest.ts`)
- Zod-parses `req.body` against a schema and replaces `req.body` with parsed value.

### `rateLimit` (`middlewares/rateLimit.ts`)
- Redis-backed fixed-window counter (`INCR` after `SET NX EX`), key `rate:<name>:<ip>`.
- Falls back to in-memory map if Redis unavailable/errors.
- Used on auth/register/login/password endpoints and AI assistant endpoint.

### `globalErrorHandler` (`middlewares/globalErrorHandler.ts`)
- Maps errors to JSON `{ success:false, errorName, message, stack? }`.
- Handles Prisma validation/known/init/unknown errors (P2002 conflict, P2003 FK, P2025 not found, auth/init codes), ZodError (joined field messages), JWT errors, `AppError` (custom status/code), generic Error.
- Stack included only in development.

### Health
- `GET /` -> `{status:"ok", message:"Stockflow server is running"}`
- `GET /health` -> `{status:"ok"}`
- `GET /ready` -> DB `SELECT 1` check (200/503)

---

## 5) Auth / session model

### Tokens/sessions (`modules/auth/*`)
- Access token: JWT HS256, payload `{ sub: userId, sid: sessionId }`, expires in 15 minutes.
- Refresh token: opaque `${sessionId}.${randomSecret}`; DB stores HMAC-SHA256 hash of secret (`Session.tokenHash`).
- Session row: userId, tokenHash, userAgent (truncated), ipAddress, expiresAt (7 days from creation), lastUsedAt, revokedAt.
- `startSession()` creates DB session and returns access+refresh tokens.
- Cookie options (controller): `httpOnly`, `sameSite:'lax'`, `secure` in production, `path:'/'`, maxAge aligned to token lifetimes.

### Registration (OTP, Redis-backed)
- `POST /auth/register`: validates payload; rejects if user already exists; enforces resend cooldown per pending key; stores pending registration in Redis hash at `pending-registration:<normalized-email>` (name/email/phone/passwordHash/otpHash/attempts/lastSentAt/requestId) with 5-min TTL; emails OTP. If email send fails, deletes pending key only if owned by this request.
- `POST /auth/register/verify`: checks Redis pending record, attempt limit, constant-time OTP hash compare; increments attempts on bad code; atomically consumes pending record via Redis `DEL` (only one concurrent success); then DB transaction creates active `User` + nested `CustomerProfile` for the store business and creates session. Returns login cookies.
- `POST /auth/register/resend`: cooldown check; only reissues if pending OTP exists; replaces otp hash/attempts/requestId.
- OTP is 6 digits, HMAC-SHA256 derived from refresh secret (domain-separated). No plaintext OTP/password stored in Redis.

### Login / refresh / logout
- `POST /auth/login`: finds user by lowercase email, bcrypt compare, requires active/not deleted; creates session.
- `POST /auth/refresh`: parses `${id}.${secret}`; Redis lock `auth:refresh-lock:<sessionId>` prevents concurrent rotation races; validates session exists/not revoked/not expired and user active; compares presented hash constant-time.
  - If stale but matches grace hash (`auth:refresh-grace:<sessionId>`, 30s) => 409 "recently rotated; retry with latest cookie".
  - If hash mismatch: if it matches grace hash => 409; else revokes session (best-effort) => 401.
  - Rotates token hash to new random secret, sets grace hash to old presented hash, updates lastUsedAt; guards with conditional update; handles race by re-checking latest/grace.
  - Returns new access+refresh tokens (session expiry is fixed; not extended).
- `POST /auth/logout`: revokes matching session by id+token hash; clears cookies.

### Session/user endpoints
- `GET /auth/me` (auth required): returns loaded auth user + `membership` convenience field (only when exactly 1 membership; `memberships` is authoritative).
- `GET /auth/socket-token` (auth): short-lived 60s access token for Socket.IO handshake.
- `GET /auth/sessions` / `DELETE /auth/sessions/:sessionId` (auth): list/revoke own sessions.
- `POST /auth/change-password` (auth): verifies current password, hashes new one, updates password and revokes other sessions (keeps current) in transaction.

### `loadAuth` / `requireAuth` (`middlewares/auth.ts`)
- `loadAuth(token)`:
  - verifies JWT with access secret/HS256; extracts `sub`/`sid`.
  - loads user (with ACTIVE memberships + ACTIVE assignments) and session in parallel.
  - rejects if user missing/not ACTIVE/deleted, session missing/mismatched/revoked/expired.
  - returns `IAuthUser`: `{ userId, sessionId, name, email, memberships[] }` where each membership has `{id, businessId, role, branchIds[]}`.
- `requireAuth` middleware: reads `accessToken` cookie, sets `req.auth`.
- Global Express augmentation: `req.auth`, `req.businessMember`.

### Important auth note (docs/code drift)
- README documents `POST /auth/forgot-password` and `POST /auth/reset-password`, but current code has no forgot/reset routes/controller/service/validation implementation. (Not mounted; no handlers found.)

---

## 6) Authorization patterns

### A. Route middleware: `requireBusinessRole(...roles)` (`middlewares/requireBusinessRole.ts`)
- Requires `req.auth` (use after `requireAuth`).
- Validates `businessId` param as UUID.
- DB lookup: `businessMember.findFirst` where businessId/userId matches, status ACTIVE, role in allowed roles.
- On success sets `req.businessMember = {id,businessId,role}`.
- On failure: 403 "Active business membership required".
- **Does not check branch assignment or suspension.** It is business-scope/role gate only.

Used by: business, category, branch, product routes.

### B. Route middleware: `requireBranchAccess(...roles)` (`middlewares/requireBranchAccess.ts`)
- Validates businessId + branchId params.
- Confirms active membership in business with allowed role.
- Loads branch (must exist, not deleted).
- For non-ADMIN: branch must be ACTIVE; requires active branch assignment for member; rejects if membership suspended for branch/global (`MembershipSuspension`).
- Sets `req.businessMember` and `req.branch`.
- Also exports `requireBranchManagerOrAdmin`.

Used by: inventory and POS order routes.

### C. Service-level helper: `requireMember(auth, roles, businessId, branchId?)` (`middlewares/auth.ts`)
- Uses in-memory `auth.memberships` (already ACTIVE memberships/assignments loaded by `loadAuth`).
- Finds membership matching business+role.
- If `branchId` is provided and role is `STAFF`, requires branchId to be in assigned branchIds.
- Returns membership; throws 403 otherwise.

Used by: payments service, returns service.

### D. Domain-specific access checks
- Inventory service has its own `assertBranchAccess()` (DB-checked, assignment window + suspension aware) and admin/manager approval rules.
- Order service has `assertBranchAccess()` and order scoping logic.
- Customer/returns flows scope by authenticated user ownership (customer profile / own orders / own addresses).

---

## 7) Data model / business rules (Prisma)

Schema: `prisma/schema/schema.prisma` + split model files (`identity.prisma`, `catalog.prisma`, `inventory.prisma`, `order.prisma`, `payments.prisma`, `returns.prisma`, `customer.prisma`, `notification.prisma`, `ai.prisma`, etc.).

### Core identity / tenancy
- **User**: email unique, passwordHash, status (`ACTIVE/SUSPENDED/DEACTIVATED`), soft-delete `deletedAt`.
- **Business**: single-business app by convention/bootstrap. slug unique, status, JSON settings.
- **BusinessMember**: unique `(businessId,userId)`, role (`ADMIN/MANAGER/STAFF`), status (`ACTIVE/SUSPENDED/DEACTIVATED/REMOVED`), joined/deactivated timestamps, createdBy.
- **Branch**: belongs to business; unique `(businessId, code)`; status `ACTIVE/INACTIVE`; soft-delete `deletedAt`; address/phone/deliveryCoverage JSON.
- **BranchAssignment**: links businessMember to branch; status `ACTIVE/ENDED`; activeFrom/activeTo; assignedBy. (History preserved by ending assignments, not deleting.)
- **MembershipSuspension**: member/branch suspension windows (used by access checks).
- **AuditLog**: business-scoped, optional branch/actor/member, action/entityType/entityId/metadata JSON.

### Catalog
- **Category**: business-scoped, unique `(businessId, slug)`, optional parentId (hierarchy), status, soft-delete.
- **Product/ProductVariant/ProductImage/BranchProduct** etc. Product module exists (routes/controllers/services/validation present) but not mounted in app.ts.
- Products/variants have statuses; variants hold basePrice/barcode/attributes; branch product availability/price override exists.

### Inventory / orders / payments
- **InventoryBalance**: unique `(branchId,variantId)`, `quantityOnHand`, `quantityReserved`, `quantityDamaged`, lowStockThreshold.
- **InventoryLedgerEntry**: immutable movement record (`movementType`, quantityDelta, referenceType/referenceId, actor/reason).
- **StockAdjustmentRequest**: requested delta + reason, status PENDING/APPROVED/REJECTED.
- **Order/OrderItem**: orderNumber unique per business, source (ONLINE/POS), status lifecycle, totals snapshot, idempotencyKey unique.
- **Payment/Refund**: payments tied to order; refunds tied to payment; offline/online handling rules.
- **OrderStatusHistory** tracks transitions.

### Returns / customer / AI / notifications
- **CustomerProfile/CustomerAddress**: profile unique per (business,user); addresses belong to profile.
- **ReturnRequest/ReturnItem**: linked to order/customer/branch; status workflow.
- **Notification**: user-targeted, typed (ORDER/TRANSFER/STAFF/RETURN/REFUND), readAt.
- **AiConversation/AiMessage/AiUsageLog**.

### Rule highlights enforced in code
- Single business bootstrapped once; store resolution uses active business / optional `STORE_BUSINESS_SLUG`.
- Auth: only active, non-deleted users with valid unrevoked unexpired sessions can access protected routes.
- Business/member operations require active membership and role.
- Branch access for staff/manager is assignment-based (and suspension-aware in branch-access middleware/services).
- Category slug unique per business; parent must exist and cannot create ancestor cycle; cannot delete category with active subcategories/products.
- Branch code unique per business; soft delete suffixes code and ends active assignments; cannot delete branch with stock on hand/reserved or unfinished orders.
- Every business write audited in same transaction (pattern used across services: create/update/delete + `auditLog(tx, ...)`).
- POS order creation is transactional, idempotent by `idempotencyKey`, locks inventory rows (`FOR UPDATE`), validates branch availability/stock, consumes stock, creates payment+status history+ledger+audit.
- Stock adjustment approval is transactional with row lock on request; prevents double decision; prevents negative available inventory.
- Order cancellation (customer): only own order, only `PENDING_BRANCH_CONFIRMATION`; releases reservations via inventory service in transaction, audits, invalidates catalog cache, notifies branch users after commit.
- Return creation: only own completed order within return window (`business.settings.returnWindowDays`, default 30); serializable transaction; prevents returning more than purchased / already-requested units.
- Payments: offline collection/verification/reconciliation rules; online payments cannot be manually changed except provider-event path (as coded). Refund/payment status derivation is computed.
- Assistant: no mutation tools; answers from DB context only; prompt-injection refusal pattern; order data only for signed-in user (ownership by customer profile); catalog cached briefly but stock read live.

---

## 8) API map (mounted now)

Base: `/api/v1`

### Public / infra
- `GET /` — health message.
- `GET /health` — ok.
- `GET /ready` — DB readiness.

### Auth (`/api/v1/auth`)
- `POST /register` — start registration (OTP email). Rate limited.
- `POST /register/verify` — verify OTP, create user+customer+session, set cookies.
- `POST /register/resend` — resend OTP.
- `POST /login` — email/password login, set cookies.
- `POST /refresh` — rotate refresh token using refresh cookie.
- `POST /logout` — revoke current refresh session, clear cookies.
- `GET /me` — current auth user + memberships (auth).
- `GET /socket-token` — short-lived socket token (auth).
- `GET /sessions` — list active sessions (auth).
- `DELETE /sessions/:sessionId` — revoke own session (auth).
- `POST /change-password` — change password, revoke other sessions (auth).

No forgot/reset password endpoints are implemented in current code.

### Business (`/api/v1/business` and `/api/v1/businesses`)
- `GET /:businessId` — get business (auth + active member ADMIN/MANAGER/STAFF).
- `PATCH /:businessId` — update business (auth + ADMIN). Transaction + audit.
- `POST /:businessId/admins` — add/promote admin by email (auth + ADMIN). Transaction + audit; ends active branch assignments when promoting to ADMIN.

No create/list businesses API (single-business bootstrap by design).

### Categories
Public (storefront, no auth; resolves store business via `storeBusiness()`):
- `GET /api/v1/categories` — list ACTIVE categories only (`search`, `tree` supported; status forced ACTIVE).
- `GET /api/v1/categories/:categoryId` — get ACTIVE category (404 if inactive/missing).

Business-scoped management (auth + active business membership):
- `GET /api/v1/businesses/:businessId/categories` — list (ADMIN/MANAGER/STAFF). Supports `search/status/tree`.
- `GET /api/v1/businesses/:businessId/categories/:categoryId` — detail.
- `POST /api/v1/businesses/:businessId/categories` — create (ADMIN). Transaction + audit.
- `PATCH /api/v1/businesses/:businessId/categories/:categoryId` — update (ADMIN). Transaction + audit.
- `DELETE /api/v1/businesses/:businessId/categories/:categoryId` — soft delete (ADMIN). Blocks if active subcategories/products exist. Transaction + audit.

### Branches (Part 1 code exists; mount path is currently mismatched)
`src/app.ts` currently mounts: `app.use('/api/v1/businesses/:businessId', BranchRoutes);`  
`src/app/modules/branches/branch.route.ts` defines routes as `/` and `/:branchId` (mergeParams).  

**Intended endpoints (by module design):**
- `POST /api/v1/businesses/:businessId/branches` (ADMIN) — create. Body: `{name, code, address?, phone?, deliveryCoverage?}`
- `GET /api/v1/businesses/:businessId/branches` (ADMIN/MANAGER) — list. Query: `search?`, `status?`
- `GET /api/v1/businesses/:businessId/branches/:branchId` (ADMIN/MANAGER) — detail
- `PATCH /api/v1/businesses/:businessId/branches/:branchId` (ADMIN) — update subset: `{name?, code?, address?|null, phone?|null, deliveryCoverage?|null, status?}`
- `DELETE /api/v1/businesses/:businessId/branches/:branchId` (ADMIN) — soft delete

**Actual mounted behavior right now (important):** because mount is `/api/v1/businesses/:businessId` (not `/branches`), the router's `/` maps to `/api/v1/businesses/:businessId/` and `/:branchId` maps to `/api/v1/businesses/:businessId/:branchId`. This conflicts/overlaps with business routes and does not expose the intended `/branches` path. Also categories are mounted before branches so `/categories` still resolves to categories. This is a wiring bug to fix before testing Part 1.

Branch service rules:
- create/update/delete are transactional and write audit logs (`BRANCH_CREATED/UPDATED/DELETED`).
- unique code per business.
- list/get include current active manager (from active MANAGER assignment + active membership).
- soft delete: blocks with 409 if any inventory has `quantityOnHand > 0` or `quantityReserved > 0`, or any unfinished order exists (not in COMPLETED/REJECTED/CANCELLED/EXPIRED/DELIVERY_FAILED); sets `deletedAt`; suffixes code (`<code>-deleted-<id8>[-n]`); ends active branch assignments.

### Customers / own profile (`/api/v1/me`, auth required)
- `GET /profile`
- `PATCH /profile`
- `GET /addresses`
- `POST /addresses`
- `GET /addresses/:addressId`
- `PATCH /addresses/:addressId`
- `DELETE /addresses/:addressId`
- `POST /addresses/:addressId/set-default`

All customer data is ownership-scoped to signed-in user's customer profile (auto-upserted against store business).

### Customer own orders (`/api/v1/me/orders`, auth required)
- `GET /` — list own orders with return/cancel flags.
- `POST /:orderId/cancel` — cancel own pending order (transactional stock reservation release + audit + notification).

### Returns (`/api/v1/returns`, auth required)
- `POST /` — create return request (customer-owned, completed-order/return-window/quantity checks).
- `GET /` — list returns visible to actor (staff by membership scope; customer by own profile).
- `GET /:returnId`
- `POST /:returnId/inspect`
- `POST /:returnId/approve`
- `POST /:returnId/reject`
- `POST /:returnId/complete`

### Refunds (`/api/v1/refunds`, auth required)
- `POST /` — create refund request.
- `GET /`
- `GET /:refundId`
- `POST /:refundId/approve`
- `POST /:refundId/reject`
- `POST /:refundId/process`

### Notifications (`/api/v1/notifications`, auth required)
- `GET /?page=` — list (paged, 20).
- `GET /unread-count`
- `POST /read-all`
- `PATCH /:notificationId/read`
- `DELETE /:notificationId`

### Payments (`/api/v1`, auth required)
- `GET /payments/:paymentId`
- `GET /orders/:orderId/payments`
- `POST /payments/:paymentId/record-cash`
- `POST /payments/:paymentId/verify-offline`
- `POST /payments/:paymentId/reconcile` (admin path per service rules)

### AI assistant (`/api/v1/ai`)
- `POST /customer-assistant` — public-ish endpoint (rate-limited). Uses auth token if present; rejects invalid/expired token context appropriately (does not silently downgrade signed-in user). Guests get catalog/policy answers; no order history.
- `GET /conversations` (auth)
- `GET /conversations/:conversationId` (auth, ownership-checked)
- `POST /conversations/:conversationId/messages` (auth, rate-limited)
- `DELETE /conversations/:conversationId` (auth)

---

## 9) Implemented modules NOT mounted in app.ts

These modules have route/controller/service/validation code but are not registered in `src/app.ts` currently:

- `modules/products/product.route.ts` (`ProductRoutes`) — product/variant/image CRUD endpoints exist.
- `modules/inventory/inventory.route.ts` (`InventoryRoutes`) — inventory balances, ledger, availability, stock-adjustment request/approve/reject endpoints exist.
- `modules/orders/order.route.ts` (`OrderRoutes`) — POS product/barcode/cart validation/summary/order create/receipt and order management/status endpoints exist.
- `modules/staff/*` — placeholder only (`export {}`).
- `modules/users/*` — empty.

Because they are not mounted, their APIs are unreachable through the app right now even though business logic exists.

---

## 10) Cross-module connections / key flows

### A. Public storefront read
- Public category endpoints -> `storeBusiness()` (active business) -> `CategoryService.list/get`.
- Assistant uses `storeBusiness()` + cached catalog + live inventory balances + own orders (if authenticated).

### B. Authenticated business management
- Client logs in -> receives cookies.
- Protected business routes use `requireAuth` + `requireBusinessRole`.
- Services use transactions + `auditLog` for writes.

### C. Inventory/POS/Orders (code exists; mostly not mounted)
- POS order creation (`OrderService.createPosOrder`): validates actor branch access, resolves cart items (active/published/available at branch), idempotency check, transaction with row locks on inventory balances, stock sufficiency check, creates COMPLETED POS order + CASH PAID payment + status history + stock reservations (CONSUMED) + inventory decrements + ledger entries + audit.
- Inventory adjustments: staff/member creates request; manager/admin approves/rejects; approval locks request row, applies stock delta safely, writes ledger + audit.
- `return.stock.ts` delegates to `InventoryService.releaseReservation/restockReturn`.

### D. Returns/refunds/customer order cancel
- Customer order cancel and return creation are ownership-checked against customer profile.
- Return creation uses serializable transaction and checks return window + remaining returnable quantity.
- Cancel releases reservations per item and notifies branch users.
- Returns/refunds notify relevant users after commit.

### E. Notifications / realtime
- Services call `NotificationService.notify()` after commit.
- NotificationService saves row then emits Socket.IO event to `user:<userId>`.
- Socket auth uses `loadAuth` on access token passed in socket handshake auth.

---

## 11) Known gaps / inconsistencies observed

1. **Branch route mounting bug (Part 1):** `app.ts` mounts `BranchRoutes` at `/api/v1/businesses/:businessId` but branch router defines `/` and `/:branchId`. Intended mount is `/api/v1/businesses/:businessId/branches` (like categories). As-is, intended branch endpoints are not reachable at documented paths.
2. **Forgot/reset password docs drift:** README mentions forgot/reset password, but no auth routes/controllers/services/validation exist in code.
3. **Unmounted implemented modules:** Product, Inventory, Order routes exist but are not mounted in `app.ts`; staff/users modules are empty.
4. **README env naming drift:** README mentions `SMTP_FROM` in places; config supports `MAIL_FROM` (canonical) with `SMTP_FROM` fallback.
5. **Mixed authorization style:** some flows use `requireBusinessRole` middleware, some use `requireBranchAccess`, some use service-level `requireMember()`/custom DB checks. Be careful to pick the right one for branch-sensitive operations.
6. **`requireBusinessRole` does not enforce branch assignment/suspension** (only active business membership + role).
7. **Lint baseline issue:** `npm run lint` fails on pre-existing `tests/unit/auth.service.test.ts` (`noNonNullAssertedOptionalChain`) unrelated to Part 1 changes.

---

## 12) Current branch / Part 1 status

- On `hasib/branches` (commit `ad8025d`).
- Part 1 implemented in code: `modules/branches` (validation/interface/service/controller/route) + public category read route + app wiring.
- Part 2 (manager assignment in `modules/staff`) and Part 3 (staff management) not implemented yet.
- No Prisma schema changes made.

For testing Part 1, use an ADMIN/manager user session cookie; branch endpoints are intended to be business-scoped and audited. Fix/check the mount-path bug above before testing.

---

## 13) Practical "how to run" (from README)

From repo root: `docker compose up -d` (Postgres/Redis/Mailpit).  
From `backend/`: set `.env`, `npm install`, `npx prisma migrate dev --name init`, `npm run db:generate`, `npm run dev`.  
Mailpit UI: `http://localhost:8025` (SMTP localhost:1025).

Production requires real SMTP settings; startup/config will fail closed for missing/unsafe config.
