# StockFlow API documentation

**Project:** StockFlow, AI-assisted omnichannel commerce management platform (KZ7.0-03)
**Team:** TechSquad
**Document version:** 2.0, 2 January 2027. Describes the API as it is built.
**Base path:** `/api/v1`
**Related:** [system-architecture.md](system-architecture.md), [api-coverage.md](api-coverage.md), and the Postman collection in [`postman/`](../postman/)

---

## 1. Basics

### 1.1 Addresses

The browser calls the website's own address, and the website forwards `/api/v1/*` to the backend. Cookies therefore stay on one domain. Tools such as Postman can call the backend directly.

Endpoints marked **B** start with `/businesses/:businessId`. For example, `GET /branches` under **B** is `GET /api/v1/businesses/:businessId/branches`.

### 1.2 Signing in

`POST /auth/login` sets two `HttpOnly` cookies with `SameSite=Lax`. They are also `Secure` in production.

| Cookie | Lasts | Use |
| --- | --- | --- |
| `accessToken` | 15 minutes | Sent with every request |
| `refreshToken` | 7 days from sign-in | `POST /auth/refresh` uses it to set a new pair |

Requests that change data must send JSON. If the request has an `Origin` header, it must match the website address. Otherwise the API answers `415` or `403`.

### 1.3 Roles

| Role | Where they can work |
| --- | --- |
| Admin | Every branch of the business. All Admins are equal |
| Manager | Branches with an active assignment. Can also approve there |
| Staff | Branches with an active assignment |
| Customer | The shop, and their own account and orders |

The backend checks the session, the business membership, the role and the branch on every protected request. It never trusts a role, price, stock number or payment status sent by the browser.

In the tables below, **Member** means an Admin, or a Manager or Staff member who is limited to their assigned branches. **Approver** means an Admin, or a Manager assigned to that branch.

### 1.4 Answers

```json
{ "success": true, "message": "Orders retrieved successfully", "data": [], "meta": { "page": 1, "limit": 20, "dataCount": 42, "totalPages": 3 } }
```

`meta` is present only for lists with pages.

```json
{ "success": false, "errorName": "ValidationError", "message": "items.0.quantity: Too small: expected number to be >=1" }
```

In development the error also contains `stack`.

| Status | Meaning |
| ---: | --- |
| 400 | The input is not valid, or a business rule refuses it |
| 401 | Not signed in, or the session has ended |
| 403 | Signed in, but not allowed |
| 404 | Not found, or outside what the caller may see |
| 409 | The record already changed, already exists or cannot move to that state |
| 413, 415 | The request is too large, or is not JSON |
| 429 | Too many requests |
| 500 | Unexpected error |
| 502, 503 | An outside service failed, is not set up, or the database is busy |

Unknown addresses under `/api/v1` answer `401` to visitors who are not signed in.

### 1.5 Lists with pages

Send `page` (from 1) and `limit` (1 to 100).

| List | Default `limit` |
| --- | ---: |
| Customer orders (`/me/orders`) | 50 |
| Returns, refunds, product drafts, products report | 100 |
| Inventory report, audit log | 25 |
| Every other list with pages | 20 |

Branches, members, assignments, categories, delivery policies, addresses, saved cards and sign-in sessions return everything in one answer.

### 1.6 Repeated requests

- `POST /checkout` needs an `Idempotency-Key` header of 8 to 200 characters.
- `POST /pos/orders` needs the same value as `idempotencyKey` in its body.

Sending the same key again returns the first order. Use a new key for a new order.

---

## 2. Endpoints

