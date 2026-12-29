# ADHAR GENERIC MEDICINE STORE — MASTER PROJECT FUNCTIONALITY DOSSIER
## Comprehensive Technical & Operational Guide to All Implemented Features

---

## 1. Executive Summary & Product Definition

**Adhar Generic Medicine Store** is an enterprise-grade, full-stack pharmacy management and medical e-commerce platform. It is engineered from scratch for physical retail medical stores that operate both:
1. **A Physical Walk-In Counter**: Medicine inventory, point-of-sale (POS) billing, batch tracking, tax calculation, and instant invoicing.
2. **An Online Pharmacy & Doorstep Delivery Service**: Public catalog browsing, private prescription uploads, secure online payments (Razorpay), real-time order tracking, and courier dispatch with 6-digit server-verified OTP handoff.

### Core Architecture & Regulatory Commitments
- **Zero Hospital Features**: Built strictly for retail pharmacy commerce. No doctor consultations, clinic encounters, patient beds, or nursing workflows.
- **Strictly Three Canonical Roles**: `STORE_ADMIN`, `CUSTOMER`, `DELIVERY_PERSON`.
- **FEFO (First Expiry, First Out) Inventory**: Stock allocation prioritizes the nearest-expiring non-expired batches. Expired batches are barred from sale.
- **Paisa Minor Units**: All monetary values are calculated and stored in positive integer minor units (Paisa in INR, where `100 paisa = ₹1.00`) to eliminate floating-point representation anomalies.
- **Genuine Database Operations**: Starts with clean database schemas and real MongoDB aggregations. No hardcoded mock business arrays or simulated success states.
- **Prescription Privacy**: Files are stored in private storage outside static web directories with randomized UUIDs; access is gated by authenticated streaming endpoints enforcing ownership or administrative authority.

---

## 2. The Three Canonical Roles & Permission Matrix

Adhar Generic Medicine Store implements exactly three roles, with all permissions enforced at the backend Express middleware level:

```
┌────────────────────────────────────────────────────────────────────────┐
│                          CANONICAL ROLES                               │
├───────────────────┬──────────────────────────┬─────────────────────────┤
│    STORE_ADMIN    │         CUSTOMER         │     DELIVERY_PERSON     │
│ (Owner/Pharmacist/│   (Online Patient /      │ (Authorized Courier /   │
│  Staff / Cashier) │        Buyer)            │      Field Agent)       │
└───────────────────┴──────────────────────────┴─────────────────────────┘
```

| Capability / Resource | `STORE_ADMIN` | `CUSTOMER` | `DELIVERY_PERSON` | Security Enforcement |
| :--- | :---: | :---: | :---: | :--- |
| **Catalog Management (CRUD Medicines/Categories)** | ✅ Full | ❌ Read-Only | ❌ No Access | Middleware `authorize('STORE_ADMIN')` |
| **Batch Inventory Adjustments & Stock Receipts** | ✅ Full | ❌ No Access | ❌ No Access | Middleware `authorize('STORE_ADMIN')` |
| **Walk-In Counter POS Billing & Invoicing** | ✅ Full | ❌ No Access | ❌ No Access | Middleware `authorize('STORE_ADMIN')` |
| **Browse Shop & Manage Cart** | ✅ Yes | ✅ Yes | ❌ No Access | Public & authenticated customer routes |
| **Upload Prescriptions** | ❌ (Reviews) | ✅ Own Files | ❌ No Access | File gated via `GET /api/prescriptions/:id/file` |
| **Approve / Reject Prescriptions** | ✅ Full | ❌ No Access | ❌ No Access | Pharmacist review gate |
| **Place Orders & Online Checkout** | ✅ Yes | ✅ Own Orders | ❌ No Access | Server-calculated prices & stock checks |
| **View Order History & Tracking** | ✅ All Orders | ✅ Own Orders | ❌ No Access | Object-level ownership check |
| **View Doorstep Delivery OTP** | ❌ Masked | ✅ Own Screen | ❌ Masked | OTP code stripped from courier API responses |
| **Store Pickup & Delivery Transit Updates** | ❌ Dispatcher | ❌ No Access | ✅ Assigned Only | Scoped to `assignedDeliveryPerson === req.user._id` |
| **Verify Doorstep 6-Digit OTP** | ❌ No Access | ❌ No Access | ✅ Assigned Only | Server-side cryptographic comparison |
| **Delivery Failure Reporting (Mandatory Reason)**| ❌ No Access | ❌ No Access | ✅ Assigned Only | Validated state transition |
| **Submit Product Reviews** | ❌ Moderate | ✅ Verified Only| ❌ No Access | Validated against completed delivered orders |
| **Store Analytics, Reports & Audit Logs** | ✅ Full | ❌ No Access | ❌ No Access | Restricted to `STORE_ADMIN` |

---

## 3. Comprehensive Breakdown of All 15 Implemented Modules

