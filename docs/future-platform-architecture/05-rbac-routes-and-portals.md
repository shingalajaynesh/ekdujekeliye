# RBAC, Routes, and Portals

## Portal routes

```text
/account                 client dashboard
/1908/login              staff/admin/super-admin entry
/1908/staff              staff workspace
/1908/admin              event-admin workspace
/1908/super-admin        global workspace
```

Existing `/admin` and `/super-admin` remain compatibility redirects during migration. Route obscurity is only noise reduction; it is never an authorization factor. Do not label `1908` as a salt or secret in code.

## Role model

### Client

- own personal profile and sessions;
- shared couple account history through active membership;
- own payment/pass/invitation/gallery/feedback operations;
- communication consent and contact verification.

### Staff

- assigned event, date window, gate/zone, and capabilities only;
- scanner use, optional roster lookup, optional gift handover, optional support notes;
- no finance, raw exports, full contact lists, event configuration, or permanent delete.

### Admin

- assigned events only;
- explicit capabilities for registrations, VIP, scanner supervision, inbox, operational messages, event content, and reports;
- no global finance, access management, archive deletion, or system secrets by default.

### Super-admin

- global event and user administration;
- can use client features through own couple membership;
- finance/archive/access/destructive actions still require explicit permission and recent step-up;
- support impersonation is separate, expiring, visible, and audited.

## Permission catalogue

```text
EVENT_VIEW, EVENT_MANAGE, EVENT_PUBLISH
REGISTRATION_VIEW, REGISTRATION_EDIT, REGISTRATION_APPROVE
REGISTRATION_TRANSFER, REGISTRATION_SOFT_DELETE, REGISTRATION_PURGE
SCANNER_USE, SCANNER_PREPARE_OFFLINE, SCANNER_SYNC, SCANNER_RESET
GIFT_HANDOVER, VIP_MANAGE
WHATSAPP_INBOX_VIEW, WHATSAPP_REPLY, WHATSAPP_OPERATIONAL_SEND
WHATSAPP_MARKETING_PREVIEW, WHATSAPP_MARKETING_LAUNCH
FINANCE_VIEW, FINANCE_EXPORT, FINANCE_ADJUST, REFUND_MANAGE
FEEDBACK_VIEW, FEEDBACK_MANAGE
MEDIA_PRIVATE_VIEW, ARCHIVE_VIEW, ARCHIVE_MANAGE, ARCHIVE_DELETE
SYSTEM_VIEW, SYSTEM_SETTINGS_MANAGE, BACKUP_MANAGE
ACCESS_INVITE, ACCESS_ASSIGN, ACCESS_REVOKE, IMPERSONATE_READ_ONLY
AUDIT_VIEW
```

## Authorization pipeline

```text
verify session
-> load user and security version
-> load active role assignments
-> resolve event from canonical resource
-> require permission
-> require assignment to event or global authority
-> evaluate domain policy/state
-> require recent step-up if sensitive
-> execute service
-> write audit outcome
```

The client cannot choose the event scope by sending an arbitrary `eventId`; the service resolves and cross-checks the resource.

## Current route remediation priorities

1. Protect admin event list/summary/options where private fields are returned.
2. Replace generic auth on permanent delete with `REGISTRATION_PURGE` plus step-up.
3. Restrict scanner reset to `SCANNER_RESET` and one exact event.
4. Separate broadcast preview from launch; launch requires marketing permission and step-up.
5. Restrict worker invocation to worker credentials or explicit operational permission.
6. Add permissions to VIP link deletion, template activation, event deletion, bulk moves/deletes, archive cleanup, and media access.
7. Remove query-token authentication after compatibility telemetry.
8. Normalize role names; no mix of `ADMIN`, `EVENT_ADMIN`, `FINANCE`, and frontend-only lowercase roles.

## Super-admin user management

Required views:

- users with status, verified identities, memberships, last login, session count;
- staff/admin invitations and acceptance status;
- role assignments grouped by event;
- permission differences from role template;
- active/revoked sessions;
- account conflicts and historical claim review;
- security/audit timeline;
- suspend, revoke sessions, revoke assignment, resend invite, expire invite;
- no display of full tokens, OTPs, provider secrets, or unrestricted contact exports.

All list APIs paginate, project minimum PII, allowlist sort fields, and log exports.
