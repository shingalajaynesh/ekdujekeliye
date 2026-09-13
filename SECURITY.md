# Security Policy

Ek Duje Ke Liye takes the security, financial integrity, user privacy, and operational stability of our event platform seriously.

## Maintained by Jaynesh Shingala

- **Lead Engineer & Security Contact**: Jaynesh Shingala
- **Primary Security Email**: [shingala.jaynesh@gmail.com](mailto:shingala.jaynesh@gmail.com)
- **Official Platform**: [https://www.ekdujekeliye.in](https://www.ekdujekeliye.in)
- **Response Commitment**: We acknowledge all security vulnerability reports within **24 to 48 hours** and provide periodic updates until full resolution.

## Supported Versions

We actively provide security patches and dependency updates for the main branch:

| Version | Supported          |
| ------- | ------------------ |
| `main`  | :white_check_mark: |

## Reporting a Vulnerability

**Please do NOT report security vulnerabilities through public GitHub issues, discussions, or pull requests.**

If you believe you have discovered a security vulnerability in Ek Duje Ke Liye, please report it privately:

1. **Email**: Send detailed reproduction steps, payload examples, and impact analysis to [shingala.jaynesh@gmail.com](mailto:shingala.jaynesh@gmail.com) with subject `[SECURITY] Vulnerability Report: Ek Duje Ke Liye`.
2. **GitHub Security Advisory**: Submit a private report via GitHub at [New Security Advisory](https://github.com/shingalajaynesh/ekdujekeliye/security/advisories/new).

### What to Include in Your Report

To help us investigate and triage your report efficiently, please include:

1. **Description**: Clear explanation of the potential vulnerability.
2. **Impact**: Affected subsystem (`backend`, `frontend`, `scanner`, `payments`, `whatsapp`, `media`).
3. **Reproduction Steps**: Step-by-step instructions or proof-of-concept payload.
4. **Environment**: Browser, operating system, or API endpoint affected.
5. **Suggested Fix**: Remediation or patch recommendations, if available.

## Core Security & Architecture Invariants

- **Backend Owns Authority**: Backend strictly owns authorization, ticket pricing, seating capacity, status transitions, and provider signature verification. Frontend values are never trusted.
- **Payment Signature Verification**: All Razorpay webhooks and payment callbacks verify cryptographic HMAC signatures before state progression.
- **Idempotency**: Payments, webhooks, digital passes, WhatsApp dispatches, ticket scans, archives, and migrations are strictly idempotent.
- **Secret & Credential Isolation**: Production and test databases, Razorpay keys, WhatsApp Cloud API tokens, and Cloudflare R2 storage credentials remain strictly separated and fail closed.
- **Media & Photo Privacy**: Attendee couple photos and pass assets are stored in isolated Cloudflare R2 object storage with presigned URLs and privacy access controls.
- **Automated Security Scanning**: Continuous GitHub CodeQL static analysis and Dependabot security tracking scan every commit and dependency.
