# StockFlow Team Plan

**Project:** StockFlow (KZ7.0-03), TechSquad  
**Version:** 4.1. Progress updated on 26 December. The 7-day deadline has not changed. For who has finished what, see section 1 of the phase plan.  
**Schedule:** 7 days, code freeze at the end of Day 6, release on Day 7. Arafat's backend tasks are built and wait for review.  
**See also:** [Development phase plan](development-phase-plan.md) · [System architecture](system-architecture.md) · [API documentation](api-documentation.md)

## 1. Roster

Everyone develops, and everyone tests their own part. There are no separate QA roles.

| Member | Assigned in the meeting | Also responsible for |
|---|---|---|
| **Arafat Sany** | The most complex and important part | Database schema, access control, inventory engine, orders, POS API, checkout, payments, pickup and delivery, live updates, security check |
| **Ashraf Uddin Fahim** | Product management, product buying records, adding products, category selection | Suppliers and purchase orders, offers, AI product onboarding, GitHub and CI setup |
| **Abdul Hasib** | Business, branch and staff management | Suspensions, audit log, stock transfers |
| **Asraf Uddin** | Dashboard frontend | Shared UI kit, admin, stock and order screens, reports |
| **Aflazur Rahaman** | Login and authentication with JWT session management | Customer sign-up and profile, AI assistant, notifications, refunds, deployment |
| **Yousuf Showrov** | Not assigned in the meeting. **Proposed:** storefront and POS screens | Cart, checkout screens, order tracking, browser test setup |

The "Also responsible for" column shares out the work the meeting did not cover. Please confirm it with each person.

### Login and authentication

The project uses Aflazur's login and session code, which is already merged. Arafat's access control works on top of it.

## 2. Workload

Hours are the time available for each task in a 9-hour day, with AI tools writing most of the first draft. They are targets to work to, and nobody has tested them yet. Hours include writing and running the tests for each task. The hours left over are for fixing bugs and reviewing other people's work.

| Member | Phase 1 | Phase 2 | Phase 3 | Phase 4 | Phase 5 | Phase 6 | Tasks | Hours |
|---|---|---|---|---|---|---|---|---|
| **Arafat Sany** | SF-001, SF-004, SF-101A, SF-102 | SF-003, SF-114 | SF-121, SF-122, SF-123A | SF-124, SF-107, SF-126 | SF-127, SF-129 | QA-401 | 15 | 57 |
| Ashraf Uddin Fahim | — | SF-002, SF-111, SF-112 | SF-113, SF-115, SF-141 | SF-119, SF-137 | — | — | 8 | 33 |
| Abdul Hasib | — | SF-103, SF-104, SF-106 | SF-117, SF-118 | SF-150 | — | — | 6 | 27 |
| Asraf Uddin | — | SF-005, SF-105 | SF-116, SF-151 | SF-153, SF-125, SF-142, SF-155 | — | — | 8 | 30 |
| Aflazur Rahaman | — | SF-101B, SF-132 | SF-110, SF-109, SF-138 | SF-108 | SF-128 | SF-152 | 8 | 31.5 |
| Yousuf Showrov | — | QA-004, SF-131 | SF-133, SF-134, SF-136 | SF-123B, SF-135, SF-154 | — | — | 8 | 27 |

The whole team shares one more task, QA-402, on Day 7. Arafat has the largest and most connected part, and most of the project depends on it. Section 5 says what to cut or move if work slips.

## 3. Module ownership

The owner builds and tests the module. The reviewer checks the pull requests and can take over if the owner is blocked.