```
                    ┌────────────────────────────────────────┐
                    │      15 IMPLEMENTED FUNCTIONALITIES    │
                    └────────────────────────────────────────┘
                       │
       ┌───────────────┼───────────────┬───────────────┐
       ▼               ▼               ▼               ▼
┌──────────────┐┌──────────────┐┌──────────────┐┌──────────────┐
│  1. Catalog  ││ 2. Inventory ││  3. Counter  ││  4. Supply   │
│  Management  ││  & FEFO Batches││   POS & Bill ││    Receipts  │
└──────────────┘└──────────────┘└──────────────┘└──────────────┘
       ▼               ▼               ▼               ▼
┌──────────────┐┌──────────────┐┌──────────────┐┌──────────────┐
│  5. Online   ││ 6. Cart &    ││ 7. Private   ││ 8. Order     │
│  Storefront  ││  Checkout    ││ Prescription ││  State Machine
└──────────────┘└──────────────┘└──────────────┘└──────────────┘
       ▼               ▼               ▼               ▼
┌──────────────┐┌──────────────┐┌──────────────┐┌──────────────┐
│  9. Razorpay ││10. Delivery  ││11. Real-Time ││12. Verified  │
│  Payments    ││ & OTP Handoff││   Socket.IO  ││    Reviews   │
└──────────────┘└──────────────┘└──────────────┘└──────────────┘
       ▼               ▼               ▼
┌──────────────┐┌──────────────┐┌──────────────┐
│13. Analytics ││14. Store     ││15. Security  │
│  & Reports   ││  Settings    ││  & Audit Log │
└──────────────┘└──────────────┘└──────────────┘
```

---

### Module 1: Medicine Catalogue & Category Management
- **Medicine Attributes**: Name, Brand, Generic formulation, Manufacturer, Strength (e.g. 650mg, 40mg), Pack Size (e.g. 15 Tablets/Strip, 100ml Bottle), Dosage Form (Tablet, Capsule, Syrup, Suspension, Ointment, Cream, Gel, Injection, Drops, Inhaler, Powder, Other), SKU (unique uppercase index), optional Barcode, Selling Price (in integer paisa), Purchase Cost (admin restricted), Applicable GST tax rate (0-28%), Prescription Required flag, and Active/Inactive toggle.
- **Compound Text Search**: MongoDB full-text index across `name`, `brand`, `genericName`, `manufacturer`, and `description` for instant search.
- **Category System**: Dynamic therapeutic classifications (Pain Relief, Antibiotics, Cardiac Care, Diabetes, Digestive Health, Vitamins, Respiratory, First Aid, Dermatology) with custom icons and slugs.
- **Product Image Upload**: Dedicated Multer storage engine saving packaging photos with randomized UUIDs to `uploads/catalog/`.

### Module 2: Batch Inventory & FEFO (First Expiry, First Out) Engine
- **Batch Architecture**: Every physical unit of medicine belongs to an `InventoryBatch` recording `batchNumber`, `expiryDate`, `purchaseCostMinor`, `sellingPriceMinor`, `receivedQuantity`, `currentQuantity`, `supplierId`, and `status` (`ACTIVE`, `DEPLETED`, `EXPIRED`, `RECALLED`).
- **FEFO Allocation Algorithm**:
  1. Queries non-expired batches (`expiryDate > now`) with available stock (`currentQuantity > 0`).
  2. Sorts batches ascending by `expiryDate` (batches closest to expiring are allocated first).
  3. Deducts required quantities atomically across batches.
  4. Automatically transitions exhausted batches to `DEPLETED`.
  5. Completely bars expired batches (`expiryDate <= now`) from checkout or billing.
- **Append-Only Audit Ledger**: Every single stock movement writes to `InventoryTransaction` with `transactionType` (`RECEIPT`, `SALE`, `ONLINE_RESERVE`, `ONLINE_DEDUCT`, `ADJUSTMENT`, `RETURN`, `CANCELLATION_RESTORE`), previous balance, change quantity, and new balance.
- **Stock Alert Thresholds**:
  - **Low Stock Alerts**: Automatically flagged when medicine `totalStockQuantity <= lowStockThreshold`.
  - **Near-Expiry Alerts**: Automatically flagged when batch `expiryDate` falls within the configured alert window (default 60/90 days).
- **Manual Stock Adjustments**: Store Admin can record damaged, expired, or audited stock corrections with a **mandatory written reason**.

### Module 3: Point of Sale (POS) Counter Billing & Invoicing
- **High-Speed Counter Search**: Instant search by medicine name, brand, SKU, or barcode displaying live available FEFO batch stock.
- **Counter Cart & Walk-In Customer**: Real-time counter cart supporting quantity adjustments, item discounts, and optional walk-in customer details (Name, Phone).
- **Server-Side Financial Precision**: Subtotal, applicable GST taxes (CGST/SGST), and discounts are calculated strictly on the backend in integer minor units (Paisa).
- **Idempotency Protection**: Accepts an `Idempotency-Key` header with 24-hour MongoDB TTL caching to prevent duplicate charges or double stock deductions on retry.
- **Instant Persistent Invoices**: Confirmed sales generate an immutable `Invoice` snapshot and automatically trigger the browser's thermal/A4 print dialog.

