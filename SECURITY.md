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

# Security Policy


## Overview

Ek Duje Ke Liye takes the security, financial integrity, user privacy, and operational stability of our event platform seriously. Because this system manages live event registrations, ticket payments, attendee personally identifiable information (PII), gate admission passes, and private couple media, we enforce rigorous security controls across all subsystems.

## Maintainer & Security Contacts

| Role | Details |
|---|---|
| **Lead Engineer & Security Contact** | **Jaynesh Shingala** |
| **Direct Security Email** | [`shingala.jaynesh@gmail.com`](mailto:shingala.jaynesh@gmail.com) |
| **Official Platform** | [https://www.ekdujekeliye.in](https://www.ekdujekeliye.in) |
| **Response Commitment** | Initial response within **24 to 48 hours** with status triage and resolution timeline |

## Supported Versions

We actively provide security patches and dependency updates for the main branch:

| Branch / Release | Supported | Maintenance Status |
|---|---|---|
| `main` | :white_check_mark: Active | Actively maintained, tested via automated CI pipeline |
| `< 2.0.0` (legacy) | :x: Unsupported | End-of-life; please upgrade to current `main` |

---

## Reporting a Vulnerability

> [!IMPORTANT]
> **Please do NOT report security vulnerabilities through public GitHub issues, discussions, or pull requests.**
> All vulnerability disclosures must be communicated privately to protect attendee privacy and platform integrity.

If you discover or suspect a security vulnerability in Ek Duje Ke Liye, please report it through one of our private channels:

1. **Direct Security Email**: Send details to [`shingala.jaynesh@gmail.com`](mailto:shingala.jaynesh@gmail.com) with the subject line:  
   `[SECURITY] Vulnerability Report: Ek Duje Ke Liye`
2. **GitHub Security Advisory**: Submit a private report via GitHub at  
   [New Private Security Advisory](https://github.com/shingalajaynesh/ekdujekeliye/security/advisories/new)

### What to Include in Your Report

To help us investigate, verify, and resolve your report as quickly as possible, please provide:

- **Summary**: A concise overview of the potential vulnerability.
- **Affected Subsystem**: E.g., `backend` API, `frontend` registration, `payments`, `whatsapp`, `scanner`, or `media` storage.
- **Step-by-Step Reproduction**: Detailed steps or proof-of-concept payload demonstrating the issue.
- **Impact Assessment**: How the vulnerability could affect attendee privacy, financial transactions, or system state.
- **Environment**: Browser version, operating system, API endpoints, or request payloads involved.
- **Suggested Remediation**: Recommended code or configuration fixes, if known.

---

## Core Security & Architecture Invariants

Every change to this platform must adhere to the non-negotiable security laws documented in [`rules/00-core-invariants.md`](rules/00-core-invariants.md):

| Domain | Invariant |
|---|---|
| **Backend Authority** | The backend strictly recalculates ticket pricing, seating capacity, payment eligibility, and state transitions. Client-submitted prices or statuses are never trusted. |
| **Payment Integrity** | All Razorpay webhooks and payment callbacks verify cryptographic HMAC SHA-256 signatures before updating registration or ledger records. |
| **Idempotent Operations** | Payments, webhooks, digital passes, WhatsApp dispatches, ticket scans, archives, and migrations are strictly idempotent. |
| **Environment Separation** | Production and test databases, Razorpay API keys, WhatsApp Cloud API phone numbers, and Cloudflare R2 storage credentials remain isolated and fail closed. |
| **Media & Photo Privacy** | Attendee couple photos and pass assets are stored in isolated Cloudflare R2 object storage using signed, time-limited URLs with restricted public exposure. |
| **Media Asset & Repository Security** | Raw camera photos (`Photo/`) and marketing video dumps (`Video/`) are strictly git-ignored to prevent repository bloat and prevent unintended asset leaks. |
| **Broadcast & Data Privacy** | WhatsApp marketing dispatches enforce explicit marketing consent, recipient filtering, strict rate-limiting, masked phone numbers, and full audit logs in MongoDB. |
| **Continuous Security** | Automated GitHub CI tests verify backend health and frontend build integrity on every commit and pull request. |

---

<div align="center">
  <strong>Ek Duje Ke Liye Security & Governance</strong><br />
  Maintained by <a href="mailto:shingala.jaynesh@gmail.com">Jaynesh Shingala</a> · <a href="https://www.ekdujekeliye.in">www.ekdujekeliye.in</a>
</div>
