# Antigravity Development Entry — Ek Duje Ke Liye

Welcome to the **Ek Duje Ke Liye** event operations platform. This file is the primary entrypoint for Antigravity AI agents. It outlines the architectural taxonomy, non-negotiable core invariants, mandatory pre-flight workflows, and quality verification gates.

---

## 1. Required Reading Order

Before proposing or making any code modifications, read these documents in sequence:

1. [`AGENTS.md`](file:///D:/WEBSITE%20DEVELOPMENT/ekdujekeliye/AGENTS.md) — Repository-wide non-negotiable instructions and invariant boundaries.
2. [`rules/README.md`](file:///D:/WEBSITE%20DEVELOPMENT/ekdujekeliye/rules/README.md) — Canonical rules index and domain-specific guidebooks.
3. [`rules/00-core-invariants.md`](file:///D:/WEBSITE%20DEVELOPMENT/ekdujekeliye/rules/00-core-invariants.md) — Fundamental engineering and security laws.
4. [`rules/02-target-architecture-and-naming.md`](file:///D:/WEBSITE%20DEVELOPMENT/ekdujekeliye/rules/02-target-architecture-and-naming.md) — Canonical directory layout, naming patterns, and size limits.
5. [`rules/17-zero-bloat-and-feature-preservation.md`](file:///D:/WEBSITE%20DEVELOPMENT/ekdujekeliye/rules/17-zero-bloat-and-feature-preservation.md) — Zero bloat, preserving deployed features, and surgical root-cause investigation.
6. [`rules/13-change-impact-map.md`](file:///D:/WEBSITE%20DEVELOPMENT/ekdujekeliye/rules/13-change-impact-map.md) — Upstream/downstream blast radius verification.
7. [`rules/16-code-restructure-manifest.md`](file:///D:/WEBSITE%20DEVELOPMENT/ekdujekeliye/rules/16-code-restructure-manifest.md) — Structural split and refactoring destinations.
8. [`docs/CODEBASE_ANALYSIS.md`](file:///D:/WEBSITE%20DEVELOPMENT/ekdujekeliye/docs/CODEBASE_ANALYSIS.md) — Current state, coupling analysis, and known technical debt.
9. Domain-specific rulebooks (`03` through `12`) matching your specific assignment.
10. For frontend tasks, read [`frontend/AGENTS.md`](file:///D:/WEBSITE%20DEVELOPMENT/ekdujekeliye/frontend/AGENTS.md) and reference the installed Next.js 16 documentation.

---

## 2. Non-Negotiable Invariants

All changes must satisfy these platform laws without exception:

| ID | Invariant | Enforcement & Boundary |
|---|---|---|
| **R-001** | **Event is the Root Boundary** | Every registration, payment, pass, scan, message, and communication schedule is scoped to an `eventId`. The `all` scope is read-only for reporting. |
| **R-002** | **Backend Owns Authority** | Frontend displays state; backend owns authentication, prices, capacity, slot eligibility, state transitions, and provider verification. |
| **R-003** | **Strict Idempotency** | Webhooks (Razorpay/Meta), payments, pass issuance, WhatsApp notifications, scans, and migrations must be safe to replay without duplicate side-effects. |
| **R-004** | **Fail-Closed Environment Separation** | Test and production databases (`DATABASE_ENV`), Razorpay keys, WhatsApp recipients, and storage paths (R2/Cloudinary/Drive) must remain isolated and fail closed. |
| **R-005** | **Safe Refactoring & Preserved Links** | Public inquiry links, pass tokens, and VIP URLs must never break. Deprecated routes must retain working legacy aliases until formal phase migration. |
| **R-006** | **Zero Hardcoded Business Data** | Never embed real phone numbers, attendee names, hardcoded pricing, mock program arrays, or secrets in production code. Verified by static audit. |
| **R-007** | **No Autonomous Commits/Pushes** | Never execute `git commit` or `git push` autonomously. All changes must remain uncommitted in the working tree for explicit user review. |
| **R-008** | **Zero Feature Recreation & Surgical Minimalism** | This is an already deployed, automated production system. Never rewrite, duplicate, or overwrite existing deployed features. Never add speculative fields, bloated types, or unneeded abstractions. Trace root cause first, inspect existing code and git history, and apply minimal surgical fixes at the authoritative layer. |

---

## 3. Project Mental Model & Domain Chain

The Ek Duje Ke Liye system operates on an interconnected 8-stage lifecycle chain:

```mermaid
flowchart LR
    A[Event Slot] --> B[Registration]
    B --> C[Payment]
    C --> D[Pass Issuance]
    D --> E[Communications]
    E --> F[Scanner Check-In]
    F --> G[Feedback]
    G --> H[Drive Archival]
```

1. **Event**: The parent root boundary configuring date, mode, capacity, pricing, and templates.
2. **Registration**: The central couple record (`Submission` model alias preserved for MongoDB compatibility).
3. **Payment**: Online Razorpay order or manual VIP bypass that captures revenue and triggers confirmation.
4. **Pass & Invitation**: High-resolution signed dynamic passes and localized WhatsApp JPEG invitation cards.
5. **Communications**: Automated cron scheduler sending 48h pass reminders, 24h cards, and follow-ups.
6. **Scanner**: Onsite QR verification with online sync, offline backup cache, and door-staff audit.
7. **Feedback**: Post-event couple rating forms and verified testimonial collection for public marketing.
8. **Archive**: Two-tier media lifecycle (active private Cloudflare R2 / Cloudinary -> permanent Google Drive archive).

---

## 4. Target Architecture & Directory Taxonomy

### Frontend (`frontend/src/`)
- **`app/`**: Thin Next.js 16 route entrypoints (layout and page containers only; zero inline business logic).
- **`features/<domain>/`**: Co-located domain modules containing:
  - `components/` — Domain-specific UI elements
  - `hooks/` — State and lifecycle React hooks
  - `services/` — Typed API integration clients
  - `types/` — Feature data models and view contracts
  - `<Domain>Page.tsx` — Main feature container
- **`components/ui/`**: Headless, accessible primitives (modals, buttons, badges, forms).
- **`components/layout/`**: Global shells (Admin sidebar, navigation headers, footer).

### Backend (`backend/src/`)
- **`app.js`**: Lightweight Express configuration (< 75 lines: CORS, logger, body parsing, static files, root router).
- **`server.js`**: Server bootstrap, MongoDB connection lifecycle, and graceful process shutdown.
- **`routes/`**: Centralized routing architecture:
  - `index.js` — Canonical root router mounting domain modules, system, and legacy routers.
  - `legacy.routes.js` — 100% backward-compatible aliases for external callers, webhooks, and mobile links.
- **`modules/<domain>/`**: Modular, decoupled domain layers:
  - `<domain>.routes.js` — HTTP verbs, URL routes, and auth middleware.
  - `<domain>.controller.js` — Request validation, service invocation, and HTTP response mapping.
  - `<domain>.service.js` — Core business logic, queries, and state management.
  - `<domain>.policy.js` — Pure eligibility, permission, and validation decision rules.
  - `<domain>.validation.js` — Boundary payload validation.
- **`models/`**: MongoDB Mongoose models and schema definitions.
- **`integrations/`**: Third-party provider gateways (Razorpay, Cloudflare R2, Cloudinary, Meta WhatsApp, Google Drive).
- **`jobs/` & `workers/`**: Background cron runners and worker processing tasks.

---

## 5. Mandatory Pre-Flight Protocol

Never code directly from a prompt. Before implementing any functional change or bug fix, evaluate and document:

1. **Existing Code & History Audit**: Inspect existing code, schemas, and `git log` / past commits first. Understand how the system was originally designed and deployed. Never assume functionality is missing or rebuild existing features.
2. **Current vs. Desired Behavior**: What is the observed defect or requested change, and why?
3. **Root-Cause Isolation & Zero Bloat**: Isolate the exact root cause to the authoritative line or query. Forbid adding speculative fields, redundant flags, or patching around symptoms. Never alter frontend contracts or UI components when the issue originates in a backend query or controller (and vice versa).
4. **Scope**: Is this change global, or strictly scoped to an individual event?
5. **Frontend Blast Radius**: Which routes, components, hooks, and types are touched? (Must be zero if backend-only defect!)
6. **Backend Blast Radius**: Which routes, controllers, services, models, and workers are touched? (Keep minimal and surgical!)
7. **State & Persistence**: Does this alter database schema, indexes, payment states, or WhatsApp templates?
8. **Compatibility & Rollback**: Are older URLs or clients affected? How can changes be safely reversed?
9. **Verification Plan**: Which tests and audits will prove zero regressions?

---

## 6. Verification & Quality Gates

Run these verification commands before presenting completed work:

| Area | Command | Purpose |
|---|---|---|
| **Backend Syntax** | `npm run test:syntax` *(in backend/)* | Validates JavaScript syntax across all 380+ backend files. |
| **Static Data Audit** | `node scripts/audit-static-business-data.js` | Enforces Invariant R-006 across all frontend and backend source files. |
| **Backend Tests** | `node tests/test_event_lifecycle_edge_cases.js` | Validates event timing, late-registration catchups, and edge cases. |
| **WhatsApp Tests** | `node tests/test_communication_dashboard.js` | Validates communication timeline, filters, and audience preview. |
| **Worker Auth Tests** | `node tests/test_worker_auth_and_concurrency.js` | Validates cron secret headers and atomic claim locking. |
| **Feedback Tests** | `node tests/test_feedback_admin_dashboard.js` | Validates feedback collection, testimonials, and exports. |
| **Frontend Types** | `npx tsc --noEmit` *(in frontend/)* | Verifies strict TypeScript type-safety across all components. |
| **Frontend Lint** | `npm run lint` *(in frontend/)* | Enforces ESLint 9 rules across all frontend files. |
| **Frontend Build** | `npm run build` *(in frontend/)* | Turbopack production build verifying all 20 Next.js routes. |

---

## 7. Response Contract

At the completion of each task, provide a concise summary covering:

1. **Outcome & Visible Behavior**: Exact user-facing changes and functional improvements delivered.
2. **Files Created / Modified**: Direct clickable links to all touched source files.
3. **Verification Results**: Exact pass/fail evidence from the required quality gate commands.
4. **Working Tree State**: Confirmation that changes remain uncommitted for the user's review.
