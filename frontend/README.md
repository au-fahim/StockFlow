# StockFlow Frontend

StockFlow is a commerce storefront and business management portal for a demo/assignment project. Customers can browse the shop, while business users manage branch operations according to their account role.

## Get started

### Requirements

- Node.js and npm
- StockFlow backend running locally (the frontend API proxy defaults to `http://localhost:5000`)
- Docker Desktop if you use the repository's Docker Compose services

From this folder, install dependencies and start the frontend:

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). If the backend runs at another address, create `frontend/.env.local` with:

```env
API_URL=http://localhost:5000
```

Restart the frontend after changing the environment file. At the repository root, `docker compose up -d` starts the configured PostgreSQL, Redis, and Mailpit services; it does not start the frontend or backend.

## Explore the application

### Customer storefront

1. Open the home page, browse **Shop**, and open a product for details.
2. Add products to the cart and review the checkout screen.
3. Register, verify the email code, or sign in at `/login` to access customer account pages such as profile, addresses, orders, and wishlist.
4. Use the account and help pages to explore order and return information.

The storefront includes demo content. Checkout, order tracking, and returns use the backend. Online payment options appear at checkout only when the backend has payment keys. The contact form opens the visitor's email app, and newsletter sign-up is not available yet.

### Admin portal

1. Sign in at `/portal/login` with an account that has an **Admin** membership. Managers and Staff use this same portal login page; customer sign-in stays at `/login`.
2. Open **Portal** (`/portal`) and select a business. Admins can view business-wide information and choose a branch where a workflow requires one.
3. Use **Branches** to create or manage store branches.
4. Open a branch's **Assignments** to assign active Managers or Staff to that branch.
5. Use **Team** to create and manage Manager and Staff accounts, and **Catalog** to manage products.
6. Review operational areas such as inventory, orders, POS, transfers, procurement, returns, and reports where enabled by the backend.

### Manager portal

1. Sign in with an active **Manager** membership assigned to a branch.
2. Open **Portal** and select the assigned branch.
3. Review branch activity and use permitted operational pages for inventory, orders, POS, transfers, procurement, returns, and reports.

Managers do not create or manage branches, team accounts, or branch assignments. Those tasks belong to Admins.

### Staff portal

1. Sign in with an active **Staff** membership assigned to a branch.
2. Open **Portal** and select the assigned branch.
3. Use available day-to-day operational pages, including POS, orders, inventory, and other tasks enabled for the account.

Staff access is limited by backend permissions. Ask an Admin to assign the account to an active branch if no branch is available.

## Demo access and troubleshooting

- The customer and portal login pages include one-click demo sign-in buttons below the manual sign-in form. Configure `NEXT_PUBLIC_DEMO_CUSTOMER_EMAIL`, `NEXT_PUBLIC_DEMO_CUSTOMER_PASSWORD`, `NEXT_PUBLIC_DEMO_ADMIN_EMAIL`, and `NEXT_PUBLIC_DEMO_ADMIN_PASSWORD` in the frontend environment, then rebuild/redeploy the frontend.
- These `NEXT_PUBLIC_` values are visible in the browser. Use dedicated, disposable demo accounts only; never use a personal or production administrator password. The corresponding customer and Admin accounts must already exist in the backend database.
- Portal pages require the backend, a valid sign-in session, an active role membership, and (for Managers and Staff) a branch assignment.
- If pages show an API or connection error, confirm that the backend is running and that `API_URL` points to its reachable address.
- If sign-in redirects back to login, confirm the backend session/auth setup and account role.
- The frontend development command uses Webpack for compatibility with the current Windows setup.

## Useful commands

```bash
npm run dev    # Start local development
npm run lint   # Check frontend lint rules
npm run build  # Create a production build
npm run start  # Serve a completed production build
```

## Project map

- `src/app/(storefront)/` — customer-facing pages
- `src/app/(portal)/portal/` — authenticated business portal pages
- `src/components/` — shared storefront and portal UI
- `src/libs/api.ts` — frontend client for the backend API
- `src/providers/`, `src/hook/`, `src/utils/`, and `src/types/` — shared application code
- `public/` — images and static assets

Role permissions and business rules are enforced by the backend. The frontend only presents the workflows available to the signed-in account.
