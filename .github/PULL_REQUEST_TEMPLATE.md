## Summary

Brief summary of the changes proposed in this Pull Request.

## Problem Description

What problem, issue, or feature requirement does this PR address?

## Proposed Changes

- [ ] Detailed change item 1
- [ ] Detailed change item 2

## Affected Subsystems

- [ ] `backend` (Express API, controllers, models, domain services, workers)
- [ ] `frontend` (Next.js 16, registration flow, pass display, admin UI)
- [ ] `whatsapp` (lifecycle messages, broadcast campaigns, template registry)
- [ ] `scanner` (QR scanning, gate admission, offline verification)
- [ ] `payments` (Razorpay order creation, payment verification, webhook handling)
- [ ] `media` (Cloudflare R2, image processing, archival)

---

## Invariant & Security Checklist

> [!IMPORTANT]
> All pull requests must verify and check off the non-negotiable core invariants defined in [`rules/00-core-invariants.md`](rules/00-core-invariants.md).

- [ ] **Event Boundary**: `Event` remains root boundary; no hardcoded event-specific logic added.
- [ ] **Backend Authority**: Authorization, pricing, capacity, and state transitions are owned exclusively by backend.
- [ ] **Idempotency**: All new/modified payments, passes, webhooks, or scans are 100% idempotent.
- [ ] **Zero Secrets**: Verified no API keys, tokens, `.env` values, or live recipient numbers are committed.
- [ ] **Backward Compatibility**: Public pass, invitation, and payment URLs remain preserved.
- [ ] **No Autonomous Push/Commit**: All modifications have been explicitly reviewed and authorized.

## Validation Results

- [ ] Backend tests passing (`npm test` / focused suites)
- [ ] Frontend lint and build clean (`npm run lint`, `npm run build`)
- [ ] Tested across responsive screen viewports (mobile and desktop)
