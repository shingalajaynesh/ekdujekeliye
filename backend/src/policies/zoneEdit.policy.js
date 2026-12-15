/**
 * Tier (zone) edit rules — the backend authority for the event editor's tier table.
 *
 * - New tiers get a stable id from their name; existing ids never change (registrations point to them).
 * - Capacity can never go below the couples already approved in the tier.
 * - A tier with active registrations cannot be removed.
 * - The seat code (WH, PL…) is unique per event and locked once a seat number has been issued.
 * - theme / isPublic / hasPhotoFrame stay unset unless the admin sets them, so older events keep
 *   their current behaviour.
 */
import { resolveTierCode } from './upgrade.policy.js';

export const TIER_THEMES = ['forever-love', 'beloved', 'pure-love', 'warm-hug', 'heartbeat', 'vvip', 'vip', 'classic'];

function fail(message) {
  const err = new Error(message);
  err.status = 400;
  err.code = 'INVALID_TIER';
  return err;
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

const effectiveCode = (zone) => String(zone.code || '').trim() || resolveTierCode(zone);

/**
 * @param {Array} previousZones  zones stored on the event now
 * @param {Array} nextZones      zones sent by the editor
 * @param {Map<string, {active:number, approved:number, seatsIssued:number}>} usage  per zone id
 * @returns {Array} cleaned zones ready to save
 */
export function validateZoneEdits(previousZones = [], nextZones = [], usage = new Map()) {
  if (!Array.isArray(nextZones)) throw fail('Tiers must be a list.');
  const prevById = new Map((previousZones || []).map((z) => [String(z.id), z]));
  const usageOf = (id) => usage.get(String(id)) || { active: 0, approved: 0, seatsIssued: 0 };
  const usedIds = new Set();

  const cleaned = nextZones.map((raw, index) => {
    const name = String(raw?.name || '').trim();
    if (!name) throw fail(`Tier ${index + 1} needs a name.`);

    let id = String(raw?.id || '').trim();
    if (!id) {
      const base = `zone-${slugify(name) || `tier-${index + 1}`}`;
      id = base;
      // Never reuse an id that exists or existed: old registrations may still point to it.
      for (let n = 2; usedIds.has(id) || prevById.has(id) || nextZones.some((z) => z?.id === id); n += 1) id = `${base}-${n}`;
    }
    if (usedIds.has(id)) throw fail(`Two tiers use the same id "${id}".`);
    usedIds.add(id);

    const price = Number(raw?.price);
    const capacity = Number(raw?.capacity);
    if (!Number.isFinite(price) || price < 0) throw fail(`"${name}": price must be 0 or more.`);
    if (!Number.isInteger(capacity) || capacity < 0) throw fail(`"${name}": capacity must be a whole number, 0 or more.`);

    const use = usageOf(id);
    const prev = prevById.get(id);
    // Only a reduction is blocked, so saving an event whose past data is already over capacity still works.
    if (capacity < use.approved && (!prev || capacity < Number(prev.capacity || 0))) {
      throw fail(`"${name}" already has ${use.approved} approved couples. Capacity cannot be below ${use.approved}.`);
    }

    const code = String(raw?.code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (code.length > 5) throw fail(`"${name}": seat code must be 1–5 letters or digits.`);
    if (prev && use.seatsIssued > 0 && effectiveCode({ ...prev }) !== effectiveCode({ ...prev, ...raw, id, name, code })) {
      throw fail(`"${name}": seat numbers are already issued with code ${effectiveCode(prev)}, so the code and name that make it cannot change.`);
    }

    const theme = String(raw?.theme || '').trim();
    if (theme && !TIER_THEMES.includes(theme)) throw fail(`"${name}": unknown pass theme "${theme}".`);

    const zone = {
      ...(prev ? (typeof prev.toObject === 'function' ? prev.toObject() : prev) : {}),
      ...raw,
      id,
      name,
      code,
      price,
      capacity,
      gate: String(raw?.gate || '').trim(),
      badge: String(raw?.badge || '').trim(),
      subtitle: String(raw?.subtitle || '').trim(),
      description: String(raw?.description || '').trim(),
      amenities: Array.isArray(raw?.amenities) ? raw.amenities.map((a) => String(a).trim()).filter(Boolean) : (prev?.amenities || []),
      theme
    };
    delete zone._id;
    for (const flag of ['isPublic', 'hasPhotoFrame']) {
      if (raw?.[flag] === undefined || raw?.[flag] === null || raw?.[flag] === '') {
        if (prev?.[flag] === undefined) delete zone[flag];
      } else {
        zone[flag] = raw[flag] === true || raw[flag] === 'true';
      }
    }
    return zone;
  });

  const previousCodes = (previousZones || []).map((z) => effectiveCode(z));
  const alreadyShared = new Set(previousCodes.filter((c, i) => previousCodes.indexOf(c) !== i));
  const codes = new Map();
  for (const z of cleaned) {
    const c = effectiveCode(z);
    if (codes.has(c) && !alreadyShared.has(c)) throw fail(`"${z.name}" and "${codes.get(c)}" would both use seat code ${c}. Give one a different code.`);
    codes.set(c, z.name);
  }

  for (const [prevId, prevZone] of prevById) {
    if (usedIds.has(prevId)) continue;
    const use = usageOf(prevId);
    if (use.active > 0) {
      throw fail(`"${prevZone.name}" has ${use.active} registrations and cannot be removed. Move them to another tier first.`);
    }
  }

  return cleaned;
}

/** Registration counts per zone id, for validateZoneEdits. */
export async function loadZoneUsage(RegModel, event) {
  const ids = [event.id, event.slug].filter(Boolean);
  const rows = await RegModel.aggregate([
    {
      $match: {
        isDeleted: { $ne: true },
        $or: [{ programId: { $in: ids } }, ...(event.date && /^\d{4}-\d{2}-\d{2}$/.test(String(event.date)) ? [{ programDate: event.date }] : [])]
      }
    },
    {
      $group: {
        _id: '$zoneId',
        active: { $sum: { $cond: [{ $ne: ['$status', 'rejected'] }, 1, 0] } },
        approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
        seatsIssued: { $sum: { $cond: [{ $eq: [{ $type: '$seatSeq' }, 'number'] }, 1, 0] } }
      }
    }
  ]);
  return new Map(rows.filter((r) => r._id).map((r) => [String(r._id), r]));
}
