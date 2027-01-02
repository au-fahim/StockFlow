# Account, assistant, notification and return modules

How these backend modules work together. [api-documentation.md](api-documentation.md) lists their endpoints, and [backend/README.md](../backend/README.md) explains how to run and test them.

| Module | Folder in `backend/src/app/modules` |
| --- | --- |
| Registration, sign-in and sessions | `auth` |
| Profile and addresses | `customers` |
| Notifications | `notifications` |
| Customer orders, returns and refunds | `returns` |
| Shopping assistant | `assistant` |

## Sessions

- `requireAuth` reads the access cookie, loads the user, their active memberships and branches, and refuses ended sessions.
- A suspended or deactivated person loses access on their next request.
- Google sign-in is for customers only. If a customer later joins the team, their Google session stops working.

## Notifications

Call `NotificationService.notify()` after the transaction is saved. It stores the notification and sends `notification.created` to people who are online. `NotificationService.branchUserIds()` returns the people to tell at a branch.

Notifications exist for customer cancellations, returns, online payments and expired orders. New orders and stock transfers do not create one yet.

## Returns and refunds

1. A customer asks to return items of a completed order, within the return window. It is 30 days, or the number an Admin sets in the business settings.
2. A branch member records each item as sellable or damaged.
3. A Manager or Admin approves or rejects the return. Approving puts the stock back with a ledger entry and opens a refund.
4. An Admin approves and sends the refund.

- A refund can never be more than what is left of the payment.
- Cancelling, rejecting or failing to deliver a paid order also opens a refund.
- Online payments are refunded through Stripe or SSLCOMMERZ. Cash refunds are recorded, and the branch returns the money.
- If SSLCOMMERZ does not answer a refund, an Admin checks its merchant panel and records the result.

## Shopping assistant

- It answers from the product list, the store policy and the signed-in customer's own orders.
- It has no tools and cannot change anything. Attempts to change its rules are refused.
- Without an AI provider, it gives simple built-in answers.
- Chats are saved only for signed-in users.

## Catalog cache

The assistant keeps product answers for 30 seconds in Redis. Call `invalidateCatalog()` after a change that should show sooner. The cache is never used to check stock.

## Not built

- Email messages about orders and returns
- Pictures in a return request
- Exchanging an item. Customers return it and order again