### 2.1 Accounts and sessions

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Start a customer account and email a code |
| POST | `/auth/register/verify` | Public | Check the code, create the account and sign in |
| POST | `/auth/register/resend` | Public | Send a new code |
| POST | `/auth/login` | Public | Sign in |
| GET | `/auth/providers` | Public | Extra sign-in options that are set up |
| GET | `/auth/google` | Public | Start Google sign-in, for customers only |
| GET | `/auth/google/callback` | Google | Finish Google sign-in and open the shop |
| POST | `/auth/refresh` | Refresh cookie | Renew the cookies |
| POST | `/auth/logout` | Public | End this session and clear the cookies |
| GET | `/auth/me` | Signed in | The user and their memberships |
| GET | `/auth/socket-token` | Signed in | A 60-second token for live updates |
| POST | `/auth/forgot-password` | Public | Email a reset code. The answer never shows whether the account exists |
| POST | `/auth/reset-password` | Public | Set a new password with the code |
| POST | `/auth/change-password` | Signed in | Change the password and sign out other devices |
| GET | `/auth/sessions` | Signed in | Own signed-in devices |
| DELETE | `/auth/sessions/:sessionId` | Signed in | Sign one device out |

Codes have six digits and work for five minutes and five attempts.

### 2.2 Business, Admins and members (B)

`/business/:businessId` works as a second name for `/businesses/:businessId` in this section.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/` | Member | The business and its settings |
| PATCH | `/` | Admin | Change name or settings. `settings` is replaced as a whole |
| GET | `/members` | Admin | All memberships |
| POST | `/members` | Admin | Create a Manager or Staff account |
| POST | `/admins` | Admin | Make an existing account an Admin, by email |
| GET | `/admins/:memberId` | Admin | One Admin |
| PATCH | `/admins/:memberId` | Another Admin | Change the membership |
| POST | `/admins/:memberId/suspend`, `/reactivate`, `/deactivate` | Another Admin | Change access |
| DELETE | `/admins/:memberId` | Another Admin | Remove the membership and keep its history |
| PUT | `/storefront-branding` | Admin, or a Manager with storefront access | Store name, logo, icon, banners and home page groups |
| POST | `/cloudinary/upload-signature` | Admin, or a Manager with storefront access | Permission for one picture upload |

An Admin cannot suspend, deactivate, remove or change their own Admin membership here. A business always keeps at least one active Admin, even when two requests arrive at the same time. The business itself is created on the first server start, so there is no endpoint for it.

### 2.3 Branches, assignments and suspensions (B)

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/branches` | Member | Branches the caller can see |
| POST | `/branches` | Admin | Create a branch |
| GET | `/branches/:branchId` | Member | One branch |
| PATCH | `/branches/:branchId` | Admin | Change a branch |
| POST | `/branches/:branchId/deactivate`, `/reactivate` | Admin | Close or open a branch |
| GET | `/branches/:branchId/assignments` | Approver | People assigned to the branch |
| POST | `/branches/:branchId/assignments` | Admin | Assign a Manager or Staff member |
| GET | `/branch-assignments/:assignmentId` | Admin, the member, or an assigned Manager | One assignment |
| PATCH | `/branch-assignments/:assignmentId` | Admin | Change dates or status |
| POST | `/branch-assignments/:assignmentId/end` | Admin | End it and keep the history |
| GET | `/members/:memberId/assignments` | Admin, or the member | A member's assignments |
| POST | `/members/:memberId/suspend` | Admin, or an assigned Manager for Staff | Suspend access |
| POST | `/members/:memberId/reactivate` | Admin, or the Manager for their branch | Give access back |
| GET | `/members/:memberId/suspensions` | Admin, the member, or an assigned Manager | Suspension history |

One person can work at several branches, and a branch can have several Managers and Staff, or none. A Manager can suspend Staff only at their own branch, with a reason and an end date. Business-wide suspensions have no end date and need an Admin to lift them.

### 2.4 Categories and products

