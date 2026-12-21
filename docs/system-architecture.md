# StockFlow — System Architecture & Implementation Blueprint

**Project:** StockFlow — AI-Assisted Omnichannel Commerce Management Platform  
**Project Code:** KZ7.0-03  
**Team:** TechSquad  
**Team Leader:** Ashraf Uddin Fahim  
**Document Type:** System Architecture, Functional Workflows & MVP Development Guide  
**Version:** 2.0  
**Status:** Final architecture baseline — ready for ERD and API design  
**Target Build Window:** 2–3 weeks

---

## 1. Purpose of This Document

This document defines the proposed end-to-end architecture for StockFlow. It expands the project proposal into an implementation blueprint that the team can use for requirements analysis, database design, API planning, task assignment, development, integration, and testing.

It covers the complete business model—not only the customer storefront and order management—including:

- Business workspace and multi-branch management.
- Primary Admin, additional Admins, Branch Managers, Branch Staff, and Customers, using business-level roles and branch-scoped assignments.
- Product catalog, categories, variants, branch listings, pricing, and offers.
- Branch inventory, stock receiving, stock transfers, and stock adjustments.
- Mobile barcode-based POS.
- Customer storefront, cart, checkout, payment, and order tracking.
- Branch-based order verification and fulfillment.
- Customer accounts, cancellations, returns, and refunds.
- Business analytics, audit history, and notifications.
- AI product onboarding and AI customer support.
- API boundaries, database entities, real-time events, security, and deployment.

**Architecture principle:** Build a practical modular monolith. Do not build microservices for this project.

---

## 2. Product Vision & Scope

### 2.1 Product vision

StockFlow is a multi-branch omnichannel commerce platform for small and medium-sized businesses (SMEs). A business can manage its online storefront and physical branches from one system. Customers can shop online, choose home delivery or branch pickup, while branch employees handle POS sales and order fulfillment. Inventory and orders remain connected across the business.

### 2.2 Primary business outcomes

1. One product catalog and a consistent shopping experience across channels.
2. Branch-level stock visibility and controlled stock movement.
3. One order lifecycle for online orders and physical POS sales.
4. Clear business-wide and branch-level permissions.
5. Less repetitive work through AI-assisted product onboarding and customer support.
6. Reliable history of important business operations.

### 2.3 Primary users

- **Primary Admin:** The single highest-authority administrator for a business. Usually the business owner; controls administrator accounts and can perform all business and branch operations.
- **Admin:** An additional business-wide administrator who can manage business operations and perform operational activities, but cannot manage other Admin accounts or transfer Primary Admin authority.
- **Branch Manager:** Manages one or more assigned branches and can perform permitted staff-level operations within those branches.
- **Branch Staff:** Performs day-to-day sales, order, and stock-receiving operations in one or more assigned branches.
- **Customer:** Browses the storefront and purchases products from the business.

A platform operator/Super Admin role is not part of the current MVP. It may be added later if StockFlow itself becomes a multi-tenant SaaS product operated by a separate company.

### 2.4 MVP boundary

The MVP should demonstrate one business workspace with flexible staffing: a business may operate with only its Primary Admin, or with additional Admins, Managers, and Staff. A user may be assigned to multiple branches, and a branch may have multiple managers. Include one customer-facing storefront, branch-scoped POS, centrally managed catalog, stock transfers, online and in-store orders, and the two AI-assisted workflows.

The database should include a `businessId` scope so the design can support multiple businesses later. However, the 2–3 week MVP should be tested with one demo business rather than attempting full commercial SaaS onboarding.

---

## 3. Key Architecture Decisions & Assumptions

The following decisions are the approved baseline for database and API design.

| Area                      | Final decision                                                                                                                                                                                             |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Business ownership        | Each business has exactly one active Primary Admin. The Primary Admin is a business-level Admin designation, not a separate operational account type.                                                      |
| Additional administrators | A business may have multiple Admins. Only the Primary Admin can create, edit, suspend, reactivate, deactivate, or remove additional Admin memberships.                                                     |
| Primary Admin handover    | The current Primary Admin initiates a secure handover to an eligible existing Admin. The recipient must accept; the transfer is atomic and audited. A business must never be left without a Primary Admin. |
| Business roles            | Business-level roles are `ADMIN`, `MANAGER`, and `STAFF`. Customer access is separate.                                                                                                                     |
| Operational inheritance   | Primary Admins, Admins, and Managers can perform permitted staff-level operations. No separate staff account or role switch is required to use POS or process orders.                                      |
| Branch managers           | A branch may have multiple active managers. A manager may be assigned to multiple branches.                                                                                                                |
| Branch staff              | A staff member may be assigned to multiple branches. A branch may have any number of staff, including zero.                                                                                                |
| Branch without manager    | A branch may operate without a manager. Admins and the Primary Admin retain business-wide operational access.                                                                                              |
| Branch assignments        | Assignments are many-to-many, branch-scoped, effective-dated, status-controlled, and historically retained.                                                                                                |
| Business-wide access      | Primary Admins and Admins have business-wide access, subject to explicit permissions and business scope.                                                                                                   |
| Manager/staff access      | Managers and Staff can access only branches to which they have an active assignment, subject to permissions.                                                                                               |
| Product catalog           | Admins and the Primary Admin manage the master catalog, global categories, variants, and core product details. Managers may request changes.                                                               |
| Branch product control    | Admins and authorized Managers control branch product availability and permitted branch-level pricing/offers.                                                                                              |
| Employee accounts         | Admins may create and manage Manager/Staff memberships. Only the Primary Admin manages Admin memberships.                                                                                                  |
| Suspension                | Authorized Admins can suspend Manager/Staff memberships. Managers may temporarily suspend Staff assigned to their branch. Only the Primary Admin can suspend or deactivate another Admin membership.       |
| Procurement               | Admins and the Primary Admin manage suppliers and purchase orders. Managers/Staff may receive stock against approved documents.                                                                            |
| Stock receiving           | Authorized Managers/Staff record physical quantities against an approved purchase order or transfer. Stock changes only through the controlled receiving workflow.                                         |
| Stock transfer            | Staff may request, dispatch, and receive transfers as assigned. A Manager assigned to the source branch, an Admin, or the Primary Admin may approve/reject according to permission.                        |
| POS                       | Primary Admins, Admins, Managers, and Staff may use the same POS module. Branch scope is enforced by role and assignment.                                                                                  |
| Online payment            | Gateway payment status is confirmed by verified server-side provider callbacks/webhooks, never by a user clicking a frontend control. Authorized users may record/verify offline payments.                 |
| Order ownership           | Each order has one fulfillment branch in the MVP.                                                                                                                                                          |
| Store pickup              | The customer selects a branch; that branch handles verification, preparation, and pickup completion.                                                                                                       |
| Home delivery             | The system suggests an eligible branch based on stock and delivery coverage. A single branch fulfills an order in the MVP.                                                                                 |
| Payment methods           | Cash, COD, pay-at-pickup, and one online gateway in sandbox/test mode.                                                                                                                                     |
| AI                        | Use an existing OpenAI or Gemini API. Do not train a model. All generated catalog data requires human review.                                                                                              |
| Data deletion             | Orders, payments, inventory ledger entries, stock transfers, and audit logs are not physically deleted. Use cancellation, reversal, archival, or soft deletion where appropriate.                          |

### 3.1 Important catalog ownership rule

A shared catalog avoids having different names, SKUs, variants, or specifications for the same product in different branches. Therefore:

- Primary Admins and Admins manage global product identity, category taxonomy, SKU, variants, and core descriptions.
- Managers manage branch assortment, availability, and permitted branch-level offers within their assigned branches.
- Managers can request changes to master product details; an authorized Admin approves and publishes those changes.
- Branch-specific stock is always managed separately from the global product catalog.

This preserves product consistency while allowing branch-level operational flexibility.

### 3.2 Business operating models

StockFlow must support all of the following without requiring dummy employee accounts:

1. **Solo business:** One Primary Admin, no Managers, no Staff, and one or more branches.
2. **Small business:** One Primary Admin, optional Admins, one or more Managers, and optional Staff.
3. **Growing business:** Multiple Admins, Managers, and Staff with flexible assignments across multiple branches.

A business and its branches must remain usable when no Manager or Staff member is assigned. The Primary Admin and Admins can perform operational tasks directly.

## 4. User Roles, Permissions & Access Control

### 4.1 Role model

StockFlow uses business-level roles plus branch-scoped assignments. A user's business membership identifies their authority within a business; branch assignments define where Managers and Staff may operate.

- `ADMIN` with `isPrimaryAdmin = true`: Primary Admin.
- `ADMIN` with `isPrimaryAdmin = false`: Additional Admin.
- `MANAGER`: Branch Manager.
- `STAFF`: Branch Staff.
- `CUSTOMER`: Separate customer identity/access model.

The Primary Admin designation is a protected attribute of one Admin membership, not a separate role that duplicates the Admin permission set.

### 4.2 Primary Admin

Every business must have exactly one active Primary Admin.

The Primary Admin can:

