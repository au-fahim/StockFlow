# StockFlow backend

The backend uses Node.js 24, TypeScript, Express 5, PostgreSQL 17, Redis 8, and Prisma ORM 7. The Node app runs directly on the host; Docker Compose provides only PostgreSQL and Redis.

## Setup

1. Install Node.js 24 and Docker Desktop. From this directory, enable Node 24 with `nvm use` if you use nvm-windows.
2. Copy `.env.example` to `.env` and keep its values local. The example PostgreSQL URL matches the Compose port mapping.
3. From the repository root, start the data services:

   ```powershell
   docker compose up -d
   ```

4. From `backend/`, install dependencies and create/apply the development migration:

   ```powershell
   npm install
   npx prisma migrate dev --name init
   npm run db:generate
   ```

5. Check and start the server:

   ```powershell
   npm run typecheck
   npm run lint
   npm run build
   npm run dev
   ```

   `GET /` returns `server is running`. Run `npm start` to serve the compiled build.
   Use `npm run format` and `npm run lint` for Biome checks. Run `npm audit` from `backend/`,
   where `package-lock.json` is located.

For Vercel, set `backend/` as the project root directory and provide the backend environment variables in the Vercel project. `src/app.ts` exports the Express app in the entrypoint format Vercel currently detects; `src/server.ts` is the local listener.

## Troubleshooting

- **Docker services are not healthy:** check `docker compose ps` and `docker compose logs postgres redis`. Ensure host ports 5433 and 6379 are available.
- **Database connection fails:** make sure Compose is healthy, `.env` exists in `backend/`, and `DATABASE_URL` uses `localhost:5433`.
- **Prisma cannot find its schema:** use the npm scripts from `backend/`; `prisma.config.ts` points Prisma 7 to `prisma/schema/` and `prisma/migrations/`.
- **Generated Prisma Client is missing:** run `npm run db:generate`. The generated client is intentionally ignored by Git.
- **Port is already in use:** set another valid `PORT` in `backend/.env`.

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

- A business has no primary administrator; it may have multiple active administrators, and an active administrator can promote another existing user to administrator.
- Business creation must atomically create the creator as an active administrator. Only active members can read a business, and only active administrators can update it or add administrators.
- Every business write must record an audit log in the same transaction.
- Any future API that removes or demotes a member must preserve at least one active administrator for the business.
- Allow several managers and staff members per branch, and several branches per person.
- Keep a guest cart in browser `localStorage`.

## Access, stock and orders

- Users sign in with cookies. The `x-user-id` header still works on the business and category routes, only when `ENVIRONMENT=development`.
- Permission sets are in `src/app/config/permissions.ts`. Check access with `requireBranchPermission` or `requireBusinessPermission` from `src/app/lib/access.ts`.
- Only `InventoryService` changes stock, and only `OrderService.createOrder` creates orders. See [docs/commerce-modules.md](../docs/commerce-modules.md).
- `npm test` **empties** the database in `TEST_DATABASE_URL` (default `stockflow_test`).
