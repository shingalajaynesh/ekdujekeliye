# Delivery Roadmap and Phase Gates

## Phase 0: Correctness containment

Deliverables:

- route/permission inventory;
- protect exposed admin event reads;
- block mega-event deployment;
- correct non-mutating production audits;
- reconcile event counters;
- replace destructive mega test with isolated test database fixtures.

Exit: no known public admin-data route, no production-capable destructive test, canonical mega requirements signed off.

## Phase 1: Identity and session foundation

Deliverables:

- Firebase test project integration;
- User, Identity, Session/Audit adapters, CoupleAccount, Membership, RoleAssignment, Invitation, OTP Challenge models;
- Google and email-link login;
- Firebase session cookie and CSRF;
- `/api/auth/me`, logout, logout-all, sessions;
- named super-admin bootstrap command.

Exit: auth/security test suite passes; no production users yet.

## Phase 2: RBAC and privileged portals

Deliverables:

- permission policy middleware and event resolver;
- `/1908/login`, staff/admin/super-admin routes;
- invitation/acceptance and assignment management;
- step-up for sensitive actions;
- compatibility redirect from old admin routes.

Exit: every privileged API has permission/event-scope tests.

## Phase 3: Staff and scanner

Deliverables:

- device registration/revocation;
- event/gate/zone staff assignment;
- offline package binding/freshness;
- scanner mobile UX and operational dashboard;
- staff invitation via WhatsApp/email.

Exit: field rehearsal with offline and multi-device conflicts.

## Phase 4: Couple contacts and client dashboard

Deliverables:

- contact adapter and two-member registration form;
- two phones/two emails with independent verification/consent;
- account dashboard/history/security;
- historical claim and review queue;
- support read model.

Exit: old single-phone registrations work unchanged and cross-account isolation passes.

## Phase 5: WhatsApp OTP and recipient policy

Deliverables:

- approved authentication template;
- OTP request/verify/rate limit;
- Firebase custom-token bridge;
- husband/wife recipient policy;
- consent and idempotency migration.

Exit: Meta test/allowlist evidence, abuse tests, no OTP in logs.

## Phase 6: Mega-event payment and scale

Deliverables:

- single-database event-scoped storage or completed reviewed migration;
- authoritative zone price/capacity;
- webhook/ledger/pass/message/scanner parity;
- concurrency, load, reconciliation, and failover tests;
- gate operations runbook.

Exit: signed production readiness and rollback rehearsal.

## Phase 7: Engagement, call tasks, and optimization

Deliverables:

- privacy-approved activity events/aggregates;
- call-task workflow and staff outcomes;
- client intelligence summaries;
- performance/index tuning based on measured production traffic.

Exit: retention job, privacy review, dashboards verified.

## Phase 8: Legacy removal

Deliverables:

- shared admin passwords revoked;
- query token authentication removed;
- browser credentials removed;
- legacy route telemetry reviewed and aliases retired only when safe;
- final penetration/authorization review.

Exit: no production request depends on the old authentication contract.

## Phase discipline

Each phase requires baseline tests, one cohesive change set, migration notes, feature flag, rollback/forward-fix, deployment checklist, evidence, and user review. Do not combine the full architecture with the current mega-event working-tree changes.
