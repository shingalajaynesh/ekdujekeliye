/**
 * Seat numbers — the single authority for EK11-WH-001 style numbers.
 *
 * - inquiryId (EK11-INQ-001) is the permanent identity: links, payment, WhatsApp keys, QR pass.
 * - A seat number is given only to an approved couple (paid, free seat, VIP, admin approved),
 *   lowest free number first, so numbers run 1..capacity with no gaps.
 * - The unique index `uniq_event_zone_seat` makes a duplicate number impossible; a number held by a
 *   cancelled/deleted couple is reclaimed for the next couple.
 * - Upgrade, tier change and transfer move the seat automatically (old number freed, new one assigned).
 * - Completed events and registrations already carrying a legacy tier number (EK10-WH-517) are never touched.
 */
import { Event } from '../../models/Event.js';
import { resolveEventInquiryPrefix, resolveModelsForEvent } from '../../db/megaEventDb.js';
import { resolveTierCode, extractTierCodeFromInquiryId } from '../../policies/upgrade.policy.js';

export const GENERAL_SEAT_ZONE = 'GENERAL';
const LEGACY_TIER_CODES = ['FL', 'BL', 'PL', 'WH', 'HB', 'VVIP', 'GN'];
const SEAT_FIELDS = ['seatNumber', 'seatSeq', 'seatEventId', 'seatZoneId', 'seatAssignedAt'];
const MAX_ATTEMPTS = 25;

export function isActiveSeatHolder(reg) {
  return Boolean(reg) && reg.status === 'approved' && reg.isDeleted !== true;
}

