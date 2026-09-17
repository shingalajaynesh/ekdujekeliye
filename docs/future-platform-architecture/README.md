# Future Platform Architecture Pack

**Prepared:** 16 September 2026  
**Status:** Planning and production-readiness audit; not implementation approval  
**Authoritative repository:** `ekdujekeliye`  
**Reference repository:** `ekdujekeliye_fixed`

This folder is the implementation contract for evolving Ek Duje Ke Liye into a secure multi-user, multi-event platform without breaking current production events, payments, passes, WhatsApp communication, archives, or public links.

## Confirmed architectural decisions

1. The main Next.js, Express, and MongoDB repository remains authoritative.
2. `_fixed` contributes product ideas only. Its authentication and persistence code is not production-safe.
3. Event remains the root business boundary. No new event-specific routing logic, collection names, constants, or database branching may be hardcoded.
4. A couple is not one login identity. Each spouse receives an individual user identity and both can belong to the same `CoupleAccount`.
5. Firebase Authentication is the identity provider for Google and passwordless email. Meta WhatsApp authentication templates verify WhatsApp OTP; the backend then issues a Firebase custom token for the already-resolved internal user.
6. Browser authentication uses a backend-created Firebase session cookie with `HttpOnly`, `Secure`, and `SameSite` controls. Firebase client persistence is set to none after exchanging the ID token.
7. Roles and event permissions remain authoritative in MongoDB. Firebase custom claims contain no event lists and are not the source of truth for finance, staff, scanner, or destructive access.
8. `/1908/admin`, `/1908/staff`, and `/1908/super-admin` are supported presentation routes, not security controls. Backend permission and event-scope checks protect every operation.
9. Existing inquiry IDs, customer tokens, passes, invitations, payment records, and archived event records remain stable.
10. Current mega-event work is blocked from deployment until the date, capacity, price, database, webhook, pass, WhatsApp, and test discrepancies in this pack are resolved.

## Document index

1. [Main vs fixed feature and risk audit](./01-main-vs-fixed-feature-risk-audit.md)
2. [Production data and mega-event readiness](./02-production-data-and-mega-event-readiness.md)
3. [Couple identity and data model](./03-couple-identity-and-data-model.md)
4. [Firebase, Google, email, and WhatsApp authentication](./04-authentication-firebase-whatsapp.md)
5. [RBAC, routes, admin, staff, and super-admin](./05-rbac-routes-and-portals.md)
6. [Client dashboard, history, and engagement](./06-client-dashboard-and-engagement.md)
7. [Staff invitations, QR scanner, WhatsApp, and calling operations](./07-staff-qr-communications.md)
8. [Responsive design and brand contract](./08-responsive-design-contract.md)
9. [Security threat model and environment contract](./09-security-and-environment.md)
10. [Migration, testing, and release checklists](./10-migration-test-release-checklists.md)
11. [Delivery roadmap and phase gates](./11-delivery-roadmap.md)
12. [Research sources and evidence policy](./12-research-sources.md)

The earlier [authentication and client dashboard blueprint](../AUTH_CLIENT_DASHBOARD_ARCHITECTURE.md) remains useful background. When it conflicts with this pack, this pack wins because it incorporates the two-member couple model and the production audit.

## Immediate stop-ship findings

- User-stated mega-event facts and stored production facts disagree: 2025/3,500 versus 2026/3,350.
- The selected zone price can be bypassed by the current checkout calculation because the event base price takes precedence.
- The Razorpay webhook finalization path only resolves registrations and ledgers in the primary database.
- Cross-database pass, WhatsApp job, webhook idempotency, reporting, archive, scanner, and finance behavior is incomplete.
- The isolation test performs deletion and writes while calling itself a test; it has hardcoded identity data and lacks a production refusal guard.
- Shared admin passwords are accepted as bearer/query tokens and stored in browser storage.
- Generic admin authentication protects operations that require narrower permissions, including permanent deletion, scanner reset, VIP management, and event broadcasts.
- Several event administration reads are mounted without authentication.
- Production event counters disagree with authoritative registration counts.

No phase may be called production-ready while an applicable stop-ship finding remains open.
