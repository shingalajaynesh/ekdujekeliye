## Summary

Brief summary of the changes proposed in this Pull Request.

## Problem Description

What problem, issue, or feature requirement does this PR address?

## Proposed Changes

- [ ] Item 1
- [ ] Item 2

## Affected Subsystems

- [ ] `backend` (API, controllers, models, services)
- [ ] `frontend` (Next.js, UI, registration flows)
- [ ] `whatsapp` (templates, worker, broadcast)
- [ ] `scanner` (QR scanning, offline verification)
- [ ] `payments` (Razorpay order, webhooks)
- [ ] `media` (Cloudflare R2, uploads)

## Invariant & Security Checklist

- [ ] **Event Boundary**: `Event` remains root boundary; no hardcoded event-specific logic added.
- [ ] **Backend Authority**: Authorization, pricing, capacity, and state transitions are owned exclusively by backend.
- [ ] **Idempotency**: All new/modified payments, passes, webhooks, or scans are 100% idempotent.
- [ ] **Zero Secrets**: Verified no API keys, tokens, `.env` values, or live recipient numbers are committed.
- [ ] **Backward Compatibility**: Public pass, invitation, and payment URLs remain preserved.

## Validation Results

- [ ] Local tests executed and passing.
- [ ] Tested in appropriate environment (development / staging).
