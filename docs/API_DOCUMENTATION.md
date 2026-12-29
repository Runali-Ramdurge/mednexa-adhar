# Adhar Generic Medicine Store REST API Documentation

## 1. Overview & Conventions

The Adhar Generic Medicine Store API provides a secure, RESTful backend for pharmacy operations, point-of-sale billing, e-commerce storefront, and doorstep delivery management.

- **Base URL**: `http://localhost:5000/api` (or `/api` when routed through Nginx / Vite proxy)
- **Content Type**: `application/json` (except `multipart/form-data` for file uploads)
- **Authentication**: Stateless Bearer token in the `Authorization` header:
  ```http
  Authorization: Bearer <jwt_token>
  ```
- **Monetary Convention**: All prices, subtotals, taxes, discounts, and totals are represented in **positive integer minor units (Paisa in INR, where 100 paisa = ₹1.00)**.
- **Idempotency**: Sensitive state-changing endpoints (such as `POST /api/pos/sales` and `POST /api/orders`) accept an optional or required `Idempotency-Key` header with a unique UUID string to prevent duplicate charges or duplicate stock deductions on network retries.

### Standard Response Envelope

#### Success Response
```json
{
  "success": true,
  "message": "Operation completed successfully.",
  "data": { ... }
}
```

#### Error Response
```json
{
  "success": false,
  "message": "Descriptive error message.",
  "errors": [ ... ]
}
```

---

## 2. Authentication & Profile (`/api/auth`)

| Endpoint | Method | Auth | Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| `/api/auth/register` | `POST` | Public | None | Register a new customer account (`name`, `email`, `password`, `phone`) |
| `/api/auth/login` | `POST` | Public | None | Authenticate with email and password; returns JWT token and sanitized user profile |
| `/api/auth/me` | `GET` | Bearer | Any | Retrieve authenticated user profile and current session details |
| `/api/auth/update-profile` | `PATCH` | Bearer | Any | Update user name, phone, address, or vehicle details |
| `/api/auth/forgot-password` | `POST` | Public | None | Request password reset token via configured email service |
| `/api/auth/reset-password` | `POST` | Public | None | Reset password using verified reset token |

---

## 3. Medicine Catalog (`/api/medicines` & `/api/categories`)

| Endpoint | Method | Auth | Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| `/api/medicines` | `GET` | Public | Any | Search, filter, and paginate active medicine catalog (`search`, `category`, `requiresPrescription`, `page`, `limit`) |
| `/api/medicines/:id` | `GET` | Public | Any | Get comprehensive medicine details, active stock availability, and verified reviews |
| `/api/medicines` | `POST` | Bearer | `STORE_ADMIN` | Create a new medicine entry with dosage form, strength, price, and prescription requirement |
| `/api/medicines/:id` | `PUT` | Bearer | `STORE_ADMIN` | Update medicine specifications and regulatory classifications |
| `/api/medicines/:id/status` | `PATCH` | Bearer | `STORE_ADMIN` | Activate or deactivate medicine in the public storefront |
| `/api/medicines/:id/image` | `POST` | Bearer | `STORE_ADMIN` | Securely upload product packaging photo |
| `/api/categories` | `GET` | Public | Any | List all medicine categories and product counts |
| `/api/categories` | `POST` | Bearer | `STORE_ADMIN` | Create a new therapeutic category |
| `/api/categories/:id` | `PUT` | Bearer | `STORE_ADMIN` | Update category title and description |
| `/api/categories/:id` | `DELETE` | Bearer | `STORE_ADMIN` | Remove an unused category |

---

## 4. Inventory, Batches & Suppliers (`/api/inventory` & `/api/suppliers`)

| Endpoint | Method | Auth | Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| `/api/inventory/batches` | `GET` | Bearer | `STORE_ADMIN` | List all medicine batches with expiry dates, purchase costs, and remaining quantities |
| `/api/inventory/near-expiry` | `GET` | Bearer | `STORE_ADMIN` | Query batches expiring within the configured threshold (e.g., 90 days) |
| `/api/inventory/low-stock` | `GET` | Bearer | `STORE_ADMIN` | Query medicines whose combined non-expired stock is at or below the reorder threshold |
| `/api/inventory/adjust` | `POST` | Bearer | `STORE_ADMIN` | Manually adjust batch inventory (`batchId`, `adjustmentQuantity`, `reason`, `notes`) |
| `/api/inventory/transactions` | `GET` | Bearer | `STORE_ADMIN` | Query the immutable, append-only inventory transaction ledger |
| `/api/stock-receipts` | `GET` | Bearer | `STORE_ADMIN` | List recorded supplier stock goods receipts |
| `/api/stock-receipts` | `POST` | Bearer | `STORE_ADMIN` | Receive fresh stock from a supplier, generating batches and updating inventory ledger |
| `/api/suppliers` | `GET` | Bearer | `STORE_ADMIN` | List licensed pharmaceutical distributors |
| `/api/suppliers` | `POST` | Bearer | `STORE_ADMIN` | Register a new supplier with GSTIN and Drug License details |

