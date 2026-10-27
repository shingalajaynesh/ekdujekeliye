# 18 — Ticket Tier and Seating Zone Canonicalization

## 1. Core Principle

Ticket tiers and seating zones represent fixed physical and logical seating capacities within an event boundary.
In multi-tier events (such as the 25 October 2026 Mega Seminar), the authoritative seating tiers and zones are configured exclusively in `Event.zones` / `Event.seatingZones`.

Under no circumstances should non-canonical, localized, or decorated strings (e.g. Gujarati labels like `"Pure Love (પ્યોર લવ પાસ)"`) be stored in database fields intended for canonical zone identification (`zoneName`, `targetZoneName`, `zoneId`).

---

## 2. Canonical Seating Tiers for 25 October 2026

The authoritative 6 tiers for the 25 October 2026 seminar are strictly:

| Zone ID | Canonical Name | Price (₹) | Capacity | Gate Assignment | Status Policy |
|---|---|---|---|---|---|
| `zone-forever-love` | `Forever Love` | ₹4,999 | 200 | Gate C1 - C2 | Open for all |
| `zone-beloved` | `Beloved` | ₹3,499 | 200 | Gate C1 - C2 | Open for all |
| `zone-pure-love` | `Pure Love` | ₹2,999 | 624 | Gate C1 - C2 | Open for all |
| `zone-warm-hug` | `Warm Hug` | ₹1,499 | 930 | Gate C / Gate D | **100% HOUSEFULL** (Locked for all links) |
| `zone-heartbeat` | `Heartbeat` | ₹999 | 889 | Gate C / Gate D | **Exclusively open for YARITU** (Housefull for all other links) |
| `zone-vvip-guest` | `Special VVIP Guest (સ્પેશિયલ VVIP ગેસ્ટ)` | ₹0 | 48 | Gate B | **100% HOUSEFULL** (Locked for all links) |

**Total Grand Capacity**: 200 + 200 + 624 + 930 + 889 + 48 = **2,891 couples** (Dynamic Hall Capacity).

---

## 3. Data Storage Invariants

1. **`Registration.zoneName`**: Must store the canonical English name from `Event.zones` (e.g., `'Pure Love'`). It must NEVER contain Gujarati parenthetical annotations unless explicitly part of the canonical `Event.zones[].name`.
2. **`Registration.zoneId`**: Must match the canonical `Event.zones[].id` (e.g., `'zone-pure-love'`).
3. **`FreeSeatLink.targetZoneName`**: Must match the canonical `Event.zones[].name` (e.g., `'Pure Love'`).
4. **`FreeSeatLink.targetZoneId`**: Must match the canonical `Event.zones[].id` (e.g., `'zone-pure-love'`).
5. **Localization Separation**: UI display layers (in Gujarati or bilingual templates) may map canonical zone IDs to localized display badges, but the database identity remains canonical.

---

## 4. Aggregation and Reporting Defense

1. **Multi-Record Aggregation**: When calculating `tierStats` on the admin dashboard, backend controllers must match and aggregate registrations by `zoneId` (or normalized zone name), summing all records under the corresponding configured zone.
2. **Never Orphan by Variant**: An inquiry whose `zoneName` has casing or translation variants must NOT spawn an unconfigured "phantom tier" with fallback capacity (1,000) or fallback price (₹1,500).
3. **Strict Deduplication**: Exactly 6 tiers must be rendered on the executive dashboard for the 25 October 2026 event.

---

## 5. Photo Frame Eligibility & Export Canonicalization

1. **6 Canonical Tiers in Export Tools**: All pass and photo frame export tools (e.g. `frontend/src/features/admin/reports/frame-export/`) must recognize all 6 canonical tiers. No canonical tier may fall through to `"Custom Tier"`.
2. **Photo Frame Matrix for 25 October 2026**:
   - `zone-forever-love` (₹4,999): **Eligible** (`hasPhotoFrame: true`)
   - `zone-beloved` (₹3,499): **Eligible** (`hasPhotoFrame: true`)
   - `zone-pure-love` (₹2,999): **Eligible** (`hasPhotoFrame: true`)
   - `zone-vvip-guest` (₹0): **Eligible** (`hasPhotoFrame: true` — Special VVIP Guest courtesy frames)
   - `zone-warm-hug` (₹1,499): **Ineligible** (`hasPhotoFrame: false`)
   - `zone-heartbeat` (₹999): **Ineligible** (`hasPhotoFrame: false`)
3. **Cohort Aggregation**: The "Photo Frame Included" filter must sum all eligible tiers (Forever Love + Beloved + Pure Love + Special VVIP Guest).

