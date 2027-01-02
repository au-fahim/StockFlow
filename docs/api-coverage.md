# API coverage of the website

Which page uses which endpoint. Checked on 2 January 2027 against the Postman collection in [`postman/`](../postman/). Numbers such as #132 follow the order of the collection.

| | Endpoints |
|---|---:|
| First plan, sections 3.1 to 3.17 of the collection | 210 |
| Left out on purpose: last 14 of section 3.4 (#58–71) | 14 |
| Planned but not in the backend | 11 |
| Available to the website | 185 |
| **Used by a page** | **169** |
| Not used, with a reason below | 16 |

Section 3.18 of the collection adds 22 requests for endpoints that came later. The website uses all of them except reading one category by its ID, because the list already has it.

## Where each section is used

| Section | Pages | Status |
|---|---|---|
| 3.1 Authentication | `/login`, `/register`, `/forgot-password`, `/portal/login`, `/dashboard/user/profile` | Complete |
| 3.2 Business and Admins | `/portal/admin/settings`, `/portal/admin/admins`, `/portal/admin/team` | Complete |
| 3.3 Branches, assignments, suspensions | `/portal/admin/branches`, `/portal/admin/team/[memberId]`, `/portal/team` | Complete except #33 |
| 3.4 Catalog (#40–57) | `/portal/admin/catalog`, `/portal/admin/catalog/[productId]` | Complete except #40, #42, #52 |
| 3.4 Branch products, offers, change requests (#58–71) | None | Left out on purpose |
| 3.5 AI product drafts | `/portal/drafts`, `/portal/drafts/[draftId]` | Complete |
| 3.6 Inventory | `/portal/inventory`, `/portal/inventory/ledger`, `/portal/inventory/variants/[variantId]` | Complete except #86 |
| 3.7 Stock transfers | `/portal/transfers`, `/portal/transfers/[transferId]` | Complete |
| 3.8 POS | `/portal/pos`, `/portal/pos/receipt/[orderId]` | Complete |
| 3.9 Storefront, cart, wishlist, delivery | `/`, `/shop`, `/product/[slug]`, `/checkout`, `/dashboard/user/wishlist`, `/portal/delivery` | Complete except #104, #107, #108, #110, #112, #113 |
| 3.10 Checkout and orders | `/checkout`, `/portal/orders`, `/portal/orders/[orderId]`, `/dashboard/user/orders`, `/dashboard/user/orders/[orderId]`, `/track-order` | Everything the backend has |
| 3.11 Payments and refunds | `/portal/orders/[orderId]`, `/portal/returns` | Everything the backend has, except #145 |
| 3.12 Procurement | `/portal/procurement` and the supplier, purchase order and goods receipt pages | Complete |
| 3.13 Customer account and returns | `/dashboard/user/*`, `/portal/returns` | Complete except #178, #184 |
| 3.14 Reports and audit | `/portal`, `/portal/reports`, `/portal/audit` | Complete |
| 3.15 Notifications | Bell menus, `/portal/notifications`, `/dashboard/user/notifications` | Complete |
| 3.16 AI assistant | Chat button in the shop | Complete |
| 3.17 Health | None | For hosting checks, not pages |

### Endpoints that came later

| Endpoint | Where it is used |
|---|---|
| `GET /auth/providers`, `GET /auth/google` | Google button on `/login` and `/register` |
| `GET /storefront`, `PUT /businesses/:businessId/storefront-branding` | Store name, logo and banners everywhere, and `/portal/storefront` |
| `POST /businesses/:businessId/cloudinary/upload-signature` | Picture upload for products and the storefront |
| `GET /businesses/:businessId/categories` | Catalog and drafts in the portal |
| `GET /products/:businessId/:productId/branches`, `PUT .../availability` | Branch switches in the catalog |
| `GET .../products/:slug/reviews`, `/me/reviews/:productId` | Reviews on the product page |
| `POST .../pickup-branches`, `GET /payments/providers` | `/checkout` |
| `POST /me/orders/:orderId/pay`, `/payment-check`, `/cancel` | Customer order pages |
| `GET /me/cards`, `DELETE /me/cards/:cardId` | Saved cards in the customer account |
| `POST /refunds/:refundId/resolve` | Refund queue in `/portal/returns` |

Google, Stripe and SSLCOMMERZ call the remaining addresses themselves, so no page uses them.

## Endpoints no page needs

| # | Endpoint | Reason |
|---|---|---|
| 33 | GET one branch assignment | The assignment lists return the same record |
| 40, 42 | GET public categories | The portal and shop use their own category lists |
| 52 | GET one variant | The product returns its variants |
| 86 | GET one adjustment request | The list returns the same record |
| 104, 107 | GET storefront by slug, GET branches | `GET /storefront` returns both |
| 108 | GET branch availability | Product answers already include stock |
| 110, 112, 113 | Read or change cart items on the server | The bag lives in the browser until checkout, which sends its items with the order |
| 145 | GET one payment | The order's payment list returns it |
| 178, 184 | GET one address, GET one return | The lists return the same record |
| 208, 209 | Health and readiness | For hosting checks |

## Planned but not in the backend

| # | Endpoint | What the website does instead |
|---|---|---|
| 128 | POST `/businesses/:id/orders` | Orders come from POS and checkout |
| 137 | GET order status history | Uses the history inside the order |
| 138, 143 | Verify pickup code, resend pickup code | No pickup codes. A branch member completes the order |
| 139, 140 | Mark delivered, record delivery failure | Uses `PATCH /orders/:orderId/status` |
| 141, 142 | Read or change fulfillment | Shows the details inside the order. They cannot be edited |
| 144, 147 | Create payment intent, payment webhook | Uses `/me/orders/:orderId/pay`. Stripe and SSLCOMMERZ have their own result addresses |
| 210 | GET `/version` | Not needed |

## Worth knowing when using the API

- **Business settings (#15):** PATCH replaces the whole `settings` object. The page loads and merges it first.
- **Addresses (#179):** optional fields can be changed but not emptied, because the API refuses empty values and `null`.
- **Product drafts (#74, #75):** Managers see every draft in the list, but get 403 when opening someone else's.
- **Stock ledger (#82):** entries have no product names, so the page looks them up in the catalog.
- **Wishlist (#115):** the API returns the whole list, so the page splits it into pages itself. Branches, members, categories, delivery policies, addresses and devices work the same way.

## No API exists for

- The contact form, which opens the visitor's email app
- Newsletter sign-up, which says it is not available yet
- Order tracking without signing in