---

## 5. Physical Store POS Billing & Invoices (`/api/pos` & `/api/invoices`)

| Endpoint | Method | Auth | Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| `/api/pos/search` | `GET` | Bearer | `STORE_ADMIN` | High-speed counter search querying medicine name, SKU, or barcode with FEFO batch availability |
| `/api/pos/sales` | `POST` | Bearer | `STORE_ADMIN` | Idempotent POS counter sale creation. Performs FEFO stock deduction, tax calculation, persists sale, and produces invoice |
| `/api/pos/sales` | `GET` | Bearer | `STORE_ADMIN` | Query walk-in counter sales history with date and payment method filters |
| `/api/invoices` | `GET` | Bearer | `STORE_ADMIN` | Query all generated invoices (POS counter + online orders) |
| `/api/invoices/my-invoices` | `GET` | Bearer | `CUSTOMER` | Retrieve authenticated customer's own online order invoices |
| `/api/invoices/:id` | `GET` | Bearer | `STORE_ADMIN` / `CUSTOMER` | Retrieve complete historical line-item snapshot of an invoice |

---

## 6. Customer Cart & Online Checkout (`/api/cart` & `/api/orders`)

| Endpoint | Method | Auth | Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| `/api/cart` | `GET` | Bearer | `CUSTOMER` | Retrieve persistent shopping cart with live server-side stock and price validation |
| `/api/cart` | `POST` | Bearer | `CUSTOMER` | Add medicine to cart or increment quantity |
| `/api/cart/:medicineId` | `PUT` | Bearer | `CUSTOMER` | Update specific item quantity |
| `/api/cart/:medicineId` | `DELETE` | Bearer | `CUSTOMER` | Remove medicine from cart |
| `/api/orders` | `POST` | Bearer | `CUSTOMER` | Place an online order. Re-validates prices, prescription requirement, and inventory |
| `/api/orders/my-orders` | `GET` | Bearer | `CUSTOMER` | List customer's placed orders with tracking summary |
| `/api/orders/:id` | `GET` | Bearer | `CUSTOMER` / `STORE_ADMIN` | Get detailed order timeline, status progression, and item list |
| `/api/orders/:id/track` | `GET` | Bearer | `CUSTOMER` | Customer tracking endpoint. Exposes current courier status and 6-digit doorstep OTP |
| `/api/orders` | `GET` | Bearer | `STORE_ADMIN` | List and filter all store online orders |
| `/api/orders/:id/status` | `PATCH` | Bearer | `STORE_ADMIN` | Enforce valid state transition (e.g., `CONFIRMED` ➔ `PREPARING` ➔ `READY_FOR_DISPATCH`) |
| `/api/orders/:id/cancel` | `POST` | Bearer | `CUSTOMER` / `STORE_ADMIN` | Validated order cancellation with automatic FEFO stock restoration if already deducted |

---

## 7. Prescription Management (`/api/prescriptions`)

| Endpoint | Method | Auth | Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| `/api/prescriptions/upload` | `POST` | Bearer | `CUSTOMER` | Upload prescription file (`image/*`, `application/pdf`) with private storage |
| `/api/prescriptions/my-prescriptions` | `GET` | Bearer | `CUSTOMER` | List customer's uploaded prescriptions and review statuses |
| `/api/prescriptions` | `GET` | Bearer | `STORE_ADMIN` | Pharmacist inbox of pending, approved, and rejected prescriptions |
| `/api/prescriptions/:id/review` | `PATCH` | Bearer | `STORE_ADMIN` | Approve or reject prescription with mandatory clinical notes |
| `/api/prescriptions/:id/file` | `GET` | Bearer | `CUSTOMER` (owner) / `STORE_ADMIN` | Secure, authenticated streaming of private prescription image or PDF |

---

## 8. Payment Gateway & Webhooks (`/api/payments`)