- Perform all business-wide administrative operations and all permitted Manager/Staff operations at every branch.
- Create, edit, suspend, reactivate, deactivate, and remove additional Admin memberships.
- Manage all Managers, Staff, branches, products, inventory, suppliers, orders, payments, reports, and business settings.
- Initiate Primary Admin handover to an eligible existing Admin.
- Review business-wide audit history and security-sensitive activity.

The Primary Admin cannot be suspended, removed, or demoted by another business member. A handover requires secure re-authentication, recipient acceptance, an atomic database transaction, and an audit record. The operation must preserve exactly one active Primary Admin.

### 4.3 Additional Admin

A business may have multiple additional Admins.

Admins can:

- Manage branches and branch assignments.
- Create and manage Manager and Staff memberships.
- Manage products, categories, variants, offers, inventory, suppliers, and purchase orders.
- Perform permitted POS sales, barcode scanning, order processing, and payment collection/verification.
- Access business-wide orders, inventory, reports, and analytics.
- Perform other business operations granted by the predefined Admin permission set.

Admins cannot create, edit, suspend, deactivate, remove, or change the role of another Admin. They cannot transfer Primary Admin authority or modify the Primary Admin's protected privileges.

### 4.4 Branch Manager

Managers can be assigned to one or more branches, and a branch can have multiple Managers.

Within each assigned branch, Managers can:

- Use mobile or desktop POS, scan barcodes, create and complete sales, and generate receipts.
- View and process branch orders and coordinate fulfillment.
- Verify/record permitted offline payments and collect cash.
- Manage branch product availability and permitted local offers.
- View branch inventory, receive stock, and submit/approve stock operations where authorized.
- Request stock transfers and approve/reject transfer requests for a source branch when assigned and authorized.
- View assigned branch reports and operational activity.
- Manage Staff assigned to the same branch, including temporary suspension with a mandatory reason and expiry time.

Managers cannot:

- Access unassigned branches' private operational records.
- Manage Admin accounts or transfer Primary Admin authority.
- Change global product identity, SKU, categories, or variants.
- Create/authorize supplier purchases or purchase orders unless an explicit future permission is introduced.
- Manually mark an online gateway payment as successful.
- Bypass inventory, payment, or audit workflows.

### 4.5 Branch Staff

Staff can be assigned to one or more branches. Within their active assignments and permissions, they can:

- Use mobile POS and barcode scanning.
- Create and complete physical POS sales.
- View and process assigned-branch orders.
- Verify order details and update permitted fulfillment statuses.
- Complete store pickup using an order code/OTP.
- Collect cash and record permitted offline payment transactions.
- Request stock transfers, dispatch approved transfers, and receive/verify incoming stock.
- Submit stock discrepancy or adjustment requests.

Staff cannot manage business membership, Admin/Manager accounts, global catalog records, branch permissions, purchase orders, or financial approvals outside their delegated permissions.

### 4.6 Customer

Customers can:

- Browse and search the public storefront.
- View product details, prices, offers, and branch availability.
- Manage cart and wishlist.
- Select home delivery or store pickup.
- Select an available payment method.
- View their own orders, payment status, and order progress.
- Request cancellation, return, or exchange according to business policy.
- Use the customer support and shopping assistant.
- Access only their own profile, addresses, and order information.

### 4.7 Permission matrix

`✓` = allowed within scope; `Limited` = allowed only for a specific workflow; `—` = not allowed.

| Capability                                  | Primary Admin | Admin |         Manager |   Staff |          Customer |
| ------------------------------------------- | ------------: | ----: | --------------: | ------: | ----------------: |
| Manage business workspace/settings          |             ✓ |     ✓ |               — |       — |                 — |
| Create/manage branches                      |             ✓ |     ✓ |               — |       — |                 — |
| Create/manage Admin accounts                |             ✓ |     — |               — |       — |                 — |
| Create/manage Manager and Staff memberships |             ✓ |     ✓ |       Limited\* |       — |                 — |
| Transfer Primary Admin authority            |             ✓ |     — |               — |       — |                 — |
| Suspend/reactivate another Admin            |             ✓ |     — |               — |       — |                 — |
| Temporarily suspend branch Staff            |             ✓ |     ✓ |             ✓\* |       — |                 — |
| Manage master catalog/categories/variants   |             ✓ |     ✓ | Request changes |       — |                 — |
| Manage branch assortment/availability       |             ✓ |     ✓ |               ✓ |    View |                 — |
| Create global offers                        |             ✓ |     ✓ |               — |       — |                 — |
| Create permitted branch offers              |             ✓ |     ✓ |               ✓ |       — |                 — |
| View all-business inventory                 |             ✓ |     ✓ |               — |       — |                 — |
| View assigned-branch inventory              |             ✓ |     ✓ |               ✓ |       ✓ | Availability only |
| Create/authorize purchase orders            |             ✓ |     ✓ |               — |       — |                 — |
| Request stock transfer                      |             ✓ |     ✓ |               ✓ |       ✓ |                 — |
| Approve/reject stock transfer               |             ✓ |     ✓ |             ✓\* |       — |                 — |
| Dispatch/receive approved transfer          |             ✓ |     ✓ |               ✓ |       ✓ |                 — |
| Use POS and barcode scanning                |             ✓ |     ✓ |               ✓ |       ✓ |                 — |
| View all-business orders                    |             ✓ |     ✓ |               — |       — |                 — |
| Process assigned-branch orders              |             ✓ |     ✓ |               ✓ |       ✓ |                 — |
| Verify offline payment/collect cash         |             ✓ |     ✓ |               ✓ |     ✓\* |                 — |
| Mark gateway payment successful manually    |             — |     — |               — |       — |                 — |
| View all-business analytics/audit           |             ✓ |     ✓ |               — |       — |                 — |
| View assigned-branch analytics              |             ✓ |     ✓ |               ✓ | Limited |                 — |
| Manage own cart/orders                      |             — |     — |               — |       — |                 ✓ |

`*` Managers may temporarily suspend Staff only within branches where they have an active Manager assignment; they cannot create accounts, permanently deactivate memberships, or change roles. Staff payment collection is limited to supported operational workflows and must be auditable. Transfer approval must be performed by an authorized Manager assigned to the source branch, an Admin, or the Primary Admin.

### 4.8 Authorization model and backend rules

Use predefined role permission sets (RBAC) combined with business and branch resource scoping. The MVP does not require a complex custom permission editor, but the implementation should avoid hard-coded role checks scattered throughout route handlers.

Every protected API must verify:

1. The user is authenticated and the account/membership is active.
2. The user belongs to the requested `businessId`.
3. The user's business-level role permits the action.
4. The requested branch belongs to that business.
5. A Manager/Staff member has an active assignment to the requested branch.
6. The requested record belongs to the permitted business/branch/customer scope.
7. The requested state transition and business rules are valid.

Use reusable authorization helpers such as:

- `requireBusinessPermission(permission)`
- `requireBranchPermission(branchId, permission)`
- `requireBusinessMembership(businessId)`
- `requirePrimaryAdmin(businessId)`
- `requireCustomerOwnership(customerId)`

Primary Admins and Admins have business-wide scope. Managers and Staff have branch scope based on active assignments. Do not infer access from a user-supplied `branchId`.

Never trust a `businessId`, `branchId`, `userId`, price, discount, stock quantity, role, or payment status supplied by the browser without server-side validation.

For every branch-level operation, the backend must resolve and validate an explicit active branch context. Record the acting user, business, branch, and applicable membership/assignment on the transaction. A user's ability to switch branches must never expand their access beyond their current assignments.

## 5. System Architecture

### 5.1 Architecture style

Use a **Modular Monolith**:

- One Next.js frontend application.
- One Express.js backend application.
- One PostgreSQL database.
- One Redis instance.
- One shared domain/service layer for online orders and POS orders.
- Socket.IO hosted by the backend for real-time notifications.

Do not split the project into microservices. A modular monolith is easier for a six-person team to build, test, and deploy within 2–3 weeks.

### 5.2 High-level architecture

```mermaid
flowchart TB
    subgraph Clients["Client Applications"]
      Store["Customer Storefront<br/>Next.js"]
      Admin["Business Administration Dashboard<br/>Next.js"]
      Manager["Branch Manager Dashboard<br/>Next.js"]
      Staff["Branch Staff / Mobile POS<br/>Next.js"]
    end

    Store --> API
    Admin --> API
    Manager --> API
    Staff --> API

    subgraph Server["Express.js Modular Backend"]
      API["REST API + Authentication + RBAC"]
      Catalog["Catalog & Branch Listing Module"]
      Inventory["Inventory & Transfer Module"]
      Cart["Cart & Checkout Module"]
      Orders["Unified Order Module"]
      POS["POS Module"]
      Payment["Payment Module"]
      People["Business, Branch & Staff Module"]
      Reports["Reports & Audit Module"]
      AI["AI Integration Module"]
      Realtime["Socket.IO Gateway"]
    end

    API --> Catalog
    API --> Inventory
    API --> Cart
    API --> Orders
    API --> POS
    API --> Payment
    API --> People
    API --> Reports
    API --> AI
    Orders --> Inventory
    POS --> Orders
    Cart --> Orders
    Orders --> Realtime
    Inventory --> Realtime

    Catalog --> DB[(PostgreSQL)]
    Inventory --> DB
    Orders --> DB
    Payment --> DB
    People --> DB
    Reports --> DB
    Catalog <--> Cache[(Redis)]
    Reports <--> Cache
    Realtime <--> Cache

    AI --> LLM["OpenAI API / Gemini API"]
    Payment --> Gateway["Online Payment Gateway"]
    Catalog --> Media["Cloudinary"]
```

