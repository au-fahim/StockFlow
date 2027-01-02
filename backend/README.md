# StockFlow backend

The REST API and live updates for StockFlow. It uses Node.js 24, Express 5, TypeScript, PostgreSQL 17 with Prisma 7, and Redis 8. Node runs on your computer. Docker Compose runs PostgreSQL, Redis and Mailpit, a test mailbox.

## Start it

You need Node.js 24 and Docker Desktop.

```bash
# In the project folder
docker compose up -d

# In backend/
cp .env.example .env
npm ci
npm run setup
npm run db:seed:demo
npm run db:seed:storefront-demo
npm run dev
```

The API runs at http://localhost:5000. `GET /health` answers `{"status":"ok"}`, and `GET /ready` also checks the database.

- `db:seed:demo` works only on an empty database, so run it before the first start. It adds an Admin (`owner@demo.com`), a Manager (`staff@demo.com`), a customer (`customer@demo.com`), one branch and two products. Their password is `Demo@12345`, or your `SEED_PASSWORD`.
- `db:seed:storefront-demo` adds eight products with pictures. You can run it again safely.
- **To start with your own store**, skip both. Set `BUSINESS_NAME`, `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`. The first start creates the business and its first Admin. Later starts ignore these values.

### A second settings file

Use `.local.env` when `.env` is already taken by another environment. Copy `.local.env.example`, fill it in, and use the commands that end in `:local`: `setup:local`, `bootstrap:local`, `db:seed:storefront-demo:local` and `dev:local`.

## Commands

| Command | Use |
| --- | --- |
| `npm run dev` | Start the server and restart it after each change |
| `npm run build`, `npm run typecheck` | Compile, or only check the types |
| `npm run lint` | Check the code style with Biome. Some older files still report problems |
| `npm test` | Run the unit tests |
| `npm run setup` | Apply the migrations and generate the Prisma client |
| `npm run db:deploy` | Apply the migrations only |
| `npm run bootstrap` | Create the first business and Admin without starting the server |
| `npm run db:studio` | Look at the data in Prisma Studio |

To serve the API without the watcher, run `npx tsx src/server.ts`. Render starts it this way too.

## Settings

`.env.example` lists every name with a safe example. The server stops at startup when a required value is missing or unsafe.