Categories are under **B**. Products use `/products/:businessId`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/businesses/:businessId/categories[/:categoryId]` | Member | List categories, or read one |
| POST | `/businesses/:businessId/categories` | Admin | Create a category |
| PATCH | `/businesses/:businessId/categories/:categoryId` | Admin | Change a category |
| DELETE | `/businesses/:businessId/categories/:categoryId` | Admin | Delete a category that has no products or subcategories |
| GET | `/categories[/:categoryId]` | Public | Active categories of the shop |
| GET | `/products/:businessId` | Member | List products. Filters: `search`, `categoryId`, `status` |
| POST | `/products/:businessId` | Admin | Create a product with its variants |
| GET | `/products/:businessId/:productId` | Member | One product with variants and pictures |
| PATCH | `/products/:businessId/:productId` | Admin | Change a product |
| DELETE | `/products/:businessId/:productId` | Admin | Archive a product |
| GET | `/products/:businessId/:productId/branches` | Admin | Where the product is sold |
| PUT | `/products/:businessId/:productId/branches/:branchId/availability` | Admin | Sell or stop selling at a branch |
| GET | `/products/:businessId/:productId/variants[/:variantId]` | Member | List variants, or read one |
| POST | `/products/:businessId/:productId/variants` | Admin | Add a variant |
| PATCH, DELETE | `/products/:businessId/:productId/variants/:variantId` | Admin | Change or archive a variant |
| POST | `/products/:businessId/:productId/images` | Admin | Add a picture address |
| PATCH, DELETE | `/products/:businessId/:productId/images/:imageId` | Admin | Change or remove a picture |

SKU, barcode and product address are unique within the business.

### 2.5 AI product drafts

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/ai/product-onboarding` | Member | Create a draft from text or a picture address |
| GET | `/ai/product-onboarding/:jobId` | Requester, Admin | The job and its result |
| GET | `/product-drafts` | Admin and Manager see all, Staff see their own | List drafts. Filter: `status` |
| GET | `/product-drafts/:draftId` | Owner, Admin | One draft |
| PATCH | `/product-drafts/:draftId` | Owner, Admin | Edit a draft or rejected draft |
| POST | `/product-drafts/:draftId/submit-for-review` | Owner, Admin | Send it to an Admin |
| POST | `/product-drafts/:draftId/approve` | Admin | Create the product |
| POST | `/product-drafts/:draftId/reject` | Admin | Send it back |

AI output is checked and saved only as a draft. Unknown details stay empty. The Admin adds the SKU and prices. Without an AI provider, the first endpoint answers `503`.

### 2.6 Inventory (B)

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/branches/:branchId/inventory` | Member | Stock at a branch. Filters: `search`, `lowStockOnly` |
| GET | `/branches/:branchId/inventory/:variantId` | Member | Stock of one variant |
| GET | `/branches/:branchId/inventory-ledger` | Member | Every stock movement |
| GET | `/inventory/variants/:variantId/availability` | Member | One variant across branches |
| POST | `/stock-adjustment-requests` | Member | Ask for a correction, with a reason |
| GET | `/stock-adjustment-requests[/:requestId]` | Member | List requests, or read one |
| POST | `/stock-adjustment-requests/:requestId/approve`, `/reject` | Approver | Decide |

Available stock is the stock on hand minus reserved and damaged stock. It can never go below zero. Every change also writes a ledger entry, which cannot be edited.

### 2.7 Stock transfers (B)

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/stock-transfers` | Member | Ask another branch for stock |
| GET | `/stock-transfers[/:transferId]` | Member of either branch | List transfers, or read one with its history |
| POST | `/stock-transfers/:transferId/approve`, `/reject` | Approver of the source branch | Decide |
| POST | `/stock-transfers/:transferId/cancel` | Requester, Admin | Cancel before dispatch |
| POST | `/stock-transfers/:transferId/dispatch` | Member of the source branch | Send stock |
| POST | `/stock-transfers/:transferId/receive` | Member of the destination branch | Record what arrived |
| POST | `/stock-transfers/:transferId/report-discrepancy` | Member of the destination branch | Report a difference |

