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

## Overview

Ek Duje Ke Liye is the operational system behind a multi-city couples-seminar program. It connects the complete customer and event journey—from discovering an event and registering as a couple to payment, invitation delivery, entry scanning, post-event feedback, and long-term media archival.

The platform contains a public website, event-admin workspace, super-admin command center, background communication workers, payment and webhook processing, an offline-capable gate scanner, and storage/backup infrastructure.

> [!IMPORTANT]
> This repository handles live registrations, payments, customer communication, QR passes, and private couple media. Read the project rules before changing application code.

## Table of contents

- [Product capabilities](#product-capabilities)
- [Surat 2026 Guinness World Record & 5-Tier Architecture](#surat-2026-guinness-world-record--5-tier-architecture)
- [Meta WhatsApp Broadcast & Communication Center](#meta-whatsapp-broadcast--communication-center)
- [System architecture](#system-architecture)
- [Core domain model](#core-domain-model)
- [Payment & Pass Issuance Architecture](#payment--pass-issuance-architecture)
- [Technology stack](#technology-stack)
- [Repository structure](#repository-structure)
- [Quick start](#quick-start)
- [Environment configuration](#environment-configuration)
- [Development commands](#development-commands)
- [Testing and quality](#testing-and-quality)
- [Development rules](#development-rules)
- [Security and operational safety](#security-and-operational-safety)
- [Documentation](#documentation)
- [Contribution workflow](#contribution-workflow)
- [License](#license)

## Product capabilities

| Area | Capabilities |
|---|---|
| Public experience | Event discovery, event details, internal/external registration, legal pages, contact information, galleries, and testimonials |
| Event operations | Event slots, Date TBA support, capacity, pricing, registration/payment modes, venue, templates, and lifecycle controls |
| Registrations | Normal and early registration, duplicate prevention, photo upload, status lookup, approval/rejection, transfer, trash, and restoration |
| Payments | Razorpay order creation, checkout verification, signed webhooks, payment ledger, reminders, finance, and refund-aware state |
| Passes and invitations | Personalized invitation rendering, signed QR passes, photo positioning, public pass access, and reissue support |
| Gate scanner | Online scanning, encrypted offline roster, signature verification, manual attendance, synchronization, and conflict handling |
| VIP operations | Controlled VIP links, quotas, sponsor/category attribution, VIP registration, passes, attendance, and export |
| WhatsApp Center | Automated lifecycle messages, event dashboards, per-couple timeline, retries, templates, and post-event operations |
| Support inbox | Two-way conversations, service-window replies, approved templates, assignment, unread state, and internal notes |
| Broadcasts | Audience preview, consent filtering, test mode, queued campaigns, delivery status, and campaign logs |
| Media and storage | Private R2 uploads, WebP variants, signed access, legacy Cloudinary fallback, and Google Drive archive |
| Administration | Dashboards, feedback, testimonials, settings, notifications, exports, backups, resource telemetry, and integration health |

---

## Surat 2026 Guinness World Record & 5-Tier Architecture

The platform powers the **Surat 2026 World Record Couple Seminar** (25 October 2026 at Pandit Dindayal Upadhyay Indoor Stadium, Surat) with a dedicated 3,350 couples capacity (6,700 attendees).

### Canonical Seating Tiers & Deliverables

| Tier | Price | Badge | Subtitle | Deliverables & Inclusions |
|---|---|---|---|---|
| **Forever Love** | ₹4,999 | VVIP Front Row | *The Ultimate Ek Duje Ke Liye Experience* | **13 Items**: VVIP Front Row Seating, Personal Interaction with Manish Vaghasiya, Exclusive Couple Photo with MV, Ek Duje Ke Liye Book, Personalized Couple Photo Frame, **Love Candle**, Premium Couple Gift, Personalized Couple Planner, Hanuman Chalisa, Premium Pen, Premium Couple Bag, Promise Card, Thank You Card |
| **Beloved** | ₹3,499 | Prime Executive | *A Premium Couple Experience* | **12 Items**: Prime Front View Seating, Stage Interaction with Manish Vaghasiya, Ek Duje Ke Liye Book, Couple Photo Frame, **Love Candle**, Special Couple Gift, Relationship Workbook, Hanuman Chalisa, Pen, Couple Bag, Promise Card, Thank You Card |
| **Pure Love** | ₹2,999 | Center Heart | *Closer to the Stage, Closer to the Experience* | **9 Items**: Near-Stage Couple Seating, Ek Duje Ke Liye Book, Golden Rose, **Love Candle**, Relationship Workbook, Pen, Couple Bag, Promise Card, Thank You Card |
| **Warm Hug** | ₹1,499 | Classic Couple | *A Beautiful Experience for Two* | **8 Items**: Classic Couple Seating, Golden Rose, **Love Candle**, Relationship Workbook, Pen, Couple Bag, Promise Card, Thank You Card |
| **Heartbeat** | ₹999 | World Record Couple Pass | *Be Part of History Together* | **7 Items**: World Record Couple Seating, Golden Rose, Relationship Workbook, Pen, Couple Bag, Promise Card, Thank You Card *(Notice: MV Signature Love Candle is not included in this tier)* |

---

## Meta WhatsApp Broadcast & Communication Center

Ek Duje Ke Liye includes an enterprise-grade WhatsApp Marketing & Communication pipeline powered by the official **Meta WhatsApp Cloud API (v26.0)**.

- **High-Impact Marketing Broadcasts**: Supports registered and Meta-approved templates with hosted HD Video (`.mp4`) and Image banners on Cloudflare R2 CDN (`pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev`).
- **Real-Time EventOS Dashboard Integration**: Every dispatched broadcast message is persisted to MongoDB `whatsapp_messages` collection with its Meta `providerMessageId` (`wamid`), masked phone, couple name, and idempotency key.
- **Two-Way Webhook Tracking**: Meta inbound webhooks automatically update message status to `DELIVERED`, `READ` (Confirmed Blue Ticks), or `FAILED` with provider error classification.
- **Safe Execution & Throttling**: Batch concurrency (5 concurrent requests with 200ms pacing = ~20 msgs/sec), automatic exponential backoff on Meta rate limits (`#130429`, `#80007`), and persistent state files to guarantee 100% idempotency.
- **Audience Previews & Exclusions**: Automated extraction, verification, sanitization, and dummy phone number exclusion from PDF/CSV contact rosters.

## System architecture

```mermaid
flowchart LR
    Visitor[Public visitor] --> Web[Next.js 16 frontend]
    Admin[Admin / Super Admin] --> Web
    Scanner[Gate scanner] --> Web

    Web -->|HTTPS / JSON| API[Express API]
    API --> DB[(MongoDB Atlas)]
    API --> RZP[Razorpay]
    API --> META[Meta WhatsApp Cloud API]
    API --> R2[Cloudflare R2]
    API -. legacy read .-> CLD[Cloudinary]

    Worker[Scheduled workers] --> DB
    Worker --> META
    Archive[Archive worker] --> R2
    Archive --> DRIVE[Google Drive archive]
```

### Runtime request path

```text
Next.js route
  → feature page/component
  → typed frontend service
  → Express route and authorization middleware
  → controller
  → domain service or provider integration
  → MongoDB / Razorpay / WhatsApp / R2 / Drive
```

### Backend startup path

```text
backend/index.js
  → src/server.js
  → validate environment and provider modes
  → connect MongoDB
  → initialize event and backup services
  → start communication/payment-reminder worker
  → start Express application
```

## Core domain model

The **event** is the root business boundary.

```mermaid
flowchart TD
    Event[Event slot] --> Registration[Couple registration]
    Registration --> Payment[Payment]
    Payment -->|captured or authorized manual path| Approval[Approved registration]
    Approval --> Pass[Signed QR pass]
    Approval --> Communication[WhatsApp lifecycle]
    Pass --> Scan[Gate scan and attendance]
    Scan --> Feedback[Post-event feedback]
    Registration --> Media[Private couple media]
    Media --> Archive[Verified historical archive]
```

Important invariants:

- Every relevant record remains scoped to its canonical event.
- `all` is an admin reporting scope, never a stored event ID.
- The backend owns price, capacity, authorization, payment truth, consent, and state transitions.
- Payment, webhook, pass, message, scan, archive, and migration operations are idempotent.
- Business scheduling is calculated in `Asia/Kolkata`; stored timestamps are UTC.

---

## Payment & Pass Issuance Architecture

The platform implements an end-to-end, zero-trust financial ledger and pass issuance workflow. Pricing, ticket quotas, and state transitions are strictly controlled on the backend, combining synchronous client payment verification with asynchronous signed Razorpay webhooks for fail-safe settlement.

### End-to-End Payment & Fulfillment Lifecycle Graph

```mermaid
flowchart TD
    classDef client fill:#EFF6FF,stroke:#3B82F6,stroke-width:1.5px,color:#1E3A8A;
    classDef backend fill:#F0FDF4,stroke:#22C55E,stroke-width:1.5px,color:#14532D;
    classDef rzp fill:#FEF3C7,stroke:#F59E0B,stroke-width:1.5px,color:#78350F;
    classDef db fill:#F5F3FF,stroke:#8B5CF6,stroke-width:1.5px,color:#4C1D95;
    classDef out fill:#FFF1F2,stroke:#F43F5E,stroke-width:1.5px,color:#881337;

    subgraph Client["1. Client Browser (Next.js 16)"]
        User["Couple Selects Tier & Submits Details"]:::client
        CheckoutModal["Razorpay Checkout Modal<br/>(UPI / Card / NetBanking)"]:::client
        SuccessScreen["Payment Verified Screen &<br/>Digital Pass Viewer"]:::client
    end

    subgraph BackendAPI["2. Authoritative Backend (Express & Services)"]
        PriceCheck["Authoritative Price & Capacity Validation<br/>(Capacity Policy & Promo Code Service)"]:::backend
        OrderGen["Order Creation Engine<br/>(Razorpay SDK: Currency INR, Amount in Paise)"]:::backend
        SigVerify["Cryptographic Verification<br/>(HMAC SHA-256 Signature Matching)"]:::backend
        LedgerLock["Idempotent Ledger & State Locking<br/>(Transition to APPROVED / PAID)"]:::backend
        PassGen["Digital Pass & Security Engine<br/>(HMAC-Signed QR Token, Gate & Seat Allocation)"]:::backend
    end

    subgraph Gateway["3. Payment Gateway (Razorpay API)"]
        RZPOrder["Razorpay Orders API"]:::rzp
        BankSwitch["Banking Network / UPI Switch"]:::rzp
        WebhookQueue["Signed Webhook Worker<br/>(payment.captured event)"]:::rzp
    end

    subgraph Database["4. MongoDB Atlas (ekdujekeliye / ekdujekeliye_oct25)"]
        SubDB[("Submissions Collection<br/>(inquiryId, paymentId, status)")]:::db
        ProgDB[("Program Collection<br/>(zones, bookedCouples, capacity)")]:::db
        PayDB[("Payments Collection<br/>(ledger, orderId, signature)")]:::db
        HookDB[("WebhookEvents Collection<br/>(idempotency key & raw payload)")]:::db
    end

    subgraph Delivery["5. Post-Payment Fulfillment & Gate Operations"]
        MetaAPI["Meta WhatsApp Cloud API (v26.0)"]:::out
        AttendeeWhatsApp["WhatsApp Pass & Welcome Notification"]:::out
        GateScanner["Gate Admission Scanner<br/>(Online / Offline QR Check)"]:::out
    end

    %% Step-by-Step Flow
    User -->|1. Submit Registration| PriceCheck
    PriceCheck -->|2. Verify remaining capacity| ProgDB
    PriceCheck -->|3. Request Order| OrderGen
    OrderGen -->|4. POST /orders| RZPOrder
    RZPOrder -->|5. Return razorpay_order_id| OrderGen
    OrderGen -->|6. Initialize Checkout| CheckoutModal

    CheckoutModal -->|7. Authorize & Pay| BankSwitch
    BankSwitch -->|8. Payment Authorized| CheckoutModal
    CheckoutModal -->|9. POST /verify-payment| SigVerify

    BankSwitch -.->|Parallel Webhook| WebhookQueue
    WebhookQueue -.->|POST /api/payments/webhook| HookDB
    HookDB -.->|Verify Webhook Signature| SigVerify

    SigVerify -->|10. Signature Validated| LedgerLock
    LedgerLock -->|11. Record Transaction| PayDB
    LedgerLock -->|12. Update Status -> APPROVED| SubDB
    LedgerLock -->|13. Increment bookedCouples| ProgDB
    LedgerLock -->|14. Trigger Pass Issuance| PassGen

    PassGen -->|15. Return Pass Data & QR| SuccessScreen
    PassGen -->|16. Dispatch Pass Message| MetaAPI
    MetaAPI -->|17. Deliver Pass on WhatsApp| AttendeeWhatsApp

    SuccessScreen -->|18. Present Pass at Stadium Gate| GateScanner
    GateScanner -->|19. Validate Signed QR Token| SubDB
```

### Architectural Principles & Safeguards

1. **Server-Authoritative Price & Capacity Validation:**
   - Client prices or discounts are never trusted. `capacity.policy.js` evaluates real-time booked counts against zone capacities before order creation.
   - For zoned events, `resolveAuthoritativePrice()` looks up the canonical database zone price, verifies promo coupon validity via `promo.service.js`, and sets the order amount in Indian paise (`₹1 = 100 paise`).
2. **Cryptographic Payment Signature Verification:**
   - Both client redirects (`/api/payments/verify`) and webhook notifications (`/api/payments/webhook`) calculate an HMAC SHA-256 digest over `${razorpay_order_id}|${razorpay_payment_id}` using `RAZORPAY_KEY_SECRET`.
   - Any signature mismatch immediately throws an unauthorized error, aborting fulfillment.
3. **Dual-Channel Settlement & Webhook Idempotency:**
   - Payments converge reliably even if a user closes their browser before redirection: the background Razorpay webhook worker catches `payment.captured` and reconciles the transaction.
   - The `WebhookEvent` collection deduplicates incoming payloads using the webhook event ID, ensuring no duplicate credits or double pass issuance can occur.
4. **Idempotent Ledger & State Locking:**
   - Registrations transition atomically from `PENDING_PAYMENT` to `APPROVED` / `PAID`.
   - The zone's `bookedCouples` count is incremented atomically using MongoDB's `$inc` operator, preventing overbooking race conditions during high-volume flash registrations.
5. **Tamper-Proof Digital Pass Generation:**
   - When payment succeeds, `qrPassService` generates a signed digital pass with an embedded HMAC-SHA256 signature containing `inquiryId`, couple names, event date, designated gate (e.g. `Gate B1`), and zone tier.
   - The pass can be verified offline by gate scanners using the platform's public key without requiring live stadium internet access.
6. **Instant Multi-Channel WhatsApp Delivery:**
   - The pass link and confirmation details are instantly dispatched to both partners via Meta Cloud API using utility-approved templates, backed by delivery, read, and failure tracking.

## Technology stack

### Frontend

| Technology | Purpose |
|---|---|
| Next.js 16 App Router | Public and administrative routing |
| React 19 | Interactive application UI |
| TypeScript 5 | Frontend contracts and type safety |
| Tailwind CSS 4 | Responsive styling and design system |
| react-hot-toast | Shared transient notifications |
| QRCode, jsQR, and Web Crypto | Pass generation and offline verification |
| JSZip and Canvas | Batch exports, invitation, and frame rendering |

### Backend

| Technology | Purpose |
|---|---|
| Node.js ES modules | Application runtime |
| Express 4 | HTTP API, middleware, and webhooks |
| Mongoose 9 / MongoDB Atlas | Domain persistence and indexes |
| Razorpay SDK | Orders, payment verification, and webhooks |
| Meta Graph API | WhatsApp templates, lifecycle messages, and inbox |
| Cloudflare R2 | Active public/private media storage |
| Cloudinary | Legacy media read compatibility |
| Google Drive | Verified historical archive and backup destination |
| Sharp and Jimp | Image transformation and rendering |

## Repository structure

```text
ekdujekeliye/
├── frontend/
│   ├── public/                       Static images and scanner assets
│   ├── scripts/                      Frontend verification utilities
│   └── src/
│       ├── app/                      Next.js routes
│       ├── components/               Shared UI and layout components
│       ├── features/                 Admin and super-admin domains
│       ├── services/                 API and browser services
│       ├── types/                    Shared TypeScript contracts
│       └── utils/                    Date, media, and safe-storage helpers
├── backend/
│   ├── scripts/                      Audit, migration, repair, and verification tools
│   ├── tests/                        Domain and lifecycle tests
│   └── src/
│       ├── config/                   Environment, database, and CORS
│       ├── middleware/               Authentication, errors, and request logging
│       ├── models/                   MongoDB schemas and indexes
│       ├── modules/                  Domain routes, controllers, and services
│       ├── integrations/             Razorpay, WhatsApp, R2, Drive, and Cloudinary
│       ├── jobs/                     Scheduled job entry points
│       ├── workers/                  Background processors
│       └── services/                 Cross-domain orchestration
├── rules/                             Canonical modular development rulebooks
├── docs/                              Architecture and operational documentation
├── scripts/                           Repository-wide audit tooling
├── AGENTS.md                          Repository instructions for coding agents
├── ANTIGRAVITY.md                     Antigravity development entry
└── PROJECT_RULEBOOK.md                Complete combined rules reference
```

The planned domain-by-domain destination structure is documented in [`rules/16-code-restructure-manifest.md`](rules/16-code-restructure-manifest.md). Application files must be migrated in verified batches rather than through an unsafe mass rename.

## Quick start

### Prerequisites

- Node.js supported by Next.js 16
- npm
- A non-production MongoDB database
- Test credentials for external integrations you intend to exercise

### 1. Start the backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm run dev
```

Configure `backend/.env` with a test database and test provider modes before starting. Default local API: `http://localhost:5001`.

### 2. Start the frontend

Open another terminal from the repository root:

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

Default local website: `http://localhost:3000`.

### 3. Verify local health

```powershell
Invoke-RestMethod http://localhost:5001/api/health
```

Then open `http://localhost:3000`.

> [!CAUTION]
> Backend startup intentionally rejects unsafe database and Razorpay environment combinations. Do not bypass these guards to simplify local setup.

## Environment configuration

Copy the supplied examples and provide values through local/deployment secrets. Never commit populated environment files.

### Frontend variables

| Variable | Responsibility |
|---|---|
| `NEXT_PUBLIC_API_URL` | Canonical backend API origin |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Public Razorpay checkout key ID |
| `NEXT_PUBLIC_SITE_URL` | Canonical public website origin |
| `NEXT_PUBLIC_R2_PUBLIC_BASE_URL` | Public media CDN origin |

### Backend variable groups

| Group | Examples |
|---|---|
| Runtime and database | `APP_ENV`, `NODE_ENV`, `PORT`, `MONGO_URI` |
| Administrative access | `ADMIN_PASSWORD`, `SUPER_ADMIN_PASSWORD` |
| Razorpay | Key ID, key secret, webhook secret, and mode |
| WhatsApp | Graph API version, mode, token, phone/WABA IDs, webhook token, and test allowlist |
| Cloudflare R2 | Account/endpoint, credentials, public/private buckets, and public base URL |
| Legacy/archive storage | Cloudinary credentials, Drive environment, and viewer configuration |
| Workers | Cron, archive-worker, and backup-worker secrets |
| Browser access | Allowed production origins and canonical application URLs |

See [`backend/.env.example`](backend/.env.example) and [`frontend/.env.example`](frontend/.env.example) for the maintained contract.

## Development commands

### Frontend

Run from `frontend/`.

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Next.js development server |
| `npm run lint` | Run frontend lint rules |
| `npm run build` | Create and validate the production build |
| `node scripts/test_offline_crypto.js` | Verify scanner offline cryptography |

### Backend

Run from `backend/`.

| Command | Purpose |
|---|---|
| `npm run dev` | Start the API through Nodemon |
| `npm start` | Start the production-compatible server entry |
| `npm test` | Run the configured core backend test chain |
| `npm run test:razorpay` | Run Razorpay verification tests |
| `npm run test:webhook` | Run webhook tests |
| `npm run test:order` | Run order-creation tests |
| `npm run audit:static-data` | Audit hardcoded/static business data |

### Refresh the repository inventory

```powershell
node scripts/generate-codebase-inventory.js
```

This regenerates [`docs/CODEBASE_FILE_INVENTORY.md`](docs/CODEBASE_FILE_INVENTORY.md) from application-owned code.

## Testing and quality

The backend contains focused suites for payments, webhooks, event selection, early/normal modes, WhatsApp lifecycle, worker concurrency, QR signing, scanner behavior, media security, feedback, lifecycle edge cases, and isolated end-to-end behavior.

The default backend `npm test` command does not currently invoke every test file. Run the domain-specific suites listed in [`rules/12-testing-and-quality-gates.md`](rules/12-testing-and-quality-gates.md).

Minimum completion evidence:

1. Focused happy-path and failure-path tests
2. Frontend lint and production build for frontend/shared-contract changes
3. Mobile, desktop, keyboard, loading, empty, and error-state checks for UI changes
4. Test-database dry run for schema, migration, or repair work
5. Test provider modes for Razorpay, WhatsApp, and storage integrations
6. Diff review for secrets, customer data, unrelated edits, and formatting churn

## Development rules

Read in this order before editing:

1. [`AGENTS.md`](AGENTS.md)
2. [`rules/README.md`](rules/README.md)
3. [`docs/CODEBASE_ANALYSIS.md`](docs/CODEBASE_ANALYSIS.md)
4. The domain-specific rules selected by the rule index
5. [`rules/13-change-impact-map.md`](rules/13-change-impact-map.md)

For Antigravity, begin with [`ANTIGRAVITY.md`](ANTIGRAVITY.md).

For file moves, controller/page splitting, schema changes, or compatibility work, also read:

- [`rules/14-refactoring-and-migrations.md`](rules/14-refactoring-and-migrations.md)
- [`rules/16-code-restructure-manifest.md`](rules/16-code-restructure-manifest.md)

## Security and operational safety

- Never commit `.env`, credentials, database URIs, signing/private keys, customer exports, provider payloads, or private media URLs.
- Production and test databases, Razorpay keys, WhatsApp recipients, storage buckets/prefixes, and Drive roots must remain separated.
- New admin APIs use authorization headers and least-privilege middleware.
- Payment and webhook signatures are verified by the backend.
- Marketing WhatsApp requires explicit consent; operational and marketing consent are separate.
- Private couple photos and payment proofs remain protected.
- Archive cleanup requires durable-copy verification, exact environment, authorization, and audit evidence.
- Production mutation scripts default to dry-run/test behavior and operate on explicit bounded cohorts.
- Do not add event-specific live values or customer information to source code.

See [`rules/11-security-privacy-and-observability.md`](rules/11-security-privacy-and-observability.md) and [`rules/15-operational-scripts.md`](rules/15-operational-scripts.md).

## Documentation

| Document | Purpose |
|---|---|
| [`PROJECT_RULEBOOK.md`](PROJECT_RULEBOOK.md) | Complete combined development reference |
| [`rules/README.md`](rules/README.md) | Canonical modular rule index |
| [`docs/CODEBASE_ANALYSIS.md`](docs/CODEBASE_ANALYSIS.md) | Architecture, feature catalog, workflows, risks, and change coupling |
| [`docs/CODEBASE_FILE_INVENTORY.md`](docs/CODEBASE_FILE_INVENTORY.md) | Generated file-by-file audit |
| [`docs/V2_ARCHITECTURE.md`](docs/V2_ARCHITECTURE.md) | Earlier V2 architecture foundation |
| [`docs/DATABASE_V2.md`](docs/DATABASE_V2.md) | Database architecture and compatibility model |
| [`docs/DATABASE_RESTORE.md`](docs/DATABASE_RESTORE.md) | Disaster recovery and restore procedure |
| [`docs/DATA_RETENTION_POLICY.md`](docs/DATA_RETENTION_POLICY.md) | Data-retention and pruning policy |
| [`docs/STORAGE_STRATEGY.md`](docs/STORAGE_STRATEGY.md) | Active and historical storage strategy |
| [`docs/GOOGLE_DRIVE_ARCHIVE.md`](docs/GOOGLE_DRIVE_ARCHIVE.md) | Archive workflow and Drive layout |
| [`docs/RBAC.md`](docs/RBAC.md) | Administrative role boundaries |
| [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md) | Runtime and resource constraints |
| [`LICENSE`](LICENSE) | Canonical MIT open-source license |
| [`SECURITY.md`](SECURITY.md) | Vulnerability disclosure, contact channels, and security policies |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Contributor workflow, invariants, conventional commits, and quality gates |
| [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) | Contributor Covenant v2.1 code of conduct |

## Contribution workflow

1. Read the applicable rules and inspect the complete caller/callee chain.
2. Confirm current behavior, desired behavior, event scope, and access role.
3. Identify model, API, UI, job, provider, migration, and compatibility effects.
4. Implement the smallest cohesive change without overwriting unrelated work.
5. Update tests, frontend contracts, and documentation with behavior.
6. Run the required quality gates.
7. Report behavior, files changed, verification, configuration/migration steps, and remaining risk.

### Pull request checklist

- [ ] Event and admin-role scope are explicit
- [ ] Backend remains authoritative for business state
- [ ] Payment/message/scan/archive operations remain idempotent
- [ ] Existing public links and stored records remain compatible
- [ ] Database/index migration and rollback are documented where applicable
- [ ] Responsive, accessibility, loading, empty, and error states are handled
- [ ] Targeted tests and build/lint pass
- [ ] No secrets, customer data, live recipients, or unrelated changes are included
- [ ] No autonomous commit or push: changes remain in working tree until user explicitly directs commit/push

## License

This project is open source and licensed under the terms of the [MIT License](LICENSE).  
Copyright (c) 2026 **Jaynesh Shingala (Ek Duje Ke Liye)**. All rights reserved.

---

<div align="center">
  <strong>Ek Duje Ke Liye EventOS</strong><br />
  Built for reliable event operations, respectful customer communication, and safe long-term data handling.
</div>

