# Adhar Generic Medicine Store Database Architecture & Schema Design

## 1. Overview & Data Integrity Principles

The Adhar Generic Medicine Store data tier is engineered using MongoDB 7.0 and Mongoose ODM. It strictly enforces pharmaceutical regulatory compliance, zero negative inventory, complete audit traceability, and financial precision.

### Key Database Guarantees
1. **Integer Minor Units (Paisa)**: To prevent floating-point representation anomalies in multi-item discounts and tax calculations, all currency values are stored as integers representing **Paisa** (1 INR = 100 Paisa).
2. **First Expiry, First Out (FEFO)**: Inventory is batch-isolated. Stock allocations prioritize the nearest valid expiry date, and expired batches (`expiryDate <= now`) are programmatically barred from allocation.
3. **Append-Only Audit Ledger**: Stock level modifications must write to `InventoryTransaction`, maintaining a complete historical audit trail from receiving dock to counter POS or doorstep delivery.
4. **Replica Set & Standalone Compatibility**: The database adapter (`server/src/config/db.js`) programmatically detects whether MongoDB is running as a single replica set or standalone node, utilizing multi-document ACID transactions where available and robust atomic operations (`findOneAndUpdate` with concurrency conditions) on standalone setups.
5. **Idempotency Protection**: Network retries for POS sales, order creation, and payment webhooks are deduplicated using a MongoDB TTL collection (`IdempotencyRecord`) that expires after 24 hours.

---

## 2. Complete Entity Catalog (21 Models)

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

---

### Identity & Configuration Entities

#### 1. `User`
- **Fields**: `name`, `email` (unique index), `password` (hashed with bcrypt, selected: false), `role` (`STORE_ADMIN`, `CUSTOMER`, `DELIVERY_PERSON`), `phone`, `addresses` (embedded array), `isActive`, `vehicleType`, `vehicleNumber`, `deliveryStatus` (`IDLE`, `ON_DELIVERY`, `OFF_DUTY`).
- **Indexes**: `{ email: 1 }`, `{ role: 1 }`, `{ isActive: 1 }`.

#### 2. `StoreSettings`
- **Fields**: `storeName`, `tagline`, `contactEmail`, `contactPhone`, `drugLicenseNumber`, `gstinNumber`, `address`, `taxRates` (CGST, SGST, IGST percentages), `deliveryFee`, `freeDeliveryThreshold`, `nearExpiryAlertDays` (default: 90), `lowStockAlertThreshold` (default: 10), `integrations` (Razorpay, SMTP, WhatsApp configuration flags).

---

### Catalog & Sourcing Entities

#### 3. `MedicineCategory`
- **Fields**: `name` (unique index), `slug` (unique index), `description`, `icon`, `isActive`.

#### 4. `Supplier`
- **Fields**: `name`, `contactPerson`, `email`, `phone`, `address`, `gstinNumber`, `drugLicenseNumber`, `isActive`.

#### 5. `Medicine`
- **Fields**: `name`, `brand`, `genericName`, `category` (ref: MedicineCategory), `manufacturer`, `dosageForm` (`TABLET`, `CAPSULE`, `SYRUP`, `INJECTION`, `OINTMENT`, `DROPS`, `OTHER`), `strength`, `packSize`, `sku` (unique index), `barcode`, `description`, `imageUrl`, `sellingPrice` (integer Paisa), `purchaseCost` (integer Paisa, admin-only), `requiresPrescription` (boolean), `isActive` (boolean).
- **Compound Indexes**: `{ name: 'text', brand: 'text', genericName: 'text' }`, `{ category: 1, isActive: 1 }`.

---

### Inventory & Stock Movement Entities

#### 6. `InventoryBatch`
- **Fields**: `batchNumber`, `medicine` (ref: Medicine), `supplier` (ref: Supplier), `purchaseCost` (integer Paisa), `sellingPrice` (integer Paisa), `mrp` (integer Paisa), `expiryDate` (Date), `receivedQuantity` (integer), `currentQuantity` (integer, min: 0), `status` (`ACTIVE`, `DEPLETED`, `EXPIRED`, `RECALLED`).
- **Compound Indexes**: `{ medicine: 1, expiryDate: 1, currentQuantity: 1 }` (Critical for FEFO allocation), `{ batchNumber: 1, medicine: 1 }`.

#### 7. `InventoryTransaction`
- **Fields**: `medicine` (ref: Medicine), `batch` (ref: InventoryBatch), `transactionType` (`PURCHASE_RECEIPT`, `POS_SALE`, `ONLINE_ORDER_DEDUCT`, `ORDER_CANCEL_RESTORE`, `DAMAGE_WRITE_OFF`, `MANUAL_CORRECTION`), `changeQuantity` (integer), `previousBalance` (integer), `newBalance` (integer), `actor` (ref: User), `referenceId` (String), `reason` (String), `timestamp` (Date).
- **Indexes**: `{ medicine: 1, timestamp: -1 }`, `{ batch: 1 }`, `{ referenceId: 1 }`.

#### 8. `StockReceipt`
- **Fields**: `receiptNumber` (unique index), `supplier` (ref: Supplier), `invoiceNumber`, `invoiceDate`, `receivedBy` (ref: User), `items` (embedded array: medicine, batchNumber, expiryDate, quantity, purchaseCost, mrp), `totalAmount` (integer Paisa), `status` (`RECEIVED`, `CANCELLED`).

---

### Sales, Billing & Invoicing Entities

#### 9. `Sale` (POS Counter Sales)
- **Fields**: `saleNumber` (unique index), `cashier` (ref: User), `customerName`, `customerPhone`, `items` (array: medicine, batch, quantity, unitPrice, discountAmount, taxAmount, totalAmount), `subtotal`, `discountTotal`, `taxTotal`, `totalAmount`, `paymentMethod` (`CASH`, `CARD`, `UPI`), `paymentStatus` (`PAID`, `REFUNDED`), `invoice` (ref: Invoice).