| Module | Owner and tester | Reviewer |
|---|---|---|
| Access control and branch scoping | Arafat | Aflazur |
| Database schema and migrations | Arafat | Hasib |
| Inventory engine: balance, ledger, reservations | Arafat | Hasib |
| Order service, POS API, checkout, pickup and delivery | Arafat | Fahim |
| Payments and webhooks | Arafat | Aflazur |
| Socket.IO live updates | Arafat | Asraf |
| Categories, products, branch listings, offers | Fahim | Yousuf |
| Suppliers, purchase orders, receiving | Fahim | Hasib |
| AI product onboarding | Fahim | Aflazur |
| GitHub and CI setup | Fahim | Arafat |
| Business, branches, staff, suspensions | Hasib | Arafat |
| Audit log and security hardening | Hasib | Arafat |
| Stock transfers | Hasib | Arafat |
| UI kit, admin dashboards, stock and order screens, reports | Asraf | Yousuf |
| Login, sessions, customer profile | Aflazur | Arafat |
| AI assistant, notifications, caching | Aflazur | Fahim |
| Returns and refunds | Aflazur | Arafat |
| Deployment | Aflazur | Fahim |
| Storefront, cart, checkout screens, order tracking | Yousuf | Asraf |
| POS screens | Yousuf | Arafat |

### Rules that cross modules

- **Schema:** Arafat merges every Prisma migration. Others open small schema PRs early.
- **Orders:** POS and checkout both call `createOrder()`. Nothing else writes orders.
- **Stock:** only the inventory service changes stock. Other modules call its `reserve`, `release`, `deduct` and `receive` functions inside their own transaction.
- **Access:** every route uses the shared guards, such as `requireBranchPermission`. No role checks inside handlers.
- **Audit and events:** use `auditLog(tx, …)` inside the transaction and `emitAfterCommit()` for Socket.IO.
- **Frontend:** all screens use Asraf's UI kit and API client.

## 4. Tasks

The 11 separate QA tasks from the earlier plan are now part of each development task. "Ready by" gives the day and the working hour, so "Day 2, hour 3" means three hours into Day 2. Finish on time, because the next person's task often starts at that hour. Priorities: P0 blocks others, P1 is needed for the demo, P2 is cut first if time runs out.

### Arafat Sany