`REQUESTED → APPROVED → DISPATCHED → RECEIVED`, with `REJECTED`, `CANCELLED`, `PARTIALLY_RECEIVED` and `DISCREPANCY` as other results. Dispatching lowers the source stock. Receiving raises the destination stock by the accepted quantity.

### 2.8 Point of sale (B)

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/branches/:branchId/pos/products` | Member | Search products with price and stock |
| GET | `/branches/:branchId/pos/barcode/:barcode` | Member | Find a product by barcode |
| POST | `/branches/:branchId/pos/cart-validation` | Member | Check prices and stock |
| POST | `/pos/orders` | Member | Complete a cash sale |
| GET | `/pos/orders/:orderId/receipt` | Member | Receipt for a sale or a completed order |
| GET | `/branches/:branchId/pos/summary` | Member | Sales of one day |

The sale, payment, stock change and ledger entry are saved together.

### 2.9 Shop, reviews, cart and wishlist

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/storefront` | Public | The shop's details, branding and branches |
| GET | `/storefront/:businessSlug` | Public | The same for a named business |
| GET | `/storefront/:businessSlug/categories` | Public | Categories |
| GET | `/storefront/:businessSlug/branches` | Public | Branches |
| GET | `/storefront/:businessSlug/branches/:branchId/availability` | Public | Stock at a branch |
| POST | `/storefront/:businessSlug/pickup-branches` | Public | Branches that have every item in the bag |
| GET | `/storefront/:businessSlug/products` | Public | Products. Filters: `search`, `categoryId`, `categorySlug`, `branchId`, `minPrice`, `maxPrice`, `inStock`. `sort`: `name`, `name-desc`, `newest`, `price`, `price-desc` |
| GET | `/storefront/:businessSlug/products/:slug` | Public | One product, with price and stock per branch |
| GET | `/storefront/:businessSlug/products/:slug/reviews` | Public | Reviews and average rating |
| GET, PUT, DELETE | `/me/reviews/:productId` | Customer | Read, write or delete own review. Writing needs a completed order of the product |
| GET, DELETE | `/cart` | Customer | Read or empty the saved cart |
| POST | `/cart/items` | Customer | Add an item |
| PATCH, DELETE | `/cart/items/:itemId` | Customer | Change or remove an item |
| GET | `/wishlist` | Customer | Own wishlist |
| POST | `/wishlist/items` | Customer | Save a product |
| DELETE | `/wishlist/items/:itemId` | Customer | Remove a product |

Only published products that are sold at an open branch appear. The website keeps the bag in the browser and sends its items at checkout. A cart never holds stock.

### 2.10 Delivery fees (B)

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET, POST | `/delivery-policies` | Admin | List or create fees for the business or a branch |
| PATCH, DELETE | `/delivery-policies/:policyId` | Admin | Change or deactivate a fee |
| GET, POST | `/branches/:branchId/delivery-policies` | Approver | The same for one branch |
| PATCH, DELETE | `/branches/:branchId/delivery-policies/:policyId` | Approver | Change or deactivate a branch fee |

A fee applies to a postal code, a city, a region or everywhere. A branch fee wins over a business fee. Within each, the most exact area wins. If two fees for the same area overlap, the one that starts later wins, which allows a short free-delivery offer. If no fee matches, delivery is not available for that address.

