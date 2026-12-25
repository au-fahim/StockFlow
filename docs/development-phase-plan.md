# StockFlow Development Phase Plan

**Version:** 3.1. Progress added from GitHub on 26 December. The 7-day deadline has not changed.  
**Status:** Arafat's backend work for Phases 1 to 5 is built and tested, and waits for review.  
**Built from:** [Team plan](team-plan.md), StockFlow ERD (51 tables), [system architecture](system-architecture.md) v2.1, [API documentation](api-documentation.md)

The plan covers 7 days of about 9 working hours, using AI tools for most first drafts. Arafat's Day 1 work is finished, and everyone else starts on Day 2. Each person builds and tests their own part. "Ready by" gives the day and the working hour within it.

## 1. Where the project stands

Checked against GitHub on 26 December. "Merged" means it is on `development`.

| Member | Done | Left |
|---|---|---|
| **Arafat** | Built, waiting for review: database tables, permissions, stock engine, orders, POS API, checkout, payments, pickup and delivery, live updates, order expiry | QA-401 security check, after the demo is deployed |
| **Fahim** | Merged: architecture v2.1, with one Admin role | Product API and screens, branch listings, offers, suppliers and purchase orders, AI product adding |
| **Hasib** | Merged: business API, adding Admins, category API (SF-111, planned for Fahim) | Branches, staff, assignments, suspensions, audit log viewer, stock transfers |
| **Asraf** | Nothing merged yet | Admin dashboard, stock, order and report screens |
| **Aflazur** | Merged: login and sessions, customer pages, AI assistant, notifications, returns and refunds, CI, deployment settings | Deploying to Render, once the team has an account |
| **Yousuf** | Nothing on GitHub yet | Storefront API, cart, checkout screens, order tracking, POS screens |

**Most urgent:** the branch and staff API (Hasib) and the product API (Fahim). Without them, branches, staff and products exist only in the demo data, and most screens cannot be finished.

### Changes since version 3.0

1. **There is no Primary Admin.** All Admins have equal authority, so Admin handover is dropped from SF-106 and the ERD now has 51 tables.
2. **All 51 tables exist** on Arafat's branch, plus a table for login sessions.
3. **Login is Aflazur's version.** Arafat's earlier login code is not used.

## 2. Decisions needed

Work can start with the proposed defaults. Each one is needed by the phase shown. The Phase 1 defaults are already in use.

| Decision | Proposed default | Needed by |
|---|---|---|
| Repository layout | Keep `frontend/` and `backend/`. Do not move to `apps/`. | Phase 1 |
| Versions | Keep what the backend uses: Node 24, PostgreSQL 17, Redis 8 | Phase 1 |
| Integration branch name | Keep `development`, which already exists, and use that name in the workflow guide | Phase 1 |
| Session handling | JWT access and refresh tokens in HttpOnly cookies. Sessions in PostgreSQL so logout can end them. | Phase 1 |
| Password reset by email | Leave out of the MVP | Phase 1 |
| Currency, tax and delivery fee | BDT, no tax, one flat delivery fee per business | Phase 3 |
| Reservation expiry | 30 minutes for unpaid online payment, 24 hours for orders waiting on branch confirmation | Phase 4 |
| Payment gateway | Stripe test mode, because its webhooks are signed. Built this way; it still needs an account and keys. | Phase 4 |
| Pickup code | 6 digits, valid 48 hours, 5 attempts | Phase 5 |
| AI provider | OpenAI or Gemini: Fahim and Aflazur choose one together | Phase 3 |

## 3. Phases at a glance

| Phase | Days | Arafat delivers | The team can then |
|---|---|---|---|
| 1. Platform and access (done) | 1 | Backend foundation, login, permissions | Build protected routes |
| 2. Data model and stock core | 2 | All 51 tables, seed data, inventory engine | Build transfers, stock screens, cart |
| 3. Order engine and POS | 3–4 | Order service, payment records, POS API | Build POS screens and order tracking |
| 4. Checkout and payments | 4–5 | Checkout with reservations, live updates, payment gateway | Build checkout screens and order queue |
| 5. Fulfilment and hardening | 6 | Pickup code, delivery, expiry job | Finish returns, run full tests |
| 6. Release | 7 | Security check and bug fixes | Test, rehearse and release v1.0.0 |

**Critical path:** SF-001 → SF-101A → SF-102 → SF-003 → SF-114 → SF-121 → SF-122 → SF-123A → SF-124 → SF-126 → SF-127 → SF-128. Every step except the last is Arafat's, so a delay there delays the demo by the same amount.

**Checkpoints:** the team reviews progress at the end of Day 3 and Day 5, and cuts work using the list in team plan section 5. By the end of Day 3, login, branches, products and the inventory engine should work, and the order service should be almost finished. By the end of Day 5, a POS sale, checkout and online payment should work.