| ID | Task and acceptance criteria | Phase | Start day | Ready by | Hours | Pri | Needs |
|---|---|---|---|---|---|---|---|
| SF-001 | **Backend foundation on the existing scaffold**<br>• Work in the existing backend/ and frontend/ folders; no move to apps/<br>• Response envelope, error codes, Zod validation, config loading, request logging, /health and /ready<br>• Test runner plus separate test database; lint, typecheck, test and build scripts all pass<br>• .env.example lists every variable from §17.3 with dummy values<br>• Helper signatures published for the team: auth guards, auditLog(tx, …), emitAfterCommit() | 1 | 1 | Built | 1.5 | P0 | — |
| SF-004 | **API contract freeze (docs/api-documentation.md)**<br>• Contract already written; resolve the enum differences and open decisions listed in the phase plan<br>• Each developer confirms the section for the modules they own (still to do) | 1 | 1 | Built | 1.5 | P0 | — |
| SF-101A | **Authentication core: register, login, logout, refresh, me**<br>• JWT access + refresh tokens in secure, HttpOnly, SameSite cookies<br>• Passwords hashed with argon2 or bcrypt<br>• Login rate-limited; suspended/deactivated users rejected<br>• Unit tests for token expiry and refresh | 1 | 1 | Built | 3 | P0 | SF-001 |
| SF-102 | **Authorization middleware: RBAC + business/branch scoping helpers**<br>• requireBusinessPermission, requireBranchPermission, branchScope<br>• Role permission sets defined in code; SF-003 seeds the table from them<br>• Active branch context resolved server-side; client branchId never trusted<br>• Unit tests for every helper | 1 | 1 | Built | 3 | P0 | SF-101A |
| SF-003 | **Prisma schema completion (51 tables) + demo seed data**<br>• The missing ERD tables, plus enums, unique keys and FKs, added under backend/prisma/schema/<br>• CHECK constraints: stock quantities never negative, amounts positive, transfer source differs from destination<br>• Seed creates one demo business, 3 branches, one user per role, 20 products with variants and barcodes, opening stock<br>• Hasib and Fahim approve the schema PR | 2 | 2 | Built | 4.5 | P0 | SF-001 |
| SF-114 | **Inventory core: balance + ledger service (reserve, release, deduct, receive)**<br>• Every change updates INVENTORY_BALANCE and inserts INVENTORY_LEDGER_ENTRY in one transaction<br>• Atomic conditional update or row lock; available stock never negative<br>• Concurrency test: 20 parallel reservations for 10 units, exactly 10 succeed | 2 | 2 | Built | 4.5 | P0 | SF-003 |
| SF-121 | **Shared Order Service core (create, number, idempotency, status machine)**<br>• createOrder() used by both POS and checkout; order + items + snapshots in one transaction<br>• Order number unique per business; idempotency key prevents duplicates<br>• Status transitions validated against §9.1 and written to ORDER_STATUS_HISTORY<br>• Unit tests for every allowed and forbidden transition | 3 | 3 | Built | 7.5 | P0 | SF-003, SF-114 |
| SF-122 | **Payment records + offline collection (cash, COD, pay at pickup)**<br>• PAYMENT rows per order; order payment_status derived from them<br>• POST /payments/:id/record-cash by authorized roles only, audited<br>• No route can mark an ONLINE payment as paid | 3 | 3 | Built | 1.5 | P0 | SF-121 |
| SF-123A | **POS API: product search, barcode lookup, cart validation, sale, receipt data**<br>• Branch access limited to permitted branches<br>• Server validates price and discount; sale + stock deduction in one transaction<br>• Idempotency key: a double submit does not create two sales | 3 | 4 | Built | 3 | P0 | SF-121, SF-114, SF-122 |
| SF-124 | **Checkout API: price recalculation, branch selection, stock reservation**<br>• Server recalculates price, offers, delivery charge, totals<br>• Pickup uses chosen branch; delivery suggests eligible branch by stock and coverage<br>• Temporary reservation with expiry; order source ONLINE<br>• Idempotent | 4 | 4 | Built | 6 | P0 | SF-121, SF-114 |
| SF-107 | **Socket.IO gateway + emit-after-commit helper**<br>• Socket authenticated from the session cookie<br>• Server decides room membership (business, branch, user); clients cannot join by sending an id<br>• emitAfterCommit() used by modules; events from §11.2 defined in lib/realtime.ts | 4 | 5 | Built | 3 | P0 | SF-102 |
| SF-126 | **Online payment gateway (sandbox): create intent + verified webhook**<br>• Webhook signature verified; provider_event_id stored; duplicates ignored<br>• Payment success only from webhook, never from redirect<br>• Paid then rejected/cancelled order enters refund processing<br>• Tests: invalid signature rejected; duplicate event processed once | 4 | 5 | Built | 6 | P0 | SF-122, SF-124 |
| SF-127 | **Fulfillment: pickup OTP and delivery status flow**<br>• Pickup code generated when READY_FOR_PICKUP, stored hashed, with expiry and attempt limit<br>• Staff verify code to complete order<br>• Delivery: OUT_FOR_DELIVERY then COMPLETED or DELIVERY_FAILED | 5 | 6 | Built | 4.5 | P0 | SF-124 |
| SF-129 | **Reservation expiry job (orders to EXPIRED, stock released)**<br>• Scheduled job releases expired reservations and expires unconfirmed orders<br>• Idempotent and safe to run twice | 5 | 6 | Built | 1.5 | P1 | SF-124 |
| QA-401 | **Security check across all modules**<br>• Every :id route refuses records from another business, branch or customer<br>• Rate limits and cookie flags checked on the demo deployment; no secrets in the repo<br>• Findings go to the owner of the module | 6 | 7 | Day 7, hour 9 | 6 | P0 | SF-152 |

### Ashraf Uddin Fahim

