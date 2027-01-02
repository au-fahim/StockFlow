# Deployment guide (Render)

The website and the backend run as two Node services on Render, described in [render.yaml](../render.yaml). Redis runs there too. The PostgreSQL database is external. Docker is used only for local development.

Render deploys the `development` branch after the GitHub checks pass. Each backend start applies new database migrations first.

| Service | Address |
| --- | --- |
| Website | https://stockflow-web-xnmw.onrender.com |
| Backend | https://stockflow-api-sw5r.onrender.com |

## First deployment

1. In Render, choose **New > Blueprint** and select the repository.
2. Fill in the empty values below. Secrets stay in Render and never go into Git.
3. Deploy. If Render gives you other addresses, correct `FRONTEND_URL` and `API_URL`, then deploy both services again.
4. Open `<backend address>/ready`. It should answer `{"status":"ok"}`.
5. Sign in at `<website address>/portal/login` with the first Admin account.

### Backend (`stockflow-api`)

| Setting | Value |
| --- | --- |
| `DATABASE_URL` | PostgreSQL address, with SSL settings if the provider needs them |
| `FRONTEND_URL` | Website address, **without a slash at the end** |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_REQUIRE_TLS`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | A real email provider. The backend does not start in production without one. See [backend/README.md](../backend/README.md#email-configuration-and-otp-testing) |
| `BUSINESS_NAME`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Used once, to create the business and its first Admin. Remove them afterwards |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional. Google sign-in |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Optional. Stripe payments |
| `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_LIVE` | Optional. SSLCOMMERZ payments. Keep `SSLCOMMERZ_LIVE=false` for the sandbox |
| `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` | Optional. AI provider |

These optional settings are not in `render.yaml`. Add them by hand in the Render dashboard:

| Setting | Use |
| --- | --- |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Picture upload for products and the storefront |
| `STORE_BUSINESS_SLUG` | The business shown in the shop, if the database has more than one |

### Website (`stockflow-web`)

| Setting | Value |
| --- | --- |
| `API_URL` | Backend address, **without a slash at the end**. It is read while building, so deploy again after changing it |
| `NEXT_PUBLIC_DEMO_*` | Optional. Shows demo sign-in buttons. See [frontend/README.md](../frontend/README.md) |

Never use a real account for the demo buttons. Their passwords are visible to every visitor.

## Addresses to enter at other services

| Service | Where | Address |
| --- | --- | --- |
| Google | OAuth client, authorised redirect address | `https://stockflow-web-xnmw.onrender.com/api/v1/auth/google/callback` |
| Stripe | Webhook, events `checkout.session.*` | `https://stockflow-web-xnmw.onrender.com/api/v1/payments/stripe/webhook` |
| SSLCOMMERZ | IPN settings of the store | `https://stockflow-web-xnmw.onrender.com/api/v1/payments/sslcommerz/ipn` |

Stripe shows a signing secret after you add the webhook. Save it as `STRIPE_WEBHOOK_SECRET`.

## Demo data

Run this once from your computer, on an **empty** database:

```bash
cd backend
DATABASE_URL=<database address> npm run db:deploy
DATABASE_URL=<database address> SEED_PASSWORD=<your password> npm run db:seed:demo
DATABASE_URL=<database address> npm run db:seed:storefront-demo
```

## After each deployment

1. Open the shop and one product as a guest.
2. Sign in as a customer and open **My Orders**.
3. Sign in to the portal and open **Orders**.
4. Keep **My Orders** open and confirm an order in the portal. The status should change without a reload.

## Good to know

- Free services sleep when nobody uses them, so the first page can take about a minute.
- Live updates and the closing of unpaid orders need a backend that keeps running. A serverless host such as Vercel can show the website, but its backend does not do these two things.
- Request limits count by internet address. Check on the live site that several visitors do not share one limit.
- A release goes from `development` to `main` through a pull request.