### 2.11 Checkout and customer orders

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/checkout/quote` | Customer | Prices, delivery fee, branch and total |
| POST | `/checkout` | Customer | Place the order and reserve the stock |
| GET | `/me/orders` | Customer | Own orders. Filter: `orderNumber` |
| GET | `/me/orders/:orderId` | Customer | One own order |
| POST | `/me/orders/:orderId/cancel` | Customer | Cancel before the branch confirms |

- **Pickup:** the customer chooses the branch.
- **Delivery:** the backend chooses a branch that has everything. If several do, it takes the one with the lowest total.
- One branch handles the whole order. If no branch has everything, the order is refused.
- With `items`, those items are ordered and the saved cart stays as it is. Without `items`, the saved cart is ordered.

### 2.12 Order handling (B)

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/orders` | Member | Online and POS orders. Filters: `status`, `source`, `branchId` |
| GET | `/orders/:orderId` | Member | One order with items, payments and history |
| POST | `/orders/:orderId/confirm` | Member | Accept the order |
| POST | `/orders/:orderId/reject` | Member | Refuse it. Needs `reason` |
| POST | `/orders/:orderId/cancel` | Member | Cancel it. Needs `reason` |
| PATCH | `/orders/:orderId/status` | Member | Move it to the next status |

### 2.13 Payments and refunds

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/payments/providers` | Public | Online payment services that are set up |
| POST | `/me/orders/:orderId/pay` | Customer | Start or retry an online payment. Body: `provider` |
| POST | `/me/orders/:orderId/payment-check` | Customer | Ask the service for the result |
| GET | `/me/cards` | Customer | Cards saved at Stripe |
| DELETE | `/me/cards/:cardId` | Customer | Remove a saved card |
| POST | `/payments/stripe/webhook` | Stripe | Payment result. The signature is checked |
| POST | `/payments/sslcommerz/ipn` | SSLCOMMERZ | Payment result. It is looked up at SSLCOMMERZ |
| POST | `/payments/sslcommerz/return` | Browser, from SSLCOMMERZ | Return to the order page |
| GET | `/payments/:paymentId` | Customer, Member | One payment |
| GET | `/orders/:orderId/payments` | Customer, Member | Payments of an order |
| POST | `/payments/:paymentId/record-cash` | Member | Cash was collected |
| POST | `/payments/:paymentId/verify-offline` | Member | Cash on delivery or pay at pickup was received |
| POST | `/payments/:paymentId/reconcile` | Admin | Settle a pending cash payment. Body: `status`, `reason` |
| POST | `/refunds` | Admin | Ask for a refund. Body: `paymentId`, `amount`, `reason` |
| GET | `/refunds[/:refundId]` | Admin | List refunds, or read one. Filter: `businessId` |
| POST | `/refunds/:refundId/approve`, `/reject` | Admin | Decide |
| POST | `/refunds/:refundId/process` | Admin | Send the money back, or record a cash refund |
| POST | `/refunds/:refundId/resolve` | Admin | Settle an SSLCOMMERZ refund that got no answer. Body: `sent` |

An online payment counts only after the backend has checked it with the payment service. Nobody can mark one as paid by hand. Card numbers never reach StockFlow.

### 2.14 Suppliers, purchase orders and goods receipts (B)

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET, POST | `/suppliers` | Admin | List or create suppliers |
| GET, PATCH | `/suppliers/:supplierId` | Admin | Read or change a supplier |
| POST | `/suppliers/:supplierId/deactivate` | Admin | Stop using a supplier |
| GET | `/purchase-orders[/:purchaseOrderId]` | Member | List purchase orders, or read one |
| POST | `/purchase-orders` | Admin | Create a draft |
| PATCH | `/purchase-orders/:purchaseOrderId` | Admin | Change a draft |
| POST | `/purchase-orders/:purchaseOrderId/approve`, `/cancel` | Admin | Approve or cancel |
| GET | `/goods-receipts[/:receiptId]` | Member | List receipts, or read one |
| POST | `/goods-receipts` | Member | Start a receipt for an approved order |
| POST | `/goods-receipts/:receiptId/submit` | Member | Record what arrived |
| POST | `/goods-receipts/:receiptId/report-discrepancy` | Member | Report a difference |
| POST | `/goods-receipts/:receiptId/approve` | Approver | Accept it and add the stock |

### 2.15 Customer account and returns

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET, PATCH | `/me/profile` | Customer | Own profile |
| GET, POST | `/me/addresses` | Customer | Own addresses |
| GET, PATCH, DELETE | `/me/addresses/:addressId` | Customer | One address |
| POST | `/me/addresses/:addressId/set-default` | Customer | Use it first at checkout |
| POST | `/returns` | Customer | Ask to return items of a completed order |
| GET | `/returns` | Customer, Member | Returns. Filters: `mine=true`, `businessId` |
| GET | `/returns/:returnId` | Customer, Member | One return |
| POST | `/returns/:returnId/inspect` | Member | Record whether each item is sellable or damaged |
| POST | `/returns/:returnId/approve` | Approver | Put the stock back and open a refund |
| POST | `/returns/:returnId/reject` | Approver | Refuse it, with a note |
| POST | `/returns/:returnId/complete` | Approver | Close an approved return |

The return window is 30 days unless an Admin sets another number in the business settings.

### 2.16 Reports and audit log (B)

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/reports/business-summary` | Admin | Main numbers of the business |
| GET | `/reports/branch-summary` | Admin, Manager | Main numbers per branch |
| GET | `/reports/sales`, `/orders`, `/payments` | Admin, Manager | Totals for a period |
| GET | `/reports/products` | Admin, Manager | Best-selling products, from completed orders |
| GET | `/reports/inventory` | Admin, Manager | Stock. Filter: `lowStockOnly` |
| GET | `/audit-logs` | Admin, Manager | Who did what. Filters: `from`, `to`, `branchId`, `action`, `entityType`, `actorUserId` |
| GET | `/audit-logs/:auditLogId` | Admin, Manager | One entry |

