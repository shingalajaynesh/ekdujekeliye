# Couple Identity and Data Model

## Core principle

A couple is a shared business account, not a shared human login. Husband and wife each receive an individual `User`; both become members of one `CoupleAccount`. This supports two phones, two emails, separate Google accounts, independent session revocation, accurate consent, and an audit trail showing which spouse performed an action.

## Collections

### `users`

```text
_id
firebaseUid                 unique
status                      ACTIVE | SUSPENDED | CLOSED
displayName
locale
lastLoginAt
securityVersion
createdAt / updatedAt
```

### `user_identities`

```text
_id
userId
provider                    GOOGLE | EMAIL_LINK | WHATSAPP_OTP
providerSubject             Google/Firebase subject or normalized verified address
emailNormalized?
phoneE164?
verifiedAt
isPrimary
lastUsedAt
createdAt / updatedAt
```

Unique `{ provider, providerSubject }`. A verified address cannot belong to two active users without a reviewed merge.

### `couple_accounts`

```text
_id
status                      ACTIVE | SEPARATED | MERGED | CLOSED
displayLabel
primaryEventId?
createdFromRegistrationId?
createdAt / updatedAt
```

The status names are operational and privacy-sensitive. Do not display `SEPARATED` publicly without explicit product/legal approval.

### `couple_memberships`

```text
_id
coupleAccountId
userId
memberRole                  PARTNER_ONE | PARTNER_TWO
access                      OWNER | MEMBER | READ_ONLY
status                      INVITED | ACTIVE | REVOKED
invitedByUserId?
acceptedAt?
createdAt / updatedAt
```

Unique active membership per `{ coupleAccountId, userId }`. Do not encode gender into authorization.

### Registration contact snapshot

Registration stores the contacts supplied for that event even when the account later changes:

```text
coupleAccountId?
contacts: [
  {
    contactId,
    memberRole,
    name,
    phoneE164?,
    emailNormalized?,
    phoneVerifiedAt?,
    emailVerifiedAt?,
    operationalWhatsappConsent,
    marketingWhatsappConsent,
    consentSource,
    consentAt?
  }
]
legacyPrimaryPhone?
ownershipStatus             UNCLAIMED | PARTIAL | VERIFIED | REVIEW_REQUIRED
```

Keep existing `husbandName`, `wifeName`, and `phoneNumber` during compatibility phases. New code reads through one contact adapter; it does not scatter old/new field checks across controllers.

## Login behavior

- Either spouse can log in with their own verified Google account, email magic link, or WhatsApp OTP.
- Both spouses see the shared event history after both memberships are verified.
- Personal security settings and sessions remain private to each user.
- One spouse cannot silently replace the other spouse's email/phone.
- Adding the second spouse requires an invitation to the exact email/phone or a support-reviewed claim.
- Sensitive actions such as refund destination changes require recent authentication and, when policy requires, confirmation from the payer/contact owner.

## Historical registration claiming

1. User authenticates a phone/email.
2. Backend finds candidate registrations through normalized hashes using bounded queries.
3. Exact verified contact match plus valid customer token may auto-claim a non-ambiguous record.
4. Multiple couples sharing a phone/email, conflicting names, reused phone numbers, or transfer history produce `REVIEW_REQUIRED`.
5. Support review sees masked candidates and must record evidence/reason.
6. Claim writes `coupleAccountId`, method, actor, timestamp, and audit ID atomically.
7. Claim never changes inquiry ID, payment, pass, attendance, or message history.

## Merge and conflict rules

- Never merge Firebase users only because emails look equal.
- Never merge couple accounts only because surnames/names match.
- Normalize phone to E.164 and email using conservative lowercase/trim rules; do not remove Gmail dots or plus tags.
- A phone recycled to a new owner requires identity recovery review.
- Account merge is a super-admin, step-up, two-person-reviewed operation with before/after snapshots and reversal mapping.
- Deleting a user does not delete financial/audit/event records; anonymization follows retention policy.

## Index plan

```text
users.firebaseUid unique
user_identities(provider, providerSubject) unique
user_identities(userId, verifiedAt)
couple_memberships(coupleAccountId, userId) unique partial active
couple_memberships(userId, status)
submission(coupleAccountId, createdAt desc)
submission(contacts.phoneE164, programId)
submission(contacts.emailNormalized, programId)
```

Indexes require explicit production build plans because `autoIndex` is disabled.