| ID | Task and acceptance criteria | Phase | Start day | Ready by | Hours | Pri | Needs |
|---|---|---|---|---|---|---|---|
| SF-002 | **GitHub setup: rulesets, CODEOWNERS, templates, CI workflow, labels, board**<br>• Starter kit files committed (.github/, scripts/setup-github.sh)<br>• The integration branch (currently named development) is the default; main and the integration branch are protected<br>• CI runs lint, typecheck, test and build on every PR<br>• Labels, milestones and issues created by the setup script; project board configured | 2 | 2 | Day 2, hour 3 | 3 | P0 | — |
| SF-111 | **Categories API (tree) + admin UI**<br>• Create, edit, archive categories and subcategories<br>• Slug unique per business<br>• Only Admins can write | 2 | 2 | Day 2, hour 4.5 | 1.5 | P0 | SF-001 |
| SF-112 | **Products, variants and images API (Cloudinary)**<br>• SKU, slug and barcode unique per business<br>• Variant attributes validated with Zod<br>• Image type/size validated before upload; images ordered<br>• Soft delete/archive only | 2 | 2 | Day 2, hour 9 | 4.5 | P0 | SF-111 |
| SF-113 | **Product management UI (list, create/edit product and variants, images)**<br>• Search and filter list<br>• Variant editor with barcode field<br>• Server validation errors shown next to fields | 3 | 3 | Day 3, hour 4.5 | 4.5 | P0 | SF-112, SF-005 |
| SF-115 | **Branch product listing API + manager UI (availability, price override)**<br>• BRANCH_PRODUCT unique per branch and product<br>• Manager limited to assigned branches<br>• Disabled products cannot be sold or ordered at that branch | 3 | 3 | Day 3, hour 7.5 | 3 | P0 | SF-112, SF-102 |
| SF-141 | **Suppliers, purchase orders and goods receiving (API + UI)**<br>• Only Admins create and approve purchase orders<br>• Staff receive against an approved PO; partial receipts supported<br>• Accepted quantity posted to ledger; discrepancies flagged | 3 | 3 | Day 4, hour 4.5 | 6 | P1 | SF-114 |
| SF-119 | **Offers (global and branch) + catalog change requests**<br>• Offer dates and discount limits validated<br>• Manager creates branch offers only within limits<br>• Manager submits change request; Admin approves and publishes | 4 | 4 | Day 4, hour 9 | 4.5 | P1 | SF-115, SF-003 |
| SF-137 | **AI product onboarding: upload, structured draft, review and approve**<br>• Provider behind a service interface; key only on server<br>• Output validated with Zod; unknown values stay null<br>• PRODUCT_DRAFT reviewed by Admin before publishing; usage logged | 4 | 5 | Day 5, hour 6 | 6 | P0 | SF-112, SF-003 |

### Abdul Hasib

| ID | Task and acceptance criteria | Phase | Start day | Ready by | Hours | Pri | Needs |
|---|---|---|---|---|---|---|---|
| SF-103 | **Business, branch, member and branch-assignment APIs**<br>• Business settings; branch CRUD with unique code per business<br>• Admins manage Admin, Manager and Staff memberships, but not their own<br>• Many-to-many assignments with effective dates; no duplicate active assignment<br>• All changes write AUDIT_LOG<br>• Tests: the last active Admin cannot be removed, Admins cannot change their own role, no duplicate active assignment | 2 | 2 | Day 2, hour 6 | 6 | P0 | SF-102 |
| SF-104 | **Audit log writer service + GET /audit-logs**<br>• auditLog(tx, {...}) helper usable inside any transaction<br>• Append-only: no update/delete route; DB grants or trigger prevent edits<br>• Filter by branch, actor, entity, date; scoped by role | 2 | 2 | Day 2, hour 7.5 | 1.5 | P0 | SF-003 |
| SF-106 | **Suspensions**<br>• Manager can suspend Staff of own branch only, with reason and expiry<br>• Expiry does not reactivate a deactivated membership | 2 | 2 | Day 3, hour 3 | 4.5 | P1 | SF-103, SF-003 |
| SF-117 | **Stock transfer workflow API (request, approve/reject, dispatch, receive)**<br>• Statuses and alternatives from Module 5<br>• Only a source-branch Manager or an Admin can approve; one decision wins atomically<br>• Dispatch deducts source; receipt adds only received qty; discrepancy recorded<br>• STOCK_TRANSFER_EVENT for every step<br>• Tests: destination branch cannot approve; two approvers at once give one decision | 3 | 3 | Day 3, hour 9 | 6 | P0 | SF-114 |
| SF-118 | **Stock transfer UI**<br>• Request form checks source availability<br>• Approver inbox for source branch<br>• Dispatch and receive screens with quantity entry | 3 | 4 | Day 4, hour 4.5 | 4.5 | P1 | SF-117, SF-005 |
| SF-150 | **Audit log viewer + security hardening**<br>• Audit viewer with filters, scoped by role<br>• Helmet, CORS allowlist, CSRF protection where needed, no stack traces to clients<br>• Cookie flags verified in deployed environment | 4 | 4 | Day 4, hour 9 | 4.5 | P1 | SF-104 |

