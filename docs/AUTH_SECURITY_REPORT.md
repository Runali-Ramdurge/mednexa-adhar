# Authentication and Security Enhancement Report

Generated: 2026-10-24

## Implemented

- Role-based backend authorization remains enforced with trusted `req.user.role` values.
- Public registration always creates `CUSTOMER` users.
- Login tokens now include an authentication version; password reset increments it and invalidates existing sessions.
- Added `POST /api/auth/forgot-password` with generic responses for known and unknown email addresses.
- Added `POST /api/auth/reset-password` with SHA-256 token storage, 20-minute expiry, single-use invalidation, and server-side password validation.
- Reset notification records never store the raw reset URL/token.
- Added login link and pages for forgot password and reset password.
- Added accessible show/hide password controls and live strength indicators.
- Added backend and frontend password policy checks. Minimum accepted length is 8 characters; 12+ characters is recommended for Strong status.
- Test mode disables real SMTP/WhatsApp delivery to prevent external sends during automated tests.

## API routes

- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`
- Existing login, registration, `/me`, profile, and address routes remain unchanged.

## Role matrix

| Role | Allowed scope |
|---|---|
| `STORE_ADMIN` | Admin catalogue, inventory, billing, orders, suppliers, reports, settings, delivery assignment, prescription review, and audit logs. |
| `CUSTOMER` | Storefront, own cart/checkout/orders/invoices/prescriptions/profile/reviews. Backend ownership checks remain required. |
| `DELIVERY_PERSON` | Assigned deliveries, permitted delivery status/OTP/location actions, and fulfilment details only. |

## Test evidence

- Backend: 7 test files, 36 tests passed.
- Password reset coverage: weak password rejection, generic known/unknown email response, hashed token use, single-use reset, and previous-session invalidation.
- Frontend: 2 test files, 14 tests passed.
- Frontend coverage: password visibility toggle preserves value; strength assessment and guidance.
- Production frontend build passed.
- Existing frontend tests still emit non-blocking `act()` warnings for existing medicine navigation tests.

## Status classification

- Authentication and role authorization: `IMPLEMENTED AND TESTED`.
- Password reset flow: `IMPLEMENTED AND TESTED`.
- Email reset delivery: `IMPLEMENTED BUT NOT EXTERNALLY VERIFIED`.
- SMTP and WhatsApp provider delivery: `BLOCKED — CREDENTIALS/PROVIDER TEST REQUIRED`.
- Browser responsive/accessibility acceptance across all devices: `IMPLEMENTED BUT NOT EXTERNALLY VERIFIED`.

## Manual verification still required

1. Configure SMTP credentials in the ignored server environment and verify one controlled reset email.
2. Confirm the reset link uses the intended configured `CLIENT_URL`.
3. Configure Meta WhatsApp credentials/templates/consent separately; no WhatsApp messages are sent by automated tests.
4. Test role URL tampering and expired-token behavior in a browser session.
5. Rotate any credentials exposed outside the secret store.

No MongoDB database was reset, reseeded, truncated, or switched during this work.