| Endpoint | Method | Auth | Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| `/api/payments/create-order` | `POST` | Bearer | `CUSTOMER` | Create server-side Razorpay order with minor unit integer amount |
| `/api/payments/verify` | `POST` | Bearer | `CUSTOMER` | Verify Razorpay HMAC-SHA256 signature and transition order to `PAID` |
| `/api/payments/webhook` | `POST` | Public | None | Razorpay webhook listener verifying signature against `RAZORPAY_WEBHOOK_SECRET` |
| `/api/payments/refund` | `POST` | Bearer | `STORE_ADMIN` | Initiate gateway refund request for eligible cancelled or returned order |

---

## 9. Delivery Fleet & Doorstep OTP Operations (`/api/deliveries`)

| Endpoint | Method | Auth | Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| `/api/deliveries/personnel` | `GET` | Bearer | `STORE_ADMIN` | List all registered delivery personnel with active status and duty state |
| `/api/deliveries/personnel` | `POST` | Bearer | `STORE_ADMIN` | Create a new `DELIVERY_PERSON` account with vehicle information |
| `/api/deliveries/personnel/:id/status` | `PATCH` | Bearer | `STORE_ADMIN` | Toggle delivery driver active/inactive status |
| `/api/deliveries/assign` | `POST` | Bearer | `STORE_ADMIN` | Assign a ready order to an active delivery person |
| `/api/deliveries/my-deliveries` | `GET` | Bearer | `DELIVERY_PERSON` | Query assigned deliveries (`status=active`, `status=completed`, `status=failed`) |
| `/api/deliveries/my-deliveries/:orderId` | `GET` | Bearer | `DELIVERY_PERSON` | Get detailed delivery address, recipient phone, items, and previous attempts |
| `/api/deliveries/:orderId/pickup` | `PATCH` | Bearer | `DELIVERY_PERSON` | Confirm package pickup from physical pharmacy store (`ASSIGNED` ➔ `PICKED_UP`) |
| `/api/deliveries/:orderId/out-for-delivery` | `PATCH` | Bearer | `DELIVERY_PERSON` | Mark delivery in transit (`PICKED_UP` ➔ `OUT_FOR_DELIVERY`) |
| `/api/deliveries/:orderId/verify-otp` | `POST` | Bearer | `DELIVERY_PERSON` | Verify 6-digit customer OTP. On match: transitions to `DELIVERED` |
| `/api/deliveries/:orderId/report-failed` | `POST` | Bearer | `DELIVERY_PERSON` | Report failed delivery attempt (`reason`, `notes`). Order returns to store pool |

---

## 10. Reviews & Feedback (`/api/reviews`)

| Endpoint | Method | Auth | Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| `/api/reviews/product/:medicineId` | `GET` | Public | Any | List approved customer reviews and calculated star rating |
| `/api/reviews` | `POST` | Bearer | `CUSTOMER` | Submit review for a verified delivered purchase |
| `/api/reviews/my-reviews` | `GET` | Bearer | `CUSTOMER` | List customer's submitted reviews |
| `/api/reviews/admin` | `GET` | Bearer | `STORE_ADMIN` | Store admin moderation queue for all reviews |
| `/api/reviews/:id/status` | `PATCH` | Bearer | `STORE_ADMIN` | Approve or reject review with audit record |

---

## 11. Dashboards & Reports (`/api/dashboard` & `/api/reports`)

| Endpoint | Method | Auth | Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| `/api/dashboard/stats` | `GET` | Bearer | `STORE_ADMIN` | Real-time database metrics: today's revenue, order counts, pending reviews, low stock alerts |
| `/api/dashboard/sales-trend` | `GET` | Bearer | `STORE_ADMIN` | 7-day or 30-day aggregated revenue and order volume trends |
| `/api/reports/sales` | `GET` | Bearer | `STORE_ADMIN` | Date-filtered sales and revenue report broken down by POS vs Online |
| `/api/reports/inventory` | `GET` | Bearer | `STORE_ADMIN` | Valuation and inventory turnover report |

---

## 12. Settings & Audit Trail (`/api/settings` & `/api/audit-logs`)

| Endpoint | Method | Auth | Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| `/api/settings` | `GET` | Bearer | `STORE_ADMIN` | Retrieve store profile, tax configuration, delivery fees, and provider integration status |
| `/api/settings` | `PUT` | Bearer | `STORE_ADMIN` | Update store configuration and operational parameters |
| `/api/audit-logs` | `GET` | Bearer | `STORE_ADMIN` | Query administrative and security event logs with filters |