### Asraf Uddin

| ID | Task and acceptance criteria | Phase | Start day | Ready by | Hours | Pri | Needs |
|---|---|---|---|---|---|---|---|
| SF-005 | **Web app shell, route groups, shared UI kit and API client**<br>• Route groups (storefront), (auth), owner, manager, staff per §15<br>• Shared layout, navigation, form, table, modal and toast components<br>• Typed API client with the response envelope and error handling<br>• Low-fidelity wireframes for the main screens in docs/ | 2 | 2 | Day 2, hour 4.5 | 4.5 | P0 | SF-001 |
| SF-105 | **Admin dashboard UI: branches, members, assignments**<br>• Admins can manage other Admins, but not themselves<br>• Assign one user to many branches and many users to one branch<br>• Assignment history visible | 2 | 2 | Day 3, hour 1.5 | 4.5 | P0 | SF-103, SF-005 |
| SF-116 | **Branch inventory UI + stock adjustment requests**<br>• Inventory list with on hand / reserved / damaged / available and low-stock flag<br>• Ledger view per variant<br>• Adjustment request with reason; approval applies ledger entry | 3 | 3 | Day 3, hour 6 | 4.5 | P0 | SF-114 |
| SF-151 | **Reports API + Admin and Manager dashboards**<br>• Business summary, branch comparison, online vs POS, top products, low stock, order and payment status breakdown<br>• Manager dashboard limited to assigned branches<br>• Short-TTL cached summaries | 3 | 3 | Day 4, hour 3 | 4.5 | P1 | SF-121 |
| SF-153 | **Inventory report + low-stock indicators across branches**<br>• Admin sees all branches; Manager sees assigned<br>• Export to CSV | 4 | 4 | Day 4, hour 6 | 3 | P2 | SF-116 |
| SF-125 | **Branch order queue UI: verify, confirm or reject with reason, status updates**<br>• Queue shows only orders of permitted branches<br>• Reject requires a reason and releases the reservation<br>• Status buttons follow the §9.1 transitions | 4 | 5 | Day 5, hour 4.5 | 4.5 | P0 | SF-124 |
| SF-142 | **Real-time inventory events + storefront availability refresh**<br>• inventory.updated emitted after commit for every stock change<br>• Dashboards and product page refresh availability | 4 | 5 | Day 5, hour 6 | 1.5 | P1 | SF-107 |
| SF-155 | **UI polish, accessibility and mobile responsiveness**<br>• Lighthouse accessibility score above 90 on key pages<br>• All screens usable at 375px | 4 | 5 | Day 5, hour 9 | 3 | P2 | — |

### Aflazur Rahaman