### Module 4: Supplier Management & Stock Receipts (GRN)
- **Supplier Master**: Registry of licensed pharmaceutical distributors recording legal business name, contact person, phone, email, address, GSTIN, and Drug License numbers.
- **Goods Receipt Notes (GRN)**: Store Admin records incoming stock shipments with supplier invoice reference, receipt date, batch breakdown, purchase cost, MRP, and quantities.
- **Automatic Batch Intake**: Saving a stock receipt automatically generates new `InventoryBatch` records, increments medicine stock, and writes `RECEIPT` records to the transaction ledger.

### Module 5: Online Customer Storefront
- **Searchable Medicine Catalog**: Public storefront allowing customers to browse medicines, filter by category, search by disease/generic name, and sort by price.
- **Stock Availability Indicators**: Real-time badges showing `In Stock`, `Low Stock`, or `Out of Stock`.
- **Prescription Badging**: Visual indicators clearly labeling medicines that require a doctor's prescription (e.g. Augmentin, Telma, Antibiotics).
- **Responsive Layout**: Designed with Tailwind CSS for mobile, tablet, and desktop browsing.

### Module 6: Shopping Cart & Checkout Subsystem
- **Persistent Cart**: Synced between client state and MongoDB, verifying live server-side prices and stock levels before checkout.
- **Address Book Management**: Customers can save, edit, and select multiple delivery addresses with street address, city, state, postal code, and landmarks.
- **Prescription Upload Gate**: During checkout, if any cart item has `prescriptionRequired === true`, checkout enforces a mandatory prescription document upload.
- **Payment Method Selection**: Supports Cash on Delivery (COD) and Razorpay Online Payment Gateway.
- **Server-Side Total Recalculation**: Subtotal, delivery fees, and taxes are recalculated on the server. Client-submitted prices are completely ignored.

### Module 7: Prescription Privacy & Medical Document Security
- **Private Storage**: Prescription documents (PDF, JPEG, PNG, WEBP) are saved into an unexposed private directory (`server/uploads/prescriptions/`).
- **Cryptographic Naming**: Files are renamed with randomized UUIDs (e.g. `rx_7c9e6679-7425-40de-944b-e07fc1f90ae7.jpg`) to prevent filename guessing.
- **No Static Exposure**: The prescriptions directory is deliberately unmounted from `express.static`.
- **Gated Streaming Endpoint (`GET /api/prescriptions/:id/file`)**:
  - Validates JWT session.
  - Verifies that the requester is either the document owner (`req.user._id === prescription.customer`) or a `STORE_ADMIN`.
  - Rejects unauthorized requests with `403 Forbidden`.
- **Pharmacist Clinical Verification Workflow**:
  - Store Admin reviews prescriptions in a dedicated queue (`/admin/prescriptions`).
  - Pharmacist can **Approve** or **Reject** with mandatory clinical notes.
  - Approval automatically advances the related online order to `CONFIRMED`.

### Module 8: Order Lifecycle & State Machine
The system implements a validated 12-state order transition engine with strict actor validation:
```
[PENDING_PAYMENT] ──(Paid)──► [PLACED] ──(Rx Required)──► [PENDING_PRESCRIPTION_REVIEW]
                                 │                                    │
                           (No Rx / Rx OK)                       (Admin Approved)
                                 ▼                                    │
                            [CONFIRMED] ◄─────────────────────────────┘
                                 │
                           (Mark Preparing)
                                 ▼
                            [PREPARING]
                                 │
                         (Ready for Dispatch)
                                 ▼
                        [READY_FOR_DISPATCH] ──(Assign Agent)──► [ASSIGNED]
                                                                     │
                                                               (Driver Pickup)
                                                                     ▼
                                                                [PICKED_UP]
                                                                     │
                                                               (Driver In Transit)
                                                                     ▼
                                                             [OUT_FOR_DELIVERY]
                                                              │              │
                                                      (6-Digit OTP)     (Fail Report)
                                                              ▼              ▼
                                                         [DELIVERED]    [DELIVERY_FAILED]
```
- **Cancellation & Inventory Restoration**: Orders can be cancelled only from eligible states. If stock was already deducted, it is restored to inventory via `CANCELLATION_RESTORE` transactions.

### Module 9: Online Payment Gateway & Webhook Reconciliation
- **Razorpay Integration**: Server-side order creation using official Razorpay SDK (`POST /api/payments/create-order`) with minor integer amounts.
- **Signature Verification**: Validates Razorpay HMAC-SHA256 signatures (`x-razorpay-signature`) using the server webhook secret.
- **Honest Integration Handling**: If Razorpay credentials are not provided in `.env`, the system explicitly reports `Payment Gateway Unconfigured` rather than simulating fake success.
- **Idempotent Webhooks**: Payment webhooks deduplicate events to prevent double processing.
- **Refund Management**: Store Admin can trigger verified gateway refund requests for eligible cancelled or returned orders.