| Name | Needed | Use |
| --- | --- | --- |
| `DATABASE_URL`, `REDIS_URL` | Yes | PostgreSQL and Redis |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Yes | Sign the login tokens, 16 characters or more |
| `FRONTEND_URL` | Yes | Website address without a slash at the end. Requests from other websites are refused |
| `PORT`, `ENVIRONMENT` | No | Port, and `development` or `production` |
| `SMTP_*`, `MAIL_FROM` | In production | Email. See [below](#email-configuration-and-otp-testing) |
| `STORE_BUSINESS_SLUG` | No | Business shown in the shop. Empty means the first active one |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | No | Google sign-in for customers |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | No | Stripe. Only test keys work outside production |
| `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_LIVE` | No | SSLCOMMERZ. `false` uses the sandbox |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | No | Picture upload |
| `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` | No | Any OpenAI-compatible provider |

Without Google or payment keys, the website hides those options. Without an AI provider, the assistant gives simple built-in answers and AI product drafts are off.

## Structure

```text
src/
  server.ts        Starts the server, live updates and the closing of unpaid orders
  app.ts           Middleware and routes
  app/
    config/        Reads and checks the settings
    lib/           Prisma, Redis, cache and Socket.IO
    middlewares/   Sessions, roles, branch access, rate limits and errors
    modules/       One folder per feature: route, controller, service, validation
    utils/         Shared helpers such as stock, paging, audit log and email
prisma/schema/     Database models, split by feature
prisma/migrations/ Database changes
scripts/           First setup and demo data
test/              Unit tests (Vitest)
tests/             Integration tests (Node test runner)
```

| Module | What it does | Address under `/api/v1` |
| --- | --- | --- |
| `auth` | Register, sign in, Google, password reset, sessions | `/auth` |
| `business` | Business settings, Admins and members | `/businesses/:businessId` |
| `branches` | Branches, assignments and suspensions | `/businesses/:businessId/branches` |
| `categories`, `products` | Catalog | `/businesses/:businessId/categories`, `/products/:businessId` |
| `inventory`, `stock-transfers` | Stock, ledger, adjustments and transfers | `/businesses/:businessId/...` |
| `procurement` | Suppliers, purchase orders and goods receipts | `/businesses/:businessId/...` |
| `orders` | Point of sale and order handling | `/businesses/:businessId/orders`, `.../pos` |
| `operations` | Reports and audit log | `/businesses/:businessId/reports`, `.../audit-logs` |
| `delivery-policies` | Delivery fees per area | `/businesses/:businessId/delivery-policies` |
| `storefront`, `reviews` | Public shop, store branding and product reviews | `/storefront`, `/me/reviews` |
| `commerce` | Cart, wishlist and checkout | `/cart`, `/wishlist`, `/checkout` |
| `payments` | Cash, Stripe, SSLCOMMERZ and saved cards | `/payments`, `/me/orders/:orderId/pay`, `/me/cards` |
| `returns` | Customer orders, returns and refunds | `/me/orders`, `/returns`, `/refunds` |
| `customers` | Profile and addresses | `/me` |
| `notifications` | Notifications | `/notifications` |
| `assistant`, `ai-product-onboarding` | Shopping assistant and AI product drafts | `/ai`, `/product-drafts` |

[docs/api-documentation.md](../docs/api-documentation.md) describes every endpoint.

## Rules every module follows

**Access**

- `requireAuth` checks the access cookie and its session. `requireBusinessRole` checks the role. `requireBranchAccess` also checks the branch assignment and suspensions.
- Admins work at every branch of their business. Managers and Staff work only at branches with an active assignment.
- A branch can have several Managers and Staff, or none. A person can work at several branches.
- A business always keeps at least one active Admin, and an Admin cannot change their own Admin membership.

**Data**

- StockFlow serves one business. It is created on first start or by a seed, not through the API.
- Use the helpers in `utils/stock.ts` or the inventory service to change stock. They lock the row, refuse a negative result and write the ledger entry in the same transaction.
- Write the audit log in the same transaction as the change.
- Send notifications and live updates after the transaction is saved.

**Requests and answers**

- Check every input with Zod. Invalid input gets `400` with a clear message.
- Answer with `send()`. Throw `AppError` for expected problems.
- Checkout needs an `Idempotency-Key` header, and a POS sale needs an `idempotencyKey` in its body. A repeated request returns the first order.

**Lists**

Use `readPaging`, `pageOf` and `pageMeta` from `utils/paging.ts` for a new list. The caller sends `page` and `limit` (at most 100) and receives `meta: { page, limit, dataCount, totalPages }`.

## Online payment

1. Checkout creates the order, and the backend opens a payment page at Stripe or SSLCOMMERZ.
2. Each attempt holds the stock for 35 minutes. The customer can start another attempt for 60 minutes after ordering.
3. The payment service reports the result. The backend checks it with the service before it marks the order as paid. A redirect in the browser never counts as payment.
4. Unpaid orders are closed automatically, and their stock becomes available again.

| Service | Address to enter at the service |
| --- | --- |
| Stripe webhook, events `checkout.session.*` | `<FRONTEND_URL>/api/v1/payments/stripe/webhook` |
| SSLCOMMERZ IPN | `<FRONTEND_URL>/api/v1/payments/sslcommerz/ipn` |
| Google sign-in redirect | `<FRONTEND_URL>/api/v1/auth/google/callback` |

On your own computer these services cannot reach you. The backend asks for the payment result when the customer returns to the order page.

Refunds for online payments go back through the same service after an Admin approves them. Refunds for cash are recorded, and the branch returns the money.

## Accounts and sessions

- Passwords are stored as bcrypt hashes. Registration and password reset use a six-digit emailed code that works for five minutes and five attempts. Both need Redis.
- Access tokens last 15 minutes. A session ends after seven days, and `POST /auth/refresh` renews the access token until then. Reusing an old refresh token ends the session.
- The database stores only a hash of each refresh token. Changing or resetting a password signs out the other devices.
- `POST /auth/forgot-password` gives the same answer for known and unknown addresses.
- Google sign-in is for customers only. Admins, Managers and Staff use a password.
- Login, registration, password reset, shop reading, payments, reviews and the assistant have rate limits.

## Database changes

```bash
npx prisma migrate dev --name describe_change
```

Read the generated SQL before you commit it, and never edit a migration that is already applied. Teammates run `npm run setup` after pulling it.

- Models use PascalCase, fields use camelCase, and tables and columns use snake_case through `@map` and `@@map`.
- Keys are UUIDs, and money is `Decimal(12,2)`.
- The generated Prisma client is not in Git. `npm ci` and `npm run setup` create it.

## Tests

`npm test` runs the unit tests. They need no database.

The five integration tests start the real API. They need PostgreSQL and Redis, and **a separate database**, because they add and delete records:

```bash
# In the project folder, once
docker compose exec postgres createdb -U stockflow stockflow_test

# In backend/, with DATABASE_URL set to postgresql://stockflow:stockflow@localhost:5433/stockflow_test
npm run db:deploy
npm run test:business
npm run test:categories
npm run test:procurement
npm run test:orders-pos
npm run test:staff-scope
```

GitHub Actions runs all of them on every pull request.

## Problems and fixes

| Problem | What to check |
| --- | --- |
| Docker services do not start | `docker compose ps` and `docker compose logs`. Ports 5433, 6379, 1025 and 8025 must be free |
| The database cannot be reached | `DATABASE_URL` uses `localhost:5433` on your computer |
| The Prisma client is missing | Run `npm run db:generate` |
| The port is in use | Set another `PORT`, and the same port in the website's `API_URL` |
| A browser request gets `Origin not allowed` | `FRONTEND_URL` must match the website address exactly |

## Email Configuration and OTP Testing

### What Mailpit is

[Mailpit](https://mailpit.axllent.org/) is a local SMTP server with a web inbox. It captures outgoing emails instead of delivering them, so every developer can test registration and password-reset OTPs without personal email credentials, API keys, or a real SMTP provider. It is development-only: `docker-compose.yml` binds it to `127.0.0.1:1025` (SMTP) and `127.0.0.1:8025` (web UI), and it is never started in production.

### Start local infrastructure

From the repository root:

```powershell
docker compose up -d
```

This starts PostgreSQL, Redis, and Mailpit. Run `docker compose ps` to confirm that all three are running. To start only Mailpit later: `docker compose up -d mailpit`.

### Environment variables

These go in the settings file you use, `.env` or `.local.env`. Both stay out of Git.

| Variable | Purpose | Local value |
|---|---|---|
| `SMTP_HOST` | SMTP server hostname | `localhost` (host) or `mailpit` (inside Compose) |
| `SMTP_PORT` | SMTP port (1–65535) | `1025` |
| `SMTP_SECURE` | Implicit TLS (`true`/`false`) | `false` |
| `SMTP_REQUIRE_TLS` | Require STARTTLS (`true`/`false`) | `false` |
| `SMTP_USER` | SMTP username (optional) | empty |
| `SMTP_PASS` | SMTP password / provider credential (optional) | empty |
| `MAIL_FROM` | Sender identity (`Name <address>` or bare address) | `StockFlow <no-reply@stockflow.local>` |

`SMTP_USER` and `SMTP_PASS` must either both be set or both be empty. `SMTP_SECURE` defaults to `true` on port `465` and `false` otherwise. `SMTP_SECURE=true` and `SMTP_REQUIRE_TLS=true` cannot be combined. `SMTP_FROM` is still accepted as a fallback alias for `MAIL_FROM`.

**Backend running directly on the host** (the default setup in the README):

```env
SMTP_HOST=localhost
SMTP_PORT=1025
SMTP_SECURE=false
SMTP_REQUIRE_TLS=false
SMTP_USER=
SMTP_PASS=
MAIL_FROM=StockFlow <no-reply@stockflow.local>
```

**Backend running inside Docker Compose** (`localhost` inside a container points at the container itself, so use the service name):

```env
SMTP_HOST=mailpit
SMTP_PORT=1025
```

Redis and PostgreSQL use the same rule: `localhost:5433` and `localhost:6379` from the host, or `postgres:5432` and `redis:6379` from inside the Compose network.

### View captured OTP emails and test registration

1. From `backend/`, start the server: `npm run dev` (listening on `http://localhost:5000` by default).
2. Register with any email address, for example:

   ```powershell
   curl -X POST http://localhost:5000/api/v1/auth/register `
     -H "Content-Type: application/json" `
     -d '{"name":"Test User","email":"dev@example.test","password":"Test-Password-123!","phone":"01700000000"}'
   ```

   The response is `202 Accepted`. No PostgreSQL user is created yet; pending registration data lives in Redis for five minutes.
3. Open `http://localhost:8025` and read the captured "Verify your StockFlow account" email (or fetch `http://localhost:8025/api/v1/messages?query=dev@example.test`).
4. Verify the six-digit code within five minutes:

   ```powershell
   curl -i -c cookies.txt -X POST http://localhost:5000/api/v1/auth/register/verify `
     -H "Content-Type: application/json" `
     -d '{"email":"dev@example.test","otp":"123456"}'
   ```

   Success returns `200 OK` with `accessToken` (15 minutes) and `refreshToken` (fixed seven days) cookies, identical to login. `POST /api/v1/auth/register/resend` issues a new code after a 60-second cooldown; it resets failed attempts and invalidates the previous code. The endpoint is rate limited to three requests per 15 minutes per IP, and the frontend can count resends for UX. Five incorrect codes lock the pending registration.
5. Log in normally without any OTP: `POST /api/v1/auth/login` with `{"email":"dev@example.test","password":"Test-Password-123!"}`.
6. To test password reset for that account, request a code (also returns `202 Accepted` for unknown addresses):

   ```powershell
   curl -X POST http://localhost:5000/api/v1/auth/forgot-password `
     -H "Content-Type: application/json" `
     -d '{"email":"dev@example.test"}'
   ```

   Open `http://localhost:8025` for the "Reset your StockFlow password" email, then submit the six-digit code with the new password:

   ```powershell
   curl -X POST http://localhost:5000/api/v1/auth/reset-password `
     -H "Content-Type: application/json" `
     -d '{"email":"dev@example.test","otp":"123456","newPassword":"New-Password-456!"}'
   ```

   All existing sessions for that user are revoked, so sign in again at `/api/v1/auth/login` with the new password. Requesting another code within 60 seconds returns `202` without sending an email (to avoid revealing whether the account exists); five wrong codes lock the pending reset.

### Switch to a real SMTP provider in staging/production

The application uses the same Nodemailer transport in every environment; only environment variables change. Store credentials in deployment secrets, never in Git or Docker images, and verify your sending domain with the provider (SPF, DKIM, and DMARC DNS records may be required).

Port 587 (STARTTLS):

```env
NODE_ENV=production
ENVIRONMENT=production
SMTP_HOST=<provider-smtp-host>
SMTP_PORT=587
SMTP_SECURE=false
SMTP_REQUIRE_TLS=true
SMTP_USER=<provider-username>
SMTP_PASS=<provider-password-or-api-key>
MAIL_FROM=StockFlow <no-reply@yourdomain.com>
```

Port 465 (implicit TLS):

```env
SMTP_PORT=465
SMTP_SECURE=true
SMTP_REQUIRE_TLS=false
```

Production fails closed at startup if `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, or `MAIL_FROM` is missing, or if the settings point at local Mailpit (`localhost`, `127.0.0.1`, `::1`, `mailpit`, or port `1025`). It never falls back to Mailpit.

### Verify SMTP connectivity

Before relying on a provider, run the Nodemailer `verify()` check from `backend/` with the environment configured:

```powershell
npx tsx -e "import { verifySmtpConnection } from './src/app/utils/mailer.ts'; (async () => { await verifySmtpConnection(); console.log('SMTP OK'); })();"
```

A successful check confirms DNS, port, TLS, and authentication. Registration emails are still checked in Mailpit locally; automated tests mock Nodemailer and require no SMTP credentials.

### Common issues

- **Email never arrives in Mailpit:** run `docker compose ps` and `docker compose logs mailpit`. Confirm host ports `1025` and `8025` are free and `SMTP_HOST=localhost`, `SMTP_PORT=1025` for a host-run backend.
- **Backend in Docker cannot reach Mailpit:** use `SMTP_HOST=mailpit`, not `localhost`; both containers must be on the same Compose network. If Compose is started from another directory, ensure the services are on a shared network.
- **Connection refused or auth errors with a real provider:** check `SMTP_SECURE`/`SMTP_REQUIRE_TLS` against the provider's port (`465` = implicit TLS, `587` = STARTTLS), ensure `SMTP_USER` and `SMTP_PASS` are both set for authenticated servers and both empty for unauthenticated ones, and check firewall/egress rules.
- **"Verification code is invalid or expired":** pending registrations expire after five minutes; register again. Codes also become invalid after a resend.
- **"Please wait before requesting another code" / "Too many requests":** wait the 60-second resend cooldown (the resend route allows three requests per 15 minutes per IP), or register again after the pending registration expires.
- **Production refuses to start:** production requires explicit, non-local SMTP settings; add `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_REQUIRE_TLS`, `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM` as deployment secrets.