| ID | Task and acceptance criteria | Phase | Start day | Ready by | Hours | Pri | Needs |
|---|---|---|---|---|---|---|---|
| SF-101B | **Take over authentication: review, remaining routes and session management**<br>• Review the authentication core and own it from here, including bugs and changes<br>• Change password; list own sessions and end one of them<br>• Changing the password ends every other session<br>• Tests for each new route | 2 | 2 | Day 2, hour 3 | 3 | P0 | SF-101A |
| SF-132 | **Customer sign-up/login pages, profile and addresses**<br>• CUSTOMER_PROFILE created per business on sign-up<br>• Address book with default address<br>• Customer can only read/edit own profile (ownership check) | 2 | 2 | Day 2, hour 9 | 4.5 | P1 | SF-101A, SF-005 |
| SF-110 | **Shared dev deployment + automatic deploy from development**<br>• Web, API, Postgres and Redis deployed to a shared environment<br>• Deploys automatically after merge to development<br>• Secrets stored in the host and GitHub Actions secrets only | 3 | 3 | Day 3, hour 3 | 3 | P0 | SF-001, SF-002 |
| SF-109 | **Redis: catalog caching with invalidation + rate limiting**<br>• Public product/category reads cached with short TTL<br>• Cache invalidated after product, price, offer or stock change<br>• Rate limits on checkout, search and AI endpoints (login and register are done)<br>• Redis never used for stock validation | 3 | 3 | Day 3, hour 6 | 3 | P1 | SF-131 |
| SF-138 | **AI shopping assistant: grounded answers, own-order status, chat widget**<br>• Context only from PostgreSQL (products, availability, offers, policies)<br>• Order questions require login and ownership check<br>• Cannot change orders, payments or stock; fallback to human support<br>• Conversations, messages and token usage stored<br>• Tests: never returns another customer's order; prompt injection attempts are refused | 3 | 3 | Day 4, hour 4.5 | 7.5 | P0 | SF-131, SF-003 |
| SF-108 | **Notifications: table, API, in-app bell, optional email**<br>• NOTIFICATION rows created for order, transfer and staff events<br>• GET /notifications, PATCH /notifications/:id/read<br>• Live delivery through user room | 4 | 5 | Day 5, hour 6 | 3 | P1 | SF-107 |
| SF-128 | **Returns, cancellations and refunds**<br>• Customer requests within policy window<br>• Staff record condition; stock returns to sellable or damaged only after inspection<br>• Refund approved by an Admin; originals never edited | 5 | 6 | Day 6, hour 9 | 4.5 | P1 | SF-127, SF-126 |
| SF-152 | **Demo deployment with seeded demo data + sandbox credentials**<br>• Separate demo environment, HTTPS, demo seed<br>• Payment sandbox webhooks configured<br>• Runbook in docs/DEPLOYMENT.md | 6 | 7 | Day 7, hour 3 | 3 | P0 | SF-110 |

### Yousuf Showrov

| ID | Task and acceptance criteria | Phase | Start day | Ready by | Hours | Pri | Needs |
|---|---|---|---|---|---|---|---|
| QA-004 | **Browser test setup (Playwright) for the whole team**<br>• e2e/ folder with Playwright config and login helpers per role<br>• CI runs it against the built app and seeded DB<br>• One sample passing test, with a short guide so others can add theirs | 2 | 2 | Day 2, hour 3 | 3 | P1 | SF-001 |
| SF-131 | **Public storefront API + catalog pages (home, category, search, filters)**<br>• GET /storefront/:businessSlug/products\|categories\|branches return published, branch-enabled data only<br>• Pagination, search and filters<br>• Pages built against the API (mock data until SF-112 lands) | 2 | 2 | Day 2, hour 9 | 4.5 | P0 | SF-005 |
| SF-133 | **Product detail page: variants, price, offers, branch availability**<br>• Variant picker updates price and availability<br>• Branch availability uses live inventory<br>• Out-of-stock and disabled states handled | 3 | 3 | Day 3, hour 1.5 | 1.5 | P0 | SF-131 |
| SF-134 | **Cart and wishlist API + UI**<br>• Cart does not reserve stock; prices shown as indicative<br>• Update/remove items; wishlist add/remove<br>• Customer can access only own cart and wishlist | 3 | 3 | Day 3, hour 6 | 4.5 | P0 | SF-133, SF-003 |
| SF-136 | **Customer "My orders" and order tracking page**<br>• List and detail of own orders only<br>• Status timeline from ORDER_STATUS_HISTORY<br>• Payment status shown separately | 3 | 3 | Day 4, hour 1.5 | 3 | P1 | SF-121 |
| SF-123B | **Mobile POS screens: branch select, barcode scan, cart, cash sale, receipt**<br>• Camera barcode scanning with manual search fallback<br>• Branch list limited to permitted branches<br>• Receipt shown and shareable<br>• Tested on at least one Android phone and one iPhone | 4 | 4 | Day 4, hour 7.5 | 4.5 | P0 | SF-123A |
| SF-135 | **Checkout UI: delivery/pickup, branch picker, address, payment method**<br>• Sign-in required before checkout<br>• Shows server-calculated totals; handles stock changed errors<br>• Order confirmation page with order number | 4 | 5 | Day 5, hour 4.5 | 4.5 | P0 | SF-124 |
| SF-154 | **POS polish: receipt print/share, offline-safe retry, performance**<br>• Printable receipt and share link<br>• Retry after network error does not duplicate sale (idempotency key) | 4 | 5 | Day 5, hour 6 | 1.5 | P2 | SF-123B |

