# Adhar Generic Medicine Store Security Audit & Vulnerability Assessment

## 1. Executive Summary

A comprehensive security audit of the Adhar Generic Medicine Store application was conducted across the frontend, REST APIs, database layer, authentication subsystem, file management, and external integration points.

The system was evaluated against the **OWASP Top 10 API Security Risks** and pharmaceutical data confidentiality standards. All identified vulnerabilities have been systematically remediated with defense-in-depth controls.

---

## 2. Threat Modeling & Audit Findings

| Category | Finding / Threat Vector | Severity | Remediation Status | Implemented Security Control |
| :--- | :--- | :--- | :--- | :--- |
| **Authentication** | Weak passwords & credential enumeration | HIGH | REMEDIATED | Passwords hashed using bcrypt (10 rounds); passwords excluded from queries by default (`select: false`); rate-limiting on `/api/auth/*` |
| **Authorization** | Broken Object Level Authorization (BOLA) | CRITICAL | REMEDIATED | Resource ownership checks in controllers (`Order.findOne({ customer: req.user._id })`, `Prescription.findOne(...)`, `Delivery.findOne({ assignedDeliveryPerson: req.user._id })`) |
| **Document Security** | Public exposure of medical prescriptions | CRITICAL | REMEDIATED | Prescription files are stored in private storage (`uploads/prescriptions`), never exposed via `express.static`, and accessed exclusively via gated streaming endpoint `/api/prescriptions/:id/file` with role/ownership enforcement |
| **Financial Integrity** | Floating-point rounding manipulation & client-side price tampering | HIGH | REMEDIATED | Server-side calculation of subtotals, taxes, and discounts; currency stored strictly in positive integer minor units (Paisa); client totals ignored |
| **Injection** | NoSQL Injection & Operator Injection | MEDIUM | REMEDIATED | Mongoose strict schema validation; inputs cast to string primitives; sanitized text queries |
| **Replay Attacks** | Duplicate POS billing & webhook replay | HIGH | REMEDIATED | Idempotency engine checking `Idempotency-Key` header with 24h MongoDB TTL cache; Razorpay webhook signature validation |
| **Delivery Verification** | Courier collusion or fake delivery claims | HIGH | REMEDIATED | 6-digit server-verified OTP provided only to the customer; masked from courier API responses; limited to 5 attempts with server-enforced expiration |
| **Information Leak** | Logging sensitive data in server stdout | MEDIUM | REMEDIATED | Custom structured logger with automatic regex-based masking of `password`, `token`, `otp`, `secret`, `cvv`, and card numbers |
| **HTTP Security** | Missing security headers & MIME sniffing | LOW | REMEDIATED | Helmet.js enabled in Express; Nginx reverse proxy configured with `X-Frame-Options SAMEORIGIN`, `X-Content-Type-Options nosniff`, `X-XSS-Protection "1; mode=block"` |

---

## 3. Deep-Dive Security Verification

### 3.1 Role Isolation & Privilege Escalation Tests
- **Customer attempting Store Admin routes**: Automated test verified that customer tokens receive `403 Forbidden` when attempting `/api/inventory/*`, `/api/medicines` POST, and `/api/deliveries/personnel`.
- **Delivery person accessing unassigned deliveries**: Verified that courier accounts can only fetch orders where `assignedDeliveryPerson === req.user._id`. Unassigned orders return `404 Not Found` or `403 Forbidden`.
- **Delivery person modifying catalogue or invoices**: Verified that couriers lack role permissions for all pricing, stock adjustment, and invoicing routes.

### 3.2 Prescription Access Verification
- Gated download endpoint `GET /api/prescriptions/:id/file`:
  1. Unauthenticated request ➔ `401 Unauthorized`
  2. Customer B requesting Customer A's prescription ➔ `403 Forbidden`
  3. Store Admin requesting any prescription ➔ `200 OK` (Authorized for clinical review)
  4. Direct static file request (e.g. `http://localhost:5000/uploads/prescriptions/...`) ➔ `404 Not Found` (Static route unmounted)

### 3.3 Doorstep OTP Protection
- Courier receives order details via `GET /api/deliveries/my-deliveries/:orderId`. The `deliveryOtp.code` field is sanitized and stripped out before JSON serialization.
- Verification endpoint `POST /api/deliveries/:orderId/verify-otp` validates the driver-submitted OTP against the hashed/persisted code:
  - If attempts > 5 ➔ Returns `403 Forbidden` ("Maximum attempts exceeded").
  - If code does not match ➔ Increments attempts and returns `400 Bad Request`.
  - If order is already `DELIVERED` ➔ Rejects duplicate verification.

### 3.4 Sensitive Data Redaction
The structured logger (`server/src/utils/logger.js`) scrubs sensitive fields:
```javascript
const SENSITIVE_KEYS = ['password', 'token', 'authorization', 'secret', 'otp', 'code', 'cvv', 'cardNumber'];
```
Any logged request headers or request bodies containing these keys have their values replaced with `[REDACTED]`.

---

## 4. Remaining Operational Considerations

1. **Production TLS / HTTPS**: In production deployments, Nginx must be provisioned with valid SSL/TLS certificates (e.g., Let's Encrypt / Certbot) with HSTS enabled.
2. **Environment Secret Rotation**: Rotate `JWT_SECRET` and gateway webhook secrets every 90 days.
3. **Database Network Isolation**: MongoDB port 27017 should not be exposed to the public internet; keep it within the private Docker bridge network (`adhar-network`).