export function seatCodeForZone(zone) {
  if (!zone) return 'GN';
  const explicit = String(zone.code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return explicit || resolveTierCode(zone);
}

/** Display number for any registration: seat number once approved, otherwise the inquiry number. */
export function displayRegistrationNumber(reg) {
  return (reg && (reg.seatNumber || reg.inquiryId)) || '';
}

/** True for IDs issued under the old scheme where the tier number was the inquiryId itself. */
export function hasLegacyTierNumber(inquiryId, event) {
  const code = extractTierCodeFromInquiryId(inquiryId);
  if (!code) return false;
  const zoneCodes = new Set(LEGACY_TIER_CODES);
  for (const z of event?.zones || []) zoneCodes.add(seatCodeForZone(z));
  return zoneCodes.has(code);
}

function yesterdayIst() {
  return new Date(Date.now() - 24 * 60 * 60 * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

function isEventOpenForSeats(event) {
  if (!event || ['completed', 'archived'].includes(event.status)) return false;
  const date = String(event.date || '');
  // Date TBA events are open; dated events stay open through the night after the show.
  return !/^\d{4}-\d{2}-\d{2}$/.test(date) || date >= yesterdayIst();
}

function formatSeatNumber(event, zone, seq) {
  const prefix = resolveEventInquiryPrefix(event);
  const capacity = Number(zone ? zone.capacity : event.capacity) || 0;
  const pad = capacity >= 1000 ? 4 : 3;
  if (!zone && !event.hasZones) return `${prefix}-${String(seq).padStart(pad, '0')}`;
  const code = seatCodeForZone(zone);
  return `${prefix}-${code}-${String(seq).padStart(code === 'VVIP' ? 2 : pad, '0')}`;
}

async function loadEvent(registration, eventHint) {
  const ids = [eventHint?.id, eventHint?.slug, registration.programId].filter(Boolean);
  const { Event: EvtModel } = resolveModelsForEvent(eventHint?.id ? eventHint : registration.programId);
  return (EvtModel || Event).findOne({
    $or: [{ id: { $in: ids } }, { slug: { $in: ids } }, { date: { $in: ids } }]
  }).lean();
}

function applySeatFields(target, fields) {
  if (!target) return;
  for (const key of SEAT_FIELDS) {
    target[key] = fields ? fields[key] : undefined;
  }
}

async function releaseSeatRecord(RegModel, registration, reason) {
  if (registration.seatSeq === undefined || registration.seatSeq === null) return;
  await RegModel.updateOne(
    { _id: registration._id, seatSeq: registration.seatSeq, seatZoneId: registration.seatZoneId },
    {
      $unset: Object.fromEntries(SEAT_FIELDS.map((f) => [f, 1])),
      $push: {
        seatHistory: {
          action: 'released',
          seatNumber: registration.seatNumber,
          eventId: registration.seatEventId,
          zoneId: registration.seatZoneId,
          reason,
          at: new Date()
        }
      }
    }
  );
  applySeatFields(registration, null);
}

/**
 * Gives an approved registration its seat number (idempotent). Moves the seat if the couple's
 * event or tier changed. Returns the seat number, or null when no seat applies.
 */
export async function ensureSeatNumber(registration, eventHint = null) {
  if (!registration?._id || !isActiveSeatHolder(registration)) return null;

  const event = await loadEvent(registration, eventHint);
  if (!event || !isEventOpenForSeats(event)) return registration.seatNumber || null;
  if (!registration.seatNumber && hasLegacyTierNumber(registration.inquiryId, event)) return null;

  const { Registration: RegModel } = resolveModelsForEvent(event);
  const rawZone = event.hasZones
    ? (event.zones || []).find((z) => z.id === registration.zoneId) ||
      (event.zones || []).find((z) => String(z.name || '').toLowerCase() === String(registration.zoneName || '').toLowerCase()) ||
      null
    : null;
  const seatZoneId = rawZone?.id || GENERAL_SEAT_ZONE;

  if (
    registration.seatSeq !== undefined && registration.seatSeq !== null &&
    registration.seatEventId === event.id && registration.seatZoneId === seatZoneId
  ) {
    return registration.seatNumber;
  }

  if (registration.seatSeq !== undefined && registration.seatSeq !== null) {
    const reason = registration.seatEventId !== event.id ? 'event transfer' : 'tier change';
    await releaseSeatRecord(RegModel, registration, reason);
  }

  const capacity = Number(rawZone ? rawZone.capacity : event.capacity) || 0;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const holders = await RegModel.find({
      seatEventId: event.id,
      seatZoneId,
      seatSeq: { $type: 'number' }
    }).select('_id seatSeq seatNumber seatEventId seatZoneId status isDeleted').lean();

    const own = holders.find((h) => String(h._id) === String(registration._id));
    if (own) {
      applySeatFields(registration, own);
      return own.seatNumber;
    }

    const taken = new Set();
    const reclaimable = new Map();
    for (const h of holders) {
      if (isActiveSeatHolder(h)) taken.add(h.seatSeq);
      else reclaimable.set(h.seatSeq, h);
    }

    let seq = 1;
    while (taken.has(seq)) seq += 1;
    if (capacity > 0 && seq > capacity) {
      console.error(`[SeatNumber] No free seat number in ${event.id}/${seatZoneId} (capacity ${capacity}) for ${registration.inquiryId}`);
      return null;
    }

    // Seat still recorded on a cancelled / deleted couple: free it for this couple.
    if (reclaimable.has(seq)) {
      const stale = reclaimable.get(seq);
      await RegModel.updateOne(
        { _id: stale._id, seatSeq: seq, $or: [{ status: { $ne: 'approved' } }, { isDeleted: true }] },
        {
          $unset: Object.fromEntries(SEAT_FIELDS.map((f) => [f, 1])),
          $push: {
            seatHistory: {
              action: 'released',
              seatNumber: stale.seatNumber,
              eventId: stale.seatEventId,
              zoneId: stale.seatZoneId,
              reason: 'registration no longer active',
              at: new Date()
            }
          }
        }
      );
    }

    const fields = {
      seatNumber: formatSeatNumber(event, rawZone, seq),
      seatSeq: seq,
      seatEventId: event.id,
      seatZoneId,
      seatAssignedAt: new Date()
    };

    try {
      const result = await RegModel.updateOne(
        { _id: registration._id, seatSeq: { $exists: false }, status: 'approved', isDeleted: { $ne: true } },
        {
          $set: fields,
          $push: {
            seatHistory: { action: 'assigned', seatNumber: fields.seatNumber, eventId: event.id, zoneId: seatZoneId, at: fields.seatAssignedAt }
          }
        }
      );
      if (result.modifiedCount === 1) {
        applySeatFields(registration, fields);
        return fields.seatNumber;
      }
      // Assigned concurrently (callback + webhook) or no longer approved: read back the truth.
      const fresh = await RegModel.findById(registration._id).select(`${SEAT_FIELDS.join(' ')} status isDeleted`).lean();
      if (!fresh || !isActiveSeatHolder(fresh)) return null;
      if (fresh.seatSeq !== undefined && fresh.seatSeq !== null) {
        applySeatFields(registration, fresh);
        if (fresh.seatEventId === event.id && fresh.seatZoneId === seatZoneId) return fresh.seatNumber;
        await releaseSeatRecord(RegModel, registration, 'tier change');
      }
    } catch (err) {
      if (err?.code === 11000) continue; // another couple took this number at the same moment
      throw err;
    }
  }

  console.error(`[SeatNumber] Could not assign a seat number to ${registration.inquiryId} after ${MAX_ATTEMPTS} attempts`);
  return null;
}
