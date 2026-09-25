# 01 — Workflow and Definition of Done

## Before code

Write a compact impact note containing:

- current behavior and requested behavior;
- codebase & git history audit: inspect existing code, schemas, and recent commits (`git log`) to verify how the deployed system already implements the flow; never rebuild or rewrite what is already built;
- root-cause isolation: identify the single exact failure line; verify the fix will not add speculative fields, redundant flags, or cross-layer bloat;
- public/admin/super-admin/worker access class;
- specific-event or global read scope;
- frontend route, feature, component, service, type, and storage impact (must be zero if defect originates in backend!);
- backend route, controller, service, model, integration, worker, and job impact;
- state transition, money, consent, PII, media, schedule, migration, and compatibility impact;
- target tests and rollback/forward-fix.

Use `rg` to locate all readers/writers. Read the whole target file and the smallest complete caller/callee chain before editing. Check `git status` and preserve unrelated work.

## During code

- Make one cohesive change at a time.
- Apply minimal surgical fixes at the single authoritative layer. Never modify frontend UI/contracts to mask backend query/index bugs (or vice-versa).
- Do not recreate, duplicate, or overwrite existing deployed features.
- Keep HTTP translation out of business services and business policy out of UI.
- Add compatibility only for a verified deployed consumer.
- Prefer extraction over adding responsibility to files above 500 lines.
- Add comments for invariants/provider constraints/legacy compatibility, not obvious syntax.
- Add/update tests in the same phase as behavior.

## Completion gate

A task is complete only when:

- behavior and failure states meet acceptance criteria;
- zero bloat verified: diff contains no speculative fields, redundant flags, or unnecessary edits;
- existing deployed features are preserved without regression;
- event and role scope are correct;
- backend validation/auth/consent are authoritative;
- idempotency and concurrency are handled;
- model, index, API, frontend type, UI, and documentation agree;
- old stored records and public links still work or have a tested migration;
- loading, empty, error, mobile, keyboard, touch, and long-text UI states are checked;
- focused tests and required lint/build pass;
- configuration, index, migration, worker, and deployment steps are stated;
- diff contains no secrets, customer exports, unrelated edits, or accidental mass formatting;
- changes remain in the working tree and are never committed or pushed without explicit user direction.

## Final report format

Report outcome first, then files changed, verification results, migrations/config/deployment actions, compatibility behavior, and remaining risks.