### 5.3 Request flow

- Next.js calls Express REST endpoints for business operations.
- Express validates the session, business membership, permissions, active branch assignment (where required), payload, and business rules.
- Prisma accesses PostgreSQL.
- Redis caches selected read-heavy data.
- After a successful database transaction, the backend emits relevant Socket.IO events.
- AI and payment providers are accessed only through backend integration modules.
- Never call the AI provider or payment secret keys directly from the browser.

---

## 6. Functional Modules & Complete Feature Workflows

The original 12 features are retained as the core product capabilities. The following architecture groups them into implementation modules and adds necessary foundational capabilities—business/branch administration, audit history, staff controls, and stock transfers—that were not explicit enough in the initial feature list.

### Module 1 — Business Workspace, Branch, User & Assignment Management

**Purpose:** Establish the business and branch structure that scopes every other module, while supporting businesses with no employees and businesses with shared branch teams.

**Primary Admin workflow:**

1. Create or configure the business workspace.
2. Create branches with name, code, address, contact details, and status.
3. Create additional Admin memberships and manage their access.
4. Create Manager and Staff memberships.
5. Assign one user to multiple branches and multiple users to each branch.
6. Suspend, reactivate, or deactivate memberships according to role authority.
7. Initiate a secure Primary Admin handover when required.

**Admin workflow:**

1. Manage branches and their operational settings.
2. Create and manage Manager and Staff memberships.
3. Assign or transfer Managers and Staff across branches.
4. Perform all permitted branch operations without requiring a separate Staff account.

**Manager workflow:**

1. Open a branch to which they are actively assigned.
2. Switch between their assigned branches.
3. View and manage Staff assigned to the currently selected branch.
4. Temporarily suspend assigned Staff with a mandatory reason and expiry time.
5. Perform operational tasks in the branch without switching to a Staff account.

**Assignment rules:**

- A branch may have zero, one, or multiple active Managers.
- A Manager may be assigned to multiple branches.
- A Staff member may be assigned to multiple branches.
- A branch may operate with zero Staff or zero Managers.
- Primary Admins and Admins have business-wide access and do not need branch assignments to operate a branch.
- Manager/Staff branch access requires an active assignment.
- Branch assignments have effective dates and status and retain historical records.
- Transferring a user means ending/altering assignments, not deleting the user or rewriting historical transactions.
- A user must not have duplicate active assignments with the same role for the same branch.
- A branch must belong to the same business as the assigned membership.

**Suspension and membership rules:**

- Only the Primary Admin can manage additional Admin memberships.
- Admins can manage Manager and Staff memberships.
- Managers may temporarily suspend Staff assigned to their branch only.
- Suspension must include actor, reason, start time, expiry (when temporary), and status.
- A suspension expiry must not reactivate a membership that has separately been deactivated or removed.
- Deactivated memberships cannot access protected APIs or Socket.IO rooms.

**Key data:** `Business`, `User`, `BusinessMember`, `Branch`, `BranchAssignment`, `MembershipSuspension`, `AdminHandover`, `AuditLog`.

### Module 2 — Product Catalog, Category, Variant, Branch Listing & Offers

**Purpose:** Maintain consistent master product information while supporting branch-level selling configuration.

**Admin/Primary Admin workflow:**

1. Create categories and subcategories.
2. Create a product with name, SKU, description, images, attributes, and barcode.
3. Create product variants such as size, color, storage capacity, or model.
4. Define global pricing and publish the product.
5. Configure global offers and branch-level offer permissions.
6. Review and approve catalog change requests submitted by managers.

**Manager workflow:**

1. View the master catalog.
2. Enable or disable a product for the assigned branch.
3. Configure branch-specific selling availability.
4. Create branch-specific offers within the limits set by the owner.
5. Submit a request to change global product details, category, or variants.

**Rules:**

- SKU and barcode uniqueness must be enforced within a business.
- Inventory is tracked by product variant and branch.
- A branch cannot sell a disabled product.
- Offers must have valid start/end dates and cannot violate owner-defined discount limits.
- The server calculates the final price; clients cannot submit a trusted final price.
- Master catalog edits require Admin or Primary Admin permission.

**Key data:** `Category`, `Product`, `ProductVariant`, `ProductImage`, `BranchProduct`, `Offer`, `CatalogChangeRequest`.

### Module 3 — AI Product Onboarding Assistant

**Purpose:** Reduce manual catalog entry.

**Workflow:**

1. An Admin, Primary Admin, or other explicitly authorized user uploads a product image and/or enters basic product information.
2. Backend sends the input to the selected vision-capable AI API.
3. AI returns structured suggestions: title, description, category, attributes, tags, and SEO text.
4. Backend validates the response against the expected schema.
5. User reviews and edits the suggestions.
6. A master product draft is submitted to an authorized Admin or Primary Admin for approval.
7. After approval, the product is saved/published to the catalog.

**Rules:**

- AI output is a draft, never automatically published.
- Do not invent model numbers, technical specifications, warranty terms, or certifications.
- Unknown attributes must be returned as unknown/null rather than guessed.
- Validate all AI output with Zod.
- Limit image size, file type, and API usage.
- Keep provider API keys on the server.

**Key data:** `AIJob`, `ProductDraft`, `AIUsageLog`.

### Module 4 — Central Inventory & Stock Ledger

**Purpose:** Provide reliable branch-level stock visibility.

**Inventory quantities:**

- `quantityOnHand`: physically recorded stock at the branch.
- `quantityReserved`: stock held for confirmed/pending orders.
- `quantityDamaged`: stock not sellable.
- `quantityAvailable = quantityOnHand - quantityReserved - quantityDamaged`.

**Workflow:**

1. A branch inventory balance is maintained for each product variant.
2. POS sale, order reservation, release, receiving, return, transfer, or approved adjustment creates an inventory ledger entry.
3. Update the balance in the same PostgreSQL transaction as the business operation.
4. Emit a stock-update event after transaction success.
5. Storefront and dashboards refresh the displayed availability.

**Critical rules:**

- Inventory ledger entries are append-only; do not edit/delete historical movement records.
- Do not allow negative available stock.
- Use an atomic conditional database update or row lock when reserving/deducting stock.
- Do not rely on Redis for stock validation.
- Manual stock increases/decreases require an authorized workflow.
- Every adjustment needs a reason and actor.
- Return stock becomes sellable only after inspection/approval.

**Key data:** `InventoryBalance`, `InventoryLedgerEntry`, `StockAdjustmentRequest`, `StockReservation`.

### Module 5 — Stock Transfer Between Branches

**Purpose:** Allow branches to request available stock from one another without bypassing Admin-controlled procurement.

**Workflow:**

1. An authorized user at the requesting branch selects a product variant, quantity, and source branch.
2. System checks that the source branch has sufficient available stock.
3. A transfer request is sent to authorized approvers for the source branch.
4. An authorized Manager assigned to the source branch, an Admin, or the Primary Admin approves or rejects the request with a reason when rejected.
5. If approved, source staff prepares and dispatches the stock.
6. Dispatch records the quantity leaving the source branch and marks it in transit.
7. Destination staff verifies the received quantity.
8. Destination inventory is increased only for the quantity actually received.
9. Differences/damages create a discrepancy record for manager review.

**Transfer status:**

`REQUESTED → APPROVED → DISPATCHED → RECEIVED`

Alternative statuses: `REJECTED`, `CANCELLED`, `PARTIALLY_RECEIVED`, `DISCREPANCY`.

**Rules:**

- Staff can request, dispatch approved transfers when assigned, and receive transfers.
- Approval is limited to an authorized Manager assigned to the source branch, an Admin, or the Primary Admin. When multiple Managers are assigned, any one authorized Manager may decide; the transfer state transition must be atomic so only one decision succeeds.
- Destination staff cannot approve a request sent by another branch.
- A transfer cannot exceed source available stock.
- Transfer does not create supplier procurement or a purchase.
- Each transfer must have a source, destination, requester, approver, items, and full event history.

**Key data:** `StockTransfer`, `StockTransferItem`, `StockTransferEvent`.

### Module 6 — Mobile Barcode POS

**Purpose:** Enable Primary Admins, Admins, Managers, and Staff to make in-store sales using a phone, tablet, or computer.

**Workflow:**

1. An authorized user (Primary Admin, Admin, Manager, or Staff) opens POS and selects an eligible branch. Managers/Staff may select only an actively assigned branch; Admins may select any branch in their business.
2. Scans a barcode using the device camera or searches manually.
3. Backend finds the product variant and branch selling price.
4. Staff adds products and quantities to the cart.
5. System validates branch availability.
6. Staff applies permitted discounts.
7. Customer pays using a supported in-store method.
8. POS creates an order using the shared Order Service.
9. Inventory is deducted transactionally.
10. Receipt is shown/printed or shared digitally.