### Whole team

| ID | Task and acceptance criteria | Phase | Start day | Ready by | Hours | Pri | Needs |
|---|---|---|---|---|---|---|---|
| QA-402 | **Final test, bug bash, demo rehearsal and release**<br>• Each person tests their own part first, then the part of the next person in the roster<br>• All acceptance criteria pass on the demo environment<br>• Demo script rehearsed twice; v1.0.0 tagged | 6 | 7 | Day 7, hour 9 | 6 | P0 | SF-152 |


## 5. If work slips

### Cut these first

None of these is needed for the 22 acceptance criteria. Cut from the top. The whole team checks progress at the end of Day 3 and Day 5 and decides what to cut.

1. SF-154 POS polish and SF-153 inventory report
2. SF-109 catalog caching (keep the rate limits)
3. SF-142 live stock updates (pages reload stock from the API instead)
4. SF-108 notifications
5. SF-119 offers and catalog change requests
6. SF-141 suppliers and purchase orders
7. SF-128 customer returns (keep cancellations, and refunds for paid orders that are rejected)

### Hand these over if Arafat is more than 3 hours behind

1. SF-107 Socket.IO live updates to Hasib
2. SF-129 reservation expiry job to Hasib
3. SF-127 pickup and delivery to Fahim

Do not cut access control, stock accuracy, the order service or payment verification.

## 6. Acceptance criteria owners

The 22 criteria are in section 19 of the architecture document.

Each owner proves that their criteria pass.

| Owner | Criteria |
|---|---|
| Arafat | 5, 6, 8, 11, 13, 18, 22 |
| Fahim | 19 |
| Hasib | 1, 2, 3, 4, 7, 9, 16, 17, 21 |
| Asraf | 14 |
| Aflazur | 20 |
| Yousuf | 10, 12, 15 |

## 7. Working rules for the week

- **Daily syncs:** 10 minutes at the start of the day and 10 minutes at the end. Raise blockers straight away.
- **Branches and pull requests:** follow the [GitHub workflow guide](TechSquad-GitHub-Workflow-Guide.md). Keep pull requests small and merge at least once a day.
- **Reviews:** within 1 hour for P0 tasks and 3 hours for the rest. Every pull request needs one approval.
- **AI-written code:** the task owner reads it, runs it and can explain it before opening a pull request. Give the AI tool the ERD, the API document and the acceptance criteria for the task.
- **Security:** never paste passwords, API keys or customer data into an AI tool. A person must review permission, stock and payment code line by line.
- **Testing:** everyone tests their own part, one task at a time:
    1. Write automated tests for the main case, for wrong input, and for users who should be refused.
    2. Run all backend tests with `npm test` before opening a pull request.
    3. Try the feature by hand after it is merged, and write "Tested" with a short note on the issue.
    4. On Day 7, test your own part again, then the part of the next person in the roster.
- **Bugs:** fix crashes, security holes and wrong stock or payments immediately. Fix broken features the same day. Leave cosmetic issues until Day 7 or later.
- **Done** means the acceptance criteria are met, tests pass, the pull request is merged, and the owner has tried it by hand.
