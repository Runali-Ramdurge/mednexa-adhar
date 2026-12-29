# Adhar Generic Medicine Store Platform Architecture

## 1. System Overview

**Adhar Generic Medicine Store** is an enterprise-grade online medical store and pharmacy management platform built specifically for modern retail pharmacies that operate both a physical counter point-of-sale (POS) and an online e-commerce storefront with managed doorstep home delivery.

The platform provides dual-mode pharmacy operations:
1. **Physical Walk-In Counter**: Counter POS search, instant stock validation, server-side tax and discount calculation, idempotent sale creation, instant invoice generation, and thermal/A4 printing.
2. **Online Pharmacy & Doorstep Delivery**: Searchable medicine catalog, category browsing, private prescription upload and Store Admin review, digital payment processing (Razorpay), real-time order tracking, and delivery dispatch with 6-digit server-verified OTP handoff.

```
                    ┌────────────────────────────────────────────────────────┐
                    │              ADHAR MEDICINE STORE PLATFORM             │
                    └────────────────────────────────────────────────────────┘
                                               │
               ┌───────────────────────────────┼──────────────────────────────┐
               ▼                               ▼                              ▼
      ┌─────────────────┐             ┌─────────────────┐            ┌─────────────────┐
      │   STORE ADMIN   │             │    CUSTOMER     │            │ DELIVERY PERSON │
      │   (Owner/Staff/ │             │  (Online Buyer/ │            │ (Courier Agent) │
      │    Pharmacist)  │             │   Patient)      │            │                 │
      └────────┬────────┘             └────────┬────────┘            └────────┬────────┘
               │                               │                              │
               ▼                               ▼                              ▼
 ┌───────────────────────────┐   ┌───────────────────────────┐  ┌───────────────────────────┐
 │ Counter POS & Billing     │   │ Medicine Search & Catalog │  │ Assigned Dispatch Orders  │
 │ FEFO Inventory & Batches  │   │ Cart & Secure Checkout    │  │ Store Pickup Confirmation │
 │ Prescription Approvals    │   │ Private Prescription View │  │ Out For Delivery Stepper  │
 │ Dispatch & Fleet Assign   │   │ Razorpay Gateway Payments │  │ Doorstep OTP Verification │
 │ Invoices, Audit & Reports │   │ Doorstep Tracking & OTP   │  │ Failed Handoff Reports    │
 └─────────────┬─────────────┘   └─────────────┬─────────────┘  └─────────────┬─────────────┘
               │                               │                              │
               └───────────────────────┬───────┴──────────────────────────────┘
                                       ▼
                    ┌────────────────────────────────────────┐
                    │       REACT 18 + VITE FRONTEND         │
                    │  Tailwind CSS • Recharts • Lucide      │
                    │  Centralized Axios • Socket.IO Client  │
                    └──────────────────┬─────────────────────┘
                                       │ HTTPS / WSS
                                       ▼
                    ┌────────────────────────────────────────┐
                    │      NODE.JS / EXPRESS REST API        │
                    │  Role & Ownership Middleware • JWT     │
                    │  Idempotency Engine • Redacted Logging │
                    │  FEFO Inventory Service • Multer Gate  │
                    └──────────────────┬─────────────────────┘
                                       │
                      ┌────────────────┴────────────────┐
                      ▼                                 ▼
         ┌─────────────────────────┐       ┌─────────────────────────┐
         │   MONGODB / MONGOOSE    │       │     EXTERNAL ADAPTERS   │
         │  21 Production Models   │       │  Razorpay Payment API   │
         │  Paisa Integer Math     │       │  Nodemailer SMTP Email  │
         │  Append-Only Ledger     │       │  Meta WhatsApp API      │
         └─────────────────────────┘       └─────────────────────────┘
```

---

## 2. The Three Canonical Roles

Adhar Generic Medicine Store implements **strictly three application roles**. No extra pharmacist, doctor, clinic, or receptionist roles are introduced:

| Role | Scope & Permissions | Key User Interface |
| :--- | :--- | :--- |
| **`STORE_ADMIN`** | Combines store owner, pharmacy administrator, licensed pharmacist, and counter billing staff. Full control over catalog, FEFO inventory adjustments, POS counter sales, order fulfillment, prescription verification, delivery assignments, refunds, and business analytics. | `/admin/*` (Dashboard, POS, Medicines, Inventory, Stock Receipts, Suppliers, Orders, Prescriptions, Delivery, Invoices, Reports, Settings, Audit Logs) |
| **`CUSTOMER`** | Registered patients and medicine buyers. Can search products, manage cart, place orders, upload private prescriptions, pay via gateway, track delivery progress with OTP, download invoices, and write reviews for verified purchases. | `/*` (Shop, Cart, Checkout, Orders, Prescriptions, Tracking, Invoices, Reviews, Profile) |
| **`DELIVERY_PERSON`** | Authorized field courier agents. Can only view and update orders specifically assigned to them. Acknowledges store pickup, updates transit status, verifies customer 6-digit OTP at doorstep, and reports failed attempts. Zero access to store pricing, inventory adjustments, or other agents' deliveries. | `/delivery/*` (Assigned Orders, Active Delivery Stepper with OTP verification, Delivery History, Profile) |

---

## 3. Technology Stack & Architectural Decisions