**Rules:**

- Managers and Staff can use POS only at branches where they have active assignments. Primary Admins and Admins can use POS at any branch in their business.
- Price and discount are validated server-side.
- POS order and inventory deduction must be committed in one transaction.
- Cash payment is recorded by the authorized staff member.
- Duplicate submissions must not create duplicate sales.
- Camera scanning failure must have manual search fallback.

**Key data:** `Order`, `OrderItem`, `Payment`, `InventoryLedgerEntry`, `POSSession` (optional for MVP).

### Module 7 — Customer Storefront, Cart & Wishlist

**Purpose:** Provide an easy online shopping experience.

**Workflow:**

1. Customer visits the business storefront.
2. Browses categories or searches/filters products.
3. Opens product details and selects a variant.
4. Views price, offers, and eligible branch availability.
5. Adds items to cart and optionally wishlist.
6. Updates quantities or removes items.
7. Selects delivery or pickup at checkout.
8. Checkout revalidates product, price, offer, branch, and stock.

**Rules:**

- Guest users may browse.
- For the MVP, require customer sign-in before checkout to simplify secure order history and support.
- Cart content does not reserve stock.
- Cart prices are indicative; server recalculates them at checkout.
- Customer can access only their own cart and wishlist.
- Unpublished, inactive, or branch-disabled products cannot be ordered.

**Key data:** `Cart`, `CartItem`, `Wishlist`, `WishlistItem`, `Product`, `ProductVariant`, `BranchProduct`.

### Module 8 — Checkout, Payment & Unified Order Management

**Purpose:** Create one order system for online and POS sales.

#### A. Online checkout workflow

1. Customer reviews cart.
2. Selects fulfillment method: home delivery or store pickup.
3. For pickup, selects a branch.
4. For delivery, provides address; system suggests an eligible branch based on stock and service area.
5. Server recalculates price, discount, delivery charge, and total.
6. Server validates available stock and creates a temporary stock reservation.
7. Creates order with source `ONLINE`.
8. Creates payment record or payment request according to selected method.
9. Order is shown to the responsible branch.
10. Branch staff verifies details and confirms/rejects with a reason.
11. Confirmed order proceeds to processing and fulfillment.

#### B. Store pickup workflow

1. Customer selects a branch during checkout.
2. The selected branch receives the order.
3. Branch staff verifies order and stock; contacts customer when required.
4. Staff confirms or rejects. Rejection requires a reason.
5. Confirmed order is prepared and marked `READY_FOR_PICKUP`.
6. Customer visits the branch and presents a pickup code/OTP.
7. Staff verifies the code and marks the order `COMPLETED`.

#### C. Home delivery workflow

1. Customer selects home delivery and enters an address.
2. System assigns one eligible fulfillment branch.
3. Branch verifies and confirms/rejects the order.
4. Confirmed order is prepared.
5. Staff marks `OUT_FOR_DELIVERY`.
6. After delivery confirmation, order becomes `COMPLETED`.

The MVP uses status-based tracking. Do not build live GPS or courier-provider integrations.

#### D. Physical POS workflow

POS sales use the same Order Service and create orders with source `POS`, branch ID, employee ID, items, payment, and inventory movements.

#### E. Payment methods

| Method                 | Payment handling                                           |
| ---------------------- | ---------------------------------------------------------- |
| Cash at POS            | Staff records cash collected; payment becomes paid.        |
| Cash on Delivery (COD) | Payment remains due until delivery collection is recorded. |
| Online payment         | Gateway webhook confirms success/failure.                  |
| Pay at pickup          | Payment remains due until branch collection is recorded.   |

Use one payment gateway in sandbox mode for the MVP. Never store card numbers or CVV. Verify payment using server-side gateway callbacks/webhooks, not frontend redirects alone.

#### F. Order status and payment status

Keep the order lifecycle separate from payment status.

**Order status:**

`PENDING_BRANCH_CONFIRMATION → CONFIRMED → PROCESSING → READY_FOR_PICKUP / OUT_FOR_DELIVERY → COMPLETED`

Other outcomes: `REJECTED`, `CANCELLED`, `EXPIRED`.

**Payment status:**

`PENDING`, `PAID`, `FAILED`, `REFUND_PENDING`, `REFUNDED`.

**Core rules:**

- Every order has a business, source, customer (where applicable), fulfillment branch, items, totals, and status history.
- Store product name, SKU, variant, unit price, quantity, and discount as order-item snapshots.
- Use database transactions for order creation and stock reservation.
- Use idempotency keys to avoid duplicate orders/payment processing.
- A rejected/cancelled order releases its reservation.
- A paid rejected/cancelled order enters refund processing.
- Only the correct branch can process its branch orders.
- Every status transition is validated and audit logged.
- The customer can view only their own orders.
- Employees cannot edit an order's historical item price after completion.

**Key data:** `Order`, `OrderItem`, `OrderStatusHistory`, `OrderVerification`, `Payment`, `PaymentEvent`, `StockReservation`.

### Module 9 — Delivery, Pickup & Notifications

**Purpose:** Communicate order progress to customers and staff.

**MVP scope:**

- Delivery address and selected fulfillment branch.
- Status-based delivery progress.
- Store pickup readiness and pickup verification code.
- In-app notification and email notification if a mail provider is configured.
- Socket.IO live updates for connected customers and branch dashboards.

**Do not include in MVP:** live GPS, route optimization, third-party courier API integration, or driver mobile app.

**Key data:** `Address`, `Fulfillment`, `PickupVerification`, `Notification`.

### Module 10 — Supplier, Purchase Order & Stock Receiving

**Purpose:** Maintain controlled procurement and receiving.

**Workflow:**

1. An Admin or Primary Admin creates/selects a supplier.
2. An Admin or Primary Admin creates and authorizes a purchase order.
3. Purchase order specifies destination branch, variants, quantities, and expected cost.
4. Staff receives the shipment and records actual quantities against the approved purchase order.
5. Discrepancies are flagged for owner/manager review.
6. Accepted quantity updates branch inventory through the inventory ledger.
7. Supplier and purchase history remain available for reports.

**Rules:**

- Only Admins and the Primary Admin create/authorize purchase orders in the MVP.
- Managers and staff cannot independently purchase stock.
- A staff member cannot add stock without an approved purchase/transfer/return/adjustment workflow.
- No direct inventory edits; all stock changes require ledger entries.

**Key data:** `Supplier`, `PurchaseOrder`, `PurchaseOrderItem`, `GoodsReceipt`, `GoodsReceiptItem`.

### Module 11 — Customer Accounts, Returns & Refund Requests

**Customer capabilities:**

- Manage profile and addresses.
- View own order and payment history.
- Request cancellation where the order stage permits.
- Submit return/exchange request with reason and optional image.
- View request status.

**Staff/Manager workflow:**

1. Branch receives the request.
2. Authorized staff records returned item condition.
3. Manager reviews branch-level return inspection.
4. Primary Admin or an explicitly authorized Admin approves gateway refunds for the MVP.
5. Inventory is returned to sellable or damaged status based on inspection.
6. Payment and order histories are updated without deleting original records.

**Rules:**

- Return eligibility follows business-defined policy (time window, product condition, excluded categories).
- Do not automatically restock returned goods until inspected.
- Refunds require payment validation and audit history.
- Original transaction and order records remain immutable.

**Key data:** `ReturnRequest`, `ReturnItem`, `Refund`, `InventoryLedgerEntry`.

### Module 12 — Business Dashboard, Analytics & Audit Logs

**Primary Admin/Admin dashboard:**

- Business-wide sales and revenue summaries.
- Branch comparison.
- Online vs POS order summaries.
- Product and category performance.
- Stock availability and low-stock indicators.
- Order status breakdown.
- Payment summary.
- Recent business-wide activity and audit history.

**Branch Manager dashboard:**

- Assigned branch sales and order status.
- Branch inventory and low-stock indicators.
- Branch product performance.
- Staff activity relevant to the branch.
- Branch audit history and operational reports.

**Audit log requirements:**

Capture actor, business, branch (if relevant), action, entity type, entity ID, timestamp, and safe metadata. Important actions include role changes, suspensions, product changes, offer changes, order status changes, stock adjustments, transfer approvals, receiving, payment collection, and refunds.

Audit logs are append-only and cannot be deleted by managers or staff.

**Key data:** `AuditLog`, `ReportSnapshot` (optional), `DashboardMetricCache` (optional).

### Module 13 — AI Customer Support & Shopping Assistant

**Purpose:** Reduce repeated customer questions and help customers find products.

**Workflow:**

1. Customer opens the assistant.
2. Backend identifies the business/store context.
3. Assistant retrieves relevant published product information, availability, offers, and public store policies.
4. It generates a concise answer or product recommendation.
5. If the customer asks about an order, require authentication and verify order ownership.
6. Return only the order data the customer is allowed to access.
7. Provide a safe fallback when information is unavailable.

**Rules:**

