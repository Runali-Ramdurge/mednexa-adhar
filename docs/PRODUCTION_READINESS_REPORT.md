# Adhar Generic Medicine Store Production Readiness Report

Generated: 2026-10-25

This report records local implementation evidence without exposing credentials or changing either application database.

## Status summary

| Area | Status | Evidence / remaining requirement |
|---|---|---|
| Repository and environment audit | IMPLEMENTED AND TESTED | Environment loading, ports, database targets, integrations, uploads, tests, and build inspected. |
| Normal/demo database isolation | IMPLEMENTED AND TESTED | `.env` targets `adhar`; `server/.env.demo.local` targets `adhar_demo`; both audits completed without reset or reseed. |
| JWT secret handling | IMPLEMENTED BUT NOT EXTERNALLY VERIFIED | Removed the known fallback secret and added validation. The local `.env` still needs a strong random JWT secret before production. |
| Environment template and Docker defaults | IMPLEMENTED AND TESTED | `.env.example` contains placeholders only; Docker no longer accepts a built-in production JWT fallback. |
| Medicine catalogue audit | IMPLEMENTED AND TESTED | Normal and demo audit reports are generated separately under `reports/`. |
| Commercial catalogue data | BLOCKED — DATA REQUIRED | Current 79-product records with price/stock are development fixtures. Real verified prices, MRP, costs, manufacturers, packs, batches, expiry, provenance, and licensed product images must be supplied before commercial use. |
| Catalogue import workflow | IMPLEMENTED BUT NOT EXTERNALLY VERIFIED | Existing reference import and audit tooling preserve provenance; dry-run validation and an approved source CSV are still required for a real import. |
| Medicine image upload | IMPLEMENTED BUT NOT EXTERNALLY VERIFIED | Admin upload endpoint exists with safe generated filenames, catalog-only MIME allowlist, signature checks, and dimension checks. Browser/API upload testing remains. |
| Category image upload | IMPLEMENTED BUT NOT EXTERNALLY VERIFIED | Admin category screen and API support upload/replacement and attribution metadata. |
| Private prescriptions | IMPLEMENTED AND TESTED | Prescription storage is separate from public catalog static files; authorization remains required. |
| Razorpay server integration | IMPLEMENTED BUT NOT EXTERNALLY VERIFIED | Server order creation, signature checks, webhook HMAC checks, and idempotency are present. Test-mode provider callbacks/webhooks/refunds were not externally exercised. |
| Razorpay production activation | BLOCKED — CREDENTIALS/APPROVAL REQUIRED | Configure production keys and webhook secret only after explicit merchant authorization. Live charges/refunds were not attempted. |
| Email notifications | BLOCKED — CREDENTIALS REQUIRED | SMTP adapter records skipped/failed notifications safely, but SMTP credentials are absent. |
| WhatsApp notifications | BLOCKED — CREDENTIALS/CONSENT REQUIRED | Optional Meta Cloud API adapter is present, but credentials, templates, consent, and provider verification are absent. |
| Delivery assignment workflow | IMPLEMENTED AND TESTED | Confirmed orders are included in admin fleet assignment; backend delivery tests pass. Full browser workflow still needs manual acceptance testing. |
| Prescription workflow | IMPLEMENTED BUT NOT EXTERNALLY VERIFIED | Upload/review/approval checks exist; complete browser acceptance testing remains. |
| Address/live tracking | IMPLEMENTED BUT NOT EXTERNALLY VERIFIED | Socket authorization and tracking fallback exist. Genuine customer coordinates and live courier updates are required for full validation. |
| Security middleware | IMPLEMENTED AND TESTED | Helmet, CORS, authentication/authorization, rate limiting, upload separation, audit logging, and sensitive log redaction are present. Production origin/HTTPS values remain deployment tasks. |
| Responsive/accessibility/performance | IMPLEMENTED BUT NOT EXTERNALLY VERIFIED | Build succeeds and reduced-motion/focus styles exist. Browser matrix testing and route-level bundle splitting remain. |
| Production infrastructure | NOT IMPLEMENTED | HTTPS/domain, managed MongoDB access, backups/restore automation, monitoring, alerting, secret manager, and deployment rollback must be configured outside this local workspace. |

## Current audit and hardening update

The following production-safe changes were verified locally during the 2026-10-25 audit:

- Production CORS now permits only the configured HTTPS client origin; localhost origins remain development-only.
- Public production health responses no longer expose database topology, environment, or uptime diagnostics.
- Unexpected production errors and authentication failures no longer return internal exception messages or ObjectId values.
- Production transactional order, inventory, and payment workflows now fail closed when MongoDB is not a replica set instead of silently running without transaction protection.
- SMTP, WhatsApp, geocoding, and routing calls have bounded network timeouts.
- Refund requests require positive integer minor units, cannot exceed the remaining refundable balance, and retain `CAPTURED` status for partial refunds.
- The Docker production template now requires an HTTPS `SERVER_URL` and uses an absolute upload path compatible with strict production validation.

These changes do not configure credentials, contact payment providers, deploy services, or modify customer/order/inventory data.

## Catalogue audit evidence

The audit reports currently show the following for both databases:

- Products: 79
- Products with positive selling price: 79
- Products with positive purchase cost: 79
- Products with a populated pack size: 79
- Products with inventory batches: 79
- Products with positive stock: 79

These are development/demo fixture values. The audit does not infer that they are verified commercial values. Run:

```powershell
cd <project-root>/server
npm run audit:catalogue
npm run audit:demo-catalogue
```

Reports are written to `reports/medicine-catalogue-audit-adhar.json` and `reports/medicine-catalogue-audit-adhar_demo.json`.

## Tests and builds

- Backend: 8 test files, 42 tests passed.
- Frontend: 2 test files, 14 tests passed.
- Frontend production build passed.
- Catalog image validation tests cover a valid PNG signature/dimension and a spoofed invalid file.
- Build warning: the main frontend bundle is approximately 1.14 MB minified; route-level code splitting remains recommended.
- Frontend tests still emit non-blocking React `act()` warnings in existing tests.

Commands:

```powershell
cd <project-root>/server
npm test

cd <project-root>/client
npm test
npm run build
```

## Run modes

Normal application:

```powershell
cd <project-root>/server
npm start

cd <project-root>/client
npm run dev
```

Demo backend (isolated `adhar_demo` database):

```powershell
cd <project-root>/server
npm run start:demo
```

Do not copy demo prices, stock, batches, expiry dates, or supplier records into the normal database.

## Required before real customers or live payments

1. Set a random 32+ character `JWT_SECRET` in the ignored environment configuration.
2. Provide approved, verified catalogue source data and licensed product/category images.
3. Configure production MongoDB, HTTPS origins, CORS, backups, monitoring, and secret management.
4. Configure Razorpay Test Mode webhook delivery and exercise success, failure, retry, duplicate webhook, invalid signature, and refund paths.
5. Configure SMTP and verify notification templates without exposing credentials.
6. Configure WhatsApp only after Meta approval, templates, consent, and test recipients are available.
7. Perform browser acceptance tests for checkout, prescription review, delivery assignment, OTP delivery completion, cancellation, refund eligibility, and tracking.
8. Rotate any credentials that may have been exposed during local setup or shared outside the secret store.
