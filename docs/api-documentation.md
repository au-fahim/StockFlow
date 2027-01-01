# StockFlow — API Documentation & REST API Contract

**Project:** StockFlow — AI-Assisted Omnichannel Commerce Management Platform  
**Project Code:** KZ7.0-03 | **Team:** TechSquad  
**Architecture baseline:** System Architecture v2.1  
**Document version:** 1.1 | **Status:** Proposed implementation contract  
**Base path:** `/api/v1` | **Style:** REST/JSON over HTTPS  
**Backend:** Express.js + TypeScript | **Database:** PostgreSQL + Prisma

---

## 1. Purpose and contract status

This document translates the approved System Architecture v2.1 into an endpoint-level REST API plan. The architecture's Section 10.2 provides recommended endpoint groups, not a complete field-level contract. This document expands those groups to cover the workflows and entities explicitly required by the architecture, including Admin governance, branch assignment history, stock receiving, transfer discrepancies, payment events, refunds, customer addresses, audit, notifications, and AI workflows.

The team must review provider-specific payment fields, exact enum values, tax/fee rules, and any optional MVP endpoints before implementation. If an endpoint is deferred, record that decision in the project issue/decision log. Do not silently omit an endpoint needed by an accepted workflow.

### 1.1 Scope

Authentication; business/membership governance; branches and assignments; catalog and offers; AI product onboarding; inventory and adjustments; stock transfers; barcode POS; storefront/cart/wishlist; checkout/orders; payments; delivery/pickup; suppliers/purchase orders/goods receiving; customer profiles/returns/refunds; reports/audit; notifications; AI customer support; operational health.

### 1.2 Out of current MVP scope

Platform Super Admin, multiple gateways, live GPS/courier integrations, advanced accounting, loyalty, supplier portal, automated forecasting, vector database/RAG, and multi-warehouse routing are deferred unless separately approved.

---

## 2. API conventions

### 2.1 Base URL and content types

All routes are relative to `/api/v1`. Use `application/json` for JSON requests and `multipart/form-data` for validated file uploads.

### 2.2 Authentication

Use secure access/refresh session handling with JWT/session tokens in `HttpOnly`, `Secure`, appropriately configured `SameSite` cookies. Do not expose tokens to browser JavaScript or store them in local storage. Apply CSRF/origin protection to cookie-authenticated state-changing requests as required by the deployment.

### 2.3 Business and branch context

- Resolve business context from the authenticated membership/session and validate any requested business identifier against it.
- A branch must belong to the active business.
- Admins have business-wide scope, subject to permissions.
- Managers and Staff require an active assignment to the requested branch.
- Customers can access only their own profile, cart, wishlist, and orders.
- Public storefront routes resolve business context from `businessSlug`.
- Never trust a client-supplied `businessId`, `branchId`, role, price, stock quantity, or payment status as proof of authority.

### 2.4 Roles

| Role | Scope |
| --- | --- |
| Admin | Business-wide administrative and operational access; all active Admins have equal authority. May manage other Admin memberships, but cannot modify their own Admin membership/role through membership-management operations. |
| Manager | Assigned branches; permitted Staff-level operations. |
| Staff | Assigned branches; delegated operational tasks. |
| Customer | Public storefront and own customer records. |

A business may have multiple active Admin memberships. There is no Admin hierarchy. Every business must retain at least one active Admin.

### 2.5 Success response

```json
{
  "success": true,
  "message": "Request completed",
  "data": {},
  "meta": {}
}
```

For paginated lists, `meta` should contain `page`, `limit`, `total`, and `totalPages`.

### 2.6 Error response

```json
{
  "success": false,
  "message": "Validation failed",
  "code": "VALIDATION_ERROR",
  "errors": [{ "field": "quantity", "message": "Must be greater than zero" }]
}
```

| HTTP | Code               | Meaning                                          |
| ---: | ------------------ | ------------------------------------------------ |
|  400 | `BAD_REQUEST`      | Malformed request/parameter                      |
|  401 | `UNAUTHENTICATED`  | Missing or invalid session                       |
|  403 | `FORBIDDEN`        | Authenticated but not permitted                  |
|  404 | `NOT_FOUND`        | Not found in caller's accessible scope           |
|  409 | `CONFLICT`         | Duplicate, stale state, or conflicting operation |
|  422 | `VALIDATION_ERROR` | Invalid input/business data                      |
|  429 | `RATE_LIMITED`     | Rate limit exceeded                              |
|  500 | `INTERNAL_ERROR`   | Unexpected server error                          |
|  502 | `PROVIDER_ERROR`   | External provider failure                        |

### 2.7 Pagination and idempotency

Collection routes should support validated pagination (`page`, `limit`), sorting (`sortBy`, `sortOrder`) and applicable filters (`status`, `branchId`, `from`, `to`, `search`, `source`). Enforce a maximum page size and allowlist sort fields.

Use an `Idempotency-Key` header for checkout, POS order creation, payment intent creation, payment webhook processing, and retryable stock dispatch/receipt operations. Use database transactions and conditional state transitions for stock, payment, transfer, and order operations. Return `409` for stale or already-completed transitions.

---

## 3. Complete endpoint inventory

The following is the planned endpoint inventory for the architecture's functional scope. All routes are under `/api/v1`. The access column is a high-level role/scope summary; every route must also validate business ownership, resource scope, and state transitions.

### 3.1 Authentication and sessions

| Method | Endpoint                    | Access          | Purpose                                         |
| ------ | --------------------------- | --------------- | ----------------------------------------------- |
| POST   | `/auth/register`            | Public          | Register user; cannot self-assign business role |
| POST   | `/auth/login`               | Public          | Authenticate and establish session              |
| GET    | `/auth/providers`           | Public          | Which extra sign-in options are set up          |
| GET    | `/auth/google`              | Public          | Start Google sign-in, customers only            |
| GET    | `/auth/google/callback`     | Google          | Finish Google sign-in and open the shop         |
| POST   | `/auth/logout`              | Authenticated   | Revoke current session                          |
| POST   | `/auth/refresh`             | Refresh session | Rotate/refresh credentials                      |
| GET    | `/auth/me`                  | Authenticated   | Current user and memberships                    |
| POST   | `/auth/forgot-password`     | Public          | Request password reset                          |
| POST   | `/auth/reset-password`      | Reset token     | Set new password                                |
| POST   | `/auth/change-password`     | Authenticated   | Change own password                             |
| GET    | `/auth/sessions`            | Authenticated   | List own sessions, if supported                 |
| DELETE | `/auth/sessions/:sessionId` | Session owner   | Revoke own session                              |

