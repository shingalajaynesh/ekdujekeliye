# Security Threat Model and Environment Contract

## Protected assets

- customer identities and couple relationships;
- phone/email/contact consent;
- payment and refund truth;
- passes, QR keys, attendance, and offline roster;
- admin/staff privileges;
- WhatsApp provider credentials and message content;
- private photos/payment proofs;
- archives, backups, audit history, and Firebase service credentials.

## Primary threats and controls

| Threat | Required controls |
|---|---|
| Credential theft/XSS | HttpOnly session cookie, CSP, no auth in web storage, dependency review |
| CSRF | SameSite cookie, CSRF token/origin validation, POST mutations |
| OTP brute force/enumeration | generic response, rate limits, short expiry, attempt cap, bot defense |
| Session fixation/replay | fresh auth-time, rotation, revocation, security version, device/session view |
| Broken object authorization | ownership/event resolution server-side, permission tests, deny by default |
| Privilege escalation | invitation-only roles, step-up, audit, no client claims authority |
| Cross-event data leak | event-scoped queries and assignments, no `all` writes, tests |
| Payment manipulation | server price/zone, provider signature, idempotent ledger, reconciliation |
| QR forgery/offline replay | signature, key ID, freshness, device/local scan idempotency |
| PII leakage | projection/masking, private media, export permissions, no PII logs |
| Provider webhook spoofing | exact raw body/signature, event ID idempotency, monotonic status |
| Insider abuse | least privilege, reason/step-up, immutable audit, export monitoring |
| Lost staff device | revoke session/device/package, short offline expiry |
| Cross-environment send/write | separate projects/DB/keys/numbers/buckets, fail-closed startup |

## Current environment audit

Configured modes are development/test with test MongoDB, Razorpay, WhatsApp, Cloudinary, and Drive settings. R2 is enabled. `PROD_MONGO_URI` exists for guarded audits.

Missing planned configuration:

```text
FIREBASE_PROJECT_ID
FIREBASE_CLIENT_EMAIL or workload identity configuration
FIREBASE_PRIVATE_KEY only if workload identity is unavailable
NEXT_PUBLIC_FIREBASE_API_KEY
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
NEXT_PUBLIC_FIREBASE_PROJECT_ID
AUTH_COOKIE_NAME
AUTH_SESSION_MAX_AGE_SECONDS
CSRF_SECRET or documented double-submit implementation
OTP_HMAC_SECRET
OTP_RATE_LIMIT configuration
META_AUTH_TEMPLATE_NAME and language
EVENT_AUDIT_EXTRA_DATABASES only while a reviewed legacy database still requires auditing
```

October-specific Razorpay ID/secret and explicit October database name are absent locally even though code references them.

## Secret rules

- `.env` never committed or copied into documentation.
- Frontend Firebase web config is public configuration, but only approved `NEXT_PUBLIC_*` fields are exposed.
- Firebase service-account private key, Meta token, Razorpay secret, webhook secrets, OTP HMAC secret, and worker secrets remain server-only.
- Prefer deployment secret manager/workload identity.
- Rotate shared admin passwords during cutover and then delete their use.
- Log configuration state as configured/missing and mode only; never value fragments for private keys/tokens.
- Separate production and non-production Firebase projects, Meta numbers/templates/allowlists, Mongo databases, Razorpay keys, R2 prefixes/buckets, and Drive roots.

## Headers and platform controls

- HTTPS and HSTS after domain verification;
- CSP with nonce/hash strategy compatible with Google/Firebase scripts;
- `frame-ancestors 'none'` unless a documented embed exists;
- `X-Content-Type-Options: nosniff`;
- strict `Referrer-Policy` to protect tokenized URLs;
- permissions policy restricting camera to scanner pages and required origins;
- CORS exact allowlist with credentials; never wildcard credentials;
- request/body/upload size limits;
- per-route rate limits;
- correlation ID across HTTP/jobs/providers.

## Security logging

Log login success/failure, OTP request/verify outcome, identity link/unlink, session creation/revocation, role grant/revoke, authorization denial, export, impersonation, finance adjustment, refund, event transfer, broadcast launch, scanner reset, permanent delete, and archive cleanup.

Never log OTP, session cookie, Firebase token, full phone/email, raw webhook secret/signature, payment proof, service key, database URI, or image buffers.

## URL policy

The `/1908` prefix is not a secret and must not be used in threat models as a control. Search engines should not index privileged portals, but robots/noindex does not replace authentication. API routes remain canonical `/api/...` resources and do not inherit security from page paths.