### Module 10: Delivery Fleet Management & Doorstep OTP Handoff
- **Fleet Management**: Store Admin can create, activate, and deactivate `DELIVERY_PERSON` accounts, assign vehicle types (Bike, Scooter, Van), and track duty statuses (`IDLE`, `ON_DELIVERY`).
- **Assignment Authorization**: Courier agents can access and view only the orders assigned directly to their account ID.
- **Transit Stepper**: Courier progresses order status through validated milestones: `ASSIGNED` ➔ `PICKED_UP` (store pickup) ➔ `OUT_FOR_DELIVERY` (in transit).
- **6-Digit Server-Verified OTP Handoff**:
  - A random 6-digit verification code is generated upon order placement.
  - The OTP is displayed **only on the customer's live order tracking screen**.
  - The OTP is **masked and stripped** from courier API responses.
  - When the courier arrives at the customer's doorstep, the customer provides the OTP.
  - The courier enters the code on their mobile dashboard (`POST /api/deliveries/:orderId/verify-otp`).
  - The server verifies the OTP, increments attempt counters, enforces a maximum of 5 attempts, checks expiration, and transitions the order to `DELIVERED`.
- **Failed Delivery Logging**: If the customer is unavailable, the courier can report a failed attempt with a **mandatory reason** (`CUSTOMER_UNAVAILABLE`, `INCORRECT_ADDRESS`, `CUSTOMER_REJECTED`, `CANNOT_CONTACT`, `OTHER`) and notes.

### Module 11: Real-Time WebSocket Synchronization
- **Authenticated Sockets**: Socket.IO connections authenticate with JWT tokens.
- **Private Room Scoping**:
  - `role:STORE_ADMIN`: Receives alerts for new orders, prescription uploads, and low stock warnings.
  - `user:<userId>`: Receives personal order status updates and assignment alerts.
  - `order:<orderId>`: Real-time room syncing tracking steppers for customers and drivers.
- **Live Notifications**: Client-side `SocketContext` receives push events and renders floating alert toasts without requiring manual browser page refreshes.

### Module 12: Customer Reviews & Social Proof
- **Verified Purchase Requirement**: Only customers who have actually purchased and received the product (`DELIVERED` status) are permitted to submit reviews.
- **Review Attributes**: Star rating (1 to 5), review text, and timestamp.
- **Admin Moderation**: Store Admin review moderation queue (`/admin/reviews`) allows approving or rejecting submitted reviews before public display.
- **Calculated Ratings**: Average ratings and review counts are dynamically aggregated from approved database records.

### Module 13: Store Analytics, Reports & Dashboards
- **Database-Driven KPIs**: Today's Gross Revenue, Total Sales Count, Active Online Orders, Prescriptions Pending Review, Ready for Dispatch Count, Near-Expiry Batches (60 Days), and Low Stock Medicines.
- **Interactive Recharts Visualizations**: 7-day and 30-day dynamic bar charts showing POS counter revenue versus Online sales revenue.
- **Sales & Inventory Reports**: Filterable by custom date ranges with breakdown by payment method (Cash, Card, UPI, Gateway).

### Module 14: Store Configuration & Administrative Settings
- **Store Profile**: Store Name, Legal Entity Name, GSTIN Number, Pharmacy Drug License Number, Contact Email, Contact Phone, and Physical Address.
- **Tax & Operational Rules**: Configurable GST tax rates (Default 12%), standard delivery fee, free delivery threshold, and near-expiry alert threshold (e.g. 60 or 90 days).
- **Integration Status Monitor**: Real-time status cards checking whether Razorpay, Nodemailer SMTP, and WhatsApp Business API credentials are configured.

### Module 15: Security, OWASP Baseline & Audit Logs
- **Password Security**: Passwords hashed using bcrypt (12 salt rounds); password hashes excluded from Mongoose queries by default (`select: false`).
- **Object-Level Authorization (BOLA Prevention)**: Every customer and delivery route validates ownership against `req.user._id`.
- **Sensitive Log Redaction**: Structured Winston logger automatically redacts passwords, tokens, OTPs, CVVs, card numbers, and auth secrets from stdout.
- **Rate Limiting**: Express rate limiters protect authentication endpoints from brute-force credential stuffing.
- **Immutable Audit Trail (`AuditLog`)**: Records administrative actions (stock adjustments, price changes, prescription approvals, status changes) with actor ID, IP address, user agent, action, and timestamp.

---

## 4. Database Architecture & All 21 Mongoose Models

All database models reside in `server/src/models/` and persist in MongoDB 7.0:

```
                            ┌────────────────────────┐
                            │      StoreSettings     │
                            └────────────────────────┘
                                         │
        ┌────────────────────────────────┼────────────────────────────────┐
        ▼                                ▼                                ▼
┌──────────────┐                 ┌──────────────┐                 ┌──────────────┐
│     User     │                 │   Supplier   │                 │ MedicineCat  │
└───────┬──────┘                 └──────┬───────┘                 └──────┬───────┘
        │                               │                                │
        │              ┌────────────────┴────────────────┐               │
        │              ▼                                 ▼               ▼
        │     ┌─────────────────┐               ┌─────────────────┐      │
        │     │  StockReceipt   │──────────────►│    Medicine     │◄─────┘
        │     └────────┬────────┘               └────────┬────────┘
        │              │                                 │
        │              ▼                                 ▼
        │     ┌─────────────────┐               ┌─────────────────┐
        │     │ InventoryBatch  │◄──────────────│ InventoryTrans  │
        │     └────────┬────────┘               └─────────────────┘
        │              │
        ├──────────────┼─────────────────────────────────┐
        ▼              ▼                                 ▼
┌──────────────┐ ┌──────────────┐               ┌─────────────────┐
│     Sale     │ │  Cart / Item │               │   Prescription  │
└───────┬──────┘ └──────┬───────┘               └────────┬────────┘
        │               │                                │
        ▼               ▼                                ▼
┌──────────────┐ ┌──────────────┐               ┌─────────────────┐
│   Invoice    │ │    Order     │◄──────────────┤     Payment     │
└──────────────┘ └──────┬───────┘               └────────┬────────┘
                        │                                │
        ┌───────────────┼───────────────┐                ▼
        ▼               ▼               ▼       ┌─────────────────┐
┌──────────────┐ ┌──────────────┐ ┌───────────┐ │     Refund      │
│   Delivery   │ │DelivAttempt  │ │  Review   │ └─────────────────┘
└──────────────┘ └──────────────┘ └───────────┘
```

1. **`User`**: Identity, authentication, role (`STORE_ADMIN`, `CUSTOMER`, `DELIVERY_PERSON`), phone, addresses, vehicle type, delivery duty status.
2. **`StoreSettings`**: Pharmacy profile, GSTIN, Drug License, tax rates, delivery fee rules, integration configuration flags.
3. **`MedicineCategory`**: Therapeutic categories (name, slug, description, icon).
4. **`Supplier`**: Licensed distributors (name, contact person, email, phone, GSTIN, Drug License).
5. **`Medicine`**: Product details, dosage forms, strength, pack size, SKU, barcode, selling price (minor), purchase cost (minor), tax rate, prescription flag, total stock quantity.
6. **`InventoryBatch`**: Batch numbers, medicine ref, supplier ref, expiry date, purchase cost (minor), selling price (minor), received qty, current qty, status (`ACTIVE`, `DEPLETED`, `EXPIRED`, `RECALLED`).
7. **`InventoryTransaction`**: Append-only ledger recording every stock movement (transaction type, reference, quantity change, balance after, reason, actor).
8. **`StockReceipt`**: Goods receipt notes (GRN) from suppliers with invoice numbers, items, batch breakdown, and total amounts.
9. **`Sale`**: Walk-in counter POS sales records (sale number, cashier, customer, line items, payment method, tax totals).
10. **`Invoice`**: Immutable legal invoice snapshots with unique sequential invoice numbers, tax breakdown (CGST/SGST), and customer snapshots.
11. **`Cart`**: Persistent online shopping carts with stock-checked items.
12. **`PrescriptionRecord`**: Private prescription files (UUID filename, mime type, size, review status, clinical notes, expiry).
13. **`Order`**: Online customer orders (order number, items snapshot, shipping address, financial totals, order status, delivery status, assigned delivery agent, delivery OTP with attempts/expiration, status history).
14. **`Payment`**: Gateway transaction records (gateway order ID, payment ID, signature, amount, status).
15. **`Refund`**: Refund transaction records linked to orders and payments.
16. **`Delivery`**: Courier assignment records (order ref, delivery person, assigned by, status, timestamps).
17. **`DeliveryAttempt`**: Log of failed delivery attempts with mandatory reasons and courier notes.
18. **`Notification`**: Notification log (Email, WhatsApp, In-App) recording provider message IDs and delivery statuses.
19. **`Review`**: Product reviews validated against verified delivered purchases with 1-5 star ratings.
20. **`AuditLog`**: Security audit trail capturing actor, action, resource, IP address, user agent, and timestamp.
21. **`IdempotencyRecord`**: 24-hour MongoDB TTL cache for deduplicating POS sales, order placement, and webhook callbacks.

---

## 5. Frontend Pages Directory (33 Implemented Pages)

All pages are located in `client/src/pages/` and organized by layout:

### Public & Customer Experience (`CustomerLayout`) — 14 Pages
1. `HomePage.jsx` — Hero banner, featured categories, search bar, why Adhar Generic Medicine Store highlights.
2. `ShopPage.jsx` — Comprehensive catalog browsing, category filtering, search, and stock indicators.
3. `MedicineDetailPage.jsx` — Full product specifications, dosage form, pack size, verified customer reviews, and Add to Cart.
4. `CartPage.jsx` — Cart item management, live price checks, and Proceed to Checkout button.
5. `CheckoutPage.jsx` — Delivery address selector, prescription upload gate, payment method choice (COD / Razorpay), and order submission.
6. `LoginPage.jsx` — Authentication with role-aware redirection.
7. `RegisterPage.jsx` — Customer account registration with validation.
8. `OrdersPage.jsx` — Customer order history list with status badges and reorder actions.
9. `OrderTrackingPage.jsx` — Live order timeline stepper with prominent **Doorstep Delivery Verification OTP card**.
10. `PrescriptionsPage.jsx` — Customer prescription management, upload form, and approval status tracking.
11. `CustomerInvoicesPage.jsx` — List of official invoices available for viewing and PDF printing.
12. `CustomerReviewsPage.jsx` — Customer feedback management for verified delivered orders.
13. `ProfilePage.jsx` — Account settings, contact info, and delivery address book.
14. `SupportPage.jsx` — Customer support contact, pharmacy licensing information, and operating hours.

### Store Admin Dashboard (`AdminLayout`) — 15 Pages
15. `AdminDashboardPage.jsx` — Executive overview, real-time KPI metrics, Recharts 7-day revenue trend, and alert cards.
16. `AdminPosPage.jsx` — Walk-in counter point-of-sale interface, live FEFO stock check, auto 12% GST, and instant invoice printing.
17. `AdminMedicinesPage.jsx` — Catalogue management, product creation/editing, pricing, and stock monitoring.
18. `AdminCategoriesPage.jsx` — Therapeutic category creator and product count manager.
19. `AdminInventoryPage.jsx` — Batch-level inventory management, near-expiry alerts, low-stock alerts, and manual stock adjustment modal with mandatory reasons.
20. `AdminStockReceiptsPage.jsx` — Supplier goods receipts (GRN) recording and automatic batch creation.
21. `AdminSuppliersPage.jsx` — Pharmaceutical supplier registry with Drug License and GSTIN tracking.
22. `AdminOrdersPage.jsx` — Online order fulfillment queue with state transition actions (Confirm, Prepare, Ready for Dispatch).
23. `AdminPrescriptionsPage.jsx` — Pharmacist clinical prescription review inbox with private file viewing and Approve/Reject buttons.
24. `AdminInvoicesPage.jsx` — Complete repository of all physical POS and online invoices.
25. `AdminDeliveryFleetPage.jsx` — Courier account management and order dispatch assignment pool.
26. `AdminReviewsPage.jsx` — Customer review moderation queue (Approve / Reject).
27. `AdminReportsPage.jsx` — Date-filtered sales and inventory valuation reports with payment method breakdown.
28. `AdminSettingsPage.jsx` — Pharmacy store profile, GSTIN, licensing, tax rates, delivery fees, and integration health checks.
29. `AdminAuditLogsPage.jsx` — Immutable security audit log viewer filterable by actor and resource.

### Delivery Agent Mobile App (`DeliveryLayout`) — 4 Pages
30. `DeliveryDashboardPage.jsx` — Assigned deliveries queue with one-click **Confirm Store Pickup** action (`ASSIGNED` ➔ `PICKED_UP`).
31. `DeliveryActivePage.jsx` — In-transit order stepper, customer address navigation, click-to-call, **6-digit doorstep OTP verification input**, and delivery failure modal.
32. `DeliveryHistoryPage.jsx` — Personal archive of delivered and failed delivery attempts.
33. `DeliveryProfilePage.jsx` — Courier profile, vehicle registration details, duty status toggle (`IDLE` / `ON_DELIVERY`), and operating guidelines.

---

## 6. REST API Endpoints Reference (16 Controller Modules)

Base URL: `http://localhost:5000/api`

### 1. Authentication & Profile (`/api/auth`)
- `POST /api/auth/register` — Register customer account.
- `POST /api/auth/login` — Login and receive JWT token.
- `GET /api/auth/me` — Get authenticated session profile.
- `PATCH /api/auth/update-profile` — Update contact or vehicle details.

### 2. Medicine Catalogue (`/api/medicines`)
- `GET /api/medicines` — Search, filter, and paginate catalog.
- `GET /api/medicines/:id` — Get detailed medicine specifications.
- `POST /api/medicines` — Create medicine entry *(Admin)*.
- `PUT /api/medicines/:id` — Update medicine *(Admin)*.
- `PATCH /api/medicines/:id/status` — Toggle active status *(Admin)*.
- `POST /api/medicines/:id/image` — Upload product photo *(Admin)*.

### 3. Categories (`/api/categories`)
- `GET /api/categories` — List therapeutic categories with product counts.
- `POST /api/categories` — Create category *(Admin)*.
- `PUT /api/categories/:id` — Update category *(Admin)*.
- `DELETE /api/categories/:id` — Delete unused category *(Admin)*.

### 4. Inventory & Batches (`/api/inventory`)
- `GET /api/inventory/batches` — List active batches with expiry and stock *(Admin)*.
- `GET /api/inventory/near-expiry` — Query batches expiring within threshold *(Admin)*.
- `GET /api/inventory/low-stock` — Query medicines with stock below threshold *(Admin)*.
- `POST /api/inventory/adjustments` — Record manual stock adjustment with mandatory reason *(Admin)*.
- `GET /api/inventory/transactions` — Query append-only stock movement ledger *(Admin)*.