## 4. Workload

| Member | Phase 1 | Phase 2 | Phase 3 | Phase 4 | Phase 5 | Phase 6 | Tasks | Hours |
|---|---|---|---|---|---|---|---|---|
| **Arafat Sany** | SF-001, SF-004, SF-101A, SF-102 | SF-003, SF-114 | SF-121, SF-122, SF-123A | SF-124, SF-107, SF-126 | SF-127, SF-129 | QA-401 | 15 | 57 |
| Ashraf Uddin Fahim | — | SF-002, SF-111, SF-112 | SF-113, SF-115, SF-141 | SF-119, SF-137 | — | — | 8 | 33 |
| Abdul Hasib | — | SF-103, SF-104, SF-106 | SF-117, SF-118 | SF-150 | — | — | 6 | 27 |
| Asraf Uddin | — | SF-005, SF-105 | SF-116, SF-151 | SF-153, SF-125, SF-142, SF-155 | — | — | 8 | 30 |
| Aflazur Rahaman | — | SF-101B, SF-132 | SF-110, SF-109, SF-138 | SF-108 | SF-128 | SF-152 | 8 | 31.5 |
| Yousuf Showrov | — | QA-004, SF-131 | SF-133, SF-134, SF-136 | SF-123B, SF-135, SF-154 | — | — | 8 | 27 |

## 5. Phase details

### Phase 1: Platform and access (Day 1, Arafat's part done)

| Owner | Tasks starting in this phase | Ready by |
|---|---|---|
| Arafat | SF-001 Backend foundation on the existing scaffold<br>SF-004 API contract freeze (docs/api-documentation.md)<br>SF-101A Authentication core: register, login, logout, refresh, me<br>SF-102 Authorization middleware: RBAC + business/branch scoping helpers | Built<br>Built<br>Built<br>Built |

**Built**

1. SF-001: response envelope and error codes, Zod validation, config check at startup, `/health` and `/ready`, test runner with its own database.
2. SF-004: enum names settled in the API document. Each developer still needs to confirm their own section.
3. SF-101A: `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/refresh` and `GET /auth/me`. Login is rate limited, and suspended users are rejected.
4. SF-102: `requireBusinessPermission`, `requireBranchPermission`, `branchScope`, and the permission set for each role.

**Done when**

- Login, refresh and logout work with secure cookies, and a logged-out refresh token is rejected.
- A Manager gets 403 on an unassigned branch, even when sending that branch's ID.
- An Admin can use any branch in their business without an assignment.
- Every guard has unit tests, and the build passes.

### Phase 2: Data model and stock core (Day 2)

| Owner | Tasks starting in this phase | Ready by |
|---|---|---|
| Arafat | SF-003 Prisma schema completion (51 tables) + demo seed data<br>SF-114 Inventory core: balance + ledger service (reserve, release, deduct, receive) | Built<br>Built |
| Fahim | SF-002 GitHub setup: rulesets, CODEOWNERS, templates, CI workflow, labels, board<br>SF-111 Categories API (tree) + admin UI<br>SF-112 Products, variants and images API (Cloudinary) | Day 2, hour 3<br>Day 2, hour 4.5<br>Day 2, hour 9 |
| Hasib | SF-103 Business, branch, member and branch-assignment APIs<br>SF-104 Audit log writer service + GET /audit-logs<br>SF-106 Suspensions | Day 2, hour 6<br>Day 2, hour 7.5<br>Day 3, hour 3 |
| Asraf | SF-005 Web app shell, route groups, shared UI kit and API client<br>SF-105 Admin dashboard UI: branches, members, assignments | Day 2, hour 4.5<br>Day 3, hour 1.5 |
| Aflazur | SF-101B Take over authentication: review, remaining routes and session management<br>SF-132 Customer sign-up/login pages, profile and addresses | Day 2, hour 3<br>Day 2, hour 9 |
| Yousuf | QA-004 Browser test setup (Playwright) for the whole team<br>SF-131 Public storefront API + catalog pages (home, category, search, filters) | Day 2, hour 3<br>Day 2, hour 9 |

**Arafat's work**

1. SF-003: add the missing tables and write the seed data.
2. SF-114: `reserve`, `release`, `deduct` and `receive`, each taking the caller's transaction. Every call updates the balance and writes a ledger row together. Read routes: `GET /branches/:branchId/inventory` and `/inventory-ledger`.

**Done when**

- Migrations run on an empty database, and the seed can be run twice safely.
- A business can have several Admins with equal authority.
- With 10 units in stock, 20 reservations at once give exactly 10 successes.
- If the ledger write fails, the balance change is rolled back.