- Use real database data as context; do not let the model invent prices, stock, delivery promises, or policies.
- AI cannot directly create, cancel, or modify orders, payments, or stock.
- Customer order queries must verify user ownership on the server.
- Do not expose another customer's information.
- Validate output and log token usage/ errors.
- Provide a contact/support fallback when the assistant cannot answer.
- Do not train a custom model.

**MVP implementation:** Use simple server-side retrieval from PostgreSQL and a structured prompt. Do not add vector search/RAG infrastructure unless the basic workflow is already complete.

**Key data:** `AIConversation`, `AIMessage`, `AIUsageLog`.

---

## 7. End-to-End Critical Workflows

These workflows connect multiple modules and should be tested before calling the MVP complete.

### 7.1 Online store pickup

```mermaid
sequenceDiagram
  actor Customer
  participant Storefront
  participant API as Express API
  participant DB as PostgreSQL
  participant Branch as Selected Branch
  Customer->>Storefront: Select products and pickup branch
  Storefront->>API: Submit checkout
  API->>DB: Validate stock and reserve
  API->>DB: Create order (ONLINE, PICKUP)
  API-->>Storefront: Order reference
  API-->>Branch: New order notification
  Branch->>API: Confirm or reject with reason
  API->>DB: Update order status
  API-->>Customer: Status notification
  Branch->>API: Mark ready for pickup
  Customer->>Branch: Present pickup code
  Branch->>API: Verify code and complete order
  API->>DB: Complete order and finalize stock
```

### 7.2 Physical POS sale

```mermaid
sequenceDiagram
  actor Staff
  participant POS
  participant API as Express API
  participant DB as PostgreSQL
  participant Realtime as Socket.IO
  Staff->>POS: Scan/search product
  POS->>API: Get branch product and availability
  API->>DB: Validate assigned branch and stock
  API-->>POS: Product and price
  Staff->>POS: Complete sale
  POS->>API: Submit POS order
  API->>DB: Transaction: create order, payment, ledger, balance
  API-->>Realtime: Emit stock/order update
  Realtime-->>POS: Updated branch inventory
  API-->>POS: Receipt and order number
```

### 7.3 Inter-branch stock transfer

```mermaid
sequenceDiagram
  actor Requester as Requesting Branch Staff
  participant API as Express API
  participant Approver as Authorized Source Manager/Admin
  participant SourceStaff as Source Branch Staff
  participant Destination as Destination Branch Staff
  participant DB as PostgreSQL
  Requester->>API: Request product and quantity
  API->>DB: Validate source available stock
  API-->>Approver: Transfer request
  Approver->>API: Approve or reject
  API->>DB: Record decision
  SourceStaff->>API: Dispatch approved quantity
  API->>DB: Record source deduction and in-transit state
  Destination->>API: Confirm received quantity
  API->>DB: Record destination receipt and discrepancy
  API-->>Requester: Transfer completed/status
```

### 7.4 AI product onboarding

```mermaid
flowchart TD
  A[Upload product image or enter details] --> B[Backend validates input]
  B --> C[Call vision-capable AI API]
  C --> D[Receive structured suggestions]
  D --> E[Validate response with Zod]
  E --> F[User reviews and edits draft]
  F --> G{Admin or Primary Admin approval?}
  G -- No --> H[Return for correction]
  H --> F
  G -- Yes --> I[Create/publish master product]
```

---

## 8. Database Architecture

Use PostgreSQL as the single source of truth and Prisma as the ORM. The following is the recommended logical data model; exact column types and indexes should be finalized in the ERD before coding.

### 8.1 Identity, business and branch entities

| Entity                 | Important fields / purpose                                                                      |
| ---------------------- | ----------------------------------------------------------------------------------------------- |
| `User`                 | id, name, email, phone, passwordHash, status                                                    |
| `Business`             | id, name, slug, status, settings                                                                |
| `BusinessMember`       | id, businessId, userId, role (`ADMIN`/`MANAGER`/`STAFF`), isPrimaryAdmin, status, joinedAt      |
| `Branch`               | id, businessId, name, code, address, phone, status                                              |
| `BranchAssignment`     | id, businessId, businessMemberId, branchId, status, activeFrom, activeTo, assignedBy            |
| `MembershipSuspension` | id, businessMemberId, branchId nullable, reason, suspendedBy, startsAt, endsAt nullable, status |
| `AdminHandover`        | id, businessId, fromMemberId, toMemberId, status, initiatedAt, acceptedAt, completedAt          |
| `RolePermission`       | role, permissionKey; predefined permission mapping                                              |
| `AuditLog`             | businessId, branchId nullable, actorId, action, entityType, entityId, metadata, createdAt       |

Constraints:

- Unique business slug.
- Unique branch code within a business.
- Exactly one active Primary Admin membership per business. Enforce at least one during business creation and handover transaction; use a partial unique index to prevent more than one.
- `isPrimaryAdmin = true` is valid only for an active `ADMIN` membership.
- Branch assignments are many-to-many; multiple Managers and Staff may be assigned to a branch, and one Manager/Staff may be assigned to multiple branches.
- Prevent duplicate active assignment for the same `(businessMemberId, branchId)` pair. The business membership role determines whether the member is an Admin, Manager, or Staff; Admins/Primary Admins do not require branch assignments.
- Enforce that the assigned membership and branch belong to the same business, using composite foreign keys or equivalent transactional validation.
- Enforce unique `(businessId, userId)` membership so one user has one business membership/role per business.
- The Primary Admin must be an active Admin member of the business.
- Preserve assignment, suspension, and handover history; do not overwrite historical operational records.

### 8.2 Catalog entities

| Entity                 | Important fields / purpose                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------- |
| `Category`             | businessId, parentId, name, slug, status                                                    |
| `Product`              | businessId, categoryId, name, slug, SKU, description, status                                |
| `ProductVariant`       | productId, variantName, attributes JSON, barcode, status                                    |
| `ProductImage`         | productId, url, sortOrder                                                                   |
| `BranchProduct`        | branchId, productId, isAvailable, priceOverride, status                                     |
| `Offer`                | businessId, branchId nullable, title, discountType, discountValue, startsAt, endsAt, status |
| `CatalogChangeRequest` | productId, branchId, requestedBy, changes JSON, status                                      |

Constraints:

- SKU unique within business.
- Barcode unique within business.
- Product slug unique within business.
- BranchProduct unique by `(branchId, productId)`.
- Variant attributes must be validated; do not make arbitrary JSON the only source of critical fields.

### 8.3 Inventory and transfer entities

| Entity                   | Important fields / purpose                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `InventoryBalance`       | branchId, variantId, quantityOnHand, quantityReserved, quantityDamaged, updatedAt                            |
| `InventoryLedgerEntry`   | businessId, branchId, variantId, movementType, quantityDelta, referenceType, referenceId, actorId, createdAt |
| `StockReservation`       | orderId, branchId, variantId, quantity, status, expiresAt                                                    |
| `StockAdjustmentRequest` | branchId, variantId, requestedDelta, reason, requestedBy, approvedBy, status                                 |
| `StockTransfer`          | businessId, sourceBranchId, destinationBranchId, requestedBy, approvedBy, status                             |
| `StockTransferItem`      | transferId, variantId, requestedQty, approvedQty, dispatchedQty, receivedQty                                 |
| `StockTransferEvent`     | transferId, actorId, eventType, reason, createdAt                                                            |

Constraints:

- Unique balance by `(branchId, variantId)`.
- Inventory cannot be negative.
- Ledger rows are append-only.
- Source and destination branches must be different and belong to the same business.
- Transfer approval must be performed by an authorized Manager assigned to the source branch, an Admin, or the Primary Admin.

### 8.4 Commerce and order entities

| Entity               | Important fields / purpose                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `CustomerProfile`    | businessId, userId, name, phone                                                                                     |
| `CustomerAddress`    | customerId, address fields, isDefault                                                                               |
| `Cart`               | businessId, customerId, status                                                                                      |
| `CartItem`           | cartId, variantId, quantity                                                                                         |
| `WishlistItem`       | customerId, variantId                                                                                               |
| `Order`              | businessId, orderNumber, source, customerId nullable, branchId, fulfillmentType, orderStatus, paymentStatus, totals |
| `OrderItem`          | orderId, variantId, productNameSnapshot, skuSnapshot, variantSnapshot, unitPrice, quantity, discount                |
| `OrderStatusHistory` | orderId, oldStatus, newStatus, reason, actorId, createdAt                                                           |
| `OrderVerification`  | orderId, verificationType, verifiedBy, verifiedAt, result                                                           |
| `Fulfillment`        | orderId, branchId, delivery/pickup details, status                                                                  |
| `PickupVerification` | orderId, codeHash, expiresAt, verifiedAt                                                                            |

Constraints:

- Order number unique within business.
- Order items preserve product/price snapshots.
- Order cannot be changed by users outside the business/branch/customer scope.
- POS orders require a branch and employee actor.
- Pickup orders require a selected branch.
- Completed orders are immutable except for linked return/refund workflows.

### 8.5 Payment, supplier and return entities