`from` and `to` are UTC dates and include both days. Without them, reports cover the last 30 days. Managers see only their assigned branches.

### 2.17 Notifications

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/notifications` | Signed in | Own notifications, newest first |
| GET | `/notifications/unread-count` | Signed in | Number of unread ones |
| PATCH | `/notifications/:notificationId/read` | Signed in | Mark one as read |
| POST | `/notifications/read-all` | Signed in | Mark all as read |
| DELETE | `/notifications/:notificationId` | Signed in | Delete one |

### 2.18 Shopping assistant

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/ai/customer-assistant` | Public | Ask a question. Order questions need a signed-in customer |
| GET | `/ai/conversations[/:conversationId]` | Signed in | Own chats, or one chat |
| POST | `/ai/conversations/:conversationId/messages` | Signed in | Continue a chat |
| DELETE | `/ai/conversations/:conversationId` | Signed in | Close a chat |

The assistant reads products, store policy and the customer's own orders. It cannot change anything.

### 2.19 Health

These have no `/api/v1` in front: `GET /` and `GET /health` show that the server runs, and `GET /ready` also checks the database.

---

## 3. Examples

Money and stock are always calculated by the backend, so requests contain no prices or totals for orders.

**Create a branch:** `POST /api/v1/businesses/:businessId/branches`

```json
{ "name": "Banani", "code": "BAN", "phone": "+8801XXXXXXXXX", "address": "Road 11, Banani, Dhaka" }
```

**Assign a member:** `POST /api/v1/businesses/:businessId/branches/:branchId/assignments`

```json
{ "businessMemberId": "member_uuid", "activeFrom": "2027-01-02T00:00:00.000Z" }
```

**Create a product:** `POST /api/v1/products/:businessId`

```json
{
  "categoryId": "category_uuid",
  "name": "Example Headphones",
  "sku": "EXAMPLE-001",
  "description": "Product description",
  "status": "PUBLISHED",
  "variants": [{ "variantName": "Black", "barcode": "8900000000012", "basePrice": 4200, "attributes": { "Colour": "Black" } }],
  "images": [{ "url": "https://media.example.com/headphones.webp", "sortOrder": 0 }]
}
```

**Ask for a stock transfer:** `POST /api/v1/businesses/:businessId/stock-transfers`

