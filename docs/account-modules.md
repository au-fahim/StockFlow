# Account, assistant, notification and return modules (Aflazur)

Tasks: SF-101B, SF-132, SF-138, SF-109, SF-108, SF-128, SF-110/SF-152 (configuration only).

## Run locally (Node 24)
    docker compose up -d
    cd backend && cp .env.example .env && npm ci && npm run db:deploy && npm run db:seed:demo && npm run dev
    cd frontend && npm ci && npm run dev
Live notifications and order updates need no setting: the web app forwards `/socket.io` to `API_URL`.

Tests: create a `stockflow_test` database, run `db:deploy` against it, then `npm test`. **The tests empty that database.**

## What other owners need to do
| Owner | Item |
|---|---|
| Arafat | SF-101A and SF-102 were not in the repository, so a login core and guards are included here. Compare with yours before merging. |
| Arafat | `returns/return.stock.ts` changes stock directly, without ledger entries. Replace with the inventory service. |
| Arafat | Review `prisma/schema/account.prisma` and its migration. |
| Arafat | When payments exist: link `Refund.paymentId`, block refunds for unpaid orders, and open a refund when a paid order is cancelled or rejected. |
| Order, transfer, staff owners | Call `NotificationService.notify()` after commit. |
| Catalog, stock owners | Call `invalidateCatalog()` after changes. |
| Checkout, storefront owners | Add `rateLimit()` to those routes. |
| Hasib | `/api/v1/business` has no authentication: anyone can create or change a business. Add `requireAuth` and a role check. Audit log calls for returns and refunds wait for SF-104. |

## Not done
Forgot/reset password, email notifications, return images, `/version`.
Refunds are only recorded; no money is moved.
