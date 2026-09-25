# 17 — Zero Bloat and Deployed Feature Preservation

## Core Doctrine

Ek Duje Ke Liye is an already deployed, automated, and operational event management platform. Features for registrations, automated WhatsApp schedules, Razorpay transactions, QR passes, and check-in scanners are already built, tested, and running in production.

When diagnosing an issue or implementing a request:
1. **Never assume functionality is missing or rebuild from scratch.**
2. **Never overwrite or duplicate existing deployed features.**
3. **Never add speculative fields, redundant flags, or multi-layer bloat.**
4. **Isolate the exact root cause and apply a minimal, surgical fix at the single authoritative layer.**

---

## The 5-Step Root-Cause Protocol

Every agent and developer must execute this protocol before writing or modifying any code:

```mermaid
flowchart TD
    A[User Reports Bug / Requests Change] --> B[1. Inspect Existing Code & Git History]
    B --> C[2. Trace Data Flow End-to-End]
    C --> D[3. Isolate Exact Single Failure Point]
    D --> E[4. Apply Surgical Fix at Authoritative Layer Only]
    E --> F[5. Verify Zero Regressions & Zero Bloat]
```

### 1. Codebase & Git History Audit
- Inspect the target controllers, services, models, and UI components using `rg` and `view_file`.
- Check `git log -n 10` and read recent commits to understand how the system was designed and how it is currently operating.
- Never declare a feature "missing" before checking whether an automated background job, scheduler, or controller already implements it.

### 2. Trace the Complete Data Flow
- Trace the lifecycle chain: `Database Model -> Service / Job Worker -> Controller / API Endpoint -> Frontend Client / Service -> UI Component`.
- Identify what each layer produces and what each layer expects.

### 3. Isolate the Exact Root Cause
- Find the single line, condition, index, or query causing the unexpected behavior.
- Distinguish the **root cause** from **downstream symptoms**. For example, if a UI badge displays `WAITING` because the backend controller returned `status: 'QUEUED'` instead of `DELIVERED`, the root cause is the backend controller's status selection—NOT the frontend UI badge.

### 4. Apply a Surgical Fix at the Single Authoritative Layer
- Fix the defect directly at the layer where the defect originates.
- Keep the blast radius as small as possible. If a bug is in `backend/.../controller.js`, **zero frontend files should be touched**.
- Do NOT alter API response shapes or inject speculative properties (such as `has24hQueued` or `cooldownRemainingMinutes`) unless explicitly instructed with an architectural migration plan.

### 5. Verify Zero Bloat
- Inspect `git diff` to ensure no unsolicited edits, no speculative code, and no formatting artifacts were introduced.
- Run existing test suites (`node tests/test_communication_dashboard.js`, `npm run test:syntax`, `npx tsc --noEmit`).

---

## Forbidden Anti-Patterns

### 1. Layer Leakage (Masking Backend Bugs in the Frontend)
**Violation:** Modifying frontend interfaces, hooks, or component JSX to compensate for an incorrect backend calculation or query.
**Rule:** Backend owns authority. Fix the calculation or query in the backend. Keep the frontend clean and untouched.

### 2. Speculative Bloat (Unrequested Fields & Flags)
**Violation:** Inventing new fields, parameters, or helper flags in API contracts that were never requested by the user and are not part of the domain model.
**Rule:** The API response contract must remain stable and concise. Only provide what the consumer contract specifies.

### 3. Reinventing the Wheel (Duplicating Existing Systems)
**Violation:** Writing a new ad-hoc script, function, or controller endpoint to do something that an existing background job (e.g. `paymentReminders.job.js`, `communicationScheduler.service.js`) already does.
**Rule:** Leverage and maintain the existing deployed systems. Align with established architecture.

### 4. Broad Unsolicited Rewrites
**Violation:** Refactoring entire components, re-ordering imports, or changing existing variable names while addressing a localized bug.
**Rule:** Keep changes scoped strictly to the bug fix. Preserving git history and code stability takes precedence.

---

## Pre-Completion Checklist

Before reporting completion to the user, verify:
- [ ] Did I inspect the existing codebase and git history first?
- [ ] Is the fix surgical and located strictly at the authoritative layer?
- [ ] Did I avoid adding any speculative fields, redundant types, or unnecessary files?
- [ ] Are all existing deployed features preserved without regression?
- [ ] Did I run the domain tests and confirm 100% pass?
- [ ] Is the working tree kept uncommitted for user review?