```json
{
  "sourceBranchId": "source_branch_uuid",
  "destinationBranchId": "destination_branch_uuid",
  "reason": "Low stock",
  "items": [{ "variantId": "variant_uuid", "requestedQty": 10 }]
}
```

**Complete a POS sale:** `POST /api/v1/businesses/:businessId/pos/orders`

```json
{
  "branchId": "branch_uuid",
  "idempotencyKey": "b1f6c6de-6c1c-4f5e-9d55-1f2f0c7c9a10",
  "customerName": "Example Customer",
  "customerPhone": "01712345678",
  "items": [{ "variantId": "variant_uuid", "quantity": 2 }],
  "paymentMethod": "CASH"
}
```

`customerName` and `customerPhone` are optional in the API. The POS screen asks for both.

**Check out for pickup:** `POST /api/v1/checkout` with an `Idempotency-Key` header

```json
{
  "fulfillmentType": "PICKUP",
  "branchId": "branch_uuid",
  "paymentMethod": "PAY_AT_PICKUP",
  "items": [{ "variantId": "variant_uuid", "quantity": 1 }]
}
```

**Check out for delivery:** the same address and header

```json
{
  "fulfillmentType": "DELIVERY",
  "addressId": "address_uuid",
  "paymentMethod": "COD",
  "items": [{ "variantId": "variant_uuid", "quantity": 1 }]
}
```

`paymentMethod` can also be `ONLINE` for both. The website then calls `POST /me/orders/:orderId/pay` with `{ "provider": "stripe" }` or `{ "provider": "sslcommerz" }`, and opens the returned page.

**Reject an order:** `POST /api/v1/businesses/:businessId/orders/:orderId/reject`

```json
{ "reason": "One item is damaged" }
```

**Ask for an AI draft:** `POST /api/v1/ai/product-onboarding`

```json
{ "text": "Black wireless headphones with charging case", "categoryId": "category_uuid", "brandHint": "Example brand" }
```

`text` or `imageUrl` is required. `imageUrl` must be a public `https` address.

**Ask the assistant:** `POST /api/v1/ai/customer-assistant`

```json
{ "message": "Do you have wireless headphones?" }
```

---

## 4. Statuses

```text
MembershipRole: ADMIN | MANAGER | STAFF
MembershipStatus: ACTIVE | SUSPENDED | DEACTIVATED | REMOVED
BranchStatus: ACTIVE | INACTIVE
BranchAssignmentStatus: ACTIVE | ENDED

ProductStatus: DRAFT | PUBLISHED | ARCHIVED
ProductVariantStatus, CategoryStatus, SupplierStatus: ACTIVE | INACTIVE
ProductDraftStatus: DRAFT | IN_REVIEW | APPROVED | REJECTED

InventoryMovementType: PURCHASE_RECEIPT | POS_SALE | ORDER_RESERVATION | RESERVATION_RELEASE
  | TRANSFER_DISPATCH | TRANSFER_RECEIPT | RETURN_RESTOCK | STOCK_ADJUSTMENT
StockReservationStatus: ACTIVE | RELEASED | CONSUMED | EXPIRED
StockAdjustmentStatus: PENDING | APPROVED | REJECTED | CANCELLED
StockTransferStatus: REQUESTED | APPROVED | REJECTED | DISPATCHED | PARTIALLY_RECEIVED
  | RECEIVED | DISCREPANCY | CANCELLED
PurchaseOrderStatus: DRAFT | APPROVED | PARTIALLY_RECEIVED | RECEIVED | CANCELLED
GoodsReceiptStatus: DRAFT | SUBMITTED | APPROVED | DISCREPANCY

OrderSource: ONLINE | POS
FulfillmentType: DELIVERY | PICKUP | IN_STORE
OrderStatus: PENDING_BRANCH_CONFIRMATION | CONFIRMED | PROCESSING | READY_FOR_PICKUP
  | OUT_FOR_DELIVERY | COMPLETED | REJECTED | CANCELLED | EXPIRED | DELIVERY_FAILED
PaymentMethod: CASH | COD | PAY_AT_PICKUP | ONLINE
PaymentStatus: PENDING | PAID | FAILED | REFUND_PENDING | REFUNDED
ReturnStatus: REQUESTED | INSPECTED | APPROVED | REJECTED | COMPLETED | CANCELLED
RefundStatus: PENDING | APPROVED | REJECTED | PROCESSING | COMPLETED | FAILED
```

