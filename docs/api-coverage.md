# API coverage of the frontend

Checked on 30 December 2026 against the Postman collection in `postman/`. Endpoint numbers follow the order of the collection.

| | Endpoints |
|---|---:|
| In the collection | 210 |
| Left out on purpose: last 14 of section 3.4 (#58–71) | 14 |
| In the collection but not in the backend | 12 |
| Available to the frontend | 184 |
| **Used by a page** | **168** |
| Not used, with a reason below | 16 |

## Where each section is used

| Section | Pages | Status |
|---|---|---|
| 3.1 Authentication | `/login`, `/register`, `/forgot-password` (new), `/portal/login`, `/dashboard/user/profile` | Complete |
| 3.2 Business and Admins | `/portal/admin/settings` (new), `/portal/admin/admins` (new), `/portal/admin/team` | Complete |
| 3.3 Branches, assignments, suspensions | `/portal/admin/branches`, `/portal/admin/team/[memberId]` (new), `/portal/team` (new) | Complete except #33 |
| 3.4 Catalog (#40–57) | `/portal/admin/catalog`, `/portal/admin/catalog/[productId]` (new) | Complete except #40, #42, #52 |
| 3.4 Branch products, offers, change requests (#58–71) | None | Left out on purpose |
| 3.5 AI product drafts | `/portal/drafts` and `/portal/drafts/[draftId]` (new) | Complete |
| 3.6 Inventory | `/portal/inventory`, `/portal/inventory/ledger` and `/portal/inventory/variants/[variantId]` (new) | Complete except #86 |
| 3.7 Stock transfers | `/portal/transfers`, `/portal/transfers/[transferId]` (new) | Complete |
| 3.8 POS | `/portal/pos`, `/portal/pos/receipt/[orderId]` (new) | Complete |
| 3.9 Storefront, cart, wishlist, delivery | `/`, `/shop`, `/product/[slug]`, `/checkout`, `/dashboard/user/wishlist`, `/portal/delivery` (new) | Complete except #104, #107, #108, #110, #112, #113 |
| 3.10 Checkout and orders | `/checkout`, `/portal/orders`, `/portal/orders/[orderId]` (new), `/dashboard/user/orders`, `/dashboard/user/orders/[orderId]` (new), `/track-order` | Everything the backend has |
| 3.11 Payments and refunds | `/portal/orders/[orderId]` (new), `/portal/returns` | Everything the backend has, except #145 |
| 3.12 Procurement | `/portal/procurement`, plus new pages for a supplier, a purchase order and a goods receipt | Complete |
| 3.13 Customer account and returns | `/dashboard/user/*`, `/portal/returns` | Complete except #178, #184 |
| 3.14 Reports and audit | `/portal`, `/portal/reports`, `/portal/audit` (new) | Complete |
| 3.15 Notifications | `/portal/notifications` and `/dashboard/user/notifications` (new), header bells | Complete |
| 3.16 AI assistant | Chat button on the storefront | Complete |
| 3.17 Health | None | For hosting checks, not pages |

## Endpoints no page needs

| # | Endpoint | Reason |
|---|---|---|
| 33 | GET one branch assignment | The assignment lists return the same record |
| 40, 42 | GET public categories | The portal and shop use their own category lists |
| 52 | GET one variant | The variant list returns the same record |
| 86 | GET one adjustment request | The list returns the same record |
| 104, 107 | GET storefront by slug, GET branches | `GET /storefront` returns both |
| 108 | GET branch availability | Product responses already include stock |
| 110, 112, 113 | Read or change server cart items | The bag lives in the browser until checkout, which sends its items with the order |
| 145 | GET one payment | The order's payment list returns it |
| 178, 184 | GET one address, GET one return | The lists return the same record |
| 208, 209 | Health and readiness | For hosting checks |

## In the collection but not in the backend

| # | Endpoint | What the frontend does instead |
|---|---|---|
| 128 | POST `/businesses/:id/orders` | Orders come from POS and checkout |
| 132 | GET `/me/orders/:orderId` | Finds the order in the customer's latest 50, so older ones cannot be opened |
| 137 | GET order status history | Uses the history inside the order |
| 138, 143 | Verify pickup code, resend pickup code | No pickup codes; Staff mark the order complete |
| 139, 140 | Mark delivered, record delivery failure | Uses `PATCH /orders/:orderId/status` |
| 141, 142 | Read or change fulfillment | Shows the details inside the order; they cannot be edited |
| 144, 147 | Create payment intent, payment webhook | No online payment; COD and pay at pickup only |
| 210 | GET `/version` | Not needed |

## Contract differences

- **Order payments (#146):** the collection says `/businesses/:id/orders/:orderId/payments`; the backend serves `/orders/:orderId/payments`.
- **Business paths:** `/business/:id` and `/businesses/:id` both work for section 3.2. The frontend uses `/businesses`.
- **Business settings (#15):** PATCH replaces the whole `settings` object. The page loads and merges it first.
- **Addresses (#179):** optional fields can be changed but not emptied, because the API refuses empty values and `null`.
- **Product drafts (#74, #75):** Managers see every draft in the list but get 403 when opening someone else's.
- **Stock ledger (#82):** entries have no product names, so the page looks them up from the catalog.
- **Notifications (#198):** the response has no page count.

## No API exists for

- The contact form, which now opens the visitor's email app
- Newsletter sign-up, which now says it is not available yet
- Order tracking without signing in