| Entity              | Important fields / purpose                                       |
| ------------------- | ---------------------------------------------------------------- |
| `Payment`           | orderId, method, amount, status, gatewayReference                |
| `PaymentEvent`      | paymentId, providerEventId, eventType, payloadSafe, processedAt  |
| `Supplier`          | businessId, name, contact details, status                        |
| `PurchaseOrder`     | businessId, supplierId, destinationBranchId, createdBy, status   |
| `PurchaseOrderItem` | purchaseOrderId, variantId, quantity, unitCost                   |
| `GoodsReceipt`      | purchaseOrderId, branchId, receivedBy, status                    |
| `GoodsReceiptItem`  | goodsReceiptId, variantId, expectedQty, receivedQty, acceptedQty |
| `ReturnRequest`     | orderId, customerId, reason, status                              |
| `ReturnItem`        | returnRequestId, orderItemId, quantity, condition                |
| `Refund`            | paymentId, amount, reason, status, authorizedBy                  |

### 8.6 Governance, notifications and AI entities

| Entity           | Important fields / purpose                                                                |
| ---------------- | ----------------------------------------------------------------------------------------- |
| `AuditLog`       | businessId, branchId nullable, actorId, action, entityType, entityId, metadata, createdAt |
| `Notification`   | userId, businessId, branchId, type, title, message, readAt                                |
| `AIJob`          | businessId, requestedBy, jobType, status, provider, usage                                 |
| `ProductDraft`   | businessId, createdBy, sourceImage, generatedFields, reviewStatus                         |
| `AIConversation` | businessId, customerId nullable, sessionId                                                |
| `AIMessage`      | conversationId, role, content, createdAt                                                  |
| `AIUsageLog`     | businessId, userId nullable, provider, model, tokens, estimatedCost                       |

### 8.7 Essential database indexes

At minimum, add indexes for:

- Every foreign key used in joins.
- `(businessId, status)` for business-scoped lists.
- `(branchId, status, createdAt)` for branch order queues.
- `(businessId, SKU)` and `(businessId, barcode)`.
- `(branchId, variantId)` for inventory balances.
- `(orderId, createdAt)` for order history.
- `(customerId, createdAt)` for customer order history.
- `(businessId, createdAt)` for audit/report queries.

Use unique constraints for business slugs, branch codes, SKUs, barcodes, order numbers, and branch inventory balances.

---

## 9. Order, Payment & Stock State Rules

### 9.1 Order lifecycle

| Current status                | Allowed next status                                                   |
| ----------------------------- | --------------------------------------------------------------------- |
| `PENDING_BRANCH_CONFIRMATION` | `CONFIRMED`, `REJECTED`, `CANCELLED`, `EXPIRED`                       |
| `CONFIRMED`                   | `PROCESSING`, `CANCELLED` (policy controlled)                         |
| `PROCESSING`                  | `READY_FOR_PICKUP`, `OUT_FOR_DELIVERY`, `CANCELLED` (authorized only) |
| `READY_FOR_PICKUP`            | `COMPLETED`, `CANCELLED` (policy controlled)                          |
| `OUT_FOR_DELIVERY`            | `COMPLETED`, `DELIVERY_FAILED`                                        |
| `REJECTED`                    | Terminal                                                              |
| `CANCELLED`                   | Terminal                                                              |
| `COMPLETED`                   | Terminal; use return/refund workflow for after-sales                  |

Every transition must be validated in the backend and inserted into `OrderStatusHistory`.

### 9.2 Payment lifecycle

Order status and payment status are separate. For example, an online-paid order may still be awaiting branch confirmation. A COD order may be confirmed while payment remains pending.

Payment transactions are the source of truth. If an order has multiple payment attempts, partial payments, or refunds, derive the order-level aggregate `paymentStatus` from its payment records rather than allowing independent manual updates to both records. Admins and authorized Managers/Staff may record supported offline collection or manual transfer verification. Online gateway payment success/failure is authoritative only after a verified, idempotently processed server-side webhook/callback. No role may manually mark a gateway transaction as paid.

For payment webhooks:

- Verify the provider signature.
- Store the provider event ID.
- Process each event idempotently.
- Reject duplicate or invalid transitions.
- Never trust frontend payment success alone.

### 9.3 Stock lifecycle

Stock changes only through defined operations:

- Approved goods receipt.
- POS sale.
- Online order reservation.
- Reservation release.
- Transfer dispatch.
- Transfer receipt.
- Approved return restock.
- Approved stock adjustment.

All operations must update `InventoryBalance` and insert `InventoryLedgerEntry` in the same database transaction.

---

## 10. API Architecture

Base URL: `/api/v1`

Use REST endpoints with consistent response envelopes, pagination, filtering, sorting, validation, and error handling.

### 10.1 API response convention

Success:

```json
{
  "success": true,
  "message": "Request completed",
  "data": {},
  "meta": {}
}
```

Error:

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [{ "field": "quantity", "message": "Must be greater than zero" }]
}
```

Use correct HTTP status codes: `200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`, `422`, and `500`.

### 10.2 Recommended endpoint groups

#### Authentication & session

- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/logout`
- `POST /auth/refresh`
- `GET /auth/me`

#### Business, membership, branches and assignments

- `GET /business`
- `PATCH /business`
- `GET /business/members`
- `POST /business/admins` — Primary Admin only
- `PATCH /business/admins/:memberId` — Primary Admin only
- `POST /business/admins/:memberId/suspend` — Primary Admin only
- `POST /business/admins/:memberId/reactivate` — Primary Admin only
- `POST /business/admin-handover` — current Primary Admin initiates
- `POST /business/admin-handover/:handoverId/accept` — receiving Admin accepts
- `GET /branches`
- `POST /branches`
- `GET /branches/:branchId`
- `PATCH /branches/:branchId`
- `GET /branches/:branchId/assignments`
- `POST /branches/:branchId/assignments` — assign Manager/Staff
- `PATCH /branch-assignments/:assignmentId` — update/end assignment
- `GET /members/:memberId/assignments`
- `POST /members/:memberId/suspend` — role/scope dependent
- `POST /members/:memberId/reactivate` — role/scope dependent

#### Catalog and offers

- `GET /categories`
- `POST /categories`
- `PATCH /categories/:id`
- `GET /products`
- `POST /products`
- `GET /products/:id`
- `PATCH /products/:id`
- `POST /products/:id/variants`
- `GET /branches/:branchId/products`
- `PATCH /branches/:branchId/products/:productId`
- `POST /offers`
- `PATCH /offers/:id`
- `POST /catalog-change-requests`
- `POST /catalog-change-requests/:id/approve`

#### Storefront and cart

- `GET /storefront/:businessSlug/products`
- `GET /storefront/:businessSlug/categories`
- `GET /storefront/:businessSlug/branches`
- `GET /storefront/products/:slug`
- `GET /cart`
- `POST /cart/items`
- `PATCH /cart/items/:itemId`
- `DELETE /cart/items/:itemId`
- `GET /wishlist`
- `POST /wishlist/items`
- `DELETE /wishlist/items/:itemId`

#### Inventory and transfers

- `GET /branches/:branchId/inventory`
- `GET /branches/:branchId/inventory/:variantId`
- `GET /branches/:branchId/inventory-ledger`
- `POST /stock-adjustment-requests`
- `POST /stock-adjustment-requests/:id/approve`
- `POST /stock-transfers`
- `GET /stock-transfers`
- `POST /stock-transfers/:id/approve`
- `POST /stock-transfers/:id/reject`
- `POST /stock-transfers/:id/dispatch`
- `POST /stock-transfers/:id/receive`

#### Orders, checkout and POS

- `POST /checkout`
- `POST /orders`
- `GET /orders`
- `GET /orders/:orderId`
- `POST /orders/:orderId/confirm`
- `POST /orders/:orderId/reject`
- `POST /orders/:orderId/cancel`
- `PATCH /orders/:orderId/status`
- `POST /orders/:orderId/verify-pickup`
- `GET /me/orders`
- `POST /pos/orders`

#### Payments, suppliers and returns

- `POST /payments/create-intent`
- `POST /payments/webhook/:provider`
- `POST /payments/:paymentId/record-cash`
- `GET /suppliers`
- `POST /suppliers`
- `POST /purchase-orders`
- `POST /purchase-orders/:id/approve`
- `POST /goods-receipts`
- `POST /returns`
- `POST /returns/:id/inspect`
- `POST /refunds/:id/approve`

#### Reports, audit, notifications and AI

- `GET /reports/business-summary`
- `GET /reports/branch-summary`
- `GET /reports/sales`
- `GET /reports/inventory`
- `GET /audit-logs`
- `GET /notifications`
- `PATCH /notifications/:id/read`
- `POST /ai/product-onboarding`
- `POST /ai/customer-assistant`
- `GET /ai/conversations/:id`

**API rule:** The endpoint list is a planning contract, not a requirement to implement every endpoint in the first sprint. Implement only endpoints needed by agreed MVP workflows. Enforce authorization and validation in every route/service.

---

## 11. Real-Time Communication with Socket.IO

Socket.IO is used for updates after successful database operations. It is not the source of truth.

### 11.1 Room structure