### 4.1 Order status

| From | To |
| --- | --- |
| `PENDING_BRANCH_CONFIRMATION` | `CONFIRMED`, `REJECTED`, `CANCELLED`, or `EXPIRED` when an online payment does not arrive |
| `CONFIRMED` | `PROCESSING`, `CANCELLED` |
| `PROCESSING` | `READY_FOR_PICKUP` (pickup), `OUT_FOR_DELIVERY` (delivery), `COMPLETED` |
| `READY_FOR_PICKUP` | `COMPLETED` |
| `OUT_FOR_DELIVERY` | `COMPLETED`, `DELIVERY_FAILED` |

- An online order can be confirmed only after it is paid.
- Rejecting, cancelling and a failed delivery need a reason. They release the stock, and open a refund if money was received.
- Completing an order takes the reserved stock out of the branch.
- Each attempt to pay online holds the stock for 35 minutes. New attempts are possible for 60 minutes after ordering. After that, an unpaid order becomes `EXPIRED`.

---

## 5. Live updates

The backend runs Socket.IO. A client connects with a token from `GET /auth/socket-token` and joins only the room of its own user.

| Event | Who receives it | Content |
| --- | --- | --- |
| `notification.created` | The user who is notified | The notification |
| `order.updated` | The customer who owns the order | `{ "orderId", "status" }` |

Events are sent after the change is saved. They only tell the page to load again, so a missed event loses nothing.

Notifications are created when:

- a customer cancels an order, or asks for a return
- a return is approved or rejected
- an online payment arrives, or an unpaid order expires

---

## 6. Rate limits

Limits are counted per internet address unless the table says otherwise.

| Requests | Limit |
| --- | --- |
| Sign in, change password | 30 in 15 minutes |
| Register, ask for a password reset | 5 in 15 minutes each |
| Check a registration code, set a new password | 10 in 5 minutes each |
| Send a registration code again | 3 in 15 minutes |
| Google sign-in | 40 in 15 minutes |
| Read the shop, read reviews | 120 per minute each |
| Write a review | 30 in 10 minutes, per user |
| Shopping assistant | 15 per minute |
| AI product draft | 5 per minute, counted together with assistant messages |
| Start a payment | 20 in 10 minutes, per user |
| Check a payment | 60 in 10 minutes, per user |
| Messages from payment services | 300 per minute |

---

## 7. Planned but not built

The first version of this document planned these endpoints. They do not exist in the backend.

| Planned | Used instead |
| --- | --- |
| Branch product list with its own prices (`/branches/:branchId/products`) | `/products/:businessId/:productId/branches` switches selling on or off |
| Offers (`/offers`) | Not available |
| Catalog change requests (`/catalog-change-requests`) | AI product drafts, or asking an Admin |
| `POST /orders` | `/checkout` and `/pos/orders` create orders |
| `/orders/:orderId/status-history` | The history is part of the order |
| Pickup codes (`/verify-pickup`, `/pickup-code/resend`) | A branch member marks the order as completed |
| `/mark-delivered`, `/record-delivery-failure` | `PATCH /orders/:orderId/status` |
| `/orders/:orderId/fulfillment` | Delivery details are part of the order and cannot be changed |
| `/version` | Not available |

Discounts at the point of sale, live events for branches, and events for stock changes were also planned and are not built.
