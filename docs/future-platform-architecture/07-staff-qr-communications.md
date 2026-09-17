# Staff Invitations, QR Scanner, WhatsApp, and Calling Operations

## Staff lifecycle

```text
super-admin creates invitation
-> recipient receives approved operational message/email
-> recipient verifies exact identity
-> accepts terms and event assignment
-> role assignment becomes active
-> device is registered on first scanner use
-> assignment expires after event window
-> sessions and offline packages are revoked/expire
```

Invitation contains role template, exact event IDs, gate/zone, capabilities, valid-from/until, inviter, and reason. Store token hash only. Resend invalidates the previous token.

## Scanner security model

- one staff identity per person; no shared PIN;
- one selected assigned event;
- optional gate/zone restriction;
- device ID with display label and revocation state;
- signed/versioned QR payload verified offline;
- encrypted offline roster with event ID, package version, issued/expiry time, device binding, and public verification key ID;
- local scans use `(deviceId, scanLocalId)` idempotency;
- server decides first entry, duplicate, wrong event, revoked pass, refunded registration, and conflict;
- offline package excludes unnecessary email, payment, and full phone data;
- lost device triggers device revoke plus package/session invalidation;
- reset requires `SCANNER_RESET`, step-up, exact event, typed confirmation, reason, and audit.

## Mega-event operational scale

- separate scan stations by gate/zone;
- preload roster before doors open and record freshness;
- test offline duration and conflict recovery;
- use bounded sync batches with retry/backoff;
- live dashboard shows throughput, duplicates, invalids, offline queue depth, and stale devices;
- do not centralize all cameras through the backend;
- capacity and performance test at expected peak, not only total 3,500 registrations.

## WhatsApp recipient model

Each spouse contact has independent operational and marketing consent. Event communication policy selects recipients:

- `PRIMARY_ONLY`: one nominated operational contact;
- `BOTH_VERIFIED`: send to both verified contacts only when configured and appropriate;
- `PAYER_ONLY`: payment/refund-sensitive notices;
- `ATTENDING_MEMBERS`: attendance/logistics information;
- manual override requires permission, reason, preview, and audit.

Idempotency key includes event, registration, message purpose, template version, and recipient contact ID. This prevents duplicate sends while allowing two legitimate spouse recipients.

## Message automation

- registration acknowledgement;
- payment opening/reminder;
- payment confirmation and pass;
- event update/cancellation;
- T-48/T-24 reminders;
- gate/parking instructions;
- gallery/feedback follow-up;
- staff invitation, assignment change, and shift reminder;
- opt-out and consent confirmation.

Authentication OTP uses Meta `AUTHENTICATION`; operational notices use approved `UTILITY`; marketing requires explicit consent and marketing classification. Missing/unapproved templates become blocked jobs, never silent free-text fallbacks.

## Calling operations

Do not assume WhatsApp Cloud messaging automatically provides programmable voice calls. Implement a provider-neutral call task domain:

```text
CallTask: eventId, coupleAccountId, contactId, purpose, priority,
assignedStaffId, dueAt, status, attempts, outcomeCode, notes, consentBasis
```

Phase 1 provides click-to-call links and logged outcomes. Any future telephony or WhatsApp Calling integration requires a separate provider eligibility, consent, recording, pricing, webhook, and legal review. Never place private staff numbers into public pages.

## Inbox rules

- conversation identity links only after confident verified contact match;
- free text only inside provider service window;
- internal notes never leave the system;
- staff sees only assigned events/queues;
- phone/email masking by permission;
- message bodies and attachments follow retention policy;
- all sends are queued, bounded, retryable, and status-visible.