### 3.2 Business and Admin governance

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/business` | Business member | Get active workspace |
| PATCH | `/business` | Admin | Update permitted settings |
| GET | `/business/members` | Admin | List memberships |
| POST | `/business/admins` | Admin | Create another Admin membership |
| GET | `/business/admins/:memberId` | Admin | Get Admin membership |
| PATCH | `/business/admins/:memberId` | Admin; target must not be caller | Update permitted fields of another Admin membership |
| POST | `/business/admins/:memberId/suspend` | Admin; target must not be caller | Suspend another Admin |
| POST | `/business/admins/:memberId/reactivate` | Admin | Reactivate an eligible Admin |
| POST | `/business/admins/:memberId/deactivate` | Admin; target must not be caller | Deactivate another Admin |
| DELETE | `/business/admins/:memberId` | Admin; target must not be caller | Remove/soft-remove another eligible Admin |

**Governance rules:** All active Admins have equal authority. Any active Admin may create and manage another Admin membership. The backend must compare the authenticated actor membership with the target membership and reject self-suspension, self-deactivation, self-removal, or self-role/membership changes through these endpoints. Ordinary self-service profile, password, and security updates remain available through their dedicated endpoints. An Admin action must never leave a business with zero active Admins. Enforce this last-active-Admin invariant inside a transaction using concurrency-safe locking or an equivalent mechanism; do not rely on an unlocked count-then-update sequence. Validate that actor and target belong to the same business, validate allowed state transitions, and audit every membership change. There are no Admin handover endpoints or handover lifecycle states.

### 3.3 Branches, assignments, and suspensions

| Method | Endpoint                                | Access                                                        | Purpose                         |
| ------ | --------------------------------------- | ------------------------------------------------------------- | ------------------------------- |
| GET    | `/branches`                             | Business member                                               | List branches visible to caller |
| POST   | `/branches`                             | Admin                                           | Create branch                   |
| GET    | `/branches/:branchId`                   | Authorized business member                                    | Get branch                      |
| PATCH  | `/branches/:branchId`                   | Admin                                           | Update branch                   |
| POST   | `/branches/:branchId/deactivate`        | Admin                                           | Deactivate branch               |
| POST   | `/branches/:branchId/reactivate`        | Admin                                           | Reactivate branch               |
| GET    | `/branches/:branchId/assignments`       | Admin; permitted assigned Manager               | List assignments                |
| POST   | `/branches/:branchId/assignments`       | Admin                                           | Assign Manager/Staff            |
| GET    | `/branch-assignments/:assignmentId`     | Authorized business member                                    | Get assignment                  |
| PATCH  | `/branch-assignments/:assignmentId`     | Admin                                           | Update assignment dates/status  |
| POST   | `/branch-assignments/:assignmentId/end` | Admin                                           | End assignment; retain history  |
| GET    | `/members/:memberId/assignments`        | Admin; member may view own                      | List member assignments         |
| POST   | `/members/:memberId/suspend`            | Admin; assigned Manager for eligible Staff only | Suspend membership/access       |
| POST   | `/members/:memberId/reactivate`         | Authority matching suspension scope                           | Reactivate eligible membership  |
| GET    | `/members/:memberId/suspensions`        | Admin; scoped Manager where allowed             | Suspension history              |

**Assignment rules:** many-to-many; one Manager/Staff may have multiple branches and one branch may have multiple Managers/Staff. Branches may have zero Managers/Staff. Admins do not need assignments. Manager/Staff need active assignments. Prevent duplicate active `(businessMemberId, branchId)` assignments. Membership and branch must belong to the same business. Preserve effective dates and historical records. A Manager may temporarily suspend Staff only within an actively assigned branch, with mandatory reason and expiry. Expiry must not reactivate a separately deactivated membership.

### 3.4 Catalog, variants, images, branch listings, and offers

| Method | Endpoint                                      | Access                                                           | Purpose                                      |
| ------ | --------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------- |
| GET    | `/categories`                                 | Business member                                                  | List categories                              |
| POST   | `/categories`                                 | Admin                                              | Create category                              |
| GET    | `/categories/:categoryId`                     | Business member                                                  | Get category                                 |
| PATCH  | `/categories/:categoryId`                     | Admin                                              | Update category                              |
| DELETE | `/categories/:categoryId`                     | Admin                                              | Archive when safe                            |
| GET    | `/products`                                   | Business member                                                  | List master products                         |
| POST   | `/products`                                   | Admin                                              | Create master product                        |
| GET    | `/products/:productId`                        | Business member                                                  | Get product                                  |
| PATCH  | `/products/:productId`                        | Admin                                              | Update master product                        |
| DELETE | `/products/:productId`                        | Admin                                              | Archive product                              |
| GET    | `/products/:productId/variants`               | Business member                                                  | List variants                                |
| POST   | `/products/:productId/variants`               | Admin                                              | Create variant                               |
| GET    | `/products/:productId/variants/:variantId`    | Business member                                                  | Get variant                                  |
| PATCH  | `/products/:productId/variants/:variantId`    | Admin                                              | Update variant                               |
| DELETE | `/products/:productId/variants/:variantId`    | Admin                                              | Archive variant                              |
| POST   | `/products/:productId/images`                 | Admin                                              | Add image                                    |
| PATCH  | `/products/:productId/images/:imageId`        | Admin                                              | Update image metadata/order                  |
| DELETE | `/products/:productId/images/:imageId`        | Admin                                              | Remove image reference                       |
| GET    | `/branches/:branchId/products`                | Authorized branch member                                         | List branch assortment                       |
| GET    | `/branches/:branchId/products/:productId`     | Authorized branch member                                         | Get branch product                           |
| PATCH  | `/branches/:branchId/products/:productId`     | Admin/assigned Manager                             | Update availability/permitted price override |
| GET    | `/offers`                                     | Business member                                                  | List offers in scope                         |
| POST   | `/offers`                                     | Admin; assigned Manager for permitted branch offer | Create offer                                 |
| GET    | `/offers/:offerId`                            | Business member                                                  | Get offer                                    |
| PATCH  | `/offers/:offerId`                            | Offer authority                                                  | Update offer                                 |
| POST   | `/offers/:offerId/activate`                   | Offer authority                                                  | Activate eligible offer                      |
| POST   | `/offers/:offerId/deactivate`                 | Offer authority                                                  | Deactivate offer                             |
| POST   | `/catalog-change-requests`                    | Assigned Manager                                                 | Request master catalog change                |
| GET    | `/catalog-change-requests`                    | Admin; requester may view own                      | List requests                                |
| GET    | `/catalog-change-requests/:requestId`         | Authorized business member                                       | Get request                                  |
| POST   | `/catalog-change-requests/:requestId/approve` | Admin                                              | Approve request                              |
| POST   | `/catalog-change-requests/:requestId/reject`  | Admin                                              | Reject with reason                           |

SKU, barcode, and product slug are unique within a business. Master identity, categories, variants, and core descriptions are controlled by Admin. Managers may manage permitted branch assortment and request master-data changes. Server calculates price and discounts. Archive historical products rather than breaking order references.

### 3.5 AI product onboarding and drafts

| Method | Endpoint                                     | Access                             | Purpose                            |
| ------ | -------------------------------------------- | ---------------------------------- | ---------------------------------- |
| POST   | `/ai/product-onboarding`                     | Authorized business member         | Generate product suggestions/draft |
| GET    | `/ai/product-onboarding/:jobId`              | Requester/authorized Admin         | Get job result/status              |
| GET    | `/product-drafts`                            | Admin/Manager; other members see own | List drafts                     |
| GET    | `/product-drafts/:draftId`                   | Draft owner/Admin                  | Get draft                          |
| PATCH  | `/product-drafts/:draftId`                   | Draft owner/Admin                  | Edit draft                         |
| POST   | `/product-drafts/:draftId/submit-for-review` | Draft owner                        | Submit for review                  |
| POST   | `/product-drafts/:draftId/approve`           | Admin                              | Approve and create/publish product |
| POST   | `/product-drafts/:draftId/reject`            | Admin                              | Reject with reason                 |

Onboarding accepts bounded `text`, optional public HTTPS `imageUrl`, optional business `categoryId`, and brand/model hints. It does not upload image files. AI output is validated with Zod and saved as a draft; unknown product specifications remain unknown/null. Approval requires an Admin to provide the final SKU and one or more priced variants. Provider keys stay server-side. Product jobs and drafts are scoped to the configured single business; members may only access their own drafts, while Admins can review business drafts.

### 3.6 Inventory and adjustments

| Method | Endpoint                                        | Access                                         | Purpose                   |
| ------ | ----------------------------------------------- | ---------------------------------------------- | ------------------------- |
| GET    | `/branches/:branchId/inventory`                 | Authorized branch member                       | List branch inventory     |
| GET    | `/branches/:branchId/inventory/:variantId`      | Authorized branch member                       | Get variant balance       |
| GET    | `/branches/:branchId/inventory-ledger`          | Authorized branch member with permission       | List ledger entries       |
| GET    | `/inventory/variants/:variantId/availability`   | Business member; public summary via storefront | Availability summary      |
| POST   | `/stock-adjustment-requests`                    | Authorized Manager/Staff/Admin   | Submit adjustment request |
| GET    | `/stock-adjustment-requests`                    | Authorized scope                               | List requests             |
| GET    | `/stock-adjustment-requests/:requestId`         | Authorized scope                               | Get request               |
| POST   | `/stock-adjustment-requests/:requestId/approve` | Authorized approver                            | Approve adjustment        |
| POST   | `/stock-adjustment-requests/:requestId/reject`  | Authorized approver                            | Reject with reason        |

`quantityAvailable = quantityOnHand - quantityReserved - quantityDamaged`. No negative available stock. Every stock change updates balance and appends a ledger entry in the same database transaction. Ledger is append-only. Do not provide an unrestricted direct quantity-setting endpoint. Redis is not authoritative for inventory.

### 3.7 Inter-branch stock transfers

| Method | Endpoint                                          | Access                                                     | Purpose                  |
| ------ | ------------------------------------------------- | ---------------------------------------------------------- | ------------------------ |
| POST   | `/stock-transfers`                                | Authorized business member                                 | Create transfer request  |
| GET    | `/stock-transfers`                                | Authorized business/branch member                          | List permitted transfers |
| GET    | `/stock-transfers/:transferId`                    | Authorized source/destination member                       | Get transfer and events  |
| POST   | `/stock-transfers/:transferId/approve`            | Source Manager assigned to branch/Admin      | Approve                  |
| POST   | `/stock-transfers/:transferId/reject`             | Same approver scope                                        | Reject with reason       |
| POST   | `/stock-transfers/:transferId/cancel`             | Authorized requester/Admin while cancellable | Cancel                   |
| POST   | `/stock-transfers/:transferId/dispatch`           | Authorized source Manager/Staff/Admin        | Dispatch quantity        |
| POST   | `/stock-transfers/:transferId/receive`            | Authorized destination Manager/Staff/Admin   | Record actual receipt    |
| POST   | `/stock-transfers/:transferId/report-discrepancy` | Authorized destination member                              | Report shortage/damage   |

Lifecycle: `REQUESTED → APPROVED → DISPATCHED → RECEIVED`. Alternatives: `REJECTED`, `CANCELLED`, `PARTIALLY_RECEIVED`, `DISCREPANCY`. Source/destination must be different branches in the same business. Approval is by an authorized source-branch Manager, Admin, or Admin. Dispatch deducts source stock; destination stock increases only by accepted actual quantity. Keep event history. Atomic transitions prevent two Managers approving/rejecting the same request.

### 3.8 Mobile barcode POS

| Method | Endpoint                                   | Access                                     | Purpose                                      |
| ------ | ------------------------------------------ | ------------------------------------------ | -------------------------------------------- |
| GET    | `/branches/:branchId/pos/products`         | Admin/assigned Manager/Staff | Search POS products                          |
| GET    | `/branches/:branchId/pos/barcode/:barcode` | Same                                       | Resolve barcode                              |
| POST   | `/branches/:branchId/pos/cart-validation`  | Same                                       | Validate draft cart                          |
| POST   | `/pos/orders`                              | Admin/assigned Manager/Staff | Create POS sale through shared Order Service; optional `customerName` and `customerPhone` |
| GET    | `/pos/orders/:orderId/receipt`             | Authorized order scope                     | Receipt data                                 |
| GET    | `/branches/:branchId/pos/summary`          | Authorized branch reporting scope          | POS summary                                  |

POS orders use source `POS`, require branch and employee actor, and use shared Order Service. Server validates branch, variant, price, discount, and stock. Order/payment/stock/ledger updates must be transactionally consistent. Use idempotency. Camera scanning is client-side; barcode resolution is server-side. Manual search fallback is required.

### 3.9 Storefront, cart, and wishlist

| Method | Endpoint                                                    | Access   | Purpose                    |
| ------ | ----------------------------------------------------------- | -------- | -------------------------- |
| GET    | `/storefront/:businessSlug`                                 | Public   | Store information/settings |
| GET    | `/storefront/:businessSlug/products`                        | Public   | Browse products. Filters: `search`, `categoryId`, `categorySlug`, `branchId`, `minPrice`, `maxPrice`, `inStock`; `sort`: `name`, `name-desc`, `newest`, `price`, `price-desc` |
| GET    | `/storefront/:businessSlug/categories`                      | Public   | Browse categories          |
| GET    | `/storefront/:businessSlug/branches`                        | Public   | Public branches            |
| POST   | `/storefront/:businessSlug/pickup-branches`                 | Public   | Branches that have every item in the bag |
| GET    | `/storefront/:businessSlug/branches/:branchId/availability` | Public   | Public branch availability |
| GET    | `/storefront/:businessSlug/products/:slug`                  | Public   | Product details, with price and stock per branch in `branches` |
| GET    | `/storefront/:businessSlug/products/:slug/reviews`          | Public   | Product reviews and average rating |
| GET    | `/me/reviews/:productId`                                    | Customer | Own review, and whether the customer may write one |
| PUT    | `/me/reviews/:productId`                                    | Customer | Write or replace own review; needs a completed order of the product |
| DELETE | `/me/reviews/:productId`                                    | Customer | Delete own review |
| GET    | `/cart`                                                     | Customer | Own active cart            |
| POST   | `/cart/items`                                               | Customer | Add cart item              |
| PATCH  | `/cart/items/:itemId`                                       | Customer | Change quantity            |
| DELETE | `/cart/items/:itemId`                                       | Customer | Remove item                |
| DELETE | `/cart`                                                     | Customer | Clear cart                 |
| GET    | `/wishlist`                                                 | Customer | Own wishlist               |
| POST   | `/wishlist/items`                                           | Customer | Add wishlist item          |
| DELETE | `/wishlist/items/:itemId`                                   | Customer | Remove wishlist item       |

Delivery policies match an exact city, region, or postal code, or an `ALL` fallback. Branch matches take precedence over business-wide matches; within a scope, postal code takes precedence over city, region, then `ALL`. For overlapping schedules of the same area, the latest-starting active policy wins, allowing a temporary zero-fee promotion to override the normal fee. Policies with the same scope, area, and start time cannot overlap. Admins can manage business-wide and branch policies. Assigned Managers can manage branch policies only for branches they manage.

| Method | Endpoint | Access | Purpose |
| ------ | -------- | ------ | ------- |
| GET | `/businesses/:businessId/delivery-policies` | Admin | List business and branch policies |
| POST | `/businesses/:businessId/delivery-policies` | Admin | Create business-wide or branch policy |
| PATCH | `/businesses/:businessId/delivery-policies/:policyId` | Admin | Update a policy |
| DELETE | `/businesses/:businessId/delivery-policies/:policyId` | Admin | Deactivate a policy |
| GET | `/businesses/:businessId/branches/:branchId/delivery-policies` | Admin/assigned Manager | List branch policies |
| POST | `/businesses/:businessId/branches/:branchId/delivery-policies` | Admin/assigned Manager | Create branch policy |
| PATCH | `/businesses/:businessId/branches/:branchId/delivery-policies/:policyId` | Admin/assigned Manager | Update branch policy |
| DELETE | `/businesses/:businessId/branches/:branchId/delivery-policies/:policyId` | Admin/assigned Manager | Deactivate branch policy |

Guests may browse; MVP checkout requires sign-in. Each customer has one cart and one wishlist per business. Cart changes do not reserve stock; availability and prices are read from current branch inventory. Checkout recalculates prices and availability, then creates an active stock reservation with no time-based expiry. Cancellation, rejection, or delivery failure releases it; order completion consumes it. Customers can access only their own cart/wishlist. Unpublished, inactive, or branch-disabled products cannot be ordered.

`/checkout/quote` and `/checkout` accept optional `items: [{ variantId, quantity }]` together with `branchId`. The order then uses those items and leaves the saved cart alone. Without `items`, the saved cart is used.

Socket.IO sends `order.updated` `{ orderId, status }` to the customer when their order or its payment changes.

### 3.10 Checkout and unified orders

| Method | Endpoint                                   | Access                                              | Purpose                                |
| ------ | ------------------------------------------ | --------------------------------------------------- | -------------------------------------- |
| POST   | `/checkout/quote`                          | Customer                                            | Validate cart/calculate quote          |
| POST   | `/checkout`                                | Customer                                            | Create order and active stock reservation |
| POST   | `/orders`                                  | Internal domain workflow; not a bypass route        | Create through validated Order Service |
| GET    | `/orders`                                  | Admin; scoped Manager/Staff           | List permitted orders                  |
| GET    | `/orders/:orderId`                         | Authorized business/branch member                   | Get order                              |
| GET    | `/me/orders`                               | Customer                                            | Own order list                         |
| GET    | `/me/orders/:orderId`                      | Owning Customer                                     | Own order detail                       |
| POST   | `/orders/:orderId/confirm`                 | Authorized fulfillment branch user                  | Confirm order                          |
| POST   | `/orders/:orderId/reject`                  | Authorized fulfillment branch user                  | Reject; reason required                |
| POST   | `/orders/:orderId/cancel`                  | Customer within policy or authorized employee/Admin | Cancel permitted order                 |
| PATCH  | `/orders/:orderId/status`                  | Authorized fulfillment branch user                  | Valid status transition                |
| GET    | `/orders/:orderId/status-history`          | Owning Customer/authorized business scope           | Status history                         |
| POST   | `/orders/:orderId/verify-pickup`           | Authorized fulfillment branch user                  | Verify code and complete pickup        |
| POST   | `/orders/:orderId/mark-delivered`          | Authorized fulfillment branch user                  | Record delivery completion             |
| POST   | `/orders/:orderId/record-delivery-failure` | Authorized fulfillment branch user                  | Record failure/reason                  |
| GET    | `/orders/:orderId/fulfillment`             | Owning Customer/authorized business member          | Fulfillment details                    |
| PATCH  | `/orders/:orderId/fulfillment`             | Authorized branch user                              | Update permitted fulfillment details   |
| POST   | `/orders/:orderId/pickup-code/resend`      | Owning Customer/authorized branch user              | Resend code under rate limit           |

Each MVP order has one fulfillment branch. Storefront and POS use the same Order Service. Store item/price/variant snapshots. Order and payment statuses are separate. Reject/cancel releases reservation. Paid rejected/cancelled orders enter refund processing. Completed orders are immutable except linked returns/refunds. Pickup requires a selected branch and secure expiring code/OTP. MVP delivery tracking is status-based, not GPS.

### 3.11 Payments and refunds

| Method | Endpoint                              | Access                                     | Purpose                       |
| ------ | ------------------------------------- | ------------------------------------------ | ----------------------------- |
| GET    | `/payments/providers`                 | Public                                     | Online providers that are set up |
| POST   | `/me/orders/:orderId/pay`             | Owning Customer                            | Start or retry an online payment; returns the gateway page |
| POST   | `/me/orders/:orderId/payment-check`   | Owning Customer                            | Ask the gateway for the result |
| GET    | `/me/cards`                           | Customer                                   | Cards saved at Stripe         |
| DELETE | `/me/cards/:cardId`                   | Customer                                   | Remove a saved card           |
| GET    | `/payments/:paymentId`                | Owning Customer/authorized business member | Payment detail/status         |
| GET    | `/orders/:orderId/payments`           | Owning Customer/authorized business member | Order payments                |
| POST   | `/payments/stripe/webhook`            | Stripe only; signature verified            | Process Stripe event          |
| POST   | `/payments/sslcommerz/ipn`            | SSLCOMMERZ; result looked up at SSLCOMMERZ | Process SSLCOMMERZ message    |
| POST   | `/payments/sslcommerz/return`         | Customer's browser, sent by SSLCOMMERZ     | Show the order after payment  |
| POST   | `/payments/:paymentId/record-cash`    | Authorized POS/branch user                 | Record cash collection        |
| POST   | `/payments/:paymentId/verify-offline` | Authorized business/branch user            | Verify offline payment        |
| POST   | `/payments/:paymentId/reconcile`      | Admin                        | Reconcile payment             |
| POST   | `/refunds`                            | Authorized Admin workflow    | Create refund request         |
| GET    | `/refunds`                            | Authorized business member                 | List refunds                  |
| GET    | `/refunds/:refundId`                  | Authorized business member                 | Refund detail                 |
| POST   | `/refunds/:refundId/approve`          | Admin/explicitly authorized Admin  | Approve refund                |
| POST   | `/refunds/:refundId/reject`           | Admin/explicitly authorized Admin  | Reject with reason            |
| POST   | `/refunds/:refundId/process`          | Authorized payment service/Admin workflow  | Submit/record approved refund |
| POST   | `/refunds/:refundId/resolve`          | Admin                              | Record whether an unanswered SSLCOMMERZ refund was sent (`sent`: true or false) |

Gateway payment success/failure is authoritative only after verified server-side callback/webhook. No user can manually mark gateway payment successful. Verify provider signature, store provider event ID, process idempotently, reject invalid transitions, and never trust frontend redirect alone. Do not store card number/CVV. Offline collection must be authorized and audited. Derive order-level payment status from payment transactions. Refunds must be tied to valid payments and audited.

### 3.12 Suppliers, purchase orders, and goods receiving

| Method | Endpoint                                        | Access                                                             | Purpose                            |
| ------ | ----------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------- |
| GET    | `/suppliers`                                    | Admin                                                | List suppliers                     |
| POST   | `/suppliers`                                    | Admin                                                | Create supplier                    |
| GET    | `/suppliers/:supplierId`                        | Admin                                                | Get supplier                       |
| PATCH  | `/suppliers/:supplierId`                        | Admin                                                | Update supplier                    |
| POST   | `/suppliers/:supplierId/deactivate`             | Admin                                                | Deactivate supplier                |
| GET    | `/purchase-orders`                              | Admin; assigned receiving users may view relevant PO | List POs                           |
| POST   | `/purchase-orders`                              | Admin                                                | Create PO                          |
| GET    | `/purchase-orders/:purchaseOrderId`             | Authorized procurement/receiving scope                             | Get PO                             |
| PATCH  | `/purchase-orders/:purchaseOrderId`             | Admin while editable                                 | Update draft PO                    |
| POST   | `/purchase-orders/:purchaseOrderId/approve`     | Admin                                                | Approve PO                         |
| POST   | `/purchase-orders/:purchaseOrderId/cancel`      | Admin                                                | Cancel eligible PO                 |
| POST   | `/goods-receipts`                               | Authorized destination branch Manager/Staff/Admin    | Create receipt against approved PO |
| GET    | `/goods-receipts`                               | Authorized business/branch scope                                   | List receipts                      |
| GET    | `/goods-receipts/:receiptId`                    | Authorized business/branch scope                                   | Get receipt                        |
| POST   | `/goods-receipts/:receiptId/submit`             | Receiving user                                                     | Submit actual quantities           |
| POST   | `/goods-receipts/:receiptId/approve`            | Authorized reviewer                                                | Accept quantities and post stock   |
| POST   | `/goods-receipts/:receiptId/report-discrepancy` | Receiving user/reviewer                                            | Record discrepancy                 |

Only Admin create and authorize POs in MVP. Managers/Staff record physical quantities against approved documents. Stock increases only for accepted quantities through ledger entries. No direct stock-in endpoint may bypass receiving.

### 3.13 Customer profile, addresses, returns

| Method | Endpoint                               | Access                                            | Purpose                           |
| ------ | -------------------------------------- | ------------------------------------------------- | --------------------------------- |
| GET    | `/me/profile`                          | Customer                                          | Own profile                       |
| PATCH  | `/me/profile`                          | Customer                                          | Update own profile                |
| GET    | `/me/addresses`                        | Customer                                          | Own addresses                     |
| POST   | `/me/addresses`                        | Customer                                          | Create address                    |
| GET    | `/me/addresses/:addressId`             | Owner                                             | Get address                       |
| PATCH  | `/me/addresses/:addressId`             | Owner                                             | Update address                    |
| DELETE | `/me/addresses/:addressId`             | Owner                                             | Delete/archive address            |
| POST   | `/me/addresses/:addressId/set-default` | Owner                                             | Set default address               |
| POST   | `/returns`                             | Customer, own eligible order                      | Submit return/exchange request    |
| GET    | `/returns`                             | Customer own records/business users in scope      | List requests; `?mine=true` returns only the caller's own |
| GET    | `/returns/:returnId`                   | Customer owner/authorized business user           | Get request                       |
| POST   | `/returns/:returnId/inspect`           | Authorized branch Staff/Manager                   | Inspect returned item             |
| POST   | `/returns/:returnId/approve`           | Authorized Manager/Admin per policy | Approve                           |
| POST   | `/returns/:returnId/reject`            | Authorized reviewer                               | Reject with reason                |
| POST   | `/returns/:returnId/complete`          | Authorized business user                          | Complete accepted return/exchange |

Return eligibility follows business policy. Do not restock before inspection. Inspection determines sellable/damaged treatment. Refund approval is Admin or explicitly authorized Admin for MVP. Preserve original order/payment/ledger records.

### 3.14 Reports and audit

These endpoints are mounted under `/api/v1/businesses/:businessId`. Date filters use inclusive UTC calendar dates; when omitted, reports cover the last 30 UTC calendar days. Admins can query business-wide data or filter one branch. Managers are limited to active assigned branches. Inventory is paginated and supports `lowStockOnly=true`; audit logs are paginated and can be filtered by date, branch, action, entity type, and actor.

| Method | Endpoint                    | Access                                                     | Purpose             |
| ------ | --------------------------- | ---------------------------------------------------------- | ------------------- |
| GET    | `/reports/business-summary` | Admin                                        | Business KPIs       |
| GET    | `/reports/branch-summary`   | Admin; assigned Manager                      | Branch KPIs         |
| GET    | `/reports/sales`            | Admin; assigned Manager                      | Sales report        |
| GET    | `/reports/inventory`        | Admin; assigned Manager                      | Inventory report    |
| GET    | `/reports/orders`           | Admin; assigned Manager                      | Order report        |
| GET    | `/reports/payments`         | Admin; authorized branch scope               | Payment summary     |
| GET    | `/reports/products`         | Admin; assigned Manager                      | Product performance |
| GET    | `/audit-logs`               | Admin; Manager for permitted branch activity | Search audit logs   |
| GET    | `/audit-logs/:auditLogId`   | Authorized audit scope                                     | Get audit record    |

Admin reporting is business-wide. Manager reporting is limited to assigned branches. Staff gets only explicitly permitted summaries. Audit records are append-only. Validate date/filter parameters and enforce scope.

### 3.15 Notifications

| Method | Endpoint                              | Access             | Purpose                                         |
| ------ | ------------------------------------- | ------------------ | ----------------------------------------------- |
| GET    | `/notifications`                      | Authenticated user | Own notifications                               |
| GET    | `/notifications/unread-count`         | Authenticated user | Unread count                                    |
| PATCH  | `/notifications/:notificationId/read` | Notification owner | Mark one read                                   |
| POST   | `/notifications/read-all`             | Authenticated user | Mark all own notifications read                 |
| DELETE | `/notifications/:notificationId`      | Notification owner | Dismiss/delete own notification where supported |

### 3.16 AI customer support

| Method | Endpoint                                     | Access                                                           | Purpose                    |
| ------ | -------------------------------------------- | ---------------------------------------------------------------- | -------------------------- |
| POST   | `/ai/customer-assistant`                     | Public for catalog/policy; authenticated for own order questions | Submit assistant message   |
| GET    | `/ai/conversations`                          | Authenticated customer                                           | List own conversations     |
| GET    | `/ai/conversations/:conversationId`          | Conversation owner                                               | Get conversation           |
| POST   | `/ai/conversations/:conversationId/messages` | Conversation owner                                               | Continue conversation      |
| DELETE | `/ai/conversations/:conversationId`          | Conversation owner; retention policy applies                     | Close/archive conversation |

Use authoritative product/availability/offer/policy data. Verify customer identity and order ownership before order retrieval. AI cannot modify orders, payments, stock, or policies. Apply rate limits and avoid unnecessary personal data.

### 3.17 Health and operational routes

| Method | Endpoint   | Access                  | Purpose              |
| ------ | ---------- | ----------------------- | -------------------- |
| GET    | `/health`  | Public/infrastructure   | Liveness             |
| GET    | `/ready`   | Internal/infrastructure | Dependency readiness |
| GET    | `/version` | Public/internal         | Build/API version    |

Do not expose credentials, environment variables, connection strings, or detailed dependency errors.

---

## 4. Request and response examples

Examples are illustrative. Final required fields must align with the approved ERD and Zod schemas.

### 4.1 Create branch

`POST /api/v1/branches`

```json
{
  "name": "Downtown Branch",
  "code": "DWT-001",
  "phone": "+8801XXXXXXXXX",
  "address": {
    "line1": "Example Road",
    "city": "Dhaka",
    "country": "Bangladesh"
  }
}
```

### 4.2 Assign a member to a branch

`POST /api/v1/branches/:branchId/assignments`

```json
{
  "businessMemberId": "member_uuid",
  "activeFrom": "2026-12-21T00:00:00.000Z"
}
```

The server derives the role from the target membership. Do not accept a client role override.

### 4.3 Create product with variant

`POST /api/v1/products`

```json
{
  "categoryId": "category_uuid",
  "name": "Example Product",
  "sku": "EXAMPLE-001",
  "description": "Product description",
  "variants": [
    {
      "variantName": "Standard",
      "barcode": "8900000000012",
      "attributes": { "color": "Black" }
    }
  ],
  "images": [
    {
      "url": "https://media.example.com/product-image.webp",
      "sortOrder": 0
    }
  ]
}
```

Image references must come from an approved media upload flow or validated provider reference.

### 4.4 Stock transfer request

`POST /api/v1/stock-transfers`

```json
{
  "sourceBranchId": "source_branch_uuid",
  "destinationBranchId": "destination_branch_uuid",
  "reason": "Replenishment",
  "items": [{ "variantId": "variant_uuid", "requestedQty": 10 }]
}
```

### 4.5 POS sale

`POST /api/v1/pos/orders`

```json
{
  "branchId": "branch_uuid",
  "items": [{ "variantId": "variant_uuid", "quantity": 2 }],
  "discount": { "type": "FIXED", "value": 50 },
  "payment": { "method": "CASH", "amount": 1950 }
}
```

The server recalculates prices and discounts. `amount` is a collection amount to validate, not the authority for order total. Actor identity comes from the authenticated session.

### 4.6 Checkout

`POST /api/v1/checkout`

Pickup:

```json
{
  "fulfillmentType": "PICKUP",
  "branchId": "branch_uuid",
  "paymentMethod": "PAY_AT_PICKUP"
}
```

Delivery:

```json
{
  "fulfillmentType": "DELIVERY",
  "addressId": "customer_address_uuid",
  "paymentMethod": "COD"
}
```

The server reads the authenticated customer's cart, recalculates price/discount/fees, validates stock, selects or validates the fulfillment branch, resolves delivery fees against active delivery policies, snapshots delivery address details, and creates the order and non-expiring stock reservation transactionally. The reservation is released on cancellation, rejection, or delivery failure and consumed when the order completes.

### 4.7 Reject order

`POST /api/v1/orders/:orderId/reject`

```json
{ "reason": "One requested item is unavailable" }
```

Reason is mandatory. Release reservation; if payment was captured, start refund processing.

### 4.8 Pickup verification

`POST /api/v1/orders/:orderId/verify-pickup`

```json
{ "code": "482913" }
```

Do not return the stored code in ordinary order responses. Hash it at rest, expire it, and rate-limit attempts.

### 4.9 Offline payment verification

`POST /api/v1/payments/:paymentId/verify-offline`

```json
{
  "method": "BANK_TRANSFER",
  "reference": "TRANSFER-REFERENCE",
  "amount": 1950,
  "note": "Transfer evidence checked"
}
```

Only supported methods and authorized roles may use this endpoint. Record actor and safe evidence metadata.

### 4.10 Payment webhook

`POST /api/v1/payments/stripe/webhook` and `POST /api/v1/payments/sslcommerz/ipn`

Provider-specific payload. The handler must verify signature (using raw body if required), validate merchant/transaction references, persist a unique provider event ID, process idempotently, validate state transition, update payment and derived order payment status transactionally, then acknowledge according to provider rules. A frontend redirect is not proof of payment.

### 4.11 AI product onboarding

`POST /api/v1/ai/product-onboarding`

```json
{
  "text": "Black wireless headphones with charging case",
  "categoryId": "category_uuid",
  "brandHint": "Example brand",
  "modelHint": "Model hint",
  "imageUrl": "https://images.example.com/headphones.jpg"
}
```

`text` or `imageUrl` is required. The image URL must use HTTPS and cannot target local/private IP literals. Return a job/draft reference and suggestions; do not publish automatically. The Admin approval request supplies `sku`, `variants` (`variantName`, `basePrice`, optional attributes/barcode/costPrice), and optional review note.

### 4.12 AI customer assistant

`POST /api/v1/ai/customer-assistant`

```json
{
  "businessSlug": "example-store",
  "conversationId": null,
  "message": "Do you have this product available for pickup?"
}
```

Order-specific questions require authentication and server-side order ownership verification.

---

## 5. Authorization matrix

| Capability | Admin | Manager | Staff | Customer |
| --- | ---: | ---: | ---: | ---: |
| Business settings | ✓ | — | — | — |
| Create/manage branches | ✓ | — | — | — |
| Manage another Admin membership | ✓ | — | — | — |
| Manage own Admin membership/role through Admin management | — | — | — | — |
| Manage Manager/Staff memberships | ✓ | Limited Staff suspension | — | — |
| Branch assignment management | ✓ | — | — | — |
| Master catalog/category/variant | ✓ | Request only | — | — |
| Branch assortment/availability | ✓ | Assigned branch | View | Public availability |
| Global offers | ✓ | — | — | View active |
| Permitted branch offers | ✓ | Assigned branch | — | View active |
| Business-wide inventory | ✓ | — | — | — |
| Assigned branch inventory | ✓ | ✓ | ✓ | Availability only |
| Purchase orders | ✓ | — | — | — |
| Goods receiving | ✓ | Assigned branch | Assigned branch | — |
| Stock transfer request | ✓ | Assigned branch | Assigned branch | — |
| Transfer approval | ✓ | Assigned source branch | — | — |
| Transfer dispatch/receive | ✓ | Assigned branch | Assigned branch | — |
| POS/barcode | ✓ | Assigned branch | Assigned branch | — |
| Business-wide orders | ✓ | — | — | Own only |
| Branch order processing | ✓ | Assigned branch | Assigned branch | — |
| Offline payment collection/verification | ✓ | Assigned branch | Permitted workflow | — |
| Manually mark gateway payment paid | — | — | — | — |
| Refund approval | Explicitly authorized | — | — | — |
| Business analytics/audit | ✓ | — | — | — |
| Branch analytics | ✓ | Assigned branch | Limited | — |
| Own profile/cart/wishlist | Self-service | Self-service | Self-service | ✓ |

All `Limited` permissions are workflow-specific, not general access. Admin self-service profile/password/security operations are distinct from Admin membership-management operations.

---

## 6. Domain enums and lifecycle contracts

Final enum definitions must be shared between Prisma, backend Zod schemas, and frontend types.

```text
BusinessRole: ADMIN | MANAGER | STAFF
MembershipStatus: ACTIVE | SUSPENDED | DEACTIVATED | REMOVED
AssignmentStatus: ACTIVE | ENDED

