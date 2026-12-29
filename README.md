# Adhar Generic Medicine Store | Online Pharmacy & Delivery Platform

[![Node.js](https://img.shields.io/badge/Node.js-20.x_LTS-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18.3-blue.svg)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6.x-purple.svg)](https://vitejs.dev/)
[![MongoDB](https://img.shields.io/badge/MongoDB-7.0-emerald.svg)](https://www.mongodb.com/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.4-teal.svg)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/License-Proprietary-slate.svg)]()

Adhar Generic Medicine Store is a production-oriented medical store and pharmacy management platform engineered for retail medical shops that operate both a physical counter point-of-sale (POS) and an online e-commerce storefront with managed home delivery.

---

## 1. Core Architectural Pillars

- **Zero Hospital Features**: Built strictly for retail pharmacy commerce, counter POS billing, batch-level inventory tracking, prescription verification, and courier dispatch.
- **Three Canonical Roles**:
  - `STORE_ADMIN`: Full ownership over pharmacy catalog, FEFO stock adjustments, walk-in POS billing, prescription approvals, delivery fleet assignment, invoices, and business analytics.
  - `CUSTOMER`: Public storefront browsing, medicine search, cart management, private prescription uploads, Razorpay payments, real-time tracking, and verified reviews.
  - `DELIVERY_PERSON`: Courier app for viewing assigned orders, confirming store pickups, progressing transit steppers, and verifying customer 6-digit OTPs at the doorstep.
- **FEFO Inventory (First Expiry, First Out)**: Automatic allocation of non-expired medicine batches based on nearest expiration dates. Expired stock is barred from sale.
- **Paisa Minor Units**: All monetary transactions are computed and stored as positive integer minor units (Paisa in INR, where 100 paisa = ₹1.00) to eliminate floating-point arithmetic errors.
- **Doorstep Verification**: 6-digit random customer OTP required for delivery handoff, with attempt limits and expiration enforcement.
- **Prescription Privacy**: Files stored in private directories with randomized UUIDs; gated streaming access for only the document owner and the Store Admin.
- **Zero Fake Data**: The application starts with clean MongoDB collections. Real database queries only.

---

## 2. Directory Structure

```
Adhar Generic Medicine Store/
├── client/                     # React 18 + Vite frontend
│   ├── src/
│   │   ├── components/         # Reusable UI (Badge, Button, Modal, EmptyState)
│   │   ├── context/            # Auth, Cart, and Socket context providers
│   │   ├── layouts/            # CustomerLayout, AdminLayout, DeliveryLayout
│   │   ├── pages/              # 33 role-specific application pages
│   │   ├── routes/             # RoleRoute guards and router assembly
│   │   ├── services/           # Centralized Axios API client
│   │   ├── styles/             # Tailwind CSS entry
│   │   └── tests/              # Frontend Vitest test suite
│   ├── nginx.conf              # Production Nginx reverse proxy configuration
│   └── Dockerfile              # Multi-stage client Docker build
├── server/                     # Node.js + Express backend
│   ├── src/
│   │   ├── config/             # MongoDB connection & replica set detector
│   │   ├── controllers/        # 16 REST API controllers
│   │   ├── integrations/       # Razorpay, Nodemailer SMTP, Meta WhatsApp
│   │   ├── middleware/         # Auth, Role Guard, Idempotency, Upload, Rate Limiter
│   │   ├── models/             # 21 Mongoose models with schemas and indexes
│   │   ├── routes/             # REST route definitions
│   │   ├── scripts/            # Admin bootstrap and dev seeder utilities
│   │   ├── services/           # FEFO Inventory service engine
│   │   ├── sockets/            # Authenticated Socket.IO room manager
│   │   ├── utils/              # Structured logger, JWT helpers, Audit helper
│   │   ├── app.js              # Express app assembly
│   │   └── server.js           # Server entry point
│   ├── tests/                  # Vitest API test suite (FEFO, POS, Auth)
│   └── Dockerfile              # Production Node.js Alpine container
├── docs/                       # Comprehensive Architecture & API Documentation
│   ├── ARCHITECTURE.md
│   ├── API_DOCUMENTATION.md
│   ├── DATABASE_DESIGN.md
│   ├── SECURITY_AUDIT.md
│   └── IMPLEMENTATION_REPORT.md
├── docker-compose.yml          # Multi-container production deployment
├── .env.example                # Environment variable configuration template
└── README.md
```

---

## 3. Prerequisites

- **Node.js**: `v20.x LTS` or higher
- **npm**: `v10.x` or higher
- **MongoDB**: `v7.0` running locally on port `27017` (or Docker)
- **Docker & Docker Compose** (Optional for containerized deployment)

---

## 4. Getting Started

### 4.1 Clone & Environment Setup
```bash
cd <project-root>
cp .env.example .env
```
Edit `.env` to configure your MongoDB connection string and a secure `JWT_SECRET`.

### 4.2 Backend Installation & Admin Bootstrap
```bash
cd server
npm install

# Provision the initial Store Admin account securely
npm run bootstrap:admin
```
*(Default credentials must be supplied through the ignored environment configuration.)*

### 4.3 Frontend Installation & Build
```bash
cd ../client
npm install
npm run build
```

---

## 5. Running the Application

### Development Mode (Concurrent)
**Terminal 1 (Backend API & WebSockets):**
```bash
cd server
npm run dev
# Starts on http://localhost:5000
```

**Terminal 2 (Frontend Client):**
```bash
cd client
npm run dev
# Starts on http://localhost:5173
```

Visit [http://localhost:5173](http://localhost:5173) in your browser:
- **Storefront & Customer Account**: Browse catalog, add to cart, upload prescriptions.
- **Store Admin Dashboard**: Log in with your admin credentials to access `/admin`.
- **Delivery App**: Create courier accounts in `/admin/delivery` and log in to access `/delivery`.

---

## 6. Running Automated Tests

### Backend Test Suite (Vitest + Supertest)
```bash
cd server
npm test
```
*Executes tests for FEFO batch allocation, negative stock prevention, expiry barriers, idempotent POS sales, invoice generation, customer registration, and role authorization.*

### Frontend Test Suite (Vitest + Testing Library)
```bash
cd client
npm test
```
*Executes tests for common UI components, badges, modals, empty states, and button loading states.*

---

## 7. Docker Deployment

Deploy the full stack (MongoDB 7.0, Express API, and Nginx-served React frontend) using Docker Compose:

```bash
docker-compose up -d --build
```
- Frontend & Reverse Proxy: [http://localhost](http://localhost) (Port 80)
- Backend REST API: [http://localhost:5000/api](http://localhost:5000/api)
- MongoDB Database: `mongodb://localhost:27017`

To check container health:
```bash
docker-compose ps
```

To stop containers:
```bash
docker-compose down
```

---

## 8. Database Backup & Restore

### Backup
```bash
mongodump --db=adhar --out=./backup/$(date +%Y%m%d)
```

### Restore
```bash
mongorestore --db=adhar ./backup/20261016/adhar
```

---

## 9. Comprehensive Documentation Index

For detailed architectural schematics, schema definitions, and audit reports, refer to the `docs/` folder:
- [System Architecture](docs/ARCHITECTURE.md)
- [REST API Documentation](docs/API_DOCUMENTATION.md)
- [Database Schema & Models](docs/DATABASE_DESIGN.md)
- [Security Audit & Vulnerability Assessment](docs/SECURITY_AUDIT.md)
- [Implementation & Verification Report](docs/IMPLEMENTATION_REPORT.md)