### Phase 3: Order engine and POS (Days 3–4)

| Owner | Tasks starting in this phase | Ready by |
|---|---|---|
| Arafat | SF-121 Shared Order Service core (create, number, idempotency, status machine)<br>SF-122 Payment records + offline collection (cash, COD, pay at pickup)<br>SF-123A POS API: product search, barcode lookup, cart validation, sale, receipt data | Built<br>Built<br>Built |
| Fahim | SF-113 Product management UI (list, create/edit product and variants, images)<br>SF-115 Branch product listing API + manager UI (availability, price override)<br>SF-141 Suppliers, purchase orders and goods receiving (API + UI) | Day 3, hour 4.5<br>Day 3, hour 7.5<br>Day 4, hour 4.5 |
| Hasib | SF-117 Stock transfer workflow API (request, approve/reject, dispatch, receive)<br>SF-118 Stock transfer UI | Day 3, hour 9<br>Day 4, hour 4.5 |
| Asraf | SF-116 Branch inventory UI + stock adjustment requests<br>SF-151 Reports API + Admin and Manager dashboards | Day 3, hour 6<br>Day 4, hour 3 |
| Aflazur | SF-110 Shared dev deployment + automatic deploy from development<br>SF-109 Redis: catalog caching with invalidation + rate limiting<br>SF-138 AI shopping assistant: grounded answers, own-order status, chat widget | Day 3, hour 3<br>Day 3, hour 6<br>Day 4, hour 4.5 |
| Yousuf | SF-133 Product detail page: variants, price, offers, branch availability<br>SF-134 Cart and wishlist API + UI<br>SF-136 Customer "My orders" and order tracking page | Day 3, hour 1.5<br>Day 3, hour 6<br>Day 4, hour 1.5 |

**Arafat's work**

1. SF-121: `createOrder()`, order numbers, idempotency keys, item snapshots, the status rules from architecture section 9.1, and the confirm, reject and cancel routes.
2. SF-122: payment records, `POST /payments/:paymentId/record-cash`, and order payment status worked out from the payment rows.
3. SF-123A: POS product search, `GET /branches/:branchId/pos/barcode/:barcode`, cart validation, `POST /pos/orders` and receipt data.

**Done when**

- A POS sale creates the order, payment, stock deduction and ledger row in one transaction.
- Sending the same sale twice creates one order.
- A price or discount changed in the browser is ignored or rejected.
- Every allowed and forbidden status change has a test.

### Phase 4: Checkout and payments (Days 4–5)

| Owner | Tasks starting in this phase | Ready by |
|---|---|---|
| Arafat | SF-124 Checkout API: price recalculation, branch selection, stock reservation<br>SF-107 Socket.IO gateway + emit-after-commit helper<br>SF-126 Online payment gateway (sandbox): create intent + verified webhook | Built<br>Built<br>Built |
| Fahim | SF-119 Offers (global and branch) + catalog change requests<br>SF-137 AI product onboarding: upload, structured draft, review and approve | Day 4, hour 9<br>Day 5, hour 6 |
| Hasib | SF-150 Audit log viewer + security hardening | Day 4, hour 9 |
| Asraf | SF-153 Inventory report + low-stock indicators across branches<br>SF-125 Branch order queue UI: verify, confirm or reject with reason, status updates<br>SF-142 Real-time inventory events + storefront availability refresh<br>SF-155 UI polish, accessibility and mobile responsiveness | Day 4, hour 6<br>Day 5, hour 4.5<br>Day 5, hour 6<br>Day 5, hour 9 |
| Aflazur | SF-108 Notifications: table, API, in-app bell, optional email | Day 5, hour 6 |
| Yousuf | SF-123B Mobile POS screens: branch select, barcode scan, cart, cash sale, receipt<br>SF-135 Checkout UI: delivery/pickup, branch picker, address, payment method<br>SF-154 POS polish: receipt print/share, offline-safe retry, performance | Day 4, hour 7.5<br>Day 5, hour 4.5<br>Day 5, hour 6 |

**Arafat's work**

1. SF-124: `POST /checkout/quote` and `POST /checkout`, with server-side pricing, branch choice by stock and delivery area, and timed stock reservation.
2. SF-107: Socket.IO server that checks the session and decides which rooms a user may join.
3. SF-126: `POST /payments/create-intent` and `POST /payments/webhook/:provider`, with signature checks and stored event IDs.

**Done when**

- Checkout reserves stock at one branch, and a rejected order releases it.
- Only a verified webhook can mark an online payment as paid.
- An invalid signature is rejected, and a repeated event is processed once.
- A paid order that is rejected goes to refund processing.
- A user cannot join the live updates of a branch they are not assigned to.

### Phase 5: Fulfilment and hardening (Day 6)