### 5. Point of Sale & Invoicing (`/api/pos` & `/api/invoices`)
- `GET /api/pos/search` — High-speed counter search by name, SKU, or barcode *(Admin)*.
- `POST /api/pos/sales` — Idempotent POS counter sale creation with FEFO deduction *(Admin)*.
- `GET /api/pos/sales` — Query counter sales history *(Admin)*.
- `GET /api/invoices` — List all invoices *(Admin)*.
- `GET /api/invoices/my-invoices` — List authenticated customer's own invoices *(Customer)*.
- `GET /api/invoices/:id` — Fetch complete legal invoice snapshot *(Admin / Owner)*.

### 6. Stock Receipts & Suppliers (`/api/stock-receipts` & `/api/suppliers`)
- `GET /api/stock-receipts` — List goods receipts *(Admin)*.
- `POST /api/stock-receipts` — Record supplier shipment & create batches *(Admin)*.
- `GET /api/suppliers` — List pharmaceutical suppliers *(Admin)*.
- `POST /api/suppliers` — Register new supplier with GSTIN & Drug License *(Admin)*.

### 7. Cart & Online Checkout (`/api/cart` & `/api/orders`)
- `GET /api/cart` — Get persistent cart with live stock validation *(Customer)*.
- `POST /api/cart` — Add medicine or update quantity *(Customer)*.
- `DELETE /api/cart/:medicineId` — Remove item from cart *(Customer)*.
- `POST /api/orders` — Place online order with server-side price check *(Customer)*.
- `GET /api/orders/my-orders` — List customer's orders *(Customer)*.
- `GET /api/orders/:id/track` — Customer tracking with 6-digit doorstep OTP *(Customer)*.
- `GET /api/orders` — List all orders *(Admin)*.
- `PATCH /api/orders/:id/status` — Enforce order state transition *(Admin)*.
- `POST /api/orders/:id/cancel` — Cancel order with automatic stock restoration *(Customer / Admin)*.

### 8. Prescriptions (`/api/prescriptions`)
- `POST /api/prescriptions/upload` — Upload private prescription document *(Customer)*.
- `GET /api/prescriptions/my-prescriptions` — List customer's uploaded prescriptions *(Customer)*.
- `GET /api/prescriptions` — Pharmacist inbox of pending prescriptions *(Admin)*.
- `PATCH /api/prescriptions/:id/review` — Approve or reject prescription with notes *(Admin)*.
- `GET /api/prescriptions/:id/file` — Authenticated streaming download of prescription *(Owner / Admin)*.

### 9. Payments & Gateways (`/api/payments`)
- `POST /api/payments/create-order` — Create Razorpay gateway order *(Customer)*.
- `POST /api/payments/verify` — Verify Razorpay HMAC signature & mark order paid *(Customer)*.
- `POST /api/payments/webhook` — Razorpay webhook listener with signature verification.
- `POST /api/payments/refund` — Initiate gateway refund *(Admin)*.

### 10. Delivery Fleet (`/api/delivery` & `/api/deliveries`)
- `GET /api/deliveries/personnel` — List delivery agents and duty status *(Admin)*.
- `POST /api/deliveries/personnel` — Create courier agent account *(Admin)*.
- `PATCH /api/deliveries/personnel/:id/status` — Toggle courier active status *(Admin)*.
- `POST /api/deliveries/assign` — Assign order to active delivery agent *(Admin)*.
- `GET /api/deliveries/my-deliveries` — List courier's assigned deliveries *(Courier)*.
- `PATCH /api/deliveries/:orderId/pickup` — Confirm store pickup (`ASSIGNED` ➔ `PICKED_UP`) *(Courier)*.
- `PATCH /api/deliveries/:orderId/out-for-delivery` — Mark out for delivery *(Courier)*.
- `POST /api/deliveries/:orderId/verify-otp` — Verify customer 6-digit OTP & mark delivered *(Courier)*.
- `POST /api/deliveries/:orderId/report-failed` — Report failed attempt with mandatory reason *(Courier)*.

### 11. Reviews & Moderation (`/api/reviews`)
- `GET /api/reviews/product/:medicineId` — List approved reviews and calculated star rating *(Public)*.
- `POST /api/reviews` — Submit review for verified delivered purchase *(Customer)*.
- `GET /api/reviews/admin` — Moderation queue *(Admin)*.
- `PATCH /api/reviews/:id/status` — Approve or reject review *(Admin)*.

### 12. Dashboard, Reports & Audit (`/api/dashboard`, `/api/reports`, `/api/audit-logs`, `/api/settings`)
- `GET /api/dashboard/metrics` — Aggregate KPI stats, pending counts, and 7-day sales trends *(Admin)*.
- `GET /api/reports/sales` — Date-filtered sales and payment method breakdown *(Admin)*.
- `GET /api/reports/inventory` — Stock valuation and turnover report *(Admin)*.
- `GET /api/settings` — Get store profile, taxes, and integration health *(Admin)*.
- `PUT /api/settings` — Update store configuration *(Admin)*.
- `GET /api/audit-logs` — Query security audit trail *(Admin)*.
- `GET /health` & `GET /api/health` — Platform health check endpoint.

