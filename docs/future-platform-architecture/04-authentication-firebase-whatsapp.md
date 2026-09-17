# Authentication: Firebase, Google, Email, and WhatsApp

## Selected approach

Use Firebase Authentication for identity-provider verification and Firebase Admin session cookies. Keep application accounts, couple membership, roles, event assignments, consent, and audit data in MongoDB.

### Supported sign-in methods

| Method | Client proof | Backend result |
|---|---|---|
| Google | Firebase Google provider ID token | Resolve `firebaseUid`, internal user, couple memberships |
| Email | Firebase passwordless email-link sign-in | Same internal resolution; no application password database |
| WhatsApp | Meta authentication-template OTP verified by backend | Mint Firebase custom token for resolved internal user, then exchange for session cookie |

Firebase SMS phone authentication is not a substitute for WhatsApp OTP. WhatsApp OTP remains a Meta Cloud API flow.

## Web session flow

1. Set Firebase client persistence to `NONE`.
2. Complete provider authentication.
3. Send the fresh Firebase ID token to `POST /api/auth/session` with CSRF proof.
4. Backend verifies project, issuer, audience, signature, expiry, revocation policy, and recent `auth_time`.
5. Backend resolves active internal user and security version.
6. Backend creates a Firebase session cookie named with a `__Host-` prefix where deployment topology permits.
7. Cookie is `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, with no `Domain` attribute.
8. Frontend signs out of the client SDK and stores no token in local/session storage.
9. Every backend request verifies the cookie and then performs MongoDB authorization.
10. Logout clears the cookie; logout-all revokes Firebase refresh tokens and increments internal `securityVersion`.

Recommended client session: 8–12 hours for privileged users and up to 7 days for clients, subject to risk review. High-risk actions require authentication within the last 5 minutes.

## WhatsApp OTP protocol

### Request

- Normalize number to E.164.
- Return the same response whether the identity exists or not.
- Apply per-phone-hash, per-IP-hash, per-device, and global limits.
- Require bot mitigation after abnormal volume.
- Generate a cryptographically random 6-digit code.
- Store only HMAC/hash, purpose, expiry, attempt count, send count, and provider message ID.
- OTP expires in 5 minutes, maximum 5 verification attempts, maximum resend policy defined centrally.
- Send only an approved Meta `AUTHENTICATION` template with OTP button.

### Verify

- Atomic `unused + unexpired + attempts remaining` update.
- Constant-time code verification.
- Single successful consumption.
- Resolve exact WhatsApp identity; do not search registrations and log the first match.
- Create or resolve internal user through an explicit onboarding/claim flow.
- Mint a Firebase custom token for the internal user's Firebase UID.
- Exchange through Firebase client with persistence disabled, then create the server session cookie.
- Log outcome without OTP, full phone, token, or provider secret.

## Account linking

- Linking begins only from an authenticated session or a controlled first-login conflict flow.
- User must prove the new Google/email/WhatsApp identity.
- Existing identity ownership produces a conflict, not an automatic merge.
- Linking privileged users requires step-up authentication.
- Send security notifications to existing verified channels after link/unlink changes.
- At least one verified recovery identity must remain.

## Privileged user onboarding

- No public admin/staff signup.
- Super-admin creates invitation with role, permissions, event IDs, expiry, and recipient identity.
- Store only invitation token hash.
- Send invitation through approved operational WhatsApp/email template.
- Recipient signs in with the exact invited identity and accepts.
- Backend creates role assignment atomically and records grantor, recipient, IP hash, request ID, and invitation ID.
- Changed/revoked invitation cannot be replayed.

## Firebase claims policy

Use claims only for small, slow-changing platform signals such as `platformUser: true` and optional `privileged: true`. Do not put event IDs, finance permissions, scanner gates, or the complete role matrix into claims. Those assignments can change immediately and must be checked in MongoDB.

## Firebase environment separation

Use separate Firebase projects for development/test and production. Each has separate:

- project ID and web app configuration;
- authorized domains and OAuth redirect origins;
- service account/workload identity;
- Google provider configuration;
- email action URL allowlist;
- App Check configuration if adopted;
- audit/alerting and quotas.

Never commit a service-account JSON file. Prefer workload identity or individually supplied secret values in the deployment secret store.

## Required endpoints

```text
POST /api/auth/session
POST /api/auth/logout
POST /api/auth/logout-all
GET  /api/auth/me
POST /api/auth/whatsapp/challenges
POST /api/auth/whatsapp/challenges/:id/verify
POST /api/auth/identities/google/link
POST /api/auth/identities/email/link
POST /api/auth/identities/whatsapp/link
DELETE /api/auth/identities/:id
GET /api/auth/sessions
DELETE /api/auth/sessions/:id
```

No authentication endpoint accepts credentials in query parameters.