### Frontend Architecture
- **Framework**: React 18 with Vite 6.
- **Styling**: Tailwind CSS with custom medical theme (teal, slate, emerald, amber, rose).
- **Icons**: Lucide React for crisp, accessible icons.
- **Charts**: Recharts for database-driven sales trends, order status breakdowns, and revenue analytics.
- **Routing**: React Router v7 with role-based routing (`RoleRoute`) and layout inheritance (`CustomerLayout`, `AdminLayout`, `DeliveryLayout`).
- **State Management**:
  - `AuthContext`: Centralized JWT storage, user profile, login/register/logout handlers.
  - `CartContext`: Local and database-synced shopping cart with stock-checked item quantities.
  - `SocketContext`: Authenticated WebSocket connection with live real-time notification toast queue.
- **API Client**: Axios instance (`src/services/api.js`) with automatic JWT injection and 401 handling.

### Backend Architecture
- **Runtime**: Node.js 20 LTS with Express.js.
- **Database**: MongoDB 7.0 with Mongoose ODM.
- **Real-Time Layer**: Socket.IO with JWT authorization and user/role-scoped private rooms.
- **Authentication**: Stateless HMAC-SHA256 JWT tokens containing `id` and `role`. Passwords hashed with bcrypt (salt rounds = 10).
- **Audit Logging**: Asynchronous audit logging helper (`audit.js`) recording actor, action, resource, IP, and changes.
- **Structured Logging**: Sensitive data redaction filtering passwords, tokens, CVVs, card details, and private OTPs.
- **Idempotency**: MongoDB TTL collection (`IdempotencyRecord`) and custom middleware checking the `Idempotency-Key` HTTP header.

---

## 4. Financial Calculations & Monetary Representation

To completely eliminate floating-point rounding errors (such as `0.1 + 0.2 = 0.30000000000000004`):
- **Storage Standard**: All monetary values (`sellingPrice`, `purchaseCost`, `subtotal`, `taxAmount`, `discountAmount`, `totalAmount`) are strictly stored as **positive integer minor units** (Paisa in INR: `100 paisa = ₹1.00`).
- **Display Layer**: The frontend formats integer paisa into currency strings: `(paisa / 100).toFixed(2)`.
- **Validation**: Discount and tax amounts are recalculated on the server during POS checkout and online order creation. Client-submitted totals are never trusted.

---

## 5. Inventory & FEFO (First Expiry, First Out) Engine

Inventory is batch-tracked to meet pharmaceutical regulations:
1. **Batch Tracking**: Each batch records `batchNumber`, `expiryDate`, `purchaseCost`, `receivedQuantity`, and `currentQuantity`.
2. **FEFO Allocation Algorithm**:
   - Queries non-expired batches (`expiryDate > new Date()`) with available stock (`currentQuantity > 0`).
   - Sorts batches ascending by `expiryDate` (earliest expiring batch first).
   - Iterates through batches, deducting required quantities atomically.
   - Rejects the transaction if total non-expired stock is insufficient.
3. **Audit Ledger**: Every inventory change creates an immutable `InventoryTransaction` record documenting the transaction type (`PURCHASE_RECEIPT`, `POS_SALE`, `ONLINE_ORDER_DEDUCT`, `ORDER_CANCEL_RESTORE`, `DAMAGE_WRITE_OFF`, `MANUAL_CORRECTION`), the actor, batch ID, previous balance, change quantity, and new balance.

---

## 6. State Machines

### Order State Machine
```
   [PENDING_PAYMENT]
          │
    (Payment OK)
          ▼
       [PLACED] ────────(Prescription Needed)───────► [PENDING_PRESCRIPTION_REVIEW]
          │                                                    │
    (Prescription OK)                                    (Admin Approved)
          ▼                                                    │
      [CONFIRMED] ◄────────────────────────────────────────────┘
          │
          ▼
      [PREPARING]
          │
          ▼
 [READY_FOR_DISPATCH] ────(Admin Assigns Fleet)────► [ASSIGNED]
                                                         │
                                                  (Driver Picks Up)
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

### Delivery State Machine
`ASSIGNED` ➔ `PICKED_UP` ➔ `OUT_FOR_DELIVERY` ➔ `DELIVERED` (or `FAILED` with retry/reassignment)

### Payment State Machine
`PENDING` ➔ `PAID` (or `FAILED`) ➔ `REFUND_PENDING` ➔ `REFUNDED`

---

## 7. Prescription Privacy & Document Security

Prescription security strictly follows medical privacy guidelines:
1. **Private Storage**: Files are uploaded to an unexposed private directory (`server/uploads/prescriptions/`).
2. **Randomized UUIDs**: Files are saved with cryptographically random UUID names to prevent filename enumeration.
3. **No Static Serving**: The uploads folder is **not** served via `express.static`.
4. **Authorized Gated Access**: Access is controlled via `GET /api/prescriptions/:id/file`:
   - Store Admins can access all prescriptions for clinical verification.
   - Customers can only access their own uploaded prescriptions.
   - Unauthorized requests return `403 Forbidden`.

---

## 8. Real-Time WebSocket Event Matrix

| Event Name | Direction | Room / Recipient | Payload | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `admin:new_order` | Server ➔ Admin | `role:STORE_ADMIN` | Order object | Instant alert on admin dashboard when a new online order arrives |
| `admin:prescription_upload` | Server ➔ Admin | `role:STORE_ADMIN` | Prescription object | Alerts pharmacist to review a submitted prescription |
| `order:updated` | Server ➔ Customer / Admin | `order:<orderId>` | Order state | Real-time order status stepper progression |
| `delivery_assigned` | Server ➔ Driver | `user:<driverId>` | Delivery order | Alerts courier agent of a newly assigned delivery |
| `delivery:status_update` | Server ➔ Client | `order:<orderId>` | Delivery status | Updates customer tracking screen when driver moves from pickup to transit |
| `alert:low_stock` | Server ➔ Admin | `role:STORE_ADMIN` | Medicine item | Warns pharmacist when batch inventory falls below threshold |
