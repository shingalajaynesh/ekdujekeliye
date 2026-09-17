# Client Dashboard, History, and Engagement

## Information architecture

### Dashboard home

- next event and action required;
- payment state and resume action;
- pass/invitation availability;
- latest operational message status;
- verified contact and consent warnings;
- past-event summary.

### My events

- upcoming, completed, transferred, cancelled, and archived groups;
- event-specific status, couple contact snapshot, zone, payment, pass, attendance, gallery, feedback;
- no global `all` identifier stored in any record.

### Event detail timeline

```text
registration created
payment order/capture/refund
approval/rejection/transfer
pass issued/reissued/revoked
invitation generated
operational messages
attendance/gift scan
gallery available
feedback submitted
```

Timeline items derive from authoritative domain records. They are not reconstructed from analytics page views.

### Profile and security

- husband/wife memberships without forcing gendered permissions;
- verified Google, email, and WhatsApp identities;
- invite second spouse;
- active devices/sessions and remote sign-out;
- login/security notifications;
- consent settings per phone contact;
- account export, correction, and closure request.

## Historical event behavior

- Old one-phone registrations remain readable.
- Verified owner can claim legacy history through exact contact proof/customer token.
- Second spouse can be invited after the first claim.
- Event history spans all events even if older records use legacy IDs.
- Finance totals use captured/refunded Payment ledger data.
- Attendance uses scan/registration truth.
- Deleted/rejected records are shown only when product policy permits and never counted as spend/attendance.

## Engagement analytics

Track product behavior only after disclosure/consent policy review:

```text
ACCOUNT_DASHBOARD_OPENED
EVENT_HISTORY_OPENED
PASS_VIEWED
INVITATION_VIEWED
PAYMENT_RESUME_STARTED
PAYMENT_COMPLETED
GALLERY_OPENED
FEEDBACK_STARTED
FEEDBACK_SUBMITTED
CONTACT_VERIFICATION_STARTED
SESSION_ENGAGED
```

`SESSION_ENGAGED` uses visibility-aware heartbeats, for example every 30 seconds while the page is visible and recent user interaction exists. Server caps accepted duration per heartbeat and deduplicates by event ID. Do not record keystrokes, form contents, raw URLs with tokens, message bodies, precise location, or payment credentials.

## Storage and retention

- raw activity: short retention, recommended 90 days;
- daily account/event aggregates: longer retention where consent/legal basis permits;
- anonymous and authenticated session IDs separated;
- IP stored only as a rotated keyed hash when security needs it;
- analytics failures never block payment, pass, registration, or login;
- client can request export/closure under the defined privacy process.

## Support view and impersonation

Admin support view is a purpose-built read model with masked contacts. “View as client” requires:

- `IMPERSONATE_READ_ONLY` permission;
- recent step-up;
- reason and ticket/reference;
- maximum 15-minute grant;
- visible persistent banner;
- no payment, profile, identity, consent, or destructive mutations;
- start/end and every viewed sensitive resource audited;
- client notification policy decided before launch.

Never reuse or mint the customer's normal session.