- `business:{businessId}` — Primary Admin and Admin business-wide events.
- `branch:{branchId}` — authorized Manager and Staff events for a branch. Users join only rooms for branches they are currently authorized to access.
- `user:{userId}` — Private notifications for one user/customer.

The server must authenticate the socket and authorize room membership. Never allow a client to join a room simply by sending a branch ID.

### 11.2 Initial event catalog

| Event                           | Recipient                                    | Purpose                       |
| ------------------------------- | -------------------------------------------- | ----------------------------- |
| `inventory.updated`             | Authorized branch/business rooms             | Refresh stock availability    |
| `order.created`                 | Assigned branch                              | Notify new online/POS order   |
| `order.status_updated`          | Customer and assigned branch                 | Order status updates          |
| `stock_transfer.requested`      | Source branch manager                        | New transfer request          |
| `stock_transfer.updated`        | Requesting/source branches                   | Transfer progress             |
| `notification.created`          | Target user                                  | In-app notification           |
| `staff.status_changed`          | Primary Admin/Admin/assigned Manager         | Staff suspension/activation   |
| `membership.assignment_changed` | Affected user and authorized business admins | Branch assignment changes     |
| `admin.handover_updated`        | Current and receiving Primary Admin          | Primary Admin handover status |

Emit events only after the database transaction commits. On reconnect, clients should refetch authoritative data through REST.

---

## 12. Redis Usage

Redis is a supporting performance and coordination layer, not a replacement for PostgreSQL.

**Use Redis for:**

- Caching public product/category data.
- Caching non-sensitive dashboard summaries with short expiry.
- Rate limiting selected public endpoints and AI requests.
- Optional short-lived OTP/session support where appropriate.
- Socket.IO cross-instance adapter only if the backend is scaled to multiple instances.

**Do not use Redis as the authoritative source for:**

- Inventory quantity.
- Payment status.
- Order status.
- Stock transfer history.
- Audit history.

Cache invalidation must occur after successful product, price, offer, or inventory changes. For the MVP, use simple cache keys and short TTLs rather than complex caching strategies.

---

## 13. AI Integration Architecture

### 13.1 Provider approach

Choose **one** provider for the MVP: OpenAI API or Google Gemini API. Keep the integration behind a provider service interface so another provider can be added later without changing business modules.

### 13.2 AI Product Onboarding

Input:

- Product image and/or short text.
- Optional brand/model hints.
- Selected business category context.

Output:

- Suggested title.
- Description.
- Category suggestion.
- Attributes/specifications only when identifiable.
- Search tags and SEO text.

Validation:

- Structured JSON output.
- Zod validation.
- Unknown values remain null/unknown.
- Human review required.
- Admin or Primary Admin approval required before publishing master catalog products.

### 13.3 AI Customer Support & Shopping Assistant

Allowed capabilities:

- Answer questions about published products.
- Recommend products using catalog data.
- Explain business-provided policies.
- Check availability using current backend data.
- Show the authenticated customer's own order status.

Not allowed:

- Invent stock, prices, discounts, product specifications, or delivery promises.
- Read another customer's order.
- Modify or cancel orders.
- Change payment or inventory records.
- Make policy exceptions.

**Implementation approach:** The backend retrieves relevant product/policy/order information from PostgreSQL and passes only the necessary context to the LLM. Verify the customer's identity and order ownership before retrieving order context. Return a fallback or human-support option when the answer cannot be grounded.

### 13.4 AI operational safeguards

- Keep API keys server-side in environment variables.
- Apply per-user/business rate limits and maximum input length.
- Limit image size and allowed MIME types.
- Log usage and errors without storing unnecessary sensitive information.
- Avoid sending passwords, payment secrets, or unrelated customer personal data to the provider.
- Make AI output advisory, not authoritative.

---

## 14. Security, Privacy & Audit Requirements

### Authentication

- Use the course-taught authentication approach: JWT/session tokens in secure HttpOnly cookies.
- Hash passwords using a strong password-hashing library.
- Use secure, SameSite cookies in production.
- Validate session/token expiry and refresh flow.
- Protect state-changing requests against CSRF when required by the cookie/origin setup.

### Authorization

- Implement predefined RBAC permission sets plus business/branch resource scoping.
- Check authorization in the backend for every read and write.
- Customers can read only their own records.
- Managers/Staff can access only actively assigned branch records.
- Primary Admins and Admins can access all records within their business, subject to permission checks.
- Only the Primary Admin can manage additional Admin memberships and initiate Primary Admin handover.
- Enforce exactly one active Primary Admin per business and make handover atomic and auditable.

### Data integrity

- Use database transactions for order, payment-event, stock reservation, and transfer operations.
- Use idempotency for checkout, payment webhooks, and other retryable operations.
- Validate inputs with Zod.
- Never trust client-supplied prices, totals, roles, branch scope, or payment state.
- Keep immutable order/payment/inventory/audit history.
- Use soft deletion/archive for products, branches, and users where historical references exist.

### File and API security

- Validate file type/size before Cloudinary upload.
- Keep provider secrets in environment variables.
- Apply rate limits to login, checkout, public search, and AI endpoints.
- Avoid returning internal error stack traces to clients.
- Log privileged actions and security-sensitive events.

---

## 15. Recommended Repository Structure

Use a monorepo only if the team is comfortable with it. For the MVP, a simple repository with separate frontend and backend folders is sufficient.

