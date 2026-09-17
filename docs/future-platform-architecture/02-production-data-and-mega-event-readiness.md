# Production Data and Mega-Event Readiness

## Read-only production evidence

The audit used a bounded projection and aggregate counts. It returned no names, phones, emails, tokens, or media.

### Primary production database

- 12 event records were found.
- Bhavnagar event:
  - ID: `prog-2026-09-19`
  - Date: 19 September 2026
  - Status: upcoming
  - Capacity: 420 couples
  - Stored `bookingsCount`: 143
  - Registration records: 269
  - Approved/captured: 229
  - Records with primary phone: 269
  - Records with spouse-specific phone/email or account link: 0
- Older audited events consistently contain one primary phone and no spouse-specific emails.
- Multiple completed events retain `isPaymentEnabled` or `isRegistrationOpen` values that conflict with their completed status. Effective policy must override stale flags.
- Several stored counters differ materially from active, approved, or captured registration counts.

### October database

- One event exists.
- Stored date: 25 October 2026, not 2025.
- Stored capacity: 3,350 couples, not 3,500.
- Five zone capacities total 3,350.
- Registration records: 0.
- The event is currently marked registration-open and payment-enabled.

## Required owner decision

Before code or data migration, confirm one canonical mega-event definition:

```text
event date
venue
total couple capacity
zone names
zone capacities
zone prices
registration opening instant
payment opening instant
refund/transfer policy
whether Guinness wording is approved for public use
```

No engineer should infer 2025 versus 2026 or 3,350 versus 3,500.

## Storage decision

Recommended target: keep all events in the primary production database and use `eventId` as the boundary. A dedicated database per event should be rejected unless there is a demonstrated compliance, residency, or independently scalable workload requirement.

Reasons:

- client history must span old and new events;
- staff/admin permissions span assigned events;
- WhatsApp conversations match contacts across events;
- payment webhooks arrive without a safe database-router guarantee;
- pass, scan, feedback, archive, finance, and audit collections need consistent joins;
- two databases multiply migrations, backups, indexes, reconciliation, and reporting risk.

If the October database has already been publicly exposed, migrate it through a reviewed dry-run script into the primary collections before accepting registrations. Preserve IDs and add an `originDatabase` audit field if required. Do not dual-write indefinitely.

## Counter policy

`bookingsCount` and zone `bookedCouples` are cached projections, not truth. Truth is an atomic count of active registrations in configured capacity-consuming states. Implement:

- centralized `capacity.policy.js`;
- atomic reservation or unique capacity allocation mechanism;
- reconciliation job comparing cached counters to registrations;
- admin display of truth count, cached count, and discrepancy status;
- repair command with dry-run, explicit event, backup, and audit log;
- no decrement below zero;
- captured payment must never be rejected merely because a stale counter became full after payment authorization.

## Contact migration cohorts

| Cohort | Existing data | New behavior |
|---|---|---|
| Historical registration | one phone, no email | preserve phone as legacy primary contact; allow verified spouse claims later |
| Bhavnagar/upcoming current flow | one phone | continue compatible intake until new form is deployed; never fabricate second contact |
| Mega event new flow | husband/wife phone and email | validate each independently; allow one missing secondary email only if business explicitly permits |
| VIP/manual | often one phone | admin must identify contact owner and verification status |

No historical record is automatically assigned to a spouse based only on name similarity.

## Mega-event deployment blockers

- canonical date/capacity unresolved;
- selected zone price not authoritative in checkout;
- webhook cannot finalize October-database registrations;
- October Razorpay credentials are absent locally;
- separate database routing is hardcoded;
- pass and WhatsApp persistence cross database boundaries;
- registration form still accepts only one phone and no email;
- capacity counters are not reconciled;
- no load test for 3,500 simultaneous/near-simultaneous couples;
- destructive isolation script is not a valid automated test;
- no tested migration/rollback plan.

The production event may remain hidden or registration-closed until every blocker is closed.
