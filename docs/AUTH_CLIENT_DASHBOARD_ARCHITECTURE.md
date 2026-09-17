# Authentication, Authorization, and Client Dashboard Architecture

**Status:** Proposed implementation blueprint  
**Scope:** Main `ekdujekeliye` Next.js/Express/MongoDB application  
**Reference only:** `ekdujekeliye_fixed` supplies product ideas, not reusable security architecture

## 1. Decision summary

Keep the current event-rooted MongoDB platform. Do not merge the JSON/SQLite application in `ekdujekeliye_fixed` into production. Introduce a canonical account layer with multiple verified identities, server-managed sessions, event-scoped role assignments, explicit permissions, and durable links from existing registrations to accounts.

The platform should support:

- client login with Google Identity Services or WhatsApp-delivered OTP;
- one client account linked to all verified historical registrations;
- staff access restricted to assigned events and capabilities;
- admin access restricted to assigned events and capabilities;
- super-admin global access, including the client experience;
- finance access as an explicit permission, not a side effect of an admin URL;
- auditable impersonation/support access without sharing customer sessions;
- privacy-respecting engagement analytics for time spent and feature use.

URLs such as `/1908/staff`, `/admin`, and `/super-admin` are presentation surfaces only. They must never grant authority. Every backend operation must enforce the authenticated account, role assignment, permission, event scope, and resource state.

## 2. Current-state findings

### Main repository

- Admin authentication compares a bearer or query token directly with shared environment passwords.
- The browser stores the shared admin password and reuses it as the bearer credential.
- There is no canonical `User`, external identity, session, role assignment, or account-to-registration link.
- `requireAuth` treats admin and super-admin as broad roles, but does not enforce per-event assignments.
- Several sensitive operations use generic admin authentication and need capability-level policy checks.
- Registrations contain phone and customer-token identity, but client history is not attached to an authenticated account.
- Audit logging exists and can be extended with actor, subject, event, request, and impersonation context.

### `ekdujekeliye_fixed` reference repository

The useful product concepts are client history, total spend, attendance, pass history, staff scanning, and role-specific dashboards. Its implementation must not be copied because it includes weak password matching, permissive fallback login, timestamp-shaped tokens, browser-stored customer records, shared staff PINs, unauthenticated history lookup patterns, and file-based persistence.

## 3. Target trust model

```text
Google ID token ───────┐
                      ├─> Auth service ─> User + Identity ─> server session
WhatsApp OTP challenge┘                         │
                                                ├─> client registration history
                                                └─> role assignments + permissions

Request -> authenticate session -> load active assignments -> authorize capability
        -> enforce event scope -> execute domain service -> audit result
```

Authentication proves who the actor is. Authorization decides what that actor may do. Event policy decides whether the business operation is currently valid. These are separate checks.

## 4. Canonical data model

### `users`

The stable internal person/account record.

```text
_id
status: ACTIVE | SUSPENDED | DELETED
displayName
primaryEmailNormalized?
primaryPhoneE164?
locale
profilePhotoUrl?
lastLoginAt?
createdAt / updatedAt
```

Email and phone are contact attributes, not primary database identity. Never use a mutable email or phone as the internal account key.

### `auth_identities`

One user may have Google and WhatsApp identities.

```text
_id
userId
provider: GOOGLE | WHATSAPP_OTP
providerSubject            # Google `sub`, or canonical verified phone identity
emailNormalized?
phoneE164?
verifiedAt
lastUsedAt
metadataVersion
createdAt / updatedAt
```

Required unique index: `{ provider: 1, providerSubject: 1 }`.

Account linking must require proof of both the current session and the new identity. Do not auto-link solely because two providers return the same unverified email or because a registration contains the same phone number.

### `auth_challenges`

Short-lived WhatsApp OTP state.

```text
_id
phoneHash
purpose: SIGN_IN | LINK_IDENTITY | STEP_UP
codeHash
attemptCount
sendCount
expiresAt
consumedAt?
requestIpHash
idempotencyKey
createdAt
```

Use a TTL index on `expiresAt`. Store only a keyed hash of the OTP, never the plaintext code. Apply per-phone, per-IP, and global rate limits; generic responses must not reveal whether an account exists.

### `auth_sessions`

Revocable server sessions.

```text
_id
userId
tokenHash
deviceId
userAgentSummary
ipHash
createdAt
lastSeenAt
expiresAt
revokedAt?
revokeReason?
authMethods[]
stepUpAt?
```

Use an opaque random session token in a `Secure`, `HttpOnly`, `SameSite=Lax` cookie. Store only its hash. Rotate the token after login, privilege change, and step-up authentication. Do not place reusable credentials in local storage, session storage, query strings, or logs.

### `role_assignments`

```text
_id
userId
role: CLIENT | STAFF | ADMIN | SUPER_ADMIN
eventId?                  # required for STAFF; normally required for ADMIN
permissions[]
status: ACTIVE | SUSPENDED | EXPIRED
validFrom?
validUntil?
grantedByUserId
reason
createdAt / updatedAt
```