#### 10. `Invoice`
- **Fields**: `invoiceNumber` (unique index), `invoiceType` (`POS_SALE`, `ONLINE_ORDER`), `referenceId` (String), `customer` (ref: User or embedded walk-in snapshot), `items` (historical snapshot of medicine details, batch numbers, HSN, quantity, unit price, tax rate, discount, total), `subtotal`, `taxBreakdown` (CGST, SGST, IGST in Paisa), `totalAmount`, `paymentMethod`, `paymentStatus`, `issuedAt`.
- **Indexes**: `{ invoiceNumber: 1 }`, `{ 'customer._id': 1, issuedAt: -1 }`.

---

### E-Commerce, Prescription & Order Entities

#### 11. `Cart`
- **Fields**: `customer` (ref: User, unique index), `items` (array: medicine, quantity, addedAt), `updatedAt`.

#### 12. `PrescriptionRecord`
- **Fields**: `customer` (ref: User), `filePath` (stored in private directory), `originalName`, `mimeType`, `fileSize`, `status` (`PENDING_REVIEW`, `APPROVED`, `REJECTED`), `reviewedBy` (ref: User), `reviewNotes`, `reviewedAt`, `expiresAt`.
- **Indexes**: `{ customer: 1, status: 1 }`.

#### 13. `Order`
- **Fields**: `orderNumber` (unique index), `customer` (ref: User), `items` (historical snapshot array), `shippingAddress` (embedded), `subtotal`, `taxAmount`, `deliveryFee`, `discountAmount`, `totalAmount`, `paymentMethod` (`RAZORPAY`, `CASH_ON_DELIVERY`), `paymentStatus` (`PENDING`, `PAID`, `FAILED`, `REFUNDED`), `orderStatus` (`PENDING_PAYMENT`, `PLACED`, `PENDING_PRESCRIPTION_REVIEW`, `CONFIRMED`, `PREPARING`, `READY_FOR_DISPATCH`, `ASSIGNED`, `PICKED_UP`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`, `DELIVERY_FAILED`), `deliveryStatus` (`UNASSIGNED`, `ASSIGNED`, `PICKED_UP`, `OUT_FOR_DELIVERY`, `DELIVERED`, `FAILED`), `assignedDeliveryPerson` (ref: User), `deliveryOtp` (`code`, `expiresAt`, `attempts`, `maxAttempts: 5`), `statusHistory` (embedded array: status, note, actor, timestamp).
- **Compound Indexes**: `{ customer: 1, createdAt: -1 }`, `{ orderStatus: 1 }`, `{ assignedDeliveryPerson: 1, deliveryStatus: 1 }`.

---

### Gateway & Courier Entities

#### 14. `Payment`
- **Fields**: `order` (ref: Order), `customer` (ref: User), `gateway` (`RAZORPAY`), `gatewayOrderId`, `gatewayPaymentId`, `gatewaySignature`, `amount` (integer Paisa), `currency` (default: 'INR'), `status` (`CREATED`, `AUTHORIZED`, `CAPTURED`, `FAILED`, `REFUNDED`), `rawWebhookResponse` (Object).
- **Unique Index**: `{ gatewayPaymentId: 1 }` (sparse).

#### 15. `Refund`
- **Fields**: `order` (ref: Order), `payment` (ref: Payment), `gatewayRefundId`, `amount` (integer Paisa), `reason`, `status` (`PENDING`, `PROCESSED`, `FAILED`), `initiatedBy` (ref: User).

#### 16. `Delivery`
- **Fields**: `order` (ref: Order, unique index), `deliveryPerson` (ref: User), `assignedBy` (ref: User), `status` (`ASSIGNED`, `PICKED_UP`, `OUT_FOR_DELIVERY`, `DELIVERED`, `FAILED`), `assignedAt`, `pickedUpAt`, `outForDeliveryAt`, `deliveredAt`.

#### 17. `DeliveryAttempt`
- **Fields**: `order` (ref: Order), `deliveryPerson` (ref: User), `timestamp` (Date), `reason` (`CUSTOMER_UNAVAILABLE`, `INCORRECT_ADDRESS`, `CUSTOMER_REJECTED`, `CANNOT_CONTACT`, `OTHER`), `notes`.

---

### Engagement, Audit & Concurrency Entities

#### 18. `Notification`
- **Fields**: `recipient` (ref: User), `channel` (`EMAIL`, `WHATSAPP`, `IN_APP`), `event` (order status, review, OTP), `status` (`PENDING`, `SENT`, `DELIVERED`, `FAILED`, `UNCONFIGURED`), `providerMessageId`, `payload`, `sentAt`.

#### 19. `Review`
- **Fields**: `medicine` (ref: Medicine), `customer` (ref: User), `order` (ref: Order - verified purchase verification), `rating` (1 to 5), `reviewText`, `status` (`PENDING`, `APPROVED`, `REJECTED`), `moderatedBy` (ref: User).
- **Compound Index**: `{ medicine: 1, customer: 1, order: 1 }` (prevents duplicate reviews for the same purchase).

#### 20. `AuditLog`
- **Fields**: `actor` (ref: User), `action` (String), `resource` (String), `resourceId` (String), `ipAddress` (String), `userAgent` (String), `changes` (Object), `timestamp` (Date).
- **Indexes**: `{ timestamp: -1 }`, `{ actor: 1 }`, `{ resource: 1 }`.

#### 21. `IdempotencyRecord`
- **Fields**: `key` (unique index), `method`, `path`, `statusCode`, `responseBody`, `createdAt` (expires after 24h via MongoDB TTL index).
