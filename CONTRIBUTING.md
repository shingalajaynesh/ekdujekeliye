<div align="center">
  <a href="https://www.ekdujekeliye.in" target="_blank" rel="noopener noreferrer">
    <img src="frontend/public/logo.png" alt="Ek Duje Ke Liye" width="160" />
  </a>

  # Ek Duje Ke Liye

  **A complete multi-event operations platform for couples seminars**

  Public registrations · Razorpay payments · Personalized invitations · QR passes  
  Gate scanning · WhatsApp automation · VIP operations · Media archive

  <br />

  <!-- Core Technology Stack -->
  <p align="center">
    <img src="https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js" />
    <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
    <img src="https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js" />
    <img src="https://img.shields.io/badge/MongoDB-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
    <img src="https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  </p>

  <!-- Repository Governance & Health -->
  <p align="center">
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge" alt="MIT License" /></a>
    <a href="SECURITY.md"><img src="https://img.shields.io/badge/Security-Policy-brightgreen.svg?style=for-the-badge&logo=shield" alt="Security Policy" /></a>
    <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-Welcome-orange.svg?style=for-the-badge" alt="Contributing" /></a>
    <a href="CODE_OF_CONDUCT.md"><img src="https://img.shields.io/badge/Contributor_Covenant-2.1-purple.svg?style=for-the-badge" alt="Code of Conduct" /></a>
  </p>
</div>

---

# Contributing Guidelines


## Welcome

Thank you for contributing to **Ek Duje Ke Liye**!

Because this platform coordinates live seminars, online payments, digital entry passes, attendee notifications, and attendee media, all code changes must maintain absolute operational correctness and data security.

> [!IMPORTANT]
> Before modifying or writing code, read [`rules/README.md`](rules/README.md), [`AGENTS.md`](AGENTS.md), and [`docs/CODEBASE_ANALYSIS.md`](docs/CODEBASE_ANALYSIS.md). These define the authoritative development rules and invariants.

---

## Non-Negotiable Core Invariants

All pull requests and agentic code edits must uphold these invariants without exception:

| # | Invariant | Enforcement Rule |
|---|---|---|
| **1** | **Event Root Boundary** | `Event` is the root business boundary. Program IDs, registration numbers (`EK06-*`), and records are event-scoped. `all` is for reporting views only, never a stored ID. |
| **2** | **Backend Authority** | The backend owns pricing, seating capacity, state transitions, consent, and role authorization. Client values are never trusted. |
| **3** | **Idempotent Operations** | Payments, webhooks, digital passes, WhatsApp messages, attendee QR scans, media archives, and migrations must be 100% idempotent. |
| **4** | **Environment Separation** | Production and test databases, Razorpay payment keys, WhatsApp phone IDs, and storage paths remain strictly separated and fail closed. |
| **5** | **Zero Hardcoded Data** | Do not hardcode event dates, venues, ticket prices, live phone numbers, production secrets, or customer data into source code. |
| **6** | **Link Compatibility** | Public inquiry, digital pass, and personalized invitation links (`/pass/[inquiryId]`, `/invitation/[inquiryId]`) must remain backwards-compatible. |
| **7** | **Preserve Unrelated Changes** | Never overwrite or delete unrelated working-tree modifications. |
| **8** | **No Autonomous Commit or Push** | Agents and automation must never execute `git commit` or `git push` autonomously. All modifications remain in the working tree for explicit review and instruction. |

---

## Development Workflow

### 1. Branch Naming

Branch names should be descriptive and prefixed with the category of change:

| Prefix | Use Case | Example |
|---|---|---|
| `feat/` | New functionality or feature | `feat/whatsapp-broadcast-filters` |
| `fix/` | Bug fixes or issue resolutions | `fix/offline-scanner-signature` |
| `docs/` | Documentation or governance | `docs/update-retention-policy` |
| `refactor/` | Code structure without behavior change | `refactor/extract-payment-service` |
| `chore/` | Tooling, dependencies, or maintenance | `chore/update-dependencies` |

### 2. Commit Message Standards

Commit messages must follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

```text
<type>(<scope>): <concise description>
```

- **Types**: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`
- **Scopes**: `backend`, `frontend`, `whatsapp`, `scanner`, `payments`, `media`, `governance`, `rules`
- **Examples**:
  - `feat(whatsapp): implement broadcast overview and campaign analytics`
  - `fix(scanner): enforce event date validation on offline sync`
  - `docs(governance): add security policy and contribution guidelines`

---

## Validation & Testing Gates

Run the relevant quality gates before submitting changes:

```bash
# Backend test suite
cd backend
npm test

# Focused domain suites
npm run test:razorpay
npm run test:webhook
npm run test:order

# Frontend lint & production build
cd ../frontend
npm run lint
npm run build
```

---

## Pull Request Checklist

When submitting a pull request, ensure every item is checked:

- [ ] **Event Boundary**: `Event` remains the root boundary; no hardcoded event-specific logic added.
- [ ] **Backend Authority**: Authorization, pricing, capacity, and state transitions are owned exclusively by the backend.
- [ ] **Idempotency**: All new/modified payments, passes, webhooks, or scans are 100% idempotent.
- [ ] **Zero Secrets**: Verified no API keys, tokens, `.env` values, or live recipient numbers are committed.
- [ ] **Backward Compatibility**: Public pass, invitation, and payment URLs remain preserved.
- [ ] **Responsive & Accessible**: Tested on desktop, mobile, loading, empty, and error states.
- [ ] **Targeted Tests Pass**: Validated focused unit/integration tests and frontend build.
- [ ] **No Autonomous Push/Commit**: Changes reviewed in working tree and explicitly approved.

---

<div align="center">
  <strong>Ek Duje Ke Liye EventOS</strong><br />
  Maintained by <a href="mailto:shingala.jaynesh@gmail.com">Jaynesh Shingala</a> · <a href="https://www.ekdujekeliye.in">www.ekdujekeliye.in</a>
</div>