Suggested permissions:

```text
REGISTRATION_VIEW
REGISTRATION_EDIT
REGISTRATION_APPROVE
REGISTRATION_DELETE
SCANNER_USE
SCANNER_RESET
VIP_MANAGE
WHATSAPP_INBOX
WHATSAPP_OPERATIONAL_SEND
WHATSAPP_MARKETING_SEND
EVENT_VIEW
EVENT_MANAGE
FINANCE_VIEW
FINANCE_EXPORT
FINANCE_ADJUST
FEEDBACK_MANAGE
MEDIA_VIEW_PRIVATE
ARCHIVE_MANAGE
SYSTEM_SETTINGS_MANAGE
USER_ACCESS_MANAGE
```

Role templates provide defaults, but persisted assignments and backend policies remain authoritative. `SUPER_ADMIN` may pass global capability checks and may use client features, but destructive/financial operations should still require recent step-up authentication and audit logging.

### Registration ownership

Add nullable `accountId` to the existing registration collection and preserve `inquiryId`, `customerToken`, stored phone, and public links.

```text
Registration.accountId?
Registration.claimedAt?
Registration.claimMethod?
Registration.claimAuditId?
```

Index `{ accountId: 1, createdAt: -1 }`. Historical registration claiming must require verified phone ownership or a valid existing customer token plus a second proof where risk warrants it. Conflicts go to a review queue; they are never silently merged.

### `client_activity_events`

Append-only, privacy-minimized product analytics.

```text
_id
accountId?
anonymousSessionId?
eventId?
registrationId?
sessionId
eventType
pageKey
occurredAt
durationMs?
propertiesAllowlisted
retentionExpiresAt
```

Track useful actions such as dashboard opened, pass viewed, payment resumed, invitation viewed, feedback submitted, and heartbeat-based engaged time. Do not store keystrokes, raw form contents, full URLs containing tokens, or sensitive payment/WhatsApp content. Prefer daily aggregates for long-term reporting and expire raw analytics.

### `audit_logs`

Extend the current audit log with:

```text
actorUserId
actorRoleAssignmentId?
subjectUserId?
eventId?
permission
outcome
requestId
sessionIdHash
impersonationId?
beforeSummary?
afterSummary?
```

## 5. Access matrix

| Capability | Client | Staff | Admin | Super-admin |
|---|---:|---:|---:|---:|
| Own profile/history/pass/payment | Own only | No | Support permission | Yes |
| Scan assigned event | No | Assigned event | Assigned event | Yes |
| Registration operations | Own limited actions | Optional view only | Assigned event | Yes |
| Event configuration | No | No | Assigned event if granted | Yes |
| WhatsApp inbox/operational | Own consent/preferences | Optional | Assigned event if granted | Yes |
| Marketing broadcasts | No | No | No by default | Explicit permission |
| Finance | Own receipts only | No | No by default | Explicit finance permissions |
| User/role administration | No | No | No | Explicit permission + step-up |
| Archive/system/destructive actions | No | No | No | Explicit permission + step-up |

Do not infer access from route names or frontend navigation. Hiding a menu item is not authorization.

## 6. Authentication flows

### Google

1. Frontend receives a Google Identity Services credential.
2. Backend verifies signature, issuer, audience, expiry, and the `sub` identifier.
3. Backend resolves or creates `auth_identities` and `users`.
4. Backend creates a revocable opaque session cookie.
5. If a matching historical registration exists, require verified account-claim flow before linking it.

### WhatsApp OTP

1. Normalize the submitted number to E.164.
2. Create a short-lived hashed challenge after rate-limit and abuse checks.
3. Send through an approved Meta `AUTHENTICATION` template with an OTP button.
4. Verify using constant-time hash comparison, attempt limits, expiry, and atomic single consumption.
5. Resolve/create the WhatsApp identity and create the session.
6. Log provider message ID and challenge outcome without storing OTP plaintext.

Provide a recovery path for users who lose the number, but require manual support verification and an audited identity change. Google login is a useful alternate identity, not an automatic bypass for phone ownership.

## 7. Client dashboard product design

Recommended route: `/account` with responsive sections:

- **Home:** next event, payment/action alerts, latest pass, communication preferences.
- **My events:** upcoming and past registrations grouped by event.
- **Event detail:** registration status, payment receipt, pass, invitation, attendance, gallery, messages, and feedback.
- **History:** event timeline, transfers, attendance, gifts/benefits, refunds, and feedback status.
- **Profile and security:** couple/contact profile, linked Google/WhatsApp identities, active sessions, logout-all-devices.
- **Privacy and consent:** operational/marketing WhatsApp choices, analytics disclosure, account export/delete request.

