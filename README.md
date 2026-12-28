# StockFlow

StockFlow is a demo commerce platform for customers and store teams. Customers can browse products, manage a cart, and place pickup or cash-on-delivery orders. Admins, managers, and staff use the operations portal for branch work, inventory, catalog, POS, orders, and reporting.

## Live demo

- **Storefront:** [stockflow-web-xnmw.onrender.com](https://stockflow-web-xnmw.onrender.com/)
- **Backend API:** [stockflow-api-sw5r.onrender.com](https://stockflow-api-sw5r.onrender.com/)

The deployed API and frontend use separate services. PostgreSQL and Redis are backend services; the frontend never connects directly to the database.

## Roles and main workflows

| User | Sign-in | What they can do |
| --- | --- | --- |
| Customer | [`/login`](https://stockflow-web-xnmw.onrender.com/login) | Browse available products, add items to a bag, save delivery addresses, place orders, and review account orders. |
| Admin | [`/portal/login`](https://stockflow-web-xnmw.onrender.com/portal/login) | Manage branches and team access, catalog and product images, store branding and homepage content, inventory, POS, orders, and reports. |
| Manager | [`/portal/login`](https://stockflow-web-xnmw.onrender.com/portal/login) | Work within assigned branches and use permitted operations. Storefront editing is available when an Admin grants that permission. |
| Staff | [`/portal/login`](https://stockflow-web-xnmw.onrender.com/portal/login) | Complete assigned branch operations such as POS and order tasks. |

### Customer order flow

1. Browse products currently published and available at a store branch.
2. Add products to the bag and sign in or create a customer account.
3. Choose store pickup or delivery. Delivery uses a saved account address.
4. Submit the order. Current payment options are pay at pickup and cash on delivery; online card payments are not configured.

### Store setup flow

1. Admin creates a branch and assigns managers and staff.
2. Admin creates categories, products, variants, and inventory. Product images can be uploaded to Cloudinary from the catalog.
3. Publish products and make them available at a branch with available inventory.
4. Configure the shop identity, favicon, banners, promotions, and curated homepage product groups under **Portal → Online storefront**.
5. Grant storefront editing access to selected active managers when needed.

## Tech stack

- **Frontend:** Next.js, React, TypeScript, Tailwind CSS
- **Backend:** Node.js, Express, TypeScript
- **Data:** PostgreSQL, Prisma ORM, Redis
- **Product and storefront images:** Cloudinary
- **Local infrastructure:** Docker Compose (PostgreSQL, Redis, and Mailpit)

## Run locally

### Requirements

- Node.js 24 and npm
- Docker Desktop with Docker Compose

### 1. Start local services

From the project root:

```bash
docker compose up -d
```

This starts PostgreSQL on port `5433`, Redis on `6379`, and Mailpit on `8025` (SMTP on `1025`).

### 2. Configure and start the backend

```powershell
cd backend
Copy-Item .local.env.example .local.env
npm ci
npm run setup:local
npm run bootstrap:local
# Optional: add the presentation-only storefront catalog
npm run db:seed:storefront-demo:local
npm run dev:local
```

Edit `backend/.local.env` before bootstrap to set the local Admin name, email, and password. This file points to Docker PostgreSQL on `localhost:5433` and is ignored by Git, keeping local development separate from production `.env` settings. To enable local Cloudinary uploads, add the Cloudinary cloud name, API key, and API secret to this local file. The API runs at `http://localhost:5000` by default.

### 3. Start the frontend

In another terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The frontend API proxy defaults to `http://localhost:5000`; set `API_URL` in `frontend/.env.local` if the backend uses a different address, then restart the frontend.

Open [http://localhost:8025](http://localhost:8025) to inspect local verification and password-reset emails in Mailpit.

## Environment and deployment

- `DATABASE_URL` points the backend to PostgreSQL. Use a managed production database URL in the backend host’s secret environment settings.
- `REDIS_URL` and authentication secrets must also be configured on the backend host.
- `FRONTEND_URL` must match the deployed frontend origin for browser/API configuration.
- `STORE_BUSINESS_SLUG` selects the business shown in the customer storefront; blank uses the first active business.
- Cloudinary settings are backend-only. Never expose `CLOUDINARY_API_SECRET` in frontend variables.
- Apply production schema migrations with `npm run db:deploy` from `backend` as part of deployment.

## Project folders

```text
backend/    Express API, Prisma schema/migrations, and business rules
frontend/   Customer storefront and role-based management portal
```

See [frontend/README.md](frontend/README.md) and [backend/README.md](backend/README.md) for folder-specific guidance.

## Team workflow

The shared integration target is `development`. Work on the agreed feature branch, commit each reviewable step, and open a pull request to `development`. Do not commit `.env` files, production credentials, database dumps, or generated Prisma client files.
