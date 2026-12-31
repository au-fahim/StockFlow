# Deployment runbook (Render)

Local Docker Compose intentionally runs PostgreSQL, Redis, and development-only Mailpit. The API and Next.js frontend run on the host during development; this repository does not define application Docker images. The Render blueprint deploys the API and web app as managed Node services.

1. Merge into `development`.
2. Render > New > Blueprint > choose the repository (`render.yaml`).
3. Fill the empty values:
   - `FRONTEND_URL`: the web service URL, no trailing slash
   - `API_URL`: the API service URL, no trailing slash (read at build time). Live updates use it too, through the web service's `/socket.io` address
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_REQUIRE_TLS`, `MAIL_FROM`: your verified real SMTP provider (production fails closed without them; Mailpit/localhost is rejected). Leave `SMTP_USER`/`SMTP_PASS` empty only if the provider allows unauthenticated relay. See `backend/README.md` → "Email Configuration and OTP Testing".
   - `AI_*`: optional
   - `BUSINESS_NAME`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`: used only on first start (or `npm run bootstrap`) to create the single business and its first administrator; remove them afterwards
4. If Render gives different URLs, correct them and redeploy both.
5. Bootstrap the single business and first admin once (from your machine, or let the first server start do it):
   `cd backend && DATABASE_URL=<external database URL> BUSINESS_NAME=<name> ADMIN_NAME=<admin name> ADMIN_EMAIL=<admin email> ADMIN_PASSWORD=<password> npm run bootstrap`
6. Demo data (local/demo only, once):
   `cd backend && DATABASE_URL=<external database URL> SEED_PASSWORD=<your password> npm run db:seed:demo`
7. Check `<api>/health` and `<api>/ready`, then sign in on the web URL.

Notes: secrets stay in Render, never in git. Free services sleep when idle; check the current free database limits.
Payment webhooks are not configured (payment module not built yet).
