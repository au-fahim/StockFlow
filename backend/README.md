# StockFlow backend

The backend uses Node.js 24, TypeScript, Express 5, PostgreSQL 17, Redis 8, and Prisma ORM 7. The Node app runs directly on the host; Docker Compose provides PostgreSQL, Redis, and Mailpit (local SMTP inbox).

## Setup

1. Install Node.js 24 and Docker Desktop. From this directory, enable Node 24 with `nvm use` if you use nvm-windows.
2. Copy `.local.env.example` to `.local.env` for local development. This file uses the Compose PostgreSQL URL and stays out of Git. Keep `.env` separate for other environments.
3. From the repository root, start the data services:

   ```powershell
   docker compose up -d
   ```

4. From `backend/`, install dependencies and create/apply the development migration:

   ```powershell
   npm install
   Copy-Item .local.env.example .local.env
   # Update ADMIN_PASSWORD in .local.env before bootstrapping.
   npm run setup:local
   ```

5. Check and start the server:

   ```powershell
   npm run typecheck
   npm run lint
   npm run build
   npm run dev:local
   ```

   `GET /` returns `server is running`. Run `npm start` to serve the compiled build.
   Use `npm run format` and `npm run lint` for Biome checks. Run `npm audit` from `backend/`,
   where `package-lock.json` is located.

6. On first start, `server.ts` calls `ensureBusiness()` before listening: it creates the single
   business, its first administrator (bcrypt-hashed password), an `ACTIVE` `ADMIN` membership, and
   an audit log in one transaction, guarded by a PostgreSQL advisory lock. If a business already
   exists, it does nothing and the admin environment values can be removed. To run it by hand:
   set `BUSINESS_NAME`, `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` (minimum 8 characters)
   in `.local.env`, then run `npm run bootstrap:local`. To add the demo storefront products, run
   `npm run db:seed:storefront-demo:local`.

For Vercel, set `backend/` as the project root directory and provide the backend environment variables in the Vercel project. `src/app.ts` exports the Express app in the entrypoint format Vercel currently detects; `src/server.ts` is the local listener.

## Troubleshooting

- **Docker services are not healthy:** check `docker compose ps` and `docker compose logs postgres redis`. Ensure host ports 5433 and 6379 are available.
- **Database connection fails:** make sure Compose is healthy, `backend/.local.env` exists, and its `DATABASE_URL` uses `localhost:5433`.
- **Prisma cannot find its schema:** use the npm scripts from `backend/`; `prisma.config.ts` points Prisma 7 to `prisma/schema/` and `prisma/migrations/`.
- **Generated Prisma Client is missing:** run `npm run db:generate`. The generated client is intentionally ignored by Git.
- **Port is already in use:** set another valid `PORT` in `backend/.local.env`.

## Migrations

After editing a Prisma model, create and apply a local migration from `backend/`:

```powershell
npx prisma migrate dev --name describe_change
```

Review the generated SQL and add database-only checks or partial indexes by hand when needed. Commit the migration directory and `migration_lock.toml`; do not edit an already-applied migration. Deploy existing migrations with `npm run db:deploy` (also used by `npm run setup`).

## Naming rules

- Use camelCase for Prisma model fields and snake_case for PostgreSQL table/column names via `@map` and `@@map`.
- Use UUID primary keys, `Decimal(12,2)` for money, and explicit foreign-key indexes.
- Name Prisma models in PascalCase, enum values in SCREAMING_SNAKE_CASE, and migration directories with short snake_case descriptions.

## Business rules

- StockFlow is a single-business app: the business and its first administrator are created on first start by `ensureBusiness()` (or `npm run bootstrap`), not by a public API. An active administrator can promote another existing user to administrator.
- Only active members can read a business, and only active administrators can update it or add administrators.
- Every business write must record an audit log in the same transaction.
- Any future API that removes or demotes a member must preserve at least one active administrator for the business.
- Enforce at most one active manager per branch; allow many staff members per branch.
- Keep a guest cart in browser `localStorage`.

## Authentication

- Private APIs use the access-token cookie and validate its backing, unrevoked session. Customer profile/address operations are scoped to the authenticated user; business operations also require an active membership and the appropriate role.
- `POST /api/v1/auth/register` only starts registration. `POST /api/v1/auth/register/verify` verifies the email code, creates the user/customer/session in one database transaction, and sets the normal login cookies. `POST /api/v1/auth/register/resend` sends a replacement code when registration is pending.
- Pending registrations use a single Redis hash at `pending-registration:<normalized-email>` with a five-minute TTL. It contains the bcrypt password hash and a domain-separated OTP HMAC derived from `JWT_REFRESH_SECRET`, never the plaintext password or OTP. Verification uses atomic Redis `DEL` for one-time consumption; five incorrect attempts are allowed and resends have a 60-second cooldown. The frontend tracks resend count for UX, while `/auth/register/resend` is rate limited to three requests per 15 minutes per IP.
- `POST /api/v1/auth/forgot-password` accepts an email and returns `202 Accepted` with a generic response whether or not an active account exists, so it does not disclose registered addresses. For existing active accounts it stores `pending-password-reset:<normalized-email>` in Redis (five-minute TTL, domain-separated OTP HMAC, five attempts, 60-second cooldown) and emails a six-digit code. `POST /api/v1/auth/reset-password` takes `email`, `otp`, and `newPassword`, atomically consumes the code, hashes the new password with bcrypt, and revokes all active sessions for that user; the user then signs in again. Both endpoints reuse the same password-update transaction as `/auth/change-password`.
- SMTP delivery uses Nodemailer and the `SMTP_*` / `MAIL_FROM` environment settings below. Registration fails closed when Redis is unavailable; pending state is removed if email delivery fails.
- Access tokens last 15 minutes. Refresh sessions expire seven days after creation and are not extended by rotation. Redis records the immediately previous refresh-token hash for a 30-second concurrency grace period: a stale token in that window receives `409` without revoking the session; reuse after the window revokes it. Clients should retry with the latest refresh cookie.
- Public endpoints are limited to registration initiation/verification/resend, login, refresh/logout (validated by the refresh cookie), health/readiness checks, and the guest storefront assistant. The guest assistant exposes only public catalog/policy data; private conversation history and order information require authentication and are user-scoped.
- The `membership` field in `/auth/me` is retained for compatibility only when the user has exactly one active membership; `memberships` is authoritative for multi-business users. Authorization never selects the first membership.

The branch, product, inventory, order, staff, and user route modules are currently empty and are not mounted. Protect any future endpoints with the session middleware and explicit business/branch authorization before mounting them.

## Email Configuration and OTP Testing

### What Mailpit is

[Mailpit](https://mailpit.axllent.org/) is a local SMTP server with a web inbox. It captures outgoing emails instead of delivering them, so every developer can test registration and password-reset OTPs without personal email credentials, API keys, or a real SMTP provider. It is development-only: `docker-compose.yml` binds it to `127.0.0.1:1025` (SMTP) and `127.0.0.1:8025` (web UI), and it is never started in production.

### Start local infrastructure

From the repository root:

```powershell
docker compose up -d
```

This starts PostgreSQL, Redis, and Mailpit. Run `docker compose ps` to confirm `stockflow-mailpit-1` is healthy. To start only Mailpit later: `docker compose up -d mailpit`.

### Environment variables

Copy `.env.example` to `.env` in `backend/` and keep it local (it is Git-ignored). Email settings:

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
