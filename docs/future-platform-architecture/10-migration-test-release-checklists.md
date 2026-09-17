# Migration, Test, and Release Checklists

## Schema migration checklist

- [ ] Old-record read behavior documented.
- [ ] New-write defaults documented.
- [ ] Contact adapter supports legacy `phoneNumber` and new contacts.
- [ ] Dry-run cohort query is bounded and prints no PII.
- [ ] Ambiguous claims counted separately.
- [ ] Explicit index build commands reviewed.
- [ ] Before/after counts and safe samples recorded.
- [ ] Backup/restore tested.
- [ ] Rollback or forward-fix documented.
- [ ] No public identity or link changes.
- [ ] No collection rename.

## Authentication tests

- Google wrong audience, issuer, signature, expiry, revoked/disabled user.
- Email-link replay, wrong device/browser behavior, expired link, changed address.
- WhatsApp OTP expiry, replay, parallel verify race, wrong code, attempt cap, resend cap.
- Enumeration-resistant response and timing.
- Custom token can only be minted after verified challenge.
- Session cookie flags, recent auth-time, expiry, rotation, revoke, logout-all.
- CSRF missing/mismatch and Origin mismatch.
- Account-link collision and unlink-last-recovery denial.
- Development credentials cannot authenticate production.

## Authorization matrix tests

For every protected route test unauthenticated, client, staff-other-event, staff-assigned-event, admin-other-event, admin-assigned-event, super-admin without permission, and authorized super-admin.

Specific denials:

- client A reads client B history;
- spouse without active membership reads couple account;
- staff exports contacts/finance;
- staff scans wrong event/zone/gate;
- admin modifies unassigned event;
- admin launches marketing without permission;
- non-step-up actor purges registration/resets scanner/changes role;
- UI-hidden route called directly.

## Couple/history tests

- old one-phone record claim;
- two spouse phones and two emails;
- both spouses log in through different providers and see same history;
- one address already belongs to another user;
- shared family phone creates review instead of auto-merge;
- transferred registration preserves ownership/history;
- refund and attendance totals remain authoritative;
- membership revoke does not corrupt registration.

## Payment/mega-event tests

- each zone charges exact server-configured price;
- tampered client zone price ignored;
- atomic capacity at last seat under concurrency;
- captured payment finalizes through webhook retry exactly once;
- ledger, registration, pass, message, and counter converge;
- wrong Razorpay key/mode fails closed;
- no cross-event/database reads or writes;
- reconciliation repairs partial failure;
- 3,500-couple load model with burst checkout and webhook traffic;
- zone housefull and global housefull behavior.

## Scanner tests

- signed/invalid/revoked/wrong-event/refunded pass;
- duplicate online and duplicate offline;
- two devices sync same pass;
- stale/revoked offline package;
- device lost/revoked;
- assignment expires during shift;
- batch retry idempotency;
- reset privilege/confirmation/audit;
- 320/360/390 mobile, landscape, camera denied, offline.

## WhatsApp tests

- auth/utility/marketing classification;
- template missing/pending/rejected;
- husband/wife recipient policy and independent consent;
- idempotency per contact;
- opt-out cancels marketing;
- provider status cannot downgrade;
- rate/throttle/backoff;
- test allowlist never sends to production customer;
- staff invitation accept/expire/revoke;
- OTP never appears in logs.

## Responsive/accessibility tests

- all viewports in design contract;
- keyboard, screen reader, visible focus, reduced motion;
- English/Gujarati long content;
- touch size and iOS zoom;
- loading/empty/error/offline/stale/conflict/success;
- table/card overflow;
- auth OTP paste/resend/errors;
- scanner sound/haptic alternatives;
- visual regression confirms existing brand palette and no AI styling.

## Release gate

- [ ] Production audit counters reconciled.
- [ ] Canonical mega date/capacity signed off.
- [ ] Test and production Firebase projects separate.
- [ ] Meta authentication template approved.
- [ ] Indexes built and verified.
- [ ] Legacy admin auth behind monitored feature flag.
- [ ] Rollout cohort and rollback tested.
- [ ] Security review and authorization coverage complete.
- [ ] Backend focused suites pass.
- [ ] Frontend lint, types, and build pass.
- [ ] 512 MB runtime/load evidence recorded.
- [ ] No secrets/PII/static business data in diff.
- [ ] Runbooks and on-call alerts ready.
- [ ] Existing public links verified.

## Cutover sequence

1. Deploy dormant schemas and read adapters.
2. Build indexes explicitly.
3. Deploy Firebase session/auth endpoints behind flags.
4. Bootstrap named super-admin and verify audit.
5. Invite internal staff/admin pilot.
6. Migrate privileged routes permission by permission.
7. Enable client login for a small historical cohort.
8. Enable new two-member registrations.
9. Reconcile and claim history.
10. Remove shared browser password storage.
11. Disable query-token and shared-password auth.
12. Enable mega-event intake only after payment/load/scanner gates.