Admin client view should show an authorized support summary, not reuse or expose the customer's session. If “view as client” is needed, create an expiring audited impersonation grant with a visible banner, read-only default, reason, and super-admin permission.

## 8. API boundaries

```text
POST   /api/auth/google
POST   /api/auth/whatsapp/challenges
POST   /api/auth/whatsapp/verify
POST   /api/auth/logout
POST   /api/auth/logout-all
GET    /api/auth/session
POST   /api/auth/identities/link/*

GET    /api/account/profile
PATCH  /api/account/profile
GET    /api/account/registrations
GET    /api/account/registrations/:inquiryId
POST   /api/account/registrations/:inquiryId/claim
GET    /api/account/sessions
DELETE /api/account/sessions/:sessionId

GET    /api/admin/access/users
POST   /api/admin/access/assignments
PATCH  /api/admin/access/assignments/:id
POST   /api/admin/impersonations
```

Account endpoints derive `accountId` from the session. They never accept an arbitrary account ID for “my” data. Admin endpoints authorize explicit capabilities and event scopes before querying.

## 9. Implementation phases

### Phase 0 — baseline and security containment

- Record current routes, tests, indexes, and deployed compatibility requirements.
- Stop accepting admin credentials through query strings in new code.
- Inventory every `requireAuth` route and classify its required permission/event scope.
- Add tests proving finance, destructive, marketing, archive, and system operations fail closed.

### Phase 1 — account/session foundation

- Add `User`, `AuthIdentity`, `AuthSession`, `RoleAssignment`, and `AuthChallenge` models.
- Implement session middleware, CSRF protection for cookie-authenticated mutations, rate limits, and request IDs.
- Seed the initial super-admin through a one-time environment-controlled bootstrap command, never from a public signup.
- Keep legacy shared-password auth temporarily behind an explicit compatibility flag and remove it after verified cutover.

### Phase 2 — RBAC and event scope

- Add `requirePermission(permission, { eventResolver })` policy middleware.
- Migrate route groups capability by capability.
- Make staff event assignment mandatory and enforce it in scanner queries and writes.
- Add step-up requirements for finance adjustments, role changes, permanent deletion, scanner reset, broadcasts, and archive cleanup.

### Phase 3 — Google and WhatsApp identities

- Implement Google server-side ID-token verification.
- Add WhatsApp authentication template registry entry, challenge creation/verification, provider idempotency, and abuse controls.
- Add identity linking, session management, and recovery workflows.

### Phase 4 — client ownership and history

- Add nullable registration `accountId` and reviewed indexes.
- Build dry-run historical matching report using normalized phone/email, without auto-linking ambiguous records.
- Release verified claim flow and then backfill only deterministic, proven matches.
- Build `/account` APIs and dashboard.

### Phase 5 — engagement and customer intelligence

- Add consent-aware activity events and heartbeat-based engaged time.
- Add daily aggregate jobs and retention enforcement.
- Add client-level summaries: lifetime registrations, attended events, captured spend, refunds, last active date, and communication consent.
- Keep financial totals derived from the Payment ledger, never client analytics events or registration display fields.

### Phase 6 — legacy removal and hardening

- Revoke and remove shared admin passwords and browser-stored bearer credentials.
- Remove query-token admin auth after telemetry confirms no deployed callers.
- Run security, authorization, concurrency, migration, frontend, and end-to-end gates.
- Document rollback/forward-fix and session revocation procedure.

## 10. Migration rules

- No mass rename or cross-repository copy.
- No account is auto-created with staff/admin privileges from Google domain or phone number.
- No historical registration is linked by phone/email alone when more than one account or couple could match.
- Existing inquiry IDs, customer tokens, public pass/invitation links, payment records, and event IDs remain stable.
- Schema changes ship with dry-run reports, explicit index operations, before/after counts, samples, rollback/forward-fix, and old-record read behavior.
- Production and test Google client IDs, Meta templates/numbers, databases, cookie domains, and redirect origins remain separated and fail closed.

## 11. Minimum verification suite

- Google token issuer/audience/expiry/signature rejection tests.
- OTP expiry, replay, race, brute-force, enumeration, and rate-limit tests.
- Session fixation, rotation, revocation, cookie, CSRF, and logout-all tests.
- Permission matrix tests for every protected route.
- Cross-event access denial tests for staff and admin.
- Client A cannot read or claim Client B history.
- Ambiguous historical matches enter review and never auto-link.
- Super-admin client access and impersonation are audited.
- Finance uses captured/refunded ledger truth.
- Activity retention and analytics payload allowlist tests.
- Existing public inquiry/pass/invitation links continue to work.

## 12. Recommended first implementation slice

Start with Phase 0 and Phase 1 only: models, indexes-as-reviewed-plan, session middleware, CSRF, bootstrap super-admin, session API, and authorization test harness. Do not build the client dashboard on top of the current shared-password middleware; that would create a second migration and expose customer data to an authentication model already scheduled for removal.