```text
stockflow/
├── apps/
│   ├── web/                         # Next.js 16 frontend
│   │   ├── app/
│   │   │   ├── (storefront)/
│   │   │   ├── (auth)/
│   │   │   ├── owner/
│   │   │   ├── manager/
│   │   │   └── staff/
│   │   ├── components/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── lib/
│   │   └── types/
│   │
│   └── api/                         # Express + TypeScript
│       └── src/
│           ├── modules/
│           │   ├── auth/
│           │   ├── business/
│           │   ├── branches/
│           │   ├── staff/
│           │   ├── catalog/
│           │   ├── inventory/
│           │   ├── transfers/
│           │   ├── pos/
│           │   ├── cart/
│           │   ├── orders/
│           │   ├── payments/
│           │   ├── suppliers/
│           │   ├── returns/
│           │   ├── reports/
│           │   ├── audit/
│           │   ├── notifications/
│           │   └── ai/
│           ├── middleware/
│           ├── shared/
│           ├── config/
│           └── server.ts
│
├── packages/
│   └── shared/                      # Shared types/constants/schemas if needed
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── docs/
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── ERD.md
│   ├── API_CONTRACT.md
│   └── WORKFLOWS.md
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

Do not create empty modules for every future idea. Add a module when its workflow is scheduled for implementation.

---

## 16. Development Standards & Team Collaboration

### 16.1 Git workflow

- `main` — stable, reviewed code only.
- `develop` — integration branch if the team chooses to use one.
- `feature/<short-name>` — feature branches.
- `fix/<short-name>` — bug fixes.

Use Pull Requests for merges. At least one teammate should review changes before merging into the shared integration branch.

### 16.2 Task tracking

Every GitHub Issue should include:

- Feature/module.
- Clear task title and expected outcome.
- One responsible owner.
- Priority.
- Acceptance criteria.
- Dependencies.
- Due date.

Use GitHub Projects statuses:

`Backlog → Ready → In Progress → In Review → Done`

Add `Blocked` when a dependency or problem prevents progress.

### 16.3 Definition of Done

A task is complete only when:

1. Its acceptance criteria are met.
2. Input validation and permission checks work.
3. Relevant edge cases are handled.
4. API/UI integration works.
5. Code is committed through a reviewed Pull Request.
6. No known critical bug remains.
7. The feature is verified in the shared development environment.

### 16.4 Daily team routine

- Daily 10–15 minute sync: completed, next, blockers.
- Update GitHub Project issue status daily.
- Raise blockers early in WhatsApp/Meet.
- Integrate code daily; do not wait until the final days.
- Team Leader reviews cross-module dependencies and scope.

---

## 17. Deployment & Environment

### 17.1 Environments

- **Local development:** Each developer runs the required services locally or through Docker Compose.
- **Shared development:** One deployed backend/frontend environment for integration testing.
- **Demo/production-like:** Stable deployment with seeded demo data and sandbox payment credentials.

### 17.2 Docker Compose

Use Docker Compose for local PostgreSQL and Redis initially. Add the API and web containers only if the team can maintain the setup easily. Do not let Docker configuration consume core feature-development time.

### 17.3 Environment variables

Provide an `.env.example` with variable names and dummy values only:

```env
DATABASE_URL=
REDIS_URL=
JWT_SECRET=
JWT_REFRESH_SECRET=
FRONTEND_URL=
API_URL=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
AI_PROVIDER=
AI_API_KEY=
PAYMENT_PROVIDER=
PAYMENT_SECRET_KEY=
PAYMENT_WEBHOOK_SECRET=
```

Never commit actual credentials, tokens, private keys, or production secrets.

### 17.4 Deployment safeguards

- Run database migrations in a controlled way.
- Seed only demo/test data.
- Use HTTPS in deployed environments.
- Restrict CORS to known frontend origins.
- Configure payment gateway sandbox webhooks.
- Keep logs free of passwords, tokens, and sensitive payment information.

---

## 18. MVP Prioritization & 2–3 Week Delivery Plan

The complete architecture defines the product target. The team must not attempt to deliver every advanced capability at production scale within 2–3 weeks.

### Must-have integrated demonstration

1. Primary Admin creates branches and assigns users flexibly, including multiple Managers per branch and one Manager across multiple branches.
2. Admin or Primary Admin creates product categories, products, variants, and barcodes.
3. Admin/Primary Admin or authorized branch users maintain stock through controlled receiving and adjustment workflows.
4. Primary Admin, Admin, Manager, or Staff uses POS to sell a product.
5. Customer browses the online catalog and adds products to cart.
6. Customer places a store-pickup or home-delivery order.
7. The correct branch receives and processes the order.
8. Inventory updates consistently after POS and online order operations.
9. Primary Admin/Admins see business-wide data; Managers/Staff see only data for their active branch assignments.
10. AI product onboarding creates a reviewable product draft.
11. AI customer assistant answers catalog/policy questions using real data.

### Suggested 21-day plan

| Time       | Focus                                                          | Deliverable                  |
| ---------- | -------------------------------------------------------------- | ---------------------------- |
| Days 1–2   | Requirements freeze, role matrix, workflows, ERD, API contract | Approved design              |
| Days 3–5   | Auth, business, branches, staff, catalog, database             | Admin and catalog foundation |
| Days 6–8   | Branch inventory, barcode, transfer request basics, POS        | Physical sales workflow      |
| Days 9–11  | Storefront, cart, checkout, unified orders                     | Online order workflow        |
| Days 12–14 | Branch verification, pickup/delivery status, payment sandbox   | End-to-end fulfillment       |
| Days 15–16 | AI product onboarding and AI customer assistant                | Two working AI integrations  |
| Days 17–18 | Analytics, audit, notifications, Redis/Socket.IO integration   | Operational visibility       |
| Days 19–21 | Integration testing, bug fixes, deployment, demo preparation   | Stable MVP demonstration     |

For a 14-day schedule, reduce or defer optional reporting, advanced return flows, branch offer customization, complex transfer discrepancies, and nonessential UI polish. Do not compromise the core role/branch security or inventory transaction integrity.

### Features to defer if time is limited

- Multiple payment gateways.
- Live GPS delivery tracking.
- Courier service integrations.
- Advanced accounting and tax automation.
- Complex loyalty/reward programs.
- Full supplier portal.
- Advanced AI RAG/vector database.
- Automated demand forecasting.
- Multi-warehouse routing optimization.
- Platform-level Super Admin.

---

## 19. Acceptance Criteria for the Integrated MVP

The MVP is ready for demonstration when the team can prove these scenarios:

1. A business is created with exactly one active Primary Admin.
2. The Primary Admin can create an additional Admin, and that Admin cannot create or manage other Admin accounts.
3. Primary Admin handover requires recipient acceptance and leaves exactly one active Primary Admin.
4. A business can operate with only its Primary Admin and no Manager or Staff accounts.
5. Admins and the Primary Admin can perform staff-level operations, including POS sales and barcode scanning, without switching accounts.
6. A Manager can perform staff-level operations within their assigned branches.
7. A user can be assigned to multiple branches, and a branch can have multiple Managers and Staff.
8. Managers/Staff cannot access branch records outside their active assignments.
9. A manager/staff reassignment preserves previous assignment history and does not alter historical transaction ownership.
10. Staff can scan/search a product and complete a POS sale at an authorized branch.
11. POS sale reduces only that branch's stock and updates storefront availability.
12. Customer can select a branch for store pickup and submit an order.
13. Only authorized users with access to the selected branch can process its pickup order.
14. Branch staff can confirm/reject an order; rejection requires a reason.
15. Customer can see authorized order status updates.
16. A branch can request stock from another branch; an authorized source-branch Manager, Admin, or Primary Admin can approve/reject it.
17. Stock transfer dispatch and receipt update the correct branch ledgers.
18. Online payment status changes only after a verified gateway callback/webhook; offline collection is recorded by an authorized user.
19. AI product onboarding creates a draft that requires human review by an authorized Admin/Primary Admin.
20. AI customer assistant does not expose another customer's order or invent product/stock information.
21. Important privileged actions, account changes, assignments, handovers, payments, and inventory operations are recorded in audit history.
22. A user with access to multiple branches can switch branch context without gaining access to unassigned branches.

## 20. Immediate Next Steps After Architecture Approval

Do these in order. Do not begin parallel coding before the shared contracts are agreed.

### Step 1 — Team architecture review

All six team members review this document. Confirm role permissions, branch rules, order lifecycle, stock-transfer workflow, payment methods, and MVP boundaries.

### Step 2 — Freeze decisions

Record any approved changes in a short Architecture Decision Log. Do not allow each developer to interpret the rules independently.

### Step 3 — Create three implementation documents

1. **ERD:** Tables, fields, relationships, indexes, and constraints.
2. **API Contract:** Endpoint, method, request/response, permission, and error cases.
3. **Workflow & Acceptance Criteria:** User journeys and testable outcomes for every assigned module.

### Step 4 — Create the GitHub Project board

Break modules into small issues. Each issue must have one owner, acceptance criteria, dependencies, priority, and due date.

### Step 5 — Build the foundation together

Before splitting feature development, agree on:

- Repository structure and code conventions.
- Prisma schema baseline.
- Authentication/session contract.
- Business/branch scoping helpers.
- API response/error format.
- Shared types and constants.
- Branch naming and Pull Request rules.

### Step 6 — Develop and integrate incrementally

Each module owner works on a feature branch and submits Pull Requests. Integrate and test connected workflows every day.

---

## 21. Architecture Decision Log — Approved Baseline

The following decisions are resolved for the current architecture baseline. Any later change must be documented and agreed by the team before implementation.

|   # | Decision                                | Approved baseline                                                                                               |
| --: | --------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
|   1 | Primary Admin count                     | Exactly one active Primary Admin per business                                                                   |
|   2 | Additional Admins                       | Multiple Admins are allowed; only Primary Admin manages Admin memberships                                       |
|   3 | Primary Admin handover                  | Secure initiation, recipient acceptance, atomic transfer, and audit history                                     |
|   4 | Admin operational access                | Admins can perform permitted Manager/Staff operations                                                           |
|   5 | Manager operational access              | Managers can perform permitted Staff operations within assigned branches                                        |
|   6 | Manager branch assignments              | Many-to-many; one Manager may manage multiple branches                                                          |
|   7 | Managers per branch                     | Multiple Managers are allowed                                                                                   |
|   8 | Staff branch assignments                | Many-to-many; one Staff member may work in multiple branches                                                    |
|   9 | Branch without Manager/Staff            | Allowed; Primary Admin/Admins can operate the branch                                                            |
|  10 | Branch assignment management            | Admins/Primary Admin manage assignments; Managers may manage/suspend assigned Staff only within delegated scope |
|  11 | Master catalog changes                  | Admin/Primary Admin approval; Managers submit change requests                                                   |
|  12 | Stock transfer approval                 | Authorized source-branch Manager, Admin, or Primary Admin                                                       |
|  13 | Purchase orders                         | Admin/Primary Admin only in MVP                                                                                 |
|  14 | Online gateway payment verification     | Verified server-side webhook/callback only                                                                      |
|  15 | Offline payment collection/verification | Authorized Admin/Manager/Staff within the applicable workflow                                                   |
|  16 | Customer checkout                       | Account required at checkout for MVP                                                                            |
|  17 | Delivery branch selection               | Automatic eligible-branch selection based on stock and coverage; Admin/Primary Admin override                   |
|  18 | Refund approval                         | Primary Admin or explicitly authorized Admin for MVP                                                            |
|  19 | Branch order rejection                  | Authorized branch user; mandatory reason and audit history                                                      |
|  20 | Permission customization                | Predefined role permission sets in MVP; granular per-user/per-branch overrides deferred                         |

## 22. Final Architecture Principle

StockFlow must behave as **one business with many branches, one shared catalog, branch-specific inventory, one unified order system, and strict role-based access**.

The most important design rules are:

1. Business and branch scoping must be enforced in the backend.
2. Global catalog data must remain consistent across branches.
3. Inventory changes must always be recorded through controlled ledger transactions.
4. Online and POS orders must use the same order and inventory services.
5. Admins, Managers, and Staff must never bypass permission-controlled procurement, payment, inventory, or privileged account management.
6. Real-time events must follow committed database changes.
7. AI must assist users, not make unauthorized business decisions.
8. The system must support solo businesses as well as multi-branch teams without requiring dummy Manager or Staff accounts.
9. Branch assignments must be many-to-many and must not rewrite historical transaction ownership.
10. Primary Admin governance must preserve exactly one active Primary Admin per business.
11. The MVP must prioritize complete end-to-end workflows over a large number of disconnected screens.

**Success is not measured by how many screens or endpoints are built. It is measured by whether a customer can place an order, the correct branch can process it, inventory remains accurate, and the Primary Admin and authorized business members can control operations securely.**
