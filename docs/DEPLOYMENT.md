# Deployment runbook (Render)

1. Merge into `development`.
2. Render > New > Blueprint > choose the repository (`render.yaml`).
3. Fill the empty values:
   - `FRONTEND_URL`: the web service URL, no trailing slash
   - `API_URL` and `NEXT_PUBLIC_SOCKET_URL`: the API service URL (read at build time)
   - `AI_*`: optional
4. If Render gives different URLs, correct them and redeploy both.
5. Demo data (from your machine, once):
   `cd backend && DATABASE_URL=<external database URL> SEED_PASSWORD=<your password> npm run db:seed:demo`
6. Check `<api>/health` and `<api>/ready`, then sign in on the web URL.

Notes: secrets stay in Render, never in git. Free services sleep when idle; check the current free database limits.
Payment webhooks are not configured (payment module not built yet).
