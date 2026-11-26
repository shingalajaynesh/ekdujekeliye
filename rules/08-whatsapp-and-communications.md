# 08 — WhatsApp and Communications

## Consent and classification

- Operational messages use operational consent helper and stop after opt-out.
- Marketing requires explicit marketing opt-in; legacy undefined is false.
- STOP/opt-out cancels or blocks pending marketing work.
- Store source and timestamp for consent.

## Template contract

- `templateRegistry.js` is the code registry.
- Meta name, language, category, header, component order, and variables exactly match approval.
- Backend dispatch and UI preview use the same contract.
- Missing/pending/rejected templates become explicit blocked states, not silent fallback messages.
- Preserve/migrate queued jobs when a template version changes.

## Automatic lifecycle

- All event time is IST.
- Unpaid normal registrations receive only eligible idempotent payment reminders.
- Approved registrations receive T−48h personalized invitation card (`edkl_personal_invitation_24h_v2`).
- Payment between T−48h and T−2h can use configured cooldown catch-up for the invitation.
- Inside T−2h invitation is skipped unless an explicit authorized override exists.
- Approved registrations >24h before event receive T−24h digital pass reminder (`edkl_event_pass_reminder_24h_v1`).
- Post-event memories/feedback auto-queues for 10:00 AM IST next day (manual trigger unlocked past 00:00 IST midnight with safe late-attendance re-queue).
- Event update/cancellation reconciles future jobs.

## Worker

- Automatic idempotency keys are deterministic; do not include `Date.now()`.
- Atomically claim `QUEUED -> SENDING`, with batch limit, lease, stale recovery, attempts, and backoff.
- Revalidate registration, deletion, event, payment/status, consent, recipient, and template immediately before send.
- Delivery webhook updates cannot downgrade a more advanced status.
- Spam/throttle signals slow or stop the batch.
- Retry preserves the failed record and reason.

## Inbox and broadcast

- Sort inbox threads chronologically by `lastMessageAt: -1` (latest sent or received message first, backed by compound indexes on `whatsapp_conversations`) with unread/status filters separated from ordering.
- Cache/persist inbox media in Cloudflare R2 private storage by opaque media ID and support HTTP byte-range streaming (`Accept-Ranges` / `206`) plus Safari-compatible Opus voice decoding so photos and audio play across iOS, Android, tablet, and desktop.
- Normalize/hash/mask phones consistently and link conversations only with confident identity.
- Free text only inside Meta’s service window; otherwise approved template.
- Notes/assignment/status are internal and never sent.
- Broadcast requires audience preview, event scope, consent classification, exclusions, duplicate/invalid counts, template status, test/live mode, and explicit launch.
- Marketing campaigns are super-admin, queued, bounded, auditable, and progress-visible.
- Test mode sends only to configured allowlist and is visibly labeled.
- Every broadcast dispatch (whether initiated from EventOS UI or CLI scripts) MUST persist each message to the MongoDB `whatsapp_messages` collection with its Meta `messageId` (`providerMessageId`), masked recipient phone, customer name, template name, trigger, and deterministic idempotency key. This ensures live visibility in EventOS Super Admin WhatsApp Center and enables Meta webhook status tracking (Delivered, Read, Failed).