| Owner | Tasks starting in this phase | Ready by |
|---|---|---|
| Arafat | SF-127 Fulfillment: pickup OTP and delivery status flow<br>SF-129 Reservation expiry job (orders to EXPIRED, stock released) | Built<br>Built |
| Aflazur | SF-128 Returns, cancellations and refunds | Day 6, hour 9 |

**Arafat's work**

1. SF-127: hashed pickup code, `POST /orders/:orderId/verify-pickup`, and the delivery status routes.
2. SF-129: a job that releases expired reservations and is safe to run twice.

**Done when**

- A wrong, expired or over-used pickup code cannot complete an order.
- Completing an online order moves stock from reserved to sold, with a ledger row.

### Phase 6: Release (Day 7)

| Owner | Tasks starting in this phase | Ready by |
|---|---|---|
| Arafat | QA-401 Security check across all modules | Day 7, hour 9 |
| Aflazur | SF-152 Demo deployment with seeded demo data + sandbox credentials | Day 7, hour 3 |
| Whole team | QA-402 Final test, bug bash, demo rehearsal and release | Day 7, hour 9 |

Developers fix bugs only. The release needs all 22 acceptance criteria passing on the demo deployment, no open S1 bugs, and a "Tested" note from the owner of every module. Aflazur deploys the demo first. Then the whole team tests, rehearses and releases.

## 6. ERD tables by owner

All of these tables now exist. The owner below builds the logic that uses them. Tables in **bold** were there from the first version.

| ERD section | Tables | Logic owner |
|---|---|---|
| 1. Identity (8) | **USER** | Aflazur |
| | ROLE_PERMISSION | Arafat |
| | **BUSINESS**, **BUSINESS_MEMBER**, **BRANCH**, **BRANCH_ASSIGNMENT**, MEMBERSHIP_SUSPENSION, AUDIT_LOG | Hasib |
| 2. Catalog (7) | **CATEGORY**, **PRODUCT**, **PRODUCT_VARIANT**, **PRODUCT_IMAGE**, **BRANCH_PRODUCT**, OFFER, CATALOG_CHANGE_REQUEST | Fahim |
| 3. Inventory (7) | **INVENTORY_BALANCE**, INVENTORY_LEDGER_ENTRY, STOCK_RESERVATION | Arafat |
| | STOCK_ADJUSTMENT_REQUEST | Asraf |
| | STOCK_TRANSFER, STOCK_TRANSFER_ITEM, STOCK_TRANSFER_EVENT | Hasib |
| 4a. Customer and POS session (7) | **CUSTOMER_PROFILE**, **CUSTOMER_ADDRESS** | Aflazur |
| | CART, CART_ITEM, WISHLIST, WISHLIST_ITEM | Yousuf |
| | POS_SESSION (optional in the MVP) | Arafat |
| 4b. Orders (6) | **ORDER**, **ORDER_ITEM**, ORDER_STATUS_HISTORY, ORDER_VERIFICATION, FULFILLMENT, PICKUP_VERIFICATION | Arafat |
| 5. Payments and after-sales (6) | PAYMENT, PAYMENT_EVENT | Arafat |
| | RETURN_REQUEST, RETURN_ITEM, REFUND, NOTIFICATION | Aflazur |
| 6. Procurement (5) | SUPPLIER, PURCHASE_ORDER, PURCHASE_ORDER_ITEM, GOODS_RECEIPT, GOODS_RECEIPT_ITEM | Fahim |
| 7. AI (5) | AI_JOB, PRODUCT_DRAFT | Fahim |
| | AI_CONVERSATION, AI_MESSAGE, AI_USAGE_LOG | Aflazur |

## 7. Risks

| Risk | Response |
|---|---|
| One week leaves almost no spare time | Checkpoints on Day 3 and Day 5, with an agreed cut list in team plan section 5 |
| AI-written code looks right but is wrong | The owner reads and runs it, and permission, stock and payment code gets a line-by-line review and tests |
| Arafat's track has almost no spare time and blocks the others | Reviewers in the team plan, helper functions ready since Day 1, and the handover order in team plan section 5 |
| People miss bugs in their own work | A reviewer on every pull request, and a swap on Day 7 where everyone tests another person's part |
| Schema changes collide | Only Arafat merges migrations |
| Frontend waits for the backend | Screens start on typed mock data from the API document |
| Payment or AI provider fails during the demo | Mock provider behind the same interface, and a recorded backup video |

## 8. Progress tracking

Work is tracked in Part 3 of the team's Project Task Tracker sheet. When a task is finished and checked, its owner's row is updated with the percentage done, notes and actual hours. A phase starts only after the previous phase's "Done when" list passes and Arafat approves it. Work that does not depend on the previous phase can start earlier.