---

## 7. QA Verification & Test Results

### 1. Backend API Test Suite (Vitest + Supertest)
```
✓ tests/inventory_fefo.test.js (3 tests)
    ✓ allocates stock from nearest-expiry batch first
    ✓ refuses allocation when requested quantity exceeds available stock
    ✓ prevents sale of expired batches
✓ tests/pos_billing.test.js (2 tests)
    ✓ performs idempotent sale creation and generates persistent invoice
    ✓ rejects duplicate sale when identical Idempotency-Key is reused
✓ tests/auth.test.js (7 tests)
    ✓ registers a new CUSTOMER account successfully
    ✓ rejects registration with duplicate email
    ✓ authenticates valid credentials and returns JWT
    ✓ rejects invalid login password
    ✓ protects /api/auth/me against unauthenticated access
    ✓ prevents CUSTOMER from accessing STORE_ADMIN inventory adjustment (403 Forbidden)
    ✓ blocks DELIVERY_PERSON from accessing Store Admin endpoints (403 Forbidden)

Result: 3 test files passed, 12 tests passed, 0 failed.
```

### 2. Frontend Component Test Suite (Vitest + Testing Library)
```
✓ src/tests/components.test.jsx (5 tests)
    ✓ renders Badge with custom variant and text
    ✓ renders Badge with default variant
    ✓ renders EmptyState with title, description, and action button
    ✓ renders Button component with children and handles clicks
    ✓ disables Button when loading and shows spinner

Result: 1 test file passed, 5 tests passed, 0 failed.
```

### 3. Frontend Production Build (Vite 6)
```
> vite build
✓ 2348 modules transformed.
dist/index.html                   1.02 kB │ gzip:   0.56 kB
dist/assets/index-BqBAjOqK.css   40.47 kB │ gzip:   7.25 kB
dist/assets/index-XXdIieKi.js   960.96 kB │ gzip: 257.23 kB
✓ built in 27.15s
Result: ZERO ERRORS (Exit Code 0).
```

---

## 8. Deployment & Containerization Architecture

Adhar Generic Medicine Store is configured for containerized production deployment using Docker and Docker Compose:

```
                          ┌──────────────────────────┐
                          │   CLIENT HTTP REQUEST    │
                          │   http://localhost:80    │
                          └─────────────┬────────────┘
                                        │
                                        ▼
                          ┌──────────────────────────┐
                          │   NGINX REVERSE PROXY    │
                          │  (client/nginx.conf)     │
                          └───────┬──────────┬───────┘
                                  │          │
                     Static Assets│          │/api/* & /socket.io/*
                                  ▼          ▼
             ┌─────────────────────────┐  ┌─────────────────────────┐
             │ REACT 18 SPA DIST HTML  │  │ EXPRESS REST & WEBSOCKET│
             │ (Port 80 Container)     │  │ (Port 5000 Container)   │
             └─────────────────────────┘  └──────────┬──────────────┘
                                                     │
                                                     ▼
                                          ┌─────────────────────────┐
                                          │   MONGODB 7.0 DATABASE  │
                                          │  (Port 27017 Container) │
                                          └─────────────────────────┘
```

- **`docker-compose.yml`**: Defines three interconnected services on a private bridge network (`adhar-network`):
  1. `mongodb`: Mongo 7.0 image with persistent volume `adhar-mongo-data` and automated health checks (`db.runCommand({ ping: 1 })`).
  2. `server`: Node.js 20 Alpine container running as a non-root `node` user with `dumb-init` signal handling, persistent prescription upload volume (`adhar-uploads`), and health check endpoint.
  3. `client`: Multi-stage build running Nginx Alpine serving the minified React SPA with Gzip compression, security headers, and reverse proxies for `/api/` and `/socket.io/`.
- **`.env.example`**: Fully documented environment configuration template covering port numbers, database URIs, JWT expiration, private upload paths, rate limits, and external credentials (Razorpay, SMTP, WhatsApp).

---

## 9. Quick Start Commands

```bash
# Start MongoDB Service
net start MongoDB

# Start Backend Server (Port 5000)
cd <project-root>\server
npm run dev

# Start Frontend Client (Port 5173)
cd <project-root>\client
npm run dev

# Seed Complete Medicine Catalogue & Stock Batches (22 Medicines, 2,730 Stock Units)
cd <project-root>\server
npm run seed:stocks
```

### Pre-Configured Test Credentials
- **Store Admin**: Configure through the local environment ➔ Access [`http://localhost:5173/admin`](http://localhost:5173/admin)
- **Customer**: `customer@example.com` / `Password@123` ➔ Access [`http://localhost:5173/shop`](http://localhost:5173/shop)
- **Delivery Agent**: Configure through the local environment ➔ Access [`http://localhost:5173/delivery`](http://localhost:5173/delivery)
