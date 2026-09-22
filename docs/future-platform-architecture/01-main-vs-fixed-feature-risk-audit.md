# Main vs `_fixed`: Complete Feature and Risk Audit

## Executive conclusion

The main repository is the only viable production foundation. It has stronger event lifecycle policy, MongoDB indexes, Razorpay verification, signed passes, offline scanning, WhatsApp job idempotency, private media, archives, backups, and typed frontend structure. `_fixed` has desirable product concepts—client history, staff management, sponsors, tiers, gifts, expenses, and a consolidated admin experience—but implements them with unsafe authentication, permissive APIs, browser-stored customer data, hardcoded business data, and file persistence.

## Feature comparison

| Domain | Main repository | `_fixed` reference | Decision |
|---|---|---|---|
| Public event discovery | Dynamic Mongo events, public aggregation, event slugs | Static HTML plus JSON events | Keep main; remove remaining frontend fallback event data |
| Registration | Event-scoped, capacity/duplicate validation, photo pipeline, inquiry ID | Booking object with client-supplied tier/event fields | Keep main; extend contacts and couple ownership |
| Payment | Razorpay order, signature/webhook, ledger, reconciliation concepts | Mixed Razorpay/TrueUPI logic with isolated event bounds | Keep main only |
| Pass/invitation | Signed QR, invitation rendering, stable public links | Pass pages and frames without equivalent trust boundary | Keep main; reuse product presentation ideas only |
| Scanner | Signed online/offline flow, encrypted local package, sync IDs | Staff PIN and offline roster | Keep main; add staff/device/event assignment |
| Client dashboard | Not yet present | History, total spend, attendance, gift summary | Rebuild product in main using authenticated ownership |
| Staff portal | Scanner exists under admin auth | Staff records, PIN login, gift counter | Rebuild with individual accounts, invitations, capabilities |
| Admin | Event operations and communications | Broad all-in-one admin | Keep main structure; add capability policies |
| Super-admin | Finance, storage, resources, campaigns | Shared admin-style operations | Keep main; add access administration and step-up auth |
| WhatsApp | Meta Cloud API, registry, scheduler, worker, inbox, broadcasts | Queue/log/direct-send concepts | Keep main; add OTP and contact-recipient policy |
| Email | No complete lifecycle system | Email reminders/broadcast actions | Add provider abstraction only after consent and deliverability design |
| Calling | No calling provider | Primarily contact/click actions | Add call-task workflow; do not pretend messaging API is voice calling |
| Finance | Dedicated ledger and super-admin surface | Revenue/expense/P&L concepts | Keep main ledger; add expenses as audited records if required |
| Media/archive | R2 active, Cloudinary fallback, Drive archive | Local/file media and backups | Keep main only |
| Feedback | Token flow and testimonial controls | Feedback administration | Keep main |
| Sponsor/tier/gift | VIP exists; sponsor/tier/gift less complete | Sponsor coupons, tiers, gift counters | Model as optional event modules, never global hardcoded arrays |
| Analytics | Operational dashboards | Event analytics and telemetry ledger | Build privacy-minimized activity events and aggregates |

## Main repository strengths

- Event-rooted domain model and stable public identities.
- MongoDB schema/index discipline and environment separation intent.
- Backend authority for price, state, payment verification, and capacity in established flows.
- Payment ledger plus registration payment snapshot.
- WhatsApp consent, idempotent message jobs, delivery webhooks, and worker leases.
- QR signing and offline scanner cryptography.
- Private media and archive lifecycle.
- Next.js feature extraction and typed services are already underway.

## Main repository critical risks

### Authentication and authorization

- Shared `ADMIN_PASSWORD` and `SUPER_ADMIN_PASSWORD` are bearer credentials.
- Query-string token aliases remain accepted.
- Browser storage contains the shared password.
- There are no user, identity, session, staff assignment, or role-assignment records.
- `requireAuth` creates a broad `EVENT_ADMIN` identity with no actor ID and no event scope.
- Permanent deletion, scanner reset, VIP changes, several broadcasts, worker invocation, templates, and registration bulk actions use broad admin access.
- Admin event summary/list GET routes are not protected consistently.
- Authorization checks inside controllers use inconsistent role names.

### Mega-event isolation

- Event routing depends on a hardcoded event ID/slug, `hasZones`, and one database name.
- Any future zoned event can be incorrectly routed to the October database.
- Checkout resolves `event.price` before the registration zone price.
- Webhook finalization searches only primary registrations and writes only the primary ledger.
- WhatsApp messages, webhook events, passes, and jobs are not consistently routed with the registration.
- Two databases turn every cross-event report, client history query, inbox match, archive, and migration into a fan-out problem.

### Data quality

- Stored event counters disagree with registration aggregates.
- Completed events can remain payment-enabled and registration-open in stored configuration.
- Registration status and payment status are not always aligned.
- Current registration schema supports one phone and no email.
- Some public lookups use only inquiry ID without a demonstrated customer-token requirement.

### Configuration and operations

- Firebase variables do not exist in current environment templates.
- October-specific payment variables are referenced in code but missing locally.
- Existing production verification script is unbounded and lacks safety declarations.
- The mega isolation test performs real deletes and writes, hardcodes a test phone, and can target the configured database.
- Event-specific data exists in source constants and seed code.

## `_fixed` strengths worth preserving as requirements

- Client event history and summary metrics.
- Staff records and event assignment concepts.
- Gift distribution/counter workflows.
- Sponsor and coupon workflows.
- Expense/P&L concepts.
- Combined WhatsApp/email operational views.
- Admin initialization payload and modular dashboard tabs.

## `_fixed` risks that prohibit code reuse

- File/JSON persistence and serverless temporary-file behavior are unsuitable for concurrent production writes.
- Localhost bypass grants admin authorization.
- Any non-empty admin token can be treated as authorized in helper code.
- User login accepts default passwords, phone numbers, pass IDs, or nearly any supplied password.
- Login token is predictable and not verified on later requests.
- User history can be fetched by phone, email, or pass ID without proof of ownership.
- Full booking/history objects are stored in local storage and session storage.
- Staff authentication uses shared plaintext PIN comparison.
- Hardcoded events, venues, phones, prices, people, provider settings, and live-looking payment identifiers exist in source.
- Several actions route through a single action endpoint, making authorization and auditing inconsistent.
- Payment provider behavior contains permissive fallbacks and client-controlled values.

## Adoption rule

Every `_fixed` feature must be rewritten as a main-repository domain requirement. No controller, login flow, token, data file, local-storage contract, provider fallback, or hardcoded business record may be copied.
