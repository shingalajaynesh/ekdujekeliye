# Contributing to Ek Duje Ke Liye

Thank you for contributing to Ek Duje Ke Liye! To maintain operational stability, financial correctness, and event security, all contributors and coding agents must follow these guidelines.

## Non-Negotiable Core Invariants

Before writing or modifying any code, review `rules/README.md` and all domain-specific rules:

1. **Event Root Boundary**: `Event` is the root business boundary. Program IDs (`prog-*`), registration numbers (`EK06-*`), and attendee data must strictly adhere to event scope. `all` is for UI and cross-event reporting only.
2. **Backend Owns Authority**: Backend strictly owns authorization, ticket pricing, seating capacity, state transitions, user consent, and provider verification. Never trust client-provided amounts.
3. **Idempotency Everywhere**: Payments, webhooks, digital passes, WhatsApp messages, attendee QR scans, media archives, and database migrations must be 100% idempotent.
4. **Environment Separation**: Production and test databases (`ekdujekeliye` vs `ekdujekeliye_test`), Razorpay payment keys, WhatsApp phone IDs, and storage paths remain strictly separated and fail closed.
5. **Zero Hardcoded Data**: Do not add hardcoded event-specific business data, live phone numbers, production secrets, or new legacy aliases.
6. **Preserve Public Links**: Public inquiry, digital pass, and personalized invitation links (`/pass/[inquiryId]`, `/invitation/[inquiryId]`) must remain backwards-compatible.
7. **Preserve Unrelated Changes**: Never overwrite or delete unrelated working-tree modifications.

## Development Workflow

### Branch Naming

Use clear, standardized branch names:

- `feat/<short-description>`
- `fix/<short-description>`
- `chore/<short-description>`
- `docs/<short-description>`
- `refactor/<short-description>`

### Conventional Commits

Commit messages must follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

```text
type(scope): concise description
```

Examples:
- `feat(whatsapp): implement broadcast overview and campaign analytics`
- `fix(scanner): enforce event date validation on offline sync`
- `docs(repo): add security policy and contribution guidelines`

### Testing & Validation

Run the relevant test suites before opening a pull request:

```bash
# Backend Test Suite
cd backend
npm test

# Focused Tests
npm run test:razorpay
npm run test:webhook
npm run test:order

# Frontend Validation
cd ../frontend
npm run lint
npm run build
```

## Pull Request Guidelines

1. **Describe Changes**: Clearly describe what problem the PR solves and link relevant issues.
2. **Document Invariants**: Confirm that payments, passes, and scans remain idempotent.
3. **Audit Secrets**: Verify no `.env` files, API tokens, or live recipient numbers are committed.
