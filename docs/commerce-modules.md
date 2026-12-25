# Stock, orders, POS, checkout and payments (Arafat)

Tasks: SF-003, SF-102, SF-114, SF-121, SF-122, SF-123A, SF-124, SF-107, SF-126, SF-127, SF-129. Everything here is backend only.

## Routes

All routes start with `/api/v1`.

| Area | Routes |
|---|---|
| Stock | `GET /branches/:branchId/inventory`, `/inventory/:variantId`, `/inventory-ledger` |
| POS | `GET /branches/:branchId/pos/products?search=`, `/pos/barcode/:barcode`, `POST /branches/:branchId/pos/cart-validation`, `POST /pos/orders`, `GET /pos/orders/:orderId/receipt` |
| Checkout | `POST /checkout/quote`, `POST /checkout` |
| Orders | `GET /orders`, `/orders/:orderId`, `/status-history`, `/payments`; `POST` `/confirm`, `/reject`, `/cancel`, `/mark-delivered`, `/record-delivery-failure`, `/pickup-code/resend`, `/verify-pickup`; `PATCH /status` |
| Payments | `POST /payments/create-intent`, `GET /payments/:paymentId`, `POST /payments/:paymentId/record-cash`, `POST /payments/webhook/:provider` |

- `POST /checkout` and `POST /pos/orders` need an `Idempotency-Key` header. Create one key per attempt and send the same key when retrying.
- Checkout reads the customer's saved cart. While the cart API does not exist, send `items: [{ variantId, quantity }]` instead.
- Money is returned as text, such as `"1060.00"`.

## Using this code

```ts
// 1. Access: checks the role, the branch assignment and that the branch is in the same business
const { member, branch } = await requireBranchPermission(currentUser(req), 'transfer.approve', branchId);

// 2. Stock: inside your own transaction
await prisma.$transaction(async (tx) => {
  await InventoryService.deduct(tx, context, lines, 'TRANSFER_OUT');
  // save your own record and call auditLog(tx, ...) here
});

// 3. After the transaction
await InventoryService.stockChanged(businessId, branchId, variantIds);
```

| Owner | Use |
|---|---|
| Hasib (transfers) | `deduct(..., 'TRANSFER_OUT')` on dispatch and `receive(..., 'TRANSFER_IN')` on receipt. After a suspension or assignment change, call `refreshUserRooms(userId)`. |
| Fahim (receiving, listings, offers) | `receive(..., 'RECEIPT')` for accepted quantities. Checkout and POS already use `branch_products` and `offers`. |
| Asraf (adjustments, order screens) | `adjust(...)` after approval. Live events: `inventory.updated`, `order.created`, `order.status_updated`. |
| Yousuf (storefront, POS screens) | The POS, checkout and order routes above. |

## Rules chosen here

The team can change any of these.

| Rule | Value |
|---|---|
| Unpaid online order expires | 30 minutes |
| Order waiting for the branch expires | 24 hours |
| Pickup code | 6 digits, 48 hours, 5 attempts. Only the customer can get it, from `/pickup-code/resend`. |
| POS discount limit | 10%. Business setting `maxPosDiscountPercent`. |
| Delivery fee | 0. Business setting `deliveryFee`. |
| Delivery area | Branch `deliveryCoverage`, such as `{ "cities": ["Dhaka"] }`. Empty means everywhere. |
| Product with no branch listing | Sold at every branch, at the base price |
| Several offers on one product | The best single offer applies |
| Cancelling | Customers until the branch confirms. After that, only Managers and Admins. |

## Online payment

- **Stripe:** set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. Send the `checkout.session.*` events to `/api/v1/payments/webhook/stripe`.
- **Without a Stripe account (local only):** start a payment as the customer, then run `npm run dev:pay -- ORD-1003`.
- Only a signed provider event can mark an online payment as paid. If a paid order is rejected, cancelled or expired, a refund opens for an Admin to approve.

## Not done

- Completing a refund records it, but does not send money back through Stripe.
- The Stripe connection has not been tested against a real Stripe account.
- `/payments/:paymentId/verify-offline`, `/reconcile`, `/orders/:orderId/fulfillment` and the POS summary are not built.