ProductStatus: DRAFT | ACTIVE | INACTIVE | ARCHIVED
OfferStatus: DRAFT | SCHEDULED | ACTIVE | EXPIRED | INACTIVE
CatalogChangeRequestStatus: PENDING | APPROVED | REJECTED | CANCELLED

InventoryMovementType:
  PURCHASE_RECEIPT | POS_SALE | ORDER_RESERVATION | RESERVATION_RELEASE
  | TRANSFER_DISPATCH | TRANSFER_RECEIPT | RETURN_RESTOCK | STOCK_ADJUSTMENT
StockAdjustmentStatus: PENDING | APPROVED | REJECTED | CANCELLED
StockTransferStatus:
  REQUESTED | APPROVED | REJECTED | DISPATCHED | PARTIALLY_RECEIVED
  | RECEIVED | DISCREPANCY | CANCELLED

OrderSource: ONLINE | POS
FulfillmentType: DELIVERY | PICKUP
OrderStatus:
  PENDING_BRANCH_CONFIRMATION | CONFIRMED | PROCESSING | READY_FOR_PICKUP
  | OUT_FOR_DELIVERY | COMPLETED | REJECTED | CANCELLED | EXPIRED | DELIVERY_FAILED

PaymentMethod: CASH | COD | PAY_AT_PICKUP | ONLINE
PaymentStatus: PENDING | PAID | FAILED | REFUND_PENDING | REFUNDED
ReturnStatus: REQUESTED | APPROVED | REJECTED | INSPECTED | COMPLETED | CANCELLED
RefundStatus: PENDING | APPROVED | REJECTED | PROCESSING | COMPLETED | FAILED
```

---

## 7. Cross-cutting validation and business rules

### 7.1 Business and membership

- Membership references a valid user/business.
- Current model allows one business membership/role per user per business.
- Any active Admin may manage another Admin membership, subject to self-protection and last-active-Admin safeguards.
- At least one active Admin must remain in every business; multiple active Admins are allowed.
- Admin membership changes are atomic, audited, and protected by the last-active-Admin invariant.
- Suspended/deactivated memberships cannot use protected REST or Socket.IO resources.

### 7.2 Branch assignments

- Assignment membership and branch belong to same business.
- Prevent duplicate active assignment for the same member/branch.
- Admins need no branch assignment.
- Manager/Staff require active assignment.
- Reassignment must not rewrite historical transaction ownership or branch.

### 7.3 Catalog and pricing

- SKU/barcode/product slug unique within business.
- Variant belongs to product/business.
- Branch product belongs to same business as branch/product.
- Server owns price/discount calculation.
- Validate offer dates and discount limits.
- Archive records referenced by historical orders.

### 7.4 Inventory

- Balance update and ledger insert occur in one transaction.
- Use row locks or atomic conditional updates for concurrent operations.
- Available stock cannot be negative.
- Checkout is idempotent. Stock reservations do not expire by time; order transitions release or consume them.
- Returned stock is not sellable before inspection.
- Ledger entries are append-only.

### 7.5 Orders

- MVP checkout requires authenticated customer.
- Recalculate price, discount, delivery fee, and total server-side.
- Validate stock and create reservation/order transactionally.
- One fulfillment branch per MVP order.
- Rejection/cancellation releases reservation.
- Paid rejected/cancelled order enters refund workflow.
- Completed order is immutable; use return/refund workflow.
- Validate every state transition and record status history.
- Rejection requires reason; pickup requires valid OTP/code.

### 7.6 Payments

- Verify provider webhook signature and unique event ID.
- Process events idempotently.
- Frontend redirect is not payment proof.
- Offline collection requires authorized actor and audit.
- Derive order payment status from payment transactions.
- Refund must reference eligible captured payment and be audited.

### 7.7 AI

- Validate file type/size, request length, and provider output.
- AI product draft requires human review and Admin approval.
- AI assistant cannot mutate order/payment/inventory.
- Verify customer and order ownership before order-specific context.
- Do not send secrets or unnecessary personal data to providers.

---

## 8. Socket.IO event contract

Socket.IO complements REST; PostgreSQL remains the source of truth. Emit only after transaction commit.

### 8.1 Rooms

| Room                    | Authorized members                                            |
| ----------------------- | ------------------------------------------------------------- |
| `business:{businessId}` | Active Admin                                    |
| `branch:{branchId}`     | Active assigned Managers/Staff and authorized business admins |
| `user:{userId}`         | That authenticated user                                       |

Server authenticates sockets and authorizes room joins. A client cannot join by merely submitting a branch/business ID.

### 8.2 Events

| Event                           | Recipient                           | Trigger                  |
| ------------------------------- | ----------------------------------- | ------------------------ |
| `inventory.updated`             | Authorized branch/business rooms    | Committed stock movement |
| `order.created`                 | Fulfillment branch                  | New online/POS order     |
| `order.status_updated`          | Customer and fulfillment branch     | Valid order transition   |
| `stock_transfer.requested`      | Source branch approvers             | Transfer request         |
| `stock_transfer.updated`        | Source/destination authorized rooms | Transfer change          |
| `notification.created`          | Target user                         | Notification created     |
| `staff.status_changed`          | Authorized admins/assigned Manager  | Staff status change      |
| `membership.assignment_changed` | Affected user/authorized admins     | Assignment change        |

Suggested event envelope:

```json
{
  "eventId": "event_uuid",
  "type": "order.status_updated",
  "businessId": "business_uuid",
  "branchId": "branch_uuid",
  "resourceId": "order_uuid",
  "occurredAt": "2026-12-20T12:00:00.000Z",
  "data": { "orderStatus": "CONFIRMED" }
}
```

Do not broadcast secrets, payment credentials, pickup codes, or unnecessary personal information. After an event, clients refetch authoritative details through REST.

---

## 9. Audit requirements

Record at minimum: business settings; branch changes; Admin membership changes; Manager/Staff changes and suspensions; assignment changes; catalog/offer changes; catalog request decisions; stock adjustment/receiving/transfer events; POS sales and order transitions; offline payment collection/verification/reconciliation; refund decisions and processing.

Recommended fields:

```text
id, businessId, branchId(nullable), actorUserId,
actorBusinessMemberId(nullable), action, entityType, entityId,
reason(nullable), metadataSafe(JSON), createdAt
```

Audit is append-only. Never log passwords, tokens, card data, CVV, payment secrets, or pickup OTP values. IP/user-agent capture is optional and should be privacy-reviewed.

---

## 10. Suggested Express module structure

```text
apps/api/src/
├── modules/
│   ├── auth/
│   ├── business/
│   ├── branches/
│   ├── memberships/
│   ├── catalog/
│   ├── ai-product-onboarding/
│   ├── inventory/
│   ├── transfers/
│   ├── pos/
│   ├── storefront/
│   ├── cart/
│   ├── checkout/
│   ├── orders/
│   ├── payments/
│   ├── fulfillment/
│   ├── suppliers/
│   ├── purchase-orders/
│   ├── goods-receipts/
│   ├── customers/
│   ├── returns/
│   ├── refunds/
│   ├── reports/
│   ├── audit/
│   ├── notifications/
│   └── ai-assistant/
├── middleware/
│   ├── authenticate.ts
│   ├── validate.ts
│   ├── authorize-business.ts
│   ├── authorize-branch.ts
│   ├── rate-limit.ts
│   └── error-handler.ts
├── shared/
│   ├── permissions/
│   ├── errors/
│   ├── schemas/
│   ├── pagination/
│   └── utils/
└── server.ts
```

Each module should separate routes, controller, service, validation schema, and repository where useful. Business rules belong in services, not directly in route handlers.

---

## 11. Required integration/security tests

### Authentication and governance

1. Unauthenticated caller cannot access protected endpoints.
2. An Admin can create and manage another Admin membership.
3. An Admin cannot suspend, deactivate, remove, or change their own Admin membership/role through membership-management endpoints.
4. A business cannot be left with zero active Admins, including under concurrent membership-management requests.
5. Cross-business Admin membership management is rejected.
6. All Admin membership changes are audited.
7. Suspended/deactivated member cannot use protected APIs or restricted Socket.IO rooms.

### Branch authorization

7. Manager cannot read/write unassigned branch.
8. Staff cannot read/write unassigned branch.
9. Multi-branch Manager can operate within each active assignment.
10. Multiple Managers can be assigned to one branch.
11. Ending assignment blocks future access but preserves history.
12. Admin can operate any business branch without dummy assignment.

### Catalog and inventory

13. Duplicate SKU/barcode in business is rejected.
14. Cross-business branch/product references are rejected.
15. Client price/discount cannot override server calculation.
16. Concurrent sale/reservation cannot make available stock negative.
17. Balance and ledger update commit/rollback together.
18. Ledger cannot be edited/deleted through normal APIs.

### Transfers and receiving

19. Cross-business transfer is rejected.
20. Unauthorized destination user cannot approve source transfer.
21. Only source-branch authorized Manager/Admin can approve.
22. Retries do not duplicate approval, dispatch, receipt, or stock movement.
23. Destination stock increases only by accepted received quantity.
24. Discrepancy is retained for review.

### POS, orders, and payments

25. POS sale uses shared Order Service and deducts correct branch stock.
26. Idempotency prevents duplicate POS sale/checkout.
27. Customer cannot read another customer's order.
28. Branch user cannot process another branch's order.
29. Invalid order transition is rejected.
30. Rejection requires reason and releases reservation.
31. Pickup cannot complete with invalid/expired/over-attempted code.
32. Gateway payment cannot be marked paid by frontend or employee endpoint.
33. Invalid webhook signature is rejected.
34. Duplicate provider event is processed only once.
35. Refund cannot exceed eligible captured amount or bypass approval.

### AI, reports, and notifications

36. AI product output remains draft until Admin approval.
37. AI assistant cannot access another customer's order.
38. AI assistant cannot mutate order/payment/inventory.
39. Manager reports contain only assigned branch data.
40. Unauthorized Socket.IO room join is rejected.
41. Secrets and pickup codes are absent from API responses, logs, and events.

---

## 12. MVP implementation priority

### Phase 1 — Foundation

Auth/session; business/membership; Admin governance; branches/assignments; authorization middleware; audit foundation.

### Phase 2 — Catalog and inventory

Categories/products/variants; branch product config; inventory balances/ledger; adjustments; barcode lookup; basic stock transfers.

### Phase 3 — POS and commerce

POS order; storefront; cart/wishlist; checkout/reservations; unified order lifecycle; pickup/delivery status.

### Phase 4 — Payments and procurement

Sandbox gateway/webhook; offline collection; suppliers/POs; goods receipt; returns/refunds.

### Phase 5 — Operations and AI

Reports/audit search; notifications/Socket.IO; AI product onboarding; AI customer assistant.

Do not implement a route before its data model, permission rule, and acceptance criteria are agreed.

---

## 13. Decisions to confirm before implementation

The architecture does not specify every provider/field-level detail. Confirm:

1. Payment gateway and signature/webhook protocol.
2. Currency, tax, delivery-fee, and discount calculation rules.
3. Product/variant attribute schema and image upload lifecycle.
4. Password reset/email verification provider.
5. One cart per customer/business; cart is reused after successful checkout.
6. Checkout stock reservations have no time-based expiry; order transitions release or consume them.
7. Return eligibility windows and approval authority by return type.
8. Offline bank-transfer evidence upload and dual approval requirements.
9. Business settings and branch service-area representation.
10. Whether session listing/revocation and health/version endpoints are MVP requirements.

These open decisions do not permit omission of workflows already established in System Architecture v2.0.

---

## 14. Final API design principles

1. One REST API, one modular monolith, and one shared domain/service layer.
2. Enforce business and branch scope on the backend for every protected route.
3. Admin governance permits multiple equal-authority Admins and always preserves at least one active Admin.
4. Managers/Staff operate only in actively assigned branches.
5. Admins perform permitted operations business-wide.
6. Online and POS orders share order and inventory services.
7. Inventory is transactional and ledger-backed.
8. Gateway payment status comes only from verified provider events.
9. Order status and payment status remain separate.
10. AI assists but does not make authoritative business changes.
11. Socket.IO events follow committed database changes and never replace REST reads.
12. Historical orders, payments, inventory ledger, transfers, and audit records are preserved.
13. Every endpoint has validation, authorization, business-rule checks, and tests.
14. No route may bypass an approved workflow for frontend convenience.

**Success criterion:** a customer can place an order, the correct branch can process it, inventory remains accurate, payments are verified safely, and authorized business members can control operations without crossing business or branch boundaries.
