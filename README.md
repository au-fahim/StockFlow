# StockFlow

StockFlow is an omnichannel commerce platform for businesses with more than one branch. Customers shop online, and branch teams run stock, in-store sales and orders from one management portal. Online orders and in-store sales use the same products, stock and order history.

**Team:** TechSquad · **Project code:** KZ7.0-03

## Live demo

| | Address |
| --- | --- |
| Shop | [stockflow-web-xnmw.onrender.com](https://stockflow-web-xnmw.onrender.com/) |
| Management portal | [stockflow-web-xnmw.onrender.com/portal/login](https://stockflow-web-xnmw.onrender.com/portal/login) |
| Backend API | [stockflow-api-sw5r.onrender.com](https://stockflow-api-sw5r.onrender.com/health) |

Both login pages have a **demo access** button, so no account is needed to look around. The services run on free hosting and sleep when nobody uses them, so the first page can take about a minute to open. This is a demo shop, so do not pay with a real card.

## What it does

### For customers

- Browse, search, filter and sort products, and see price and stock for each branch
- Register with an emailed code, sign in with email or Google, and reset a forgotten password
- Order for **pickup** from a chosen branch, or for **delivery** from a branch the system picks
- Pay at pickup, on delivery, or online with Stripe or SSLCOMMERZ
- Follow order status live, cancel an order that is not confirmed yet, and request a return
- Review products they bought, and keep a wishlist, addresses and saved cards
- Ask the AI shopping assistant about products, store policies and their own orders

### For the business

| Area | What the portal offers |
| --- | --- |
| Branches and team | Branches, Admin, Manager and Staff accounts, branch assignments, suspensions |
| Catalog | Products, variants, barcodes, images, categories, availability per branch |
| AI product drafts | Product details suggested from text or a picture, published only after an Admin approves |
| Inventory | Stock per branch, a permanent stock ledger, adjustments that need approval |
| Stock transfers | Request, approve, dispatch and receive stock between branches |
| Procurement | Suppliers, purchase orders, goods receipts |
| Point of sale | Barcode or name search, cash sales, receipts to print or download |
| Orders | Confirm, prepare, complete, reject or cancel, with the full history |
| Returns and refunds | Inspection, approval, and refunds through Stripe or SSLCOMMERZ |
| Online storefront | Store name, logo, home page banners and delivery fees |
| Reports and audit log | Sales, orders, payments, stock and products, and who did what |

Long lists are split into pages, new notifications appear live, and every page works on phones and in light or dark mode.

### Who can do what

| Role | Signs in at | Access |
| --- | --- | --- |
| Customer | `/login` | The shop and their own account |
| Admin | `/portal/login` | Everything in the business, at every branch |
| Manager | `/portal/login` | Operations, reports and approvals at their assigned branches. An Admin can also let them edit the storefront |
| Staff | `/portal/login` | Daily work such as sales, orders and stock at their assigned branches |

The backend checks these limits on every request. The website only hides what a person cannot use.

## How it is built

```mermaid
flowchart LR
  Browser["Browser<br/>shop and portal"] -->|pages| Web["Next.js website"]
  Web -->|"/api/v1 and /socket.io"| API["Express API<br/>and Socket.IO"]
  API --> DB[("PostgreSQL")]
  API --> Redis[("Redis")]
  API --> Pay["Stripe and SSLCOMMERZ"]
  API --> Other["Google sign-in, email,<br/>Cloudinary, AI provider"]
```

The browser only talks to the website address. The website passes API calls and live updates to the backend, so sign-in cookies stay on one address.

| Part | Technology |
| --- | --- |
| Website | Next.js 16, React 19, TypeScript, Tailwind CSS 4, TanStack Query and Form, Zod |
| Backend | Node.js 24, Express 5, TypeScript, Zod, Socket.IO |
| Data | PostgreSQL 17 with Prisma 7 (47 tables), Redis 8 |
| Services | Stripe, SSLCOMMERZ, Google sign-in, Cloudinary, SMTP email, any OpenAI-compatible AI provider |
| Hosting and checks | Render, GitHub Actions |

Rules that protect the data:

- Stock changes and their ledger entry are saved together, and available stock cannot go below zero.
- A repeated checkout or sale request returns the first order instead of making a second one.
- An online payment counts only after the backend has checked it with the payment service.
- Sign-in tokens stay in cookies that page scripts cannot read.

## Run it on your computer

You need **Node.js 24** and **Docker Desktop**.

**1. Start PostgreSQL, Redis and the test mailbox** from the project folder:

```bash
docker compose up -d
```

**2. Set up and start the backend:**

```bash
cd backend
cp .env.example .env
npm ci
npm run setup
npm run db:seed:demo
npm run db:seed:storefront-demo
npm run dev
```

Run `db:seed:demo` before the first `npm run dev`. It only fills an empty database.

**3. Start the website** in a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

| Open | Address |
| --- | --- |
| Shop | http://localhost:3000 |
| Management portal | http://localhost:3000/portal/login |
| Emails sent by the app | http://localhost:8025 |

**Demo accounts** (local password: `Demo@12345`)

| Role | Email |
| --- | --- |
| Admin | `owner@demo.com` |
| Manager at Dhanmondi | `staff@demo.com` |
| Customer | `customer@demo.com` |

To try the Staff role, sign in as Admin, create a Staff account under **Team accounts**, then assign it to a branch under **Branches**.

To start with your own empty store instead, skip both seed commands. Put your business name and Admin details in `backend/.env`, and the first start creates them.

Google sign-in, online payment, picture upload and the AI provider are optional. Without their keys, the Google and online payment options stay hidden, the assistant uses simple built-in answers, and AI product drafts are off. [backend/README.md](backend/README.md) lists every setting.

## Checks

```bash
cd backend
npm run typecheck
npm test

cd ../frontend
npm run lint
npm run build
```

The backend also has five integration tests that need a separate test database. [backend/README.md](backend/README.md#tests) explains them. GitHub Actions runs all backend tests and the website build on every pull request.

## Known limits

- One order is prepared by one branch. If no branch has everything in the bag, the customer orders those products separately.
- There are no pickup codes. Staff check the order number before completing a pickup.
- Promotional offers and catalog change requests were planned but not built.
- Admins cannot hide or delete a product review yet.
- The contact form opens the visitor's own email app, and newsletter sign-up is not available.

## Documentation

| Document | Contents |
| --- | --- |
| [frontend/README.md](frontend/README.md) | Website structure, pages and settings |
| [backend/README.md](backend/README.md) | API structure, settings, tests and email setup |
| [docs/system-architecture.md](docs/system-architecture.md) | Design, roles, workflows and what was built |
| [docs/api-documentation.md](docs/api-documentation.md) | Every endpoint and its rules |
| [docs/api-coverage.md](docs/api-coverage.md) | Which page uses which endpoint |
| [docs/account-modules.md](docs/account-modules.md) | Accounts, returns, notifications and the assistant |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Deploying to Render |
| [docs/TechSquad-GitHub-Workflow-Guide.md](docs/TechSquad-GitHub-Workflow-Guide.md) | Branches, commits and pull requests |
| [postman/](postman/) | Postman collection of the API |

## Project folders

```text
backend/    Express API, database schema, migrations and tests
frontend/   Shop, customer account and management portal
docs/       Design, API and deployment documents
postman/    Postman collection
```

## Working on the project

Start a branch from `development` and open a pull request back into `development`. Render deploys `development` after the checks pass. `main` holds the released version. Never commit `.env` files or real keys.
