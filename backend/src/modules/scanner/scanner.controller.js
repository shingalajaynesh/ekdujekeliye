import crypto from 'crypto';
import { Pass } from '../../models/Pass.js';
import { Registration } from '../../models/Registration.js';
import { Event } from '../../models/Event.js';
import { ScanRecord } from '../../models/ScanRecord.js';
import { ScannerStation } from '../../models/ScannerStation.js';
import { createGarudaStationToken } from '../../middleware/auth.js';
import { qrPassService } from '../passes/qrPass.service.js';
import { eventService } from '../events/event.service.js';
import { mediaService } from '../media/media.service.js';
import { invalidateDashboardCache } from '../admin/admin.controller.js';
import { formatToDDMMYYYY, parseDateToISO } from '../../utils/dateFormat.js';
import { resolveModelsForEvent, getOct25Database } from '../../db/megaEventDb.js';
import { resolveTierCode } from '../../policies/upgrade.policy.js';

// Passes the offline gate must refuse: revoked by an admin, or cancelled when a couple is rejected or refunded.
const OFFLINE_REFUSED_PASS_STATUSES = ['REVOKED', 'CANCELLED'];

const TIER_REGEX = /(?:^|[-_])(VVIP|FL|BL|PL|WH|HB)(?:[-_]|\d|$)/i;
const GENERIC_TIER_INQUIRY_REGEX = /^(?:EKDL|EK\d+)-([A-Z0-9]{2,4})-\d+$/i;

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isOct25MegaEvent(event) {
  return Boolean(event?.isMegaEvent || event?.id === 'prog-25oct-mega-seminar-2026');
}

function findMatchingEventZone(event, regZoneId = null, regZoneName = null, tierCode = null) {
  const zones = Array.isArray(event?.zones) ? event.zones : [];
  if (zones.length === 0) return null;

  if (regZoneId) {
    const byId = zones.find(z => String(z.id || '').toLowerCase() === String(regZoneId).toLowerCase());
    if (byId) return byId;
  }
  if (regZoneName) {
    const cleanTarget = String(regZoneName).replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
    const byName = zones.find(z => {
      const zn = String(z.name || '').replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
      return zn && (zn === cleanTarget || String(z.name || '').toLowerCase() === String(regZoneName).toLowerCase());
    });
    if (byName) return byName;
  }
  if (tierCode) {
    const normTier = String(tierCode).toUpperCase().trim();
    const byCode = zones.find(z => resolveTierCode(z) === normTier);
    if (byCode) return byCode;
  }
  return null;
}

export function buildScannerEventConfig(event, stations = []) {
  const zones = Array.isArray(event?.zones) ? event.zones : [];
  const hasZones = Boolean(event?.hasZones && zones.length > 0);
  const categories = hasZones
    ? zones.map(z => ({
        id: resolveTierCode(z),
        zoneId: z.id,
        name: z.name,
        price: Number(z.price || 0),
        gate: String(z.gate || '').trim(),
        badge: z.badge || '',
        capacity: Number(z.capacity || 0)
      }))
    : [];

  const gateSet = new Set();
  for (const z of zones) {
    const g = String(z?.gate || '').trim();
    if (g && g !== 'All Gates' && g !== 'Gate Other') gateSet.add(g);
  }
  for (const st of stations || []) {
    const g = String(st?.gate || '').trim();
    if (g && g !== 'All Gates' && g !== 'Gate Other') gateSet.add(g);
  }
  const gates = Array.from(gateSet);

  return {
    eventId: event?.id || null,
    eventName: event?.name || '',
    hasZones,
    isMegaEvent: isOct25MegaEvent(event),
    hasGates: gates.length > 0,
    categories,
    gates
  };
}

/**
 * Multi-Database Resilient Registration Helpers:
 * Guarantees zero cross-contamination while ensuring registrations in either
 * ekdujekeliye or ekdujekeliye_oct25 are seamlessly resolved and updated.
 */
function getRegistrationModelsForEvent(eventId) {
  const { Registration: PrimaryReg } = resolveModelsForEvent(eventId);
  let FallbackReg = null;
  try {
    const oct25 = getOct25Database();
    if (PrimaryReg !== Registration) {
      FallbackReg = Registration;
    } else if (oct25 && oct25.Registration !== Registration) {
      FallbackReg = oct25.Registration;
    }
  } catch (_) {}
  return [PrimaryReg, FallbackReg].filter(Boolean);
}

export function extractTierCode(reg, pass, inquiryId, activeEvent = null) {
  const inq = String(inquiryId || reg?.inquiryId || pass?.inquiryId || '').trim().toUpperCase();
  const regTier = String(reg?.tierCode || pass?.tierCode || '').trim().toUpperCase();
  const regZone = String(reg?.zoneName || reg?.zoneId || pass?.zoneName || pass?.zoneId || '').trim().toUpperCase();

  if (regTier && ['FL', 'BL', 'PL', 'WH', 'HB', 'VVIP', 'VIP'].includes(regTier)) {
    return regTier;
  }

  const matchedZone = findMatchingEventZone(activeEvent, reg?.zoneId || pass?.zoneId, reg?.zoneName || pass?.zoneName, regTier);
  if (matchedZone) {
    return resolveTierCode(matchedZone);
  }

  if (regTier) {
    return regTier;
  }

  const inqMatch = inq.match(TIER_REGEX) || inq.match(GENERIC_TIER_INQUIRY_REGEX);
  if (inqMatch) {
    return inqMatch[1].toUpperCase();
  }

  if (reg?.isVip || reg?.vipCategory === 'VVIP' || reg?.freeSeatType === 'VVIP' || inq.includes('VVIP') || regZone.includes('VVIP')) {
    return 'VVIP';
  }
  if (regZone.includes('FOREVER')) return 'FL';
  if (regZone.includes('BELOVED')) return 'BL';
  if (regZone.includes('PURE')) return 'PL';
  if (regZone.includes('HEARTBEAT')) return 'HB';
  if (regZone.includes('WARM')) return 'WH';

  return '';
}

export function resolveAssignedGateForTier(tier, regGate, activeEvent = null, regZoneId = null, regZoneName = null) {
  const cleanRegGate = String(regGate || '').trim();
  const validRegGate = cleanRegGate && cleanRegGate !== 'Gate Other' && cleanRegGate !== 'All Gates'
    ? cleanRegGate
    : '';
  const matchedZone = findMatchingEventZone(activeEvent, regZoneId, regZoneName, tier);

  // On 25 Oct Mega Event, respect explicit per-registration gate overrides (e.g. Gate C Lower) first
  if (activeEvent && !isOct25MegaEvent(activeEvent)) {
    const eventHasGates = Array.isArray(activeEvent.zones) && activeEvent.zones.some(z => String(z?.gate || '').trim());
    if (matchedZone) {
      const zoneGate = String(matchedZone.gate || '').trim();
      if (!zoneGate || zoneGate === 'Gate Other' || zoneGate === 'All Gates') {
        return '';
      }
      return validRegGate || zoneGate;
    }
    if (!eventHasGates) {
      return '';
    }
    return validRegGate;
  }

  if (validRegGate) {
    return validRegGate;
  }
  if (matchedZone) {
    const zoneGate = String(matchedZone.gate || '').trim();
    if (zoneGate && zoneGate !== 'Gate Other' && zoneGate !== 'All Gates') {
      return zoneGate;
    }
  }

  const t = String(tier || '').toUpperCase();
  if (t === 'FL' || t === 'BL') return 'Gate Privilege (ગેટ પ્રિવિલેજ)';
  if (t === 'PL') return 'Gate C Lower / Gate D Lower';
  if (t === 'HB') return 'Gate C Upper / Gate D Upper';
  if (t === 'WH') return 'Gate C Upper / Gate D Upper / Gate A & B';
  if (t === 'VVIP' || t === 'VIP') return 'Gate Privilege / Gate B (Special VVIP Entrance)';
  return 'Designated Gate';
}

export function checkTierAllowed(allowedTiers, attendeeTier, regZone, regIsVip, freeSeatType, vipCategory, activeEvent = null, regZoneId = null) {
  if (!allowedTiers || allowedTiers.length === 0 || allowedTiers.includes('ALL')) {
    return true;
  }
  const normAllowed = allowedTiers.map(t => String(t).toUpperCase().trim());
  const tier = String(attendeeTier || '').toUpperCase();
  const zone = String(regZone || '').toUpperCase();
  const zoneIdNorm = String(regZoneId || '').toUpperCase();
  const matchedAttendeeZone = findMatchingEventZone(activeEvent, regZoneId, regZone, tier);
  const matchedZoneCode = matchedAttendeeZone ? resolveTierCode(matchedAttendeeZone).toUpperCase() : '';
  const matchedZoneIdUpper = matchedAttendeeZone ? String(matchedAttendeeZone.id || '').toUpperCase() : '';

  return normAllowed.some(allowed => {
    if (allowed === 'ALL') return true;
    if (tier && (tier === allowed || (allowed === 'VIP' && tier === 'VVIP'))) return true;
    if (matchedZoneCode && matchedZoneCode === allowed) return true;
    if (zoneIdNorm && zoneIdNorm === allowed) return true;
    if (matchedZoneIdUpper && matchedZoneIdUpper === allowed) return true;
    if (zone && zone.includes(allowed)) return true;
    if (allowed === 'FL' && zone.includes('FOREVER')) return true;
    if (allowed === 'BL' && zone.includes('BELOVED')) return true;
    if (allowed === 'PL' && zone.includes('PURE')) return true;
    if (allowed === 'HB' && zone.includes('HEARTBEAT')) return true;
    if (allowed === 'WH' && zone.includes('WARM')) return true;
    if (allowed === 'VVIP' && (regIsVip || freeSeatType === 'VVIP' || vipCategory === 'VVIP')) return true;
    if (allowed === 'VIP' && regIsVip) return true;
    return false;
  });
}

async function findRegistrationById(regId, eventId) {
  if (!regId) return null;
  const models = getRegistrationModelsForEvent(eventId);
  for (const model of models) {
    try {
      const reg = await model.findById(regId).lean();
      if (reg) return reg;
    } catch (_) {}
  }
  return null;
}

async function updateRegistrationAttendance(regId, eventId, updateFields) {
  if (!regId) return null;
  const models = getRegistrationModelsForEvent(eventId);
  for (const model of models) {
    try {
      const updated = await model.findByIdAndUpdate(
        regId,
        { $set: updateFields },
        { returnDocument: 'after' }
      );
      if (updated) return updated;
    } catch (_) {}
  }
  return null;
}

async function findRegistrationByQuery(query, eventId) {
  const models = getRegistrationModelsForEvent(eventId);
  for (const model of models) {
    try {
      const reg = await model.findOne(query).lean();
      if (reg) return reg;
    } catch (_) {}
  }
  return null;
}

async function findRegistrationsByQuery(query, eventId, select = '') {
  const models = getRegistrationModelsForEvent(eventId);
  const results = [];
  const seenIds = new Set();
  for (const model of models) {
    try {
      const q = select ? model.find(query).select(select).lean() : model.find(query).lean();
      const list = await q;
      for (const item of list) {
        const idStr = String(item._id);
        if (!seenIds.has(idStr)) {
          seenIds.add(idStr);
          results.push(item);
        }
      }
    } catch (_) {}
  }
  return results;
}

function getDateVariants(dateStr) {
  if (!dateStr || dateStr === 'TBD' || dateStr === 'TBA') return [];
  const iso = parseDateToISO(dateStr);
  const dmy = formatToDDMMYYYY(dateStr);
  return Array.from(new Set([dateStr, iso, dmy].filter(Boolean)));
}

function resolveScannerCouplePhoto(reg) {
  if (!reg) return null;
  try {
    const mediaState = mediaService.resolveRegistrationMediaSync(reg);
    return mediaState?.couplePhoto || reg.couplePhoto || null;
  } catch (_) {
    return reg.couplePhoto || null;
  }
}

// In-Memory Real-Time Attendance Stats Cache (5s TTL) + Dashboard Invalidation Debounce
const liveAttendanceStatsCache = new Map();
const STATS_CACHE_TTL_MS = 5 * 1000;
const DASHBOARD_INVALIDATE_MIN_INTERVAL_MS = 5 * 1000;
let lastDashboardInvalidatedAt = 0;

// Short-TTL coalescing caches for 5-10 concurrent gate scanners on 1-vCPU droplets
const prepareBundleCache = new Map(); // eventId -> { payload, etag, expiry }
const prepareInFlightMap = new Map(); // eventId -> Promise<{ payload, etag }>
const PREPARE_CACHE_TTL_MS = 10 * 1000;

const deltasResponseCache = new Map(); // key -> { data, expiry }
const DELTAS_CACHE_TTL_MS = 2 * 1000;

const feedResponseCache = new Map(); // key -> { data, etag, expiry }
const FEED_CACHE_TTL_MS = 2500;

export function recordLiveCheckIn(eventId) {
  const cached = liveAttendanceStatsCache.get(eventId);
  if (cached && cached.data) {
    cached.data.presentCount = (cached.data.presentCount || 0) + 1;
    cached.data.remaining = Math.max(0, (cached.data.totalConfirmed || 0) - cached.data.presentCount);
    cached.data.refreshedAt = new Date().toISOString();
    cached.expiry = Date.now() + STATS_CACHE_TTL_MS;
    return cached.data;
  }
  return null;
}

export function invalidateLiveAttendanceStatsCache(eventId, { forceDashboard = false } = {}) {
  if (eventId) {
    liveAttendanceStatsCache.delete(eventId);
  } else {
    liveAttendanceStatsCache.clear();
  }
  feedResponseCache.clear();
  const now = Date.now();
  if (forceDashboard || now - lastDashboardInvalidatedAt >= DASHBOARD_INVALIDATE_MIN_INTERVAL_MS) {
    lastDashboardInvalidatedAt = now;
    try {
      invalidateDashboardCache();
    } catch (_) {}
  }
}

function invalidateScannerEndpointCaches(eventId = null) {
  if (eventId) {
    prepareBundleCache.delete(eventId);
    for (const key of deltasResponseCache.keys()) {
      if (key.startsWith(`${eventId}:`)) deltasResponseCache.delete(key);
    }
  } else {
    prepareBundleCache.clear();
    deltasResponseCache.clear();
  }
  feedResponseCache.clear();
}

/**
 * Helper: Aggregate real-time gate attendance stats for an event (< 5ms cached)
 * Aggregates across isolated event database and primary database safely.
 */
export async function getEventLiveAttendanceStats(eventId) {
  const now = Date.now();
  const cached = liveAttendanceStatsCache.get(eventId);
  if (cached && now < cached.expiry) {
    return cached.data;
  }

  const models = getRegistrationModelsForEvent(eventId);
  let totalConfirmed = 0;
  let presentCount = 0;

  for (const model of models) {
    try {
      const [conf, pres] = await Promise.all([
        model.countDocuments({
          programId: eventId,
          isDeleted: { $ne: true },
          $or: [{ status: 'approved' }, { 'payment.status': 'captured' }]
        }),
        model.countDocuments({
          programId: eventId,
          isDeleted: { $ne: true },
          attendance: 'present'
        })
      ]);
      totalConfirmed += conf;
      presentCount += pres;
    } catch (_) {}
  }

  const [duplicateScans, conflictScans, activeDevices] = await Promise.all([
    ScanRecord.countDocuments({ eventId, result: 'DUPLICATE' }),
    ScanRecord.countDocuments({ eventId, result: 'CONFLICT' }),
    ScanRecord.distinct('deviceId', {
      eventId,
      receivedAtServer: { $gte: new Date(Date.now() - 30 * 60 * 1000) }
    })
  ]);

  const remaining = Math.max(0, totalConfirmed - presentCount);
  const pubKeyInfo = qrPassService.getPublicKeyInfo();
  const qrKeyFingerprint = pubKeyInfo?.publicKeySpkiBase64
    ? crypto.createHash('sha256').update(pubKeyInfo.publicKeySpkiBase64).digest('hex').slice(0, 16)
    : '';
  const activeEventDoc = await Event.findOne({
    $or: [{ id: eventId }, { slug: eventId }, { date: eventId }]
  }).select('lastScannerResetAt').lean();
  const lastResetAt = activeEventDoc?.lastScannerResetAt
    ? new Date(activeEventDoc.lastScannerResetAt).toISOString()
    : null;

  const stats = {
    eventId,
    totalConfirmed,
    presentCount,
    remaining,
    duplicateScans,
    conflictScans,
    activeDeviceCount: Math.max(1, activeDevices.length),
    qrKeyFingerprint,
    lastResetAt,
    refreshedAt: new Date().toISOString()
  };

  liveAttendanceStatsCache.set(eventId, {
    data: stats,
    expiry: now + STATS_CACHE_TTL_MS
  });

  return stats;
}

/**
 * 1. Online Scanner Atomic Verification & Attendance Marking
 */
export async function handleOnlineScan(req, res) {
  try {
    const { qrToken, eventId, deviceId, scanLocalId, deviceSequence = 1, scannedAtDevice, stationNumber: bodyStationNumber, gate: bodyGate } = req.body;

    if (!qrToken || !eventId || !deviceId) {
      return res.status(400).json({
        result: 'INVALID',
        error: 'Missing required parameters (qrToken, eventId, deviceId).'
      });
    }

    const cleanToken = String(qrToken).trim();
    const operatorUserId = req.user?.username || req.user?.role || 'gate_staff';
    const scanId = `SCAN-${crypto.randomBytes(8).toString('hex')}`;
    const scannedAt = scannedAtDevice ? new Date(scannedAtDevice) : new Date();

    // 1. Resolve Canonical Event via in-memory cache first (< 1ms) before falling back to MongoDB
    const isObjectId = typeof eventId === 'string' && /^[0-9a-fA-F]{24}$/.test(eventId);
    const inputDateVariants = getDateVariants(eventId);
    const activeEvent = (await eventService.getEventBySlug(eventId)) || (await Event.findOne({
      $or: [
        { id: eventId },
        { slug: eventId },
        { date: eventId },
        ...inputDateVariants.map(d => ({ date: d })),
        ...(isObjectId ? [{ _id: eventId }] : [])
      ]
    }).lean());

    const canonicalEventId = activeEvent?.id || eventId;
    const eventDateVariants = getDateVariants(activeEvent?.date);
    const validEventIds = Array.from(new Set([
      eventId,
      canonicalEventId,
      activeEvent?.slug,
      activeEvent?.date,
      ...eventDateVariants
    ].filter(Boolean)));

    // 2. Resolve Dynamic Garuda Security Guard Station (if specified via query, body, or station token)
    const rawStationNum = bodyStationNumber !== undefined && bodyStationNumber !== null
      ? bodyStationNumber
      : (req.query?.stationNumber || req.user?.stationNumber || null);

    const stationNum = rawStationNum ? Number(rawStationNum) : null;
    let currentStation = null;
    if (stationNum && !isNaN(stationNum)) {
      currentStation = await ScannerStation.findOne({
        eventId: { $in: validEventIds },
        stationNumber: stationNum
      });
    }

    // A. Cryptographic Signature Verification & Resilient Multi-Format Fallback
    let verifyResult = qrPassService.verifyPassToken(cleanToken);

    // Resilient Fallback: If cryptographic signature didn't verify (e.g. key rotated after deploy,
    // pass URL scanned from screen, raw inquiryId, or older pass format)
    if (!verifyResult.valid) {
      let candidatePass = null;

      // Fallback 1: Direct match in Pass collection by qrToken
      candidatePass = await Pass.findOne({ qrToken: cleanToken });

      // Fallback 2: If token contains dot (base64url payload.signature), extract passId from payload
      if (!candidatePass && cleanToken.includes('.')) {
        try {
          const rawPayload = JSON.parse(Buffer.from(cleanToken.split('.')[0], 'base64url').toString('utf8'));
          if (rawPayload?.passId) {
            candidatePass = await Pass.findOne({ passId: rawPayload.passId });
          }
        } catch (_) { }
      }

      // Fallback 3: If token is a pass URL (e.g. https://.../pass/EDKL-...) or raw inquiryId / passId
      if (!candidatePass) {
        let extractedId = cleanToken;
        const passUrlMatch = cleanToken.match(/\/pass\/([A-Za-z0-9_-]+)/i);
        if (passUrlMatch) {
          extractedId = passUrlMatch[1];
        }
        const safeExtracted = escapeRegex(extractedId.trim());
        const idQuery = safeExtracted
          ? [
              { passId: extractedId.trim().toUpperCase() },
              { inquiryId: { $regex: new RegExp(`^${safeExtracted}$`, 'i') } }
            ]
          : [{ passId: extractedId.toUpperCase() }];

        // Prefer matching current event first, then any event (to catch WRONG_EVENT cleanly)
        candidatePass = await Pass.findOne({
          eventId: { $in: validEventIds },
          $or: idQuery
        });

        if (!candidatePass) {
          candidatePass = await Pass.findOne({ $or: idQuery });
        }

        // Fallback 4: If not yet issued in Pass, check if Registration exists and auto-issue
        if (!candidatePass && safeExtracted) {
          const baseInqQuery = {
            inquiryId: { $regex: new RegExp(`^${safeExtracted}$`, 'i') },
            status: { $ne: 'replaced' },
            isDeleted: { $ne: true }
          };
          const matchedReg =
            (await findRegistrationByQuery({ programId: { $in: validEventIds }, ...baseInqQuery }, canonicalEventId)) ||
            (await findRegistrationByQuery(baseInqQuery, canonicalEventId));
          if (matchedReg && (matchedReg.status === 'approved' || matchedReg.payment?.status === 'captured')) {
            candidatePass = await qrPassService.ensurePass(matchedReg, activeEvent || { id: canonicalEventId });
          }
        }
      }

      if (candidatePass) {
        verifyResult = {
          valid: true,
          payload: {
            v: candidatePass.version || 1,
            eventId: candidatePass.eventId,
            passId: candidatePass.passId,
            version: candidatePass.version || 1,
            issuedAt: candidatePass.issuedAt ? Math.floor(candidatePass.issuedAt.getTime() / 1000) : 0,
            keyId: candidatePass.keyId
          }
        };
      }
    }

    if (!verifyResult.valid) {
      await ScanRecord.create({
        scanId,
        eventId: canonicalEventId,
        deviceId,
        operatorUserId,
        mode: 'ONLINE',
        result: 'INVALID_SIGNATURE',
        deviceSequence,
        scannedAtDevice: scannedAt,
        receivedAtServer: new Date()
      });

      return res.json({
        result: 'INVALID_SIGNATURE',
        message: 'Invalid cryptographic QR signature or unrecognized pass format.'
      });
    }

    const payload = verifyResult.payload;

    // B. Wrong Event / Old Seminar Check
    const isMatchingCurrentEvent = !payload.eventId || validEventIds.includes(payload.eventId);
    if (!isMatchingCurrentEvent) {
      // Look up previous/other seminar details to give clear, respectful guidance
      const otherEvent = await Event.findOne({
        $or: [
          { id: payload.eventId },
          { slug: payload.eventId },
          { date: payload.eventId },
          ...(typeof payload.eventId === 'string' && /^[0-9a-fA-F]{24}$/.test(payload.eventId) ? [{ _id: payload.eventId }] : [])
        ]
      }).lean();

      let otherCoupleName = 'Registered Couple';
      let otherCouplePhoto = null;
      let otherIsVip = false;
      let otherPhone = '';
      const otherPass = await Pass.findOne({ passId: payload.passId }).lean();
      if (otherPass?.registrationId) {
        const otherReg = await findRegistrationById(otherPass.registrationId, payload.eventId);
        if (otherReg) {
          otherCoupleName = `${otherReg.husbandName || ''} & ${otherReg.wifeName || ''} ${otherReg.surname || ''}`.trim();
          otherCouplePhoto = resolveScannerCouplePhoto(otherReg);
          otherIsVip = Boolean(otherReg.isVip);
          otherPhone = otherReg.phoneNumber || '';
        }
      }

      await ScanRecord.create({
        scanId,
        eventId: canonicalEventId,
        passId: payload.passId,
        deviceId,
        operatorUserId,
        mode: 'ONLINE',
        result: 'WRONG_EVENT',
        deviceSequence,
        scannedAtDevice: scannedAt,
        receivedAtServer: new Date()
      });

      return res.json({
        result: 'WRONG_EVENT',
        passId: payload.passId,
        inquiryId: otherPass?.inquiryId,
        coupleName: otherCoupleName,
        couplePhoto: otherCouplePhoto,
        isVip: otherIsVip,
        phoneNumber: otherPhone,
        registeredForEvent: otherEvent?.name || payload.eventId,
        registeredForDate: otherEvent?.date || '',
        passEventId: payload.eventId,
        message: otherEvent
          ? `This pass was registered for an earlier seminar: "${otherEvent.name}" (${otherEvent.date}). It cannot be used for tonight's seminar.`
          : `This pass is registered for another seminar session (${payload.eventId}), not tonight's batch.`
      });
    }

    // C. Resolve Pass from Database
    const currentPass = await Pass.findOne({ passId: payload.passId });
    if (!currentPass) {
      await ScanRecord.create({
        scanId,
        eventId: canonicalEventId,
        passId: payload.passId,
        deviceId,
        operatorUserId,
        mode: 'ONLINE',
        result: 'UNKNOWN_PASS',
        deviceSequence,
        scannedAtDevice: scannedAt,
        receivedAtServer: new Date()
      });

      return res.json({
        result: 'UNKNOWN_PASS',
        message: 'Pass record not found in system.'
      });
    }

    // D. Revocation Check
    if (currentPass.status === 'REVOKED' || currentPass.status === 'CANCELLED') {
      await ScanRecord.create({
        scanId,
        eventId: canonicalEventId,
        passId: currentPass.passId,
        registrationId: currentPass.registrationId,
        inquiryId: currentPass.inquiryId,
        deviceId,
        operatorUserId,
        mode: 'ONLINE',
        result: 'REVOKED',
        deviceSequence,
        scannedAtDevice: scannedAt,
        receivedAtServer: new Date()
      });

      return res.json({
        result: 'REVOKED',
        passId: currentPass.passId,
        inquiryId: currentPass.inquiryId,
        message: 'This pass has been cancelled or revoked.'
      });
    }

    // E. PRIORITY SECURITY CHECK: Has This Pass Already Been Admitted? (Duplicate / Re-entry Check)
    // An already admitted pass is an unauthorized re-entry attempt, regardless of gate station or tier!
    if (currentPass.firstScannedAt) {
      const reg = await findRegistrationById(currentPass.registrationId, canonicalEventId);
      const coupleName = reg ? `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim() : 'Registered Couple';
      const couplePhoto = resolveScannerCouplePhoto(reg);
      const attendeeTier = extractTierCode(reg, currentPass, currentPass.inquiryId, activeEvent);
      const assignedGate = resolveAssignedGateForTier(attendeeTier, reg?.gate || currentPass.gate, activeEvent, reg?.zoneId, reg?.zoneName) || null;
      const liveStats = await getEventLiveAttendanceStats(canonicalEventId);

      // SAME-DEVICE RECENT ECHO GUARD (Within 8 seconds on SAME device):
      // If the SAME scanner device scanned this pass within the last 8 seconds,
      // this is the same attendee still standing in front of the camera frame.
      // Return idempotent VALID confirmation instead of flashing a duplicate warning!
      const isSameDeviceRecentEcho =
        currentPass.firstScannedBy?.deviceId === deviceId &&
        (Date.now() - new Date(currentPass.firstScannedAt).getTime() < 8000);

      if (isSameDeviceRecentEcho) {
        return res.json({
          result: 'VALID',
          passId: currentPass.passId,
          inquiryId: currentPass.inquiryId,
          coupleName,
          couplePhoto,
          isVip: Boolean(reg?.isVip),
          vipCategory: reg?.vipCategory || (reg?.tags?.includes('INFLUENCER') ? 'INFLUENCER' : null),
          freeSeatType: reg?.freeSeatType || null,
          tags: reg?.tags || [],
          zoneName: reg?.zoneName || null,
          gate: assignedGate,
          phoneNumber: reg?.phoneNumber || '',
          firstScannedAt: currentPass.firstScannedAt,
          scannedByDevice: deviceId,
          scannedByOperator: operatorUserId,
          stationNumber: currentStation?.stationNumber || null,
          stationGate: currentStation?.gate || null,
          stationAdmittedCount: currentStation?.admittedCount || 0,
          stationQuota: currentStation?.quota || 0,
          message: 'Entry Approved (Already verified on this scanner).',
          liveStats
        });
      }

      // Genuine Duplicate Scan:
      // Debounce check: If this device already triggered a DUPLICATE for this pass in the last 4 seconds,
      // do NOT create an extra ScanRecord (prevents +2 counter jump from back-to-back camera frames)
      const recentDuplicate = await ScanRecord.findOne({
        passId: currentPass.passId,
        deviceId,
        result: 'DUPLICATE',
        receivedAtServer: { $gte: new Date(Date.now() - 4000) }
      });

      if (!recentDuplicate) {
        await Pass.updateOne(
          { _id: currentPass._id },
          {
            $set: { lastScannedAt: new Date() },
            $inc: { scanCount: 1 }
          }
        );

        if (currentStation) {
          await ScannerStation.updateOne(
            { _id: currentStation._id },
            { $inc: { duplicateCount: 1 }, $set: { lastActiveAt: new Date() } }
          );
        }

        await ScanRecord.create({
          scanId,
          eventId: canonicalEventId,
          passId: currentPass.passId,
          registrationId: currentPass.registrationId,
          inquiryId: currentPass.inquiryId,
          deviceId,
          stationNumber: currentStation?.stationNumber || req.user?.stationNumber || null,
          gate: currentStation?.gate || currentPass.firstScannedBy?.gate || req.user?.gate || null,
          operatorUserId,
          operatorName: currentStation?.operatorName || req.user?.operatorName || 'Security Guard',
          operatorPhone: currentStation?.operatorPhone || req.user?.operatorPhone || '',
          mode: 'ONLINE',
          result: 'DUPLICATE',
          deviceSequence,
          scannedAtDevice: scannedAt,
          receivedAtServer: new Date()
        });
      }

      return res.json({
        result: 'ALREADY_SCANNED',
        passId: currentPass.passId,
        inquiryId: currentPass.inquiryId,
        coupleName,
        couplePhoto,
        isVip: Boolean(reg?.isVip),
        vipCategory: reg?.vipCategory || (reg?.tags?.includes('INFLUENCER') ? 'INFLUENCER' : null),
        freeSeatType: reg?.freeSeatType || null,
        tags: reg?.tags || [],
        zoneName: reg?.zoneName || null,
        gate: assignedGate,
        phoneNumber: reg?.phoneNumber || '',
        firstScannedAt: currentPass.firstScannedAt,
        scannedByDevice: currentPass.firstScannedBy?.deviceId || 'Gate Scanner',
        scannedByOperator: currentPass.firstScannedBy?.operatorUserId || 'Gate Staff',
        firstScannedGate: currentPass.firstScannedBy?.gate || null,
        firstScannedStation: currentPass.firstScannedBy?.stationNumber || null,
        currentStationNumber: currentStation?.stationNumber || null,
        currentStationGate: currentStation?.gate || null,
        scanCount: (currentPass.scanCount || 1) + (recentDuplicate ? 0 : 1),
        message: 'Already scanned. Duplicate entry attempt.',
        liveStats
      });
    }

    // F. Pass is FRESH (firstScannedAt is null). Now check Dynamic Station Quota:
    if (currentStation && currentStation.quota > 0 && currentStation.admittedCount >= currentStation.quota) {
      await ScanRecord.create({
        scanId,
        eventId: canonicalEventId,
        deviceId,
        stationNumber: currentStation.stationNumber,
        gate: currentStation.gate,
        operatorUserId,
        mode: 'ONLINE',
        result: 'QUOTA_EXCEEDED',
        deviceSequence,
        scannedAtDevice: scannedAt,
        receivedAtServer: new Date()
      });

      return res.json({
        result: 'QUOTA_EXCEEDED',
        stationNumber: currentStation.stationNumber,
        stationGate: currentStation.gate,
        quota: currentStation.quota,
        admittedCount: currentStation.admittedCount,
        message: `Scanner #${currentStation.stationNumber} (${currentStation.gate}) has reached its limit (${currentStation.quota}/${currentStation.quota}). Direct attendee to adjacent gate.`
      });
    }

    // G. Pass is FRESH. Check Dynamic Station Gate & Allowed Tiers:
    if (currentStation && currentStation.allowedTiers && currentStation.allowedTiers.length > 0 && !currentStation.allowedTiers.includes('ALL')) {
      const candidateReg = await findRegistrationById(currentPass.registrationId, canonicalEventId);
      const attendeeTier = extractTierCode(candidateReg, currentPass, currentPass.inquiryId, activeEvent);
      const regZone = candidateReg?.zoneName || candidateReg?.zoneId || currentPass.zoneName || '';
      const regIsVip = Boolean(candidateReg?.isVip);

      const isAllowed = checkTierAllowed(
        currentStation.allowedTiers,
        attendeeTier,
        regZone,
        regIsVip,
        candidateReg?.freeSeatType,
        candidateReg?.vipCategory,
        activeEvent,
        candidateReg?.zoneId
      );

      if (!isAllowed) {
        const coupleName = candidateReg ? `${candidateReg.husbandName || ''} & ${candidateReg.wifeName || ''} ${candidateReg.surname || ''}`.trim() : 'Attendee';
        const couplePhoto = resolveScannerCouplePhoto(candidateReg);
        const assignedGate = resolveAssignedGateForTier(attendeeTier, candidateReg?.gate || currentPass.gate, activeEvent, candidateReg?.zoneId, candidateReg?.zoneName);

        await ScanRecord.create({
          scanId,
          eventId: canonicalEventId,
          passId: currentPass.passId,
          registrationId: currentPass.registrationId,
          inquiryId: currentPass.inquiryId,
          deviceId,
          stationNumber: currentStation?.stationNumber || req.user?.stationNumber || null,
          gate: currentStation?.gate || req.user?.gate || null,
          operatorUserId,
          operatorName: currentStation?.operatorName || req.user?.operatorName || 'Security Guard',
          operatorPhone: currentStation?.operatorPhone || req.user?.operatorPhone || '',
          mode: 'ONLINE',
          result: 'TIER_MISMATCH',
          deviceSequence,
          scannedAtDevice: scannedAt,
          receivedAtServer: new Date()
        });

        return res.json({
          result: 'TIER_MISMATCH',
          passId: currentPass.passId,
          inquiryId: currentPass.inquiryId,
          coupleName,
          couplePhoto,
          isVip: regIsVip,
          attendeeTier: candidateReg?.zoneName || attendeeTier || 'General',
          assignedGate: assignedGate || undefined,
          stationGate: currentStation.gate,
          stationNumber: currentStation.stationNumber,
          allowedTiers: currentStation.allowedTiers,
          message: assignedGate
            ? `WRONG GATE! This pass is for "${candidateReg?.zoneName || attendeeTier}". Please direct couple to ${assignedGate}.`
            : `CATEGORY MISMATCH! This scanner only accepts selected categories; pass is for "${candidateReg?.zoneName || attendeeTier}".`
        });
      }
    }

    // H. Atomic Attendance Marking (Race-Condition Free, Supporting All Event Aliases)
    const updatedPass = await Pass.findOneAndUpdate(
      {
        _id: currentPass._id,
        firstScannedAt: null,
        status: 'ACTIVE'
      },
      {
        $set: {
          firstScannedAt: new Date(),
          lastScannedAt: new Date(),
          firstScannedBy: {
            deviceId,
            stationNumber: currentStation?.stationNumber || null,
            gate: currentStation?.gate || null,
            operatorUserId,
            mode: 'ONLINE'
          },
          eventId: canonicalEventId
        },
        $inc: { scanCount: 1 }
      },
      { returnDocument: 'after' }
    );

    if (!updatedPass) {
      // Pass was scanned concurrently in another thread at the exact same millisecond
      return res.json({
        result: 'ALREADY_SCANNED',
        passId: currentPass.passId,
        inquiryId: currentPass.inquiryId,
        message: 'Pass was already verified concurrently. Duplicate entry attempt.'
      });
    }

    // First valid scan! Execute registration update, station counter update, and audit log in parallel
    const [reg] = await Promise.all([
      updatedPass.registrationId
        ? updateRegistrationAttendance(
            updatedPass.registrationId,
            canonicalEventId,
            {
              attendance: 'present',
              attendanceAt: new Date(),
              attendanceMethod: 'QR'
            }
          )
        : Promise.resolve(null),
      currentStation
        ? ScannerStation.updateOne(
            { _id: currentStation._id },
            {
              $inc: { admittedCount: 1 },
              $set: { lastActiveAt: new Date(), lastScannedPassId: updatedPass.passId }
            }
          )
        : Promise.resolve(),
      ScanRecord.create({
        scanId,
        eventId: canonicalEventId,
        passId: updatedPass.passId,
        registrationId: updatedPass.registrationId,
        inquiryId: updatedPass.inquiryId,
        deviceId,
        ...(scanLocalId ? { scanLocalId } : {}),
        stationNumber: currentStation?.stationNumber || req.user?.stationNumber || null,
        gate: currentStation?.gate || req.user?.gate || null,
        operatorUserId,
        operatorName: currentStation?.operatorName || req.user?.operatorName || 'Security Guard',
        operatorPhone: currentStation?.operatorPhone || req.user?.operatorPhone || '',
        mode: 'ONLINE',
        result: 'ACCEPTED',
        deviceSequence,
        scannedAtDevice: scannedAt,
        receivedAtServer: new Date()
      })
    ]);

    const coupleName = reg ? `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim() : 'Verified Attendee';
    const couplePhoto = resolveScannerCouplePhoto(reg);

    // Keep cached stats warm on sequential/concurrent scans (saves 6 Mongo count/distinct queries per scan)
    let liveStats = recordLiveCheckIn(canonicalEventId);
    feedResponseCache.clear();
    for (const key of deltasResponseCache.keys()) {
      if (key.startsWith(`${canonicalEventId}:`)) deltasResponseCache.delete(key);
    }
    const nowMs = Date.now();
    if (nowMs - lastDashboardInvalidatedAt >= DASHBOARD_INVALIDATE_MIN_INTERVAL_MS) {
      lastDashboardInvalidatedAt = nowMs;
      try {
        invalidateDashboardCache();
      } catch (_) {}
    }
    if (!liveStats) {
      liveStats = await getEventLiveAttendanceStats(canonicalEventId);
    }

    return res.json({
      result: 'VALID',
      passId: updatedPass.passId,
      inquiryId: updatedPass.inquiryId,
      seatNumber: reg?.seatNumber || null,
      coupleName,
      couplePhoto,
      isVip: Boolean(reg?.isVip),
      vipCategory: reg?.vipCategory || (reg?.tags?.includes('INFLUENCER') ? 'INFLUENCER' : null),
      freeSeatType: reg?.freeSeatType || null,
      tags: reg?.tags || [],
      zoneName: reg?.zoneName || null,
      gate: resolveAssignedGateForTier(extractTierCode(reg, updatedPass, updatedPass.inquiryId, activeEvent), reg?.gate || updatedPass.gate, activeEvent, reg?.zoneId, reg?.zoneName) || null,
      phoneNumber: reg?.phoneNumber || '',
      firstScannedAt: updatedPass.firstScannedAt,
      scannedByDevice: deviceId,
      scannedByOperator: operatorUserId,
      stationNumber: currentStation?.stationNumber || null,
      stationGate: currentStation?.gate || null,
      stationAdmittedCount: (currentStation?.admittedCount || 0) + 1,
      stationQuota: currentStation?.quota || 0,
      message: 'Entry Approved.',
      liveStats
    });
  } catch (err) {
    console.error('[Scanner Controller] Online scan error:', err);
    return res.status(500).json({ error: 'Server error during scan processing.' });
  }
}

/**
 * 2. Prepare Event Bundle for Offline PWA Scanner
 */
export async function prepareOfflineEvent(req, res) {
  try {
    const { eventId } = req.body;
    if (!eventId) {
      return res.status(400).json({ error: 'Event ID is required.' });
    }

    const event = await eventService.getEventBySlug(eventId);
    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const cacheKey = event.id || eventId;
    const buildPreparedBundle = async () => {
      const pubKey = qrPassService.getPublicKeyInfo();

      const validOfflineEventIds = Array.from(new Set([
        eventId,
        event.id,
        event.slug,
        event.date,
        ...getDateVariants(event.date)
      ].filter(Boolean)));

      // Auto-Heal: Ensure all approved registrations for this event have an active Pass before caching roster
      try {
        const approvedWithoutPass = await findRegistrationsByQuery({
          programId: { $in: validOfflineEventIds },
          status: 'approved',
          isDeleted: { $ne: true }
        }, eventId, '_id inquiryId programId');

        const existingPassRegIds = new Set(
          (await Pass.find({ eventId: { $in: validOfflineEventIds } }).select('registrationId').lean())
            .map(p => String(p.registrationId))
        );

        const missingPassRegs = approvedWithoutPass.filter(r => !existingPassRegIds.has(String(r._id)));
        for (const reg of missingPassRegs) {
          await qrPassService.ensurePass(reg, event);
        }
      } catch (healErr) {
        console.warn('[prepareOfflineRoster] Auto-heal notice:', healErr.message);
      }

      // Fast fingerprint pre-check: if a cached bundle < 45s matches exact counts & key, skip full populate & SHA-256 rebuild
      const cachedBundle = prepareBundleCache.get(cacheKey);
      const [activeCount, revokedCount, admittedCount] = await Promise.all([
        Pass.countDocuments({ eventId: { $in: validOfflineEventIds }, status: 'ACTIVE' }),
        Pass.countDocuments({ eventId: { $in: validOfflineEventIds }, status: { $in: OFFLINE_REFUSED_PASS_STATUSES } }),
        Pass.countDocuments({ eventId: { $in: validOfflineEventIds }, status: 'ACTIVE', firstScannedAt: { $ne: null } })
      ]);
      const bundleSignature = `${cacheKey}:${activeCount}:${revokedCount}:${admittedCount}:${pubKey?.keyId || 'k'}`;
      if (cachedBundle && Date.now() < cachedBundle.expiry && cachedBundle.signature === bundleSignature) {
        return cachedBundle;
      }

      // Fetch compact revocation list and already-admitted passes for this event
      const [revokedPasses, admittedPasses] = await Promise.all([
        Pass.find({ eventId: { $in: validOfflineEventIds }, status: { $in: OFFLINE_REFUSED_PASS_STATUSES } }).select('passId version').lean(),
        Pass.find({ eventId: { $in: validOfflineEventIds }, status: 'ACTIVE', firstScannedAt: { $ne: null } }).select('passId').lean()
      ]);

      // Fetch active passes with lightweight attendee roster and one-way SHA-256 token digests for offline verification
      const activePasses = await Pass.find({ eventId: { $in: validOfflineEventIds }, status: 'ACTIVE' })
        .select('passId inquiryId registrationId qrToken')
        .populate({
          path: 'registrationId',
          select: 'husbandName wifeName surname couplePhoto isVip vipCategory freeSeatType tags zoneId zoneName gate phoneNumber r2Media mediaProvider'
        })
        .lean();

      const roster = {};
      for (const p of activePasses) {
        const reg = p.registrationId;
        const tierCode = extractTierCode(reg, p, p.inquiryId, event);
        const resolvedGate = resolveAssignedGateForTier(tierCode, reg?.gate, event, reg?.zoneId, reg?.zoneName) || null;
        const tokenHash = p.qrToken
          ? crypto.createHash('sha256').update(String(p.qrToken).trim()).digest('hex')
          : null;
        roster[p.passId] = {
          passId: p.passId,
          inquiryId: p.inquiryId,
          tokenHash,
          coupleName: reg ? `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim() : 'Registered Couple',
          couplePhoto: resolveScannerCouplePhoto(reg),
          isVip: Boolean(reg?.isVip),
          vipCategory: reg?.vipCategory || (reg?.tags?.includes('INFLUENCER') ? 'INFLUENCER' : null),
          freeSeatType: reg?.freeSeatType || null,
          tags: reg?.tags || [],
          zoneId: reg?.zoneId || null,
          zoneName: reg?.zoneName || null,
          tierCode: tierCode || null,
          gate: resolvedGate,
          phoneNumber: reg?.phoneNumber || ''
        };
      }

      const payload = {
        success: true,
        eventId: event.id,
        validEventIds: validOfflineEventIds,
        eventName: event.name,
        eventDate: event.date,
        eventTime: event.time || '8:30 PM',
        venue: event.venue || '',
        eventConfig: buildScannerEventConfig(event),
        publicKey: pubKey,
        revokedPassIds: revokedPasses.map(p => p.passId),
        admittedPassIds: admittedPasses.map(p => p.passId),
        roster,
        cachedAt: new Date().toISOString()
      };
      const entry = {
        signature: bundleSignature,
        etag: `W/"prep-${bundleSignature}"`,
        payload,
        expiry: Date.now() + 45 * 1000
      };
      prepareBundleCache.set(cacheKey, entry);
      return entry;
    };

    let bundlePromise = prepareInFlightMap.get(cacheKey);
    if (!bundlePromise) {
      bundlePromise = buildPreparedBundle().finally(() => {
        prepareInFlightMap.delete(cacheKey);
      });
      prepareInFlightMap.set(cacheKey, bundlePromise);
    }

    const resultEntry = await bundlePromise;
    res.set('ETag', resultEntry.etag);
    res.set('Cache-Control', 'private, max-age=10');
    return res.json(resultEntry.payload);
  } catch (err) {
    console.error('[Scanner Controller] Prepare offline error:', err);
    return res.status(500).json({ error: 'Failed to prepare offline event cache.' });
  }
}

/**
 * 3. Batch Offline Sync Endpoint (Multi-Device Deterministic Conflict Resolution)
 */
export async function handleOfflineSync(req, res) {
  try {
    const {
      deviceId,
      eventId,
      scans = [],
      stationNumber: bodyStationNumber,
      gate: bodyGate,
      operatorName: bodyOperatorName,
      operatorPhone: bodyOperatorPhone
    } = req.body;

    if (!deviceId || !eventId || !Array.isArray(scans)) {
      return res.status(400).json({ error: 'Invalid sync payload (deviceId, eventId, scans[] required).' });
    }

    const operatorUserId = req.user?.username || req.user?.role || 'gate_staff';
    const results = [];

    // 1. Resolve Canonical Event & All Valid Alias Identifiers (id, slug, date, _id)
    const isObjectId = typeof eventId === 'string' && /^[0-9a-fA-F]{24}$/.test(eventId);
    const activeEvent = await Event.findOne({
      $or: [
        { id: eventId },
        { slug: eventId },
        { date: eventId },
        ...(isObjectId ? [{ _id: eventId }] : [])
      ]
    }).lean();

    const canonicalEventId = activeEvent?.id || eventId;
    const validEventIds = Array.from(new Set([
      eventId,
      canonicalEventId,
      activeEvent?.slug,
      activeEvent?.date,
      ...getDateVariants(activeEvent?.date)
    ].filter(Boolean)));

    // Resolve ScannerStation(s) for accurate station admission counters & live ticker attribution
    const deviceStationMatch = String(deviceId || '').match(/^GARUDA-(\d{1,3})\b/i);
    const fallbackStationNum = Number(
      bodyStationNumber ?? req.query?.stationNumber ?? req.user?.stationNumber ?? (deviceStationMatch ? deviceStationMatch[1] : null)
    ) || null;
    const eventStations = await ScannerStation.find({ eventId: { $in: validEventIds } }).lean();
    const stationMap = new Map(eventStations.map((st) => [Number(st.stationNumber), st]));

    const resolveSyncStationMeta = (scanItem) => {
      const itemDeviceMatch = String(scanItem?.deviceId || '').match(/^GARUDA-(\d{1,3})\b/i);
      const stNum = Number(
        scanItem?.stationNumber ?? fallbackStationNum ?? (itemDeviceMatch ? itemDeviceMatch[1] : null)
      ) || null;
      const stDoc = stNum ? stationMap.get(stNum) || null : null;
      return {
        stationNumber: stDoc?.stationNumber || stNum || null,
        stationDoc: stDoc,
        gate: scanItem?.gate || stDoc?.gate || bodyGate || req.user?.gate || null,
        operatorName: stDoc?.operatorName || bodyOperatorName || req.user?.operatorName || 'Security Guard',
        operatorPhone: stDoc?.operatorPhone || bodyOperatorPhone || req.user?.operatorPhone || ''
      };
    };

    // Process scans in chronological device order
    const sortedScans = [...scans].sort((a, b) => {
      const timeA = new Date(a?.scannedAtDevice || 0).getTime();
      const timeB = new Date(b?.scannedAtDevice || 0).getTime();
      return timeA - timeB;
    });

    for (const scan of sortedScans) {
      const scanLocalId = scan?.scanLocalId ? String(scan.scanLocalId).trim() : '';
      try {
        const qrToken = scan?.qrToken ? String(scan.qrToken).trim() : '';
        const clientPassId = scan?.passId ? String(scan.passId).trim().toUpperCase() : '';
        const scannedAtDevice = scan?.scannedAtDevice;
        const deviceSequence = scan?.deviceSequence;
        const scanDeviceId = String(scan?.deviceId || deviceId).trim();
        const parsedScannedAt = scannedAtDevice ? new Date(scannedAtDevice) : new Date();
        const scannedAt = Number.isNaN(parsedScannedAt.getTime()) ? new Date() : parsedScannedAt;
        const stMeta = resolveSyncStationMeta(scan);

        // Idempotency check across explicit scan.deviceId, request deviceId, and deviceId embedded in scanLocalId
        // (protects against online-timeout -> offline-failover races where online used GARUDA-* and legacy cached clients sent EDKL-DEVICE-*)
        const embeddedDevMatch = scanLocalId.match(/^SCN-(?:MANUAL-)?(.+?)-\d{12,}/i);
        const deviceCandidates = Array.from(
          new Set([scanDeviceId, deviceId, embeddedDevMatch?.[1]].filter(Boolean))
        );
        const existingScan = scanLocalId
          ? await ScanRecord.findOne({ scanLocalId, deviceId: { $in: deviceCandidates } })
          : null;
        if (existingScan) {
          results.push({
            scanLocalId,
            result: existingScan.result,
            status: 'ALREADY_SYNCED',
            passId: existingScan.passId
          });
          continue;
        }

        const isManualOfflineScan = qrToken.startsWith('MANUAL-');
        let verifyResult = isManualOfflineScan ? { valid: false } : qrPassService.verifyPassToken(qrToken);

        // Offline Manual Roster Entry fallback (`MANUAL-<passId>`)
        if (!verifyResult.valid && isManualOfflineScan) {
          const manualPassId = qrToken.slice('MANUAL-'.length).trim().toUpperCase() || clientPassId;
          if (manualPassId) {
            const dbPass =
              (await Pass.findOne({ passId: manualPassId, eventId: { $in: validEventIds } })) ||
              (await Pass.findOne({ passId: manualPassId }));
            if (dbPass) {
              verifyResult = {
                valid: true,
                payload: {
                  v: dbPass.version || 1,
                  eventId: dbPass.eventId,
                  passId: dbPass.passId,
                  version: dbPass.version || 1,
                  issuedAt: dbPass.issuedAt ? Math.floor(dbPass.issuedAt.getTime() / 1000) : 0,
                  keyId: dbPass.keyId
                }
              };
            }
          }
        }

        // Fallback: match server-issued qrToken directly across ephemeral key rotations
        if (!verifyResult.valid && qrToken && !isManualOfflineScan) {
          const dbPass = await Pass.findOne({ qrToken });
          if (dbPass) {
            verifyResult = {
              valid: true,
              payload: {
                v: dbPass.version || 1,
                eventId: dbPass.eventId,
                passId: dbPass.passId,
                version: dbPass.version || 1,
                issuedAt: dbPass.issuedAt ? Math.floor(dbPass.issuedAt.getTime() / 1000) : 0,
                keyId: dbPass.keyId
              }
            };
          }
        }

        if (!verifyResult.valid) {
          await ScanRecord.create({
            scanId: `SCAN-OFF-${crypto.randomBytes(8).toString('hex')}`,
            eventId: canonicalEventId,
            passId: clientPassId || undefined,
            deviceId: scanDeviceId,
            stationNumber: stMeta.stationNumber,
            gate: stMeta.gate,
            operatorUserId,
            operatorName: stMeta.operatorName,
            operatorPhone: stMeta.operatorPhone,
            mode: 'OFFLINE_SYNC',
            result: 'INVALID_SIGNATURE',
            scanLocalId,
            deviceSequence: deviceSequence || 1,
            scannedAtDevice: scannedAt,
            receivedAtServer: new Date()
          });

          results.push({ scanLocalId, result: 'INVALID_SIGNATURE', status: 'PROCESSED' });
          continue;
        }

        const payload = verifyResult.payload;

        const isMatchingCurrentEvent = !payload.eventId || validEventIds.includes(payload.eventId);
        if (!isMatchingCurrentEvent) {
          await ScanRecord.create({
            scanId: `SCAN-OFF-${crypto.randomBytes(8).toString('hex')}`,
            eventId: canonicalEventId,
            passId: payload.passId,
            deviceId: scanDeviceId,
            stationNumber: stMeta.stationNumber,
            gate: stMeta.gate,
            operatorUserId,
            operatorName: stMeta.operatorName,
            operatorPhone: stMeta.operatorPhone,
            mode: 'OFFLINE_SYNC',
            result: 'WRONG_EVENT',
            scanLocalId,
            deviceSequence: deviceSequence || 1,
            scannedAtDevice: scannedAt,
            receivedAtServer: new Date()
          });

          results.push({ scanLocalId, result: 'WRONG_EVENT', status: 'PROCESSED' });
          continue;
        }

        // Atomic attendance claim (supporting all event aliases)
        const updatedPass = await Pass.findOneAndUpdate(
          {
            passId: payload.passId,
            eventId: { $in: validEventIds },
            firstScannedAt: null,
            status: 'ACTIVE'
          },
          {
            $set: {
              firstScannedAt: scannedAt,
              lastScannedAt: new Date(),
              firstScannedBy: {
                deviceId: scanDeviceId,
                stationNumber: stMeta.stationNumber,
                gate: stMeta.gate,
                operatorUserId,
                mode: 'OFFLINE_SYNC'
              },
              eventId: canonicalEventId
            },
            $inc: { scanCount: 1 }
          },
          { returnDocument: 'after' }
        );

        if (updatedPass) {
          // First valid scan synchronized! Update registration, station counter, and ScanRecord
          await Promise.all([
            updatedPass.registrationId
              ? updateRegistrationAttendance(updatedPass.registrationId, canonicalEventId, {
                  attendance: 'present',
                  attendanceAt: scannedAt,
                  attendanceMethod: isManualOfflineScan ? 'MANUAL' : 'QR_OFFLINE'
                })
              : Promise.resolve(),
            stMeta.stationDoc
              ? ScannerStation.updateOne(
                  { _id: stMeta.stationDoc._id },
                  {
                    $inc: { admittedCount: 1 },
                    $set: { lastActiveAt: new Date(), lastScannedPassId: updatedPass.passId }
                  }
                )
              : Promise.resolve(),
            ScanRecord.create({
              scanId: `SCAN-OFF-${crypto.randomBytes(8).toString('hex')}`,
              eventId: canonicalEventId,
              passId: updatedPass.passId,
              registrationId: updatedPass.registrationId,
              inquiryId: updatedPass.inquiryId,
              deviceId: scanDeviceId,
              stationNumber: stMeta.stationNumber,
              gate: stMeta.gate,
              operatorUserId,
              operatorName: stMeta.operatorName,
              operatorPhone: stMeta.operatorPhone,
              mode: 'OFFLINE_SYNC',
              result: 'ACCEPTED',
              scanLocalId,
              deviceSequence: deviceSequence || 1,
              scannedAtDevice: scannedAt,
              receivedAtServer: new Date()
            })
          ]);

          results.push({
            scanLocalId,
            result: 'ACCEPTED',
            passId: updatedPass.passId,
            inquiryId: updatedPass.inquiryId,
            status: 'PROCESSED'
          });
        } else {
          // Distinguish genuine duplicate conflict from cancelled/revoked or missing pass
          const currentPass = await Pass.findOne({ passId: payload.passId });
          let nonAdmittedResult = 'CONFLICT';
          if (!currentPass) {
            nonAdmittedResult = 'UNKNOWN_PASS';
          } else if (currentPass.status !== 'ACTIVE') {
            nonAdmittedResult = 'REVOKED';
          } else if (currentPass.eventId && !validEventIds.includes(currentPass.eventId)) {
            nonAdmittedResult = 'WRONG_EVENT';
          }

          await Promise.all([
            nonAdmittedResult === 'CONFLICT' && stMeta.stationDoc
              ? ScannerStation.updateOne(
                  { _id: stMeta.stationDoc._id },
                  { $inc: { duplicateCount: 1 }, $set: { lastActiveAt: new Date() } }
                )
              : Promise.resolve(),
            ScanRecord.create({
              scanId: `SCAN-OFF-${crypto.randomBytes(8).toString('hex')}`,
              eventId: canonicalEventId,
              passId: payload.passId,
              registrationId: currentPass?.registrationId,
              inquiryId: currentPass?.inquiryId,
              deviceId: scanDeviceId,
              stationNumber: stMeta.stationNumber,
              gate: stMeta.gate,
              operatorUserId,
              operatorName: stMeta.operatorName,
              operatorPhone: stMeta.operatorPhone,
              mode: 'OFFLINE_SYNC',
              result: nonAdmittedResult,
              scanLocalId,
              deviceSequence: deviceSequence || 1,
              scannedAtDevice: scannedAt,
              receivedAtServer: new Date()
            })
          ]);

          results.push({
            scanLocalId,
            result: nonAdmittedResult,
            passId: payload.passId,
            inquiryId: currentPass?.inquiryId,
            firstScannedAt: currentPass?.firstScannedAt,
            status: 'PROCESSED'
          });
        }
      } catch (scanErr) {
        console.error('[Scanner Controller] Single offline scan sync error:', scanLocalId, scanErr);
        results.push({
          scanLocalId,
          result: 'ERROR',
          status: 'FAILED',
          error: scanErr?.message || 'Failed to sync scan item'
        });
      }
    }

    invalidateLiveAttendanceStatsCache(canonicalEventId, { forceDashboard: true });
    invalidateScannerEndpointCaches(canonicalEventId);
    const liveStats = await getEventLiveAttendanceStats(canonicalEventId);

    return res.json({
      success: true,
      processedCount: results.length,
      results,
      liveStats
    });
  } catch (err) {
    console.error('[Scanner Controller] Offline sync error:', err);
    return res.status(500).json({ error: 'Server error processing offline sync.' });
  }
}

/**
 * 4. Manual Fallback Attendance by Pass ID / Inquiry ID
 */
export async function handleManualAttendance(req, res) {
  try {
    const { identifier, eventId, deviceId, stationNumber: bodyStationNumber } = req.body;
    if (!identifier || !eventId) {
      return res.status(400).json({ error: 'Identifier (Pass ID, Registration No, or Phone) and eventId are required.' });
    }

    const clean = identifier.trim();

    // 1. Resolve Canonical Event & All Valid Alias Identifiers (id, slug, date, _id)
    const isObjectId = typeof eventId === 'string' && /^[0-9a-fA-F]{24}$/.test(eventId);
    const activeEvent = await Event.findOne({
      $or: [
        { id: eventId },
        { slug: eventId },
        { date: eventId },
        ...(isObjectId ? [{ _id: eventId }] : [])
      ]
    }).lean();

    const canonicalEventId = activeEvent?.id || eventId;
    const validEventIds = Array.from(new Set([
      eventId,
      canonicalEventId,
      activeEvent?.slug,
      activeEvent?.date
    ].filter(Boolean)));

    // 2. Resolve Active Scanner Station (if operating at a gate station)
    const rawStationNum = bodyStationNumber !== undefined && bodyStationNumber !== null
      ? bodyStationNumber
      : (req.query?.stationNumber || req.user?.stationNumber || null);

    const stationNum = rawStationNum ? Number(rawStationNum) : null;
    let currentStation = null;
    if (stationNum && !isNaN(stationNum)) {
      currentStation = await ScannerStation.findOne({
        eventId: { $in: validEventIds },
        stationNumber: stationNum
      });
    }

    // 4. Multi-Format Resilient Lookup (Registration No e.g. FL-5418, BL-010, PL-xxx, WH-xxx, HB-xxx, VVIP-xxx, 10-digit mobile, or Pass ID)
    const upperClean = clean.toUpperCase();
    const digitsOnly = clean.replace(/\D/g, '');

    const phoneCandidates = [];
    if (digitsOnly.length === 10) {
      phoneCandidates.push(digitsOnly, `91${digitsOnly}`, `+91${digitsOnly}`);
    } else if (digitsOnly.length === 12 && digitsOnly.startsWith('91')) {
      phoneCandidates.push(digitsOnly, digitsOnly.substring(2), `+${digitsOnly}`);
    }

    const inquiryPatterns = [];
    const safeClean = escapeRegex(clean);
    // Exact match
    if (safeClean) {
      inquiryPatterns.push(new RegExp(`^${safeClean}$`, 'i'));
    }

    // Match tier formats like FL-5418, BL-010, PL-123, WH-456, HB-789, VVIP-001 or custom 2-4 letter prefixes
    const tierMatch = upperClean.match(/^([A-Z]{2,4})[-_]?(\d+)$/i);
    if (tierMatch) {
      const [, prefix, num] = tierMatch;
      const safePrefix = escapeRegex(prefix);
      const parsedNum = parseInt(num, 10);
      inquiryPatterns.push(new RegExp(`[-_]${safePrefix}[-_]?0*${parsedNum}$`, 'i'));
      inquiryPatterns.push(new RegExp(`${safePrefix}[-_]?${escapeRegex(num)}`, 'i'));
    } else if (digitsOnly.length >= 2 && digitsOnly.length <= 6) {
      // Pure numeric sequence e.g. "5418" or "010" -> matches inquiryId ending with that number
      inquiryPatterns.push(new RegExp(`[-_]0*${parseInt(digitsOnly, 10)}$`, 'i'));
      inquiryPatterns.push(new RegExp(`[-_]${escapeRegex(digitsOnly)}$`, 'i'));
    } else if (safeClean) {
      const normalizedClean = escapeRegex(clean).replace(/[-_]/g, '[-_]?');
      inquiryPatterns.push(new RegExp(normalizedClean, 'i'));
    }

    // Check Pass collection by passId or inquiryId for the CURRENT event first
    let pass = await Pass.findOne({
      eventId: { $in: validEventIds },
      $or: [
        { passId: upperClean },
        { passId: { $in: inquiryPatterns } },
        { inquiryId: { $in: inquiryPatterns } }
      ]
    });

    let matchedUnapprovedReg = null;
    if (!pass) {
      // Search across Registration collection by inquiryId patterns or phone numbers (primary, husband, wife)
      const phoneOrClauses = phoneCandidates.length > 0
        ? [
            { phoneNumber: { $in: phoneCandidates } },
            { 'husband.phone': { $in: phoneCandidates } },
            { 'husband.normalizedPhone': { $in: phoneCandidates } },
            { 'wife.phone': { $in: phoneCandidates } },
            { 'wife.normalizedPhone': { $in: phoneCandidates } }
          ]
        : [];
      const regQuery = {
        $or: [
          { inquiryId: { $in: inquiryPatterns } },
          ...phoneOrClauses
        ],
        status: { $ne: 'replaced' },
        isDeleted: { $ne: true }
      };

      // Priority 1: Current event approved registration
      // Priority 2: Current event non-approved registration (to report pending/rejected status clearly)
      // Priority 3: Other event approved registration (to detect WRONG_EVENT accurately)
      const matchedReg =
        (await findRegistrationByQuery({ programId: { $in: validEventIds }, status: 'approved', ...regQuery }, canonicalEventId)) ||
        (await findRegistrationByQuery({ programId: { $in: validEventIds }, ...regQuery }, canonicalEventId)) ||
        (await findRegistrationByQuery({ status: 'approved', ...regQuery }, canonicalEventId)) ||
        (await findRegistrationByQuery(regQuery, canonicalEventId));

      if (matchedReg) {
        pass = await Pass.findOne({
          $or: [
            { registrationId: matchedReg._id },
            { inquiryId: matchedReg.inquiryId, eventId: matchedReg.programId || canonicalEventId }
          ]
        });

        // Self-Healing: If attendee was approved but pass record was not yet generated, issue it on the spot
        if (!pass && (matchedReg.status === 'approved' || matchedReg.payment?.status === 'captured')) {
          pass = await qrPassService.ensurePass(matchedReg, activeEvent || { id: canonicalEventId });
        } else if (!pass) {
          matchedUnapprovedReg = matchedReg;
        }
      }
    }

    // Fallback: search ANY pass across other events to catch old seminar tickets
    if (!pass && !matchedUnapprovedReg) {
      pass = await Pass.findOne({
        $or: [
          { passId: upperClean },
          { inquiryId: { $in: inquiryPatterns } }
        ]
      });
    }

    if (!pass) {
      if (matchedUnapprovedReg) {
        return res.status(404).json({
          result: 'NOT_FOUND',
          inquiryId: matchedUnapprovedReg.inquiryId,
          status: matchedUnapprovedReg.status,
          message: `Registration ${matchedUnapprovedReg.inquiryId} is currently "${matchedUnapprovedReg.status || 'pending'}" (not approved/paid for gate entry).`
        });
      }
      return res.status(404).json({ result: 'NOT_FOUND', message: 'No registration or pass found matching identifier or phone number.' });
    }

    // 4b. Revocation Check
    if (pass.status === 'REVOKED' || pass.status === 'CANCELLED') {
      await ScanRecord.create({
        scanId: `MANUAL_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        eventId: canonicalEventId,
        passId: pass.passId,
        registrationId: pass.registrationId,
        inquiryId: pass.inquiryId,
        deviceId: deviceId || 'MANUAL',
        stationNumber: currentStation?.stationNumber || req.user?.stationNumber || null,
        gate: currentStation?.gate || req.user?.gate || null,
        operatorUserId: req.user?.username || 'admin',
        mode: 'MANUAL',
        result: 'REVOKED',
        deviceSequence: 0,
        scannedAtDevice: new Date(),
        receivedAtServer: new Date()
      });

      return res.json({
        result: 'REVOKED',
        passId: pass.passId,
        inquiryId: pass.inquiryId,
        message: 'This pass has been cancelled or revoked.'
      });
    }

    // 5. Wrong Event / Old Seminar Check
    const isMatchingCurrentEvent = !pass.eventId || validEventIds.includes(pass.eventId);
    if (!isMatchingCurrentEvent) {
      const otherEvent = await Event.findOne({
        $or: [
          { id: pass.eventId },
          { slug: pass.eventId },
          { date: pass.eventId },
          ...(typeof pass.eventId === 'string' && /^[0-9a-fA-F]{24}$/.test(pass.eventId) ? [{ _id: pass.eventId }] : [])
        ]
      }).lean();

      let coupleName = 'Registered Couple';
      let couplePhoto = null;
      let isVip = false;
      let phoneNumber = '';
      if (pass.registrationId) {
        const reg = await findRegistrationById(pass.registrationId, pass.eventId);
        if (reg) {
          coupleName = `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim();
          couplePhoto = resolveScannerCouplePhoto(reg);
          isVip = Boolean(reg.isVip);
          phoneNumber = reg.phoneNumber || '';
        }
      }

      return res.json({
        result: 'WRONG_EVENT',
        passId: pass.passId,
        inquiryId: pass.inquiryId,
        coupleName,
        couplePhoto,
        isVip,
        phoneNumber,
        registeredForEvent: otherEvent?.name || pass.eventId,
        registeredForDate: otherEvent?.date || '',
        message: otherEvent
          ? `This pass was registered for an earlier seminar: "${otherEvent.name}" (${otherEvent.date}). It cannot be used for tonight's seminar.`
          : `This pass is registered for another seminar session (${pass.eventId}), not tonight's batch.`
      });
    }

    // 6. PRIORITY SECURITY CHECK: Has This Pass Already Been Admitted? (Duplicate / Re-entry Check)
    // An already admitted pass is an unauthorized re-entry attempt, regardless of gate station or tier!
    if (pass.firstScannedAt) {
      const reg = await findRegistrationById(pass.registrationId, canonicalEventId);
      const coupleName = reg ? `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim() : 'Registered Couple';
      const couplePhoto = resolveScannerCouplePhoto(reg);
      const attendeeTier = extractTierCode(reg, pass, pass.inquiryId, activeEvent);
      const assignedGate = resolveAssignedGateForTier(attendeeTier, reg?.gate || pass.gate, activeEvent, reg?.zoneId, reg?.zoneName) || null;
      const liveStats = await getEventLiveAttendanceStats(canonicalEventId);

      return res.json({
        result: 'ALREADY_SCANNED',
        passId: pass.passId,
        inquiryId: pass.inquiryId,
        coupleName,
        couplePhoto,
        isVip: Boolean(reg?.isVip),
        phoneNumber: reg?.phoneNumber || '',
        attendeeTier: reg?.zoneName || attendeeTier || 'General',
        gate: assignedGate,
        firstScannedAt: pass.firstScannedAt,
        scannedByDevice: pass.firstScannedBy?.deviceId || 'Gate Scanner',
        scannedByOperator: pass.firstScannedBy?.operatorUserId || 'Gate Staff',
        message: 'Pass was already marked present. Duplicate entry attempt.',
        liveStats
      });
    }

    // 7. Dynamic Station Quota Check (for fresh admissions)
    if (currentStation && currentStation.quota > 0 && currentStation.admittedCount >= currentStation.quota) {
      return res.json({
        result: 'QUOTA_EXCEEDED',
        stationNumber: currentStation.stationNumber,
        stationGate: currentStation.gate,
        quota: currentStation.quota,
        admittedCount: currentStation.admittedCount,
        message: `Scanner #${currentStation.stationNumber} (${currentStation.gate}) has reached its limit (${currentStation.quota}/${currentStation.quota}). Direct attendee to supervisor or adjacent gate.`
      });
    }

    // 8. Dynamic Station Gate & Tier Verification Check
    if (currentStation && currentStation.allowedTiers && currentStation.allowedTiers.length > 0 && !currentStation.allowedTiers.includes('ALL')) {
      const candidateReg = await findRegistrationById(pass.registrationId, canonicalEventId);
      const attendeeTier = extractTierCode(candidateReg, pass, pass.inquiryId, activeEvent);
      const regZone = candidateReg?.zoneName || candidateReg?.zoneId || pass.zoneName || '';
      const regIsVip = Boolean(candidateReg?.isVip);

      const isAllowed = checkTierAllowed(
        currentStation.allowedTiers,
        attendeeTier,
        regZone,
        regIsVip,
        candidateReg?.freeSeatType,
        candidateReg?.vipCategory,
        activeEvent,
        candidateReg?.zoneId
      );

      if (!isAllowed) {
        const coupleName = candidateReg ? `${candidateReg.husbandName || ''} & ${candidateReg.wifeName || ''} ${candidateReg.surname || ''}`.trim() : 'Attendee';
        const couplePhoto = resolveScannerCouplePhoto(candidateReg);
        const assignedGate = resolveAssignedGateForTier(attendeeTier, candidateReg?.gate || pass.gate, activeEvent, candidateReg?.zoneId, candidateReg?.zoneName);

        await ScanRecord.create({
          scanId: `MANUAL_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          eventId: canonicalEventId,
          passId: pass.passId,
          registrationId: pass.registrationId,
          inquiryId: pass.inquiryId,
          deviceId: deviceId || 'MANUAL',
          stationNumber: currentStation.stationNumber,
          gate: currentStation.gate,
          operatorUserId: req.user?.username || 'admin',
          mode: 'MANUAL',
          result: 'TIER_MISMATCH',
          deviceSequence: 0,
          scannedAtDevice: new Date(),
          receivedAtServer: new Date()
        });

        return res.json({
          result: 'TIER_MISMATCH',
          passId: pass.passId,
          inquiryId: pass.inquiryId,
          coupleName,
          couplePhoto,
          isVip: regIsVip,
          attendeeTier: candidateReg?.zoneName || candidateReg?.tierCode || attendeeTier || 'General',
          assignedGate: assignedGate || undefined,
          stationGate: currentStation.gate,
          stationNumber: currentStation.stationNumber,
          allowedTiers: currentStation.allowedTiers,
          message: assignedGate
            ? `WRONG GATE! This pass is for "${candidateReg?.zoneName || candidateReg?.tierCode || attendeeTier}". Please direct couple to ${assignedGate}.`
            : `CATEGORY MISMATCH! This scanner only accepts selected categories; pass is for "${candidateReg?.zoneName || candidateReg?.tierCode || attendeeTier}".`
        });
      }
    }

    // 9. Atomic Attendance Approval & Station Counter Update
    const updatedManualPass = await Pass.findOneAndUpdate(
      {
        _id: pass._id,
        firstScannedAt: null,
        status: 'ACTIVE'
      },
      {
        $set: {
          firstScannedAt: new Date(),
          lastScannedAt: new Date(),
          firstScannedBy: {
            deviceId: deviceId || 'MANUAL',
            stationNumber: currentStation?.stationNumber || null,
            gate: currentStation?.gate || null,
            operatorUserId: req.user?.username || 'admin',
            mode: 'MANUAL'
          },
          eventId: canonicalEventId
        },
        $inc: { scanCount: 1 }
      },
      { returnDocument: 'after' }
    );

    if (!updatedManualPass) {
      return res.json({
        result: 'ALREADY_SCANNED',
        passId: pass.passId,
        inquiryId: pass.inquiryId,
        message: 'Pass was already verified concurrently. Duplicate entry attempt.'
      });
    }

    pass = updatedManualPass;

    let coupleName = 'Registered Couple';
    let couplePhoto = null;
    let reg = null;
    if (pass.registrationId) {
      reg = await updateRegistrationAttendance(
        pass.registrationId,
        canonicalEventId,
        {
          attendance: 'present',
          attendanceAt: new Date(),
          attendanceMethod: 'MANUAL_ENTRY'
        }
      );
      if (reg) {
        coupleName = `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim();
        couplePhoto = resolveScannerCouplePhoto(reg);
      }
    }

    if (currentStation) {
      await ScannerStation.updateOne(
        { _id: currentStation._id },
        {
          $inc: { admittedCount: 1 },
          $set: { lastActiveAt: new Date(), lastScannedPassId: pass.passId }
        }
      );
    }

    await ScanRecord.create({
      scanId: `MANUAL_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      eventId: canonicalEventId,
      passId: pass.passId,
      registrationId: pass.registrationId,
      inquiryId: pass.inquiryId,
      deviceId: deviceId || 'MANUAL',
      stationNumber: currentStation?.stationNumber || req.user?.stationNumber || null,
      gate: currentStation?.gate || reg?.gate || req.user?.gate || null,
      operatorUserId: req.user?.username || 'admin',
      operatorName: currentStation?.operatorName || req.user?.operatorName || req.user?.username || 'Coordinator',
      operatorPhone: currentStation?.operatorPhone || req.user?.operatorPhone || '',
      mode: 'MANUAL',
      result: 'ACCEPTED',
      deviceSequence: 0,
      scannedAtDevice: new Date(),
      receivedAtServer: new Date()
    });

    // Keep cached stats warm on sequential/concurrent scans (saves 6 Mongo count/distinct queries per scan)
    let liveStats = recordLiveCheckIn(canonicalEventId);
    feedResponseCache.clear();
    for (const key of deltasResponseCache.keys()) {
      if (key.startsWith(`${canonicalEventId}:`)) deltasResponseCache.delete(key);
    }
    const nowMs = Date.now();
    if (nowMs - lastDashboardInvalidatedAt >= DASHBOARD_INVALIDATE_MIN_INTERVAL_MS) {
      lastDashboardInvalidatedAt = nowMs;
      try {
        invalidateDashboardCache();
      } catch (_) {}
    }
    if (!liveStats) {
      liveStats = await getEventLiveAttendanceStats(canonicalEventId);
    }

    return res.json({
      result: 'VALID',
      passId: pass.passId,
      inquiryId: pass.inquiryId,
      coupleName,
      couplePhoto,
      isVip: Boolean(reg?.isVip),
      vipCategory: reg?.vipCategory || (reg?.tags?.includes('INFLUENCER') ? 'INFLUENCER' : null),
      freeSeatType: reg?.freeSeatType || null,
      tags: reg?.tags || [],
      zoneName: reg?.zoneName || null,
      gate: resolveAssignedGateForTier(extractTierCode(reg, pass, pass.inquiryId, activeEvent), reg?.gate || pass.gate, activeEvent, reg?.zoneId, reg?.zoneName) || null,
      phoneNumber: reg?.phoneNumber || '',
      firstScannedAt: pass.firstScannedAt,
      scannedByDevice: deviceId,
      scannedByOperator: req.user?.username || 'admin',
      stationNumber: currentStation?.stationNumber || null,
      stationGate: currentStation?.gate || null,
      stationAdmittedCount: (currentStation?.admittedCount || 0) + 1,
      stationQuota: currentStation?.quota || 0,
      message: 'Manual entry marked present.',
      liveStats
    });
  } catch (err) {
    console.error('[handleManualAttendance Error]:', err);
    return res.status(500).json({ error: 'Error during manual attendance marking.' });
  }
}

/**
 * 5. Live Gate Dashboard Statistics
 */
export async function getScannerStats(req, res) {
  try {
    const { eventId } = req.query;
    if (!eventId) {
      return res.status(400).json({ error: 'eventId query parameter is required.' });
    }

    const stats = await getEventLiveAttendanceStats(eventId);
    const etag = `W/"scan-${eventId}-${stats.totalConfirmed}-${stats.presentCount}-${stats.duplicateScans}-${stats.lastResetAt || '0'}"`;

    res.set('Cache-Control', 'private, max-age=5, stale-while-revalidate=15');
    res.set('ETag', etag);

    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }

    return res.json(stats);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch scanner stats.' });
  }
}

/**
 * 6. Admin Reset Scanner Attendance & Scans for Event
 */
export async function handleResetScannerAttendance(req, res) {
  try {
    if (req.user?.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Access denied: Krishna (Super Admin) authority required to reset scanner status.' });
    }

    const { eventId } = req.body;
    if (!eventId) {
      return res.status(400).json({ error: 'eventId is required in request body.' });
    }

    const event = await Event.findOne({
      $or: [
        { id: eventId },
        { slug: eventId },
        { date: eventId },
        ...(typeof eventId === 'string' && eventId.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: eventId }] : [])
      ]
    });

    const isMega = event?.isMegaEvent || eventId.includes('mega') || eventId.includes('25oct') || eventId.includes('october') || eventId.includes('25-10') || eventId.includes('10-25') || eventId === 'seminar-surat-2026' || eventId === 'couple-seminar-25-october-2026';
    const eventDateVariants = getDateVariants(event?.date);
    const eventIds = Array.from(new Set([
      eventId,
      event?.id,
      event?.slug,
      event?.date,
      ...eventDateVariants,
      ...(isMega ? ['prog-25oct-mega-seminar-2026', 'couple-seminar-25-october-2026', 'seminar-surat-2026', '25-10-2026', '2026-10-25'] : [])
    ].filter(Boolean)));

    // 1. Reset Attendance on Registrations
    const models = getRegistrationModelsForEvent(eventId);
    let totalRegModified = 0;
    for (const model of models) {
      try {
        const res = await model.updateMany(
          {
            $or: [
              { programId: { $in: eventIds } },
              ...eventDateVariants.map(d => ({ programDate: d }))
            ]
          },
          {
            $set: { attendance: 'unmarked' },
            $unset: {
              attendanceAt: '',
              attendanceMethod: '',
              checkedIn: '',
              checkedInAt: '',
              admittedAt: '',
              scannedBy: '',
              gateNumber: ''
            }
          }
        );
        totalRegModified += (res.modifiedCount || 0);
      } catch (_) {}
    }
    const regResult = { modifiedCount: totalRegModified };

    // 2. Reset Passes
    const passResult = await Pass.updateMany(
      {
        $or: [
          { eventId: { $in: eventIds } },
          ...(event?.date ? [{ eventDate: event.date }] : [])
        ]
      },
      {
        $set: {
          firstScannedAt: null,
          lastScannedAt: null,
          scanCount: 0
        },
        $unset: {
          firstScannedBy: ''
        }
      }
    );

    // 3. Delete ScanRecords
    const scanResult = await ScanRecord.deleteMany({
      $or: [
        { eventId: { $in: eventIds } },
        ...(event?.date ? [{ eventDate: event.date }] : [])
      ]
    });

    // 3b. Reset Scanner Stations
    const stationResult = await ScannerStation.updateMany(
      {
        $or: [
          { eventId: { $in: eventIds } },
          ...(event?.date ? [{ eventDate: event.date }] : [])
        ]
      },
      {
        $set: {
          admittedCount: 0,
          duplicateCount: 0,
          lastScannedPassId: null,
          lastActiveAt: null
        }
      }
    );

    // 3c. Persist reset timestamp so connected Admin & Garuda scanners auto-clear cached recent admissions
    const resetAt = new Date();
    await Event.updateMany(
      {
        $or: [
          { id: { $in: eventIds } },
          ...(event?._id ? [{ _id: event._id }] : [])
        ]
      },
      { $set: { lastScannerResetAt: resetAt } }
    );

    // 4. Invalidate Cache (Stats, Prepare/Deltas/Feed, + Event Slug Cache)
    invalidateLiveAttendanceStatsCache(undefined, { forceDashboard: true });
    invalidateScannerEndpointCaches();
    eventService.invalidateCache();

    const stats = await getEventLiveAttendanceStats(eventId);

    return res.json({
      success: true,
      message: 'Scanner attendance, scanner stations, and scan records successfully reset.',
      registrationsReset: regResult.modifiedCount,
      passesReset: passResult.modifiedCount,
      stationsReset: stationResult.modifiedCount,
      scansDeleted: scanResult.deletedCount,
      resetAt: resetAt.toISOString(),
      stats
    });
  } catch (err) {
    console.error('[handleResetScannerAttendance Error]:', err);
    return res.status(500).json({ error: 'Failed to reset scanner attendance: ' + err.message });
  }
}

/**
 * Real-Time Admitted Pass Deltas (< 2ms query via compound index)
 * Returns newly admitted pass IDs since a given timestamp for multi-device cross-gate blacklisting.
 */
export async function getAdmittedPassDeltas(req, res) {
  try {
    const { eventId, since } = req.query;
    if (!eventId) {
      return res.status(400).json({ error: 'Event ID is required.' });
    }

    const event = await eventService.getEventBySlug(eventId);
    const canonicalEventId = event?.id || eventId;
    const validEventIds = Array.from(new Set([
      eventId,
      canonicalEventId,
      event?.slug,
      event?.date
    ].filter(Boolean)));

    const sinceDate = since ? new Date(isNaN(Number(since)) ? since : Number(since)) : new Date(Date.now() - 60 * 1000);
    const windowCacheKey = `${canonicalEventId}:recent`;
    const now = Date.now();
    const tenMinAgoMs = now - 10 * 60 * 1000;

    let admittedPasses = [];
    const cachedWindow = deltasResponseCache.get(windowCacheKey);
    if (sinceDate.getTime() >= tenMinAgoMs && cachedWindow && now < cachedWindow.expiry) {
      admittedPasses = cachedWindow.data.filter(
        (p) => p.lastScannedAt && new Date(p.lastScannedAt).getTime() > sinceDate.getTime()
      );
    } else if (sinceDate.getTime() >= tenMinAgoMs) {
      const windowDocs = await Pass.find({
        eventId: { $in: validEventIds },
        lastScannedAt: { $gt: new Date(tenMinAgoMs) },
        firstScannedAt: { $ne: null }
      })
        .select('passId inquiryId lastScannedAt firstScannedBy')
        .sort({ lastScannedAt: -1 })
        .limit(1000)
        .lean();
      deltasResponseCache.set(windowCacheKey, {
        data: windowDocs,
        expiry: now + DELTAS_CACHE_TTL_MS
      });
      admittedPasses = windowDocs.filter(
        (p) => p.lastScannedAt && new Date(p.lastScannedAt).getTime() > sinceDate.getTime()
      );
    } else {
      admittedPasses = await Pass.find({
        eventId: { $in: validEventIds },
        lastScannedAt: { $gt: sinceDate },
        firstScannedAt: { $ne: null }
      })
        .select('passId inquiryId lastScannedAt firstScannedBy')
        .limit(1000)
        .lean();
    }

    const passIds = admittedPasses.map(p => p.passId);

    return res.json({
      success: true,
      eventId: event?.id || eventId,
      serverTime: new Date().toISOString(),
      serverTimestamp: Date.now(),
      count: passIds.length,
      admittedPassIds: passIds,
      passes: admittedPasses.map(p => ({
        passId: p.passId,
        inquiryId: p.inquiryId,
        scannedAt: p.lastScannedAt,
        gate: p.firstScannedBy?.deviceId || null
      }))
    });
  } catch (err) {
    console.error('[getAdmittedPassDeltas Error]:', err);
    return res.status(500).json({ error: 'Failed to fetch admitted pass deltas.' });
  }
}

/**
 * ---------------------------------------------------------------------------------
 * DYNAMIC GARUDA SCANNER STATION FLEET MANAGEMENT
 * ---------------------------------------------------------------------------------
 */

// 1. Get all stations for event with live metrics
export async function getScannerStations(req, res) {
  try {
    const { eventId } = req.query;
    if (!eventId) {
      return res.status(400).json({ error: 'eventId query parameter is required.' });
    }

    const event = await eventService.getEventBySlug(eventId);
    const validEventIds = Array.from(new Set([
      eventId,
      event?.id,
      event?.slug,
      event?.date
    ].filter(Boolean)));

    const stations = await ScannerStation.find({ eventId: { $in: validEventIds } })
      .sort({ stationNumber: 1 })
      .lean();

    // Ensure all stations have a valid 4-digit PIN for security guards
    const stationsWithPins = await Promise.all(stations.map(async (st) => {
      if (!st.pin) {
        const generatedPin = Math.floor(1000 + Math.random() * 9000).toString();
        await ScannerStation.updateOne({ _id: st._id }, { $set: { pin: generatedPin, pinUpdatedAt: new Date() } });
        st.pin = generatedPin;
      }
      return st;
    }));

    const totalStations = stationsWithPins.length;
    const activeStations = stationsWithPins.filter(s => s.status === 'ACTIVE').length;
    const totalAdmitted = stationsWithPins.reduce((sum, s) => sum + (s.admittedCount || 0), 0);

    return res.json({
      success: true,
      eventId: event?.id || eventId,
      eventConfig: buildScannerEventConfig(event, stationsWithPins),
      stations: stationsWithPins,
      totalStations,
      activeStations,
      totalAdmitted
    });
  } catch (err) {
    console.error('[getScannerStations Error]:', err);
    return res.status(500).json({ error: 'Failed to fetch scanner stations.' });
  }
}

// 2. Create single scanner station
export async function createScannerStation(req, res) {
  try {
    const { eventId, stationNumber, name, gate, allowedTiers, quota, operatorName, operatorPhone, pin } = req.body;
    const targetEventId = String(eventId || '').trim();
    if (!targetEventId || targetEventId === 'all') {
      return res.status(400).json({ error: 'A specific eventId is required to create a scanner station.' });
    }
    if (!stationNumber) {
      return res.status(400).json({ error: 'stationNumber is required.' });
    }

    const event = await eventService.getEventBySlug(targetEventId);
    const canonicalEventId = event?.id || targetEventId;
    const num = Number(stationNumber);
    const cleanOperatorPhone = operatorPhone ? String(operatorPhone).replace(/\D/g, '').slice(-10) : '';
    if (!cleanOperatorPhone || cleanOperatorPhone.length !== 10) {
      return res.status(400).json({ error: 'Guard Mobile Number is required (10 digits). Cannot save station without a valid guard mobile number.' });
    }
    const stationPin = pin ? String(pin).trim() : Math.floor(1000 + Math.random() * 9000).toString();
    const resolvedGate = String(gate || '').trim() || 'All Gates';

    const station = await ScannerStation.findOneAndUpdate(
      { eventId: canonicalEventId, stationNumber: num },
      {
        $set: {
          name: name || `Scanner ${String(num).padStart(2, '0')}`,
          gate: resolvedGate,
          allowedTiers: Array.isArray(allowedTiers) ? allowedTiers : [],
          quota: Number(quota) || 0,
          operatorName: operatorName || 'Security Guard',
          operatorPhone: cleanOperatorPhone,
          pin: stationPin,
          pinUpdatedAt: new Date(),
          status: 'ACTIVE'
        }
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );

    return res.json({ success: true, station });
  } catch (err) {
    console.error('[createScannerStation Error]:', err);
    return res.status(500).json({ error: err.message || 'Failed to create scanner station.' });
  }
}

// 3. Batch Create Scanner Stations (e.g. 1 to N)
export async function batchCreateScannerStations(req, res) {
  try {
    const { eventId, count = 40, stations: customStations, defaultQuota = 0, defaultGate = 'All Gates' } = req.body;
    if (!eventId || eventId === 'all') {
      return res.status(400).json({ error: 'Specific eventId is required.' });
    }

    const event = await eventService.getEventBySlug(eventId);
    const canonicalEventId = event?.id || eventId;
    const fallbackGate = String(defaultGate || '').trim() || 'All Gates';

    let stationsToCreate = [];
    if (Array.isArray(customStations) && customStations.length > 0) {
      stationsToCreate = customStations.map((s, idx) => ({
        eventId: canonicalEventId,
        stationNumber: Number(s.stationNumber || idx + 1),
        name: s.name || `Scanner ${String(s.stationNumber || idx + 1).padStart(2, '0')}`,
        gate: String(s.gate || '').trim() || fallbackGate,
        allowedTiers: Array.isArray(s.allowedTiers) ? s.allowedTiers : [],
        quota: Number(s.quota || defaultQuota) || 0,
        operatorName: s.operatorName || 'Security Guard',
        operatorPhone: s.operatorPhone || '',
        pin: s.pin ? String(s.pin).trim() : Math.floor(1000 + Math.random() * 9000).toString(),
        pinUpdatedAt: new Date(),
        status: s.status || 'ACTIVE'
      }));
    } else {
      const total = Math.min(100, Math.max(1, Number(count) || 40));
      for (let i = 1; i <= total; i++) {
        stationsToCreate.push({
          eventId: canonicalEventId,
          stationNumber: i,
          name: `Scanner ${String(i).padStart(2, '0')}`,
          gate: fallbackGate,
          allowedTiers: ['ALL'],
          quota: Number(defaultQuota) || 0,
          operatorName: 'Security Guard',
          operatorPhone: '',
          pin: Math.floor(1000 + Math.random() * 9000).toString(),
          pinUpdatedAt: new Date(),
          status: 'ACTIVE'
        });
      }
    }

    const operations = stationsToCreate.map(st => ({
      updateOne: {
        filter: { eventId: canonicalEventId, stationNumber: st.stationNumber },
        update: { $set: st },
        upsert: true
      }
    }));

    await ScannerStation.bulkWrite(operations);

    const updated = await ScannerStation.find({ eventId: canonicalEventId })
      .sort({ stationNumber: 1 })
      .lean();

    return res.json({
      success: true,
      createdCount: operations.length,
      stations: updated
    });
  } catch (err) {
    console.error('[batchCreateScannerStations Error]:', err);
    return res.status(500).json({ error: 'Failed to batch create scanner stations.' });
  }
}

// 4. Update Scanner Station (Gate, Tiers, Quota, Status, PIN, Operator)
export async function updateScannerStation(req, res) {
  try {
    const { stationNumber } = req.params;
    const { eventId, name, gate, allowedTiers, quota, status, operatorName, operatorPhone, pin, regeneratePin } = req.body;

    const targetEventId = String(eventId || '').trim();
    if (!targetEventId || targetEventId === 'all') {
      return res.status(400).json({ error: 'A specific eventId is required to update a scanner station.' });
    }
    if (!stationNumber) {
      return res.status(400).json({ error: 'stationNumber is required.' });
    }

    const event = await eventService.getEventBySlug(targetEventId);
    const validEventIds = Array.from(new Set([targetEventId, event?.id, event?.slug, event?.date].filter(Boolean)));
    const num = Number(stationNumber);

    const updateFields = {};
    if (name !== undefined) updateFields.name = name;
    if (gate !== undefined) updateFields.gate = String(gate || '').trim() || 'All Gates';
    if (allowedTiers !== undefined) updateFields.allowedTiers = Array.isArray(allowedTiers) ? allowedTiers : [];
    if (quota !== undefined) updateFields.quota = Math.max(0, Number(quota) || 0);
    if (status !== undefined) updateFields.status = status;
    if (operatorName !== undefined) updateFields.operatorName = operatorName;
    if (operatorPhone !== undefined) {
      const cleanOperatorPhone = String(operatorPhone).replace(/\D/g, '').slice(-10);
      if (!cleanOperatorPhone || cleanOperatorPhone.length !== 10) {
        return res.status(400).json({ error: 'Guard Mobile Number is required (10 digits). Cannot save station without a valid guard mobile number.' });
      }
      updateFields.operatorPhone = cleanOperatorPhone;
    }

    if (regeneratePin) {
      updateFields.pin = Math.floor(1000 + Math.random() * 9000).toString();
      updateFields.pinUpdatedAt = new Date();
    } else if (pin !== undefined && String(pin).trim()) {
      updateFields.pin = String(pin).trim();
      updateFields.pinUpdatedAt = new Date();
    }

    const station = await ScannerStation.findOneAndUpdate(
      { eventId: { $in: validEventIds }, stationNumber: num },
      { $set: updateFields },
      { returnDocument: 'after' }
    );

    if (!station) {
      return res.status(404).json({ error: `Station #${num} not found.` });
    }

    return res.json({ success: true, station });
  } catch (err) {
    console.error('[updateScannerStation Error]:', err);
    return res.status(500).json({ error: err.message || 'Failed to update scanner station.' });
  }
}

// 5. Delete Scanner Station
export async function deleteScannerStation(req, res) {
  try {
    const { stationNumber } = req.params;
    const { eventId } = req.query;

    if (!eventId || !stationNumber) {
      return res.status(400).json({ error: 'eventId and stationNumber are required.' });
    }

    const event = await eventService.getEventBySlug(eventId);
    const validEventIds = Array.from(new Set([eventId, event?.id, event?.slug, event?.date].filter(Boolean)));

    await ScannerStation.deleteOne({
      eventId: { $in: validEventIds },
      stationNumber: Number(stationNumber)
    });

    return res.json({ success: true, message: `Station #${stationNumber} deleted.` });
  } catch (err) {
    console.error('[deleteScannerStation Error]:', err);
    return res.status(500).json({ error: 'Failed to delete scanner station.' });
  }
}

// 6. Generate Temporary Security Guard Access Token & Quick Pairing URL
export async function getStationAccessToken(req, res) {
  try {
    const { stationNumber } = req.params;
    const { eventId } = req.query;

    if (!eventId || !stationNumber) {
      return res.status(400).json({ error: 'eventId and stationNumber are required.' });
    }

    const event = await eventService.getEventBySlug(eventId);
    const canonicalEventId = event?.id || eventId;
    const num = Number(stationNumber);

    let station = await ScannerStation.findOne({
      eventId: canonicalEventId,
      stationNumber: num
    });

    if (station && !station.pin) {
      station.pin = Math.floor(1000 + Math.random() * 9000).toString();
      station.pinUpdatedAt = new Date();
      await station.save();
    }

    const token = createGarudaStationToken({
      stationNumber: num,
      eventId: canonicalEventId,
      gate: station?.gate || 'All Gates',
      operatorName: station?.operatorName || 'Security Guard',
      operatorPhone: station?.operatorPhone || ''
    });

    const host = req.get('host') || 'ekdujekeliye.in';
    const protocol = req.protocol === 'https' || !req.get('host')?.includes('localhost') ? 'https' : 'http';
    const cleanPhone = station?.operatorPhone ? String(station.operatorPhone).replace(/\D/g, '').slice(-10) : '';
    const params = new URLSearchParams();
    if (cleanPhone) params.set('phone', cleanPhone);
    if (canonicalEventId) params.set('event', canonicalEventId);
    const queryStr = params.toString() ? `?${params.toString()}` : '';
    const scannerUrl = `${protocol}://${host}/0703/garuda${queryStr}`;

    return res.json({
      success: true,
      stationNumber: num,
      gate: station?.gate || 'All Gates',
      allowedTiers: station?.allowedTiers || [],
      quota: station?.quota || 0,
      pin: station?.pin || '',
      operatorName: station?.operatorName || 'Security Guard',
      operatorPhone: station?.operatorPhone || '',
      token,
      scannerUrl
    });
  } catch (err) {
    console.error('[getStationAccessToken Error]:', err);
    return res.status(500).json({ error: 'Failed to generate station access token.' });
  }
}

// 7. Security Guard Station Authentication by Mobile Number + Dynamic PIN
export async function handleStationLogin(req, res) {
  try {
    const { eventId, mobile, operatorPhone, phone, stationNumber, pin, deviceId } = req.body;
    if (!eventId || !pin) {
      return res.status(400).json({ error: 'eventId and PIN are required.' });
    }

    const event = await eventService.getEventBySlug(eventId);
    const validEventIds = Array.from(new Set([eventId, event?.id, event?.slug, event?.date].filter(Boolean)));
    const canonicalEventId = event?.id || eventId;

    const rawPhone = mobile || operatorPhone || phone || '';
    const cleanPhone = String(rawPhone).replace(/\D/g, '').slice(-10);

    if (!cleanPhone || cleanPhone.length !== 10) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit Guard Mobile Number.' });
    }

    if (!pin || !String(pin).trim()) {
      return res.status(400).json({ error: 'Please enter the 4-digit Station Security PIN.' });
    }

    // Find station assigned to this mobile number for this event
    let station = await ScannerStation.findOne({
      eventId: { $in: validEventIds },
      $or: [
        { operatorPhone: cleanPhone },
        { operatorPhone: { $regex: new RegExp(`${cleanPhone}$`) } }
      ]
    });

    if (!station) {
      return res.status(404).json({
        error: `Mobile number (${cleanPhone}) is not registered or assigned to any gate station. Please contact Super Admin.`
      });
    }

    if (station.status === 'PAUSED') {
      return res.status(403).json({ error: `Station #${station.stationNumber} (${station.gate}) is currently PAUSED by Super Admin.` });
    }

    const cleanInputPin = String(pin).trim();
    let stationPin = String(station.pin || '').trim();
    if (!stationPin) {
      stationPin = Math.floor(1000 + Math.random() * 9000).toString();
      station.pin = stationPin;
      await station.save();
    }

    if (cleanInputPin !== stationPin) {
      return res.status(401).json({ error: 'Incorrect PIN. Please re-enter or check with Super Admin.' });
    }

    // Update station last active timestamp and device ID
    if (deviceId && String(deviceId).trim()) {
      station.deviceId = String(deviceId).trim();
    }
    station.lastActiveAt = new Date();
    await station.save();

    const token = createGarudaStationToken({
      stationNumber: station.stationNumber,
      eventId: canonicalEventId,
      gate: station.gate,
      operatorName: station.operatorName || 'Security Guard',
      operatorPhone: station.operatorPhone || cleanPhone
    });

    return res.json({
      success: true,
      token,
      eventId: canonicalEventId,
      eventConfig: buildScannerEventConfig(event, [station]),
      station: {
        stationNumber: station.stationNumber,
        name: station.name,
        gate: station.gate,
        allowedTiers: station.allowedTiers,
        quota: station.quota,
        admittedCount: station.admittedCount,
        duplicateCount: station.duplicateCount,
        operatorName: station.operatorName,
        operatorPhone: station.operatorPhone || cleanPhone,
        pin: station.pin
      }
    });
  } catch (err) {
    console.error('[handleStationLogin Error]:', err);
    return res.status(500).json({ error: 'Failed to authenticate station.' });
  }
}

// 8. Real-Time Scan Live Feed (Last 25 Scans Across All Gates)
export async function getScannerLiveFeed(req, res) {
  try {
    const { eventId, stationNumber } = req.query;
    const requestedStation = stationNumber ? Number(stationNumber) : null;
    const feedCacheKey = `${eventId || 'all'}:${requestedStation && !isNaN(requestedStation) ? requestedStation : 'all'}`;
    const cachedFeed = feedResponseCache.get(feedCacheKey);
    if (cachedFeed && Date.now() < cachedFeed.expiry) {
      res.set('ETag', cachedFeed.etag);
      res.set('Cache-Control', 'private, max-age=2');
      if (req.headers['if-none-match'] === cachedFeed.etag) {
        return res.status(304).end();
      }
      return res.json(cachedFeed.data);
    }

    let queryFilter = {};
    let eventResetAt = null;
    if (eventId && eventId !== 'all') {
      const event = await eventService.getEventBySlug(eventId);
      const resetDoc = await Event.findOne({
        $or: [
          { id: eventId },
          { slug: eventId },
          { date: eventId },
          ...(event?.id ? [{ id: event.id }] : [])
        ]
      }).select('lastScannerResetAt').lean();
      if (resetDoc?.lastScannerResetAt) {
        eventResetAt = new Date(resetDoc.lastScannerResetAt).toISOString();
      }
      const isMega = event?.isMegaEvent || eventId.includes('mega') || eventId.includes('25oct') || eventId.includes('october') || eventId.includes('25-10') || eventId.includes('10-25') || eventId === 'seminar-surat-2026' || eventId === 'couple-seminar-25-october-2026';
      const validEventIds = Array.from(new Set([
        eventId,
        event?.id,
        event?.slug,
        event?.date,
        ...getDateVariants(event?.date),
        ...(isMega ? ['prog-25oct-mega-seminar-2026', 'couple-seminar-25-october-2026', 'seminar-surat-2026', '25-10-2026', '2026-10-25'] : [])
      ].filter(Boolean)));
      queryFilter = { eventId: { $in: validEventIds } };
    }

    const scanQuery = { ...queryFilter };
    if (requestedStation && !isNaN(requestedStation)) {
      scanQuery.stationNumber = requestedStation;
    }

    const recentScans = await ScanRecord.find(scanQuery)
      .sort({ receivedAtServer: -1, createdAt: -1 })
      .limit(25)
      .lean();

    // Map stations for instant guard/station resolution
    const stations = await ScannerStation.find().lean();
    const stationMap = new Map();
    for (const st of stations) {
      if (st.stationNumber) {
        stationMap.set(st.stationNumber, st);
      }
    }

    let feed = [];
    if (recentScans && recentScans.length > 0) {
      // Find registration & active Pass status to exclude individually unmarked/deleted passes
      const missingInquiryIds = recentScans.map(s => s.inquiryId).filter(Boolean);
      const scanPassIds = recentScans.map(s => s.passId).filter(Boolean);

      const [fallbackRegs, passDocs] = await Promise.all([
        missingInquiryIds.length > 0
          ? findRegistrationsByQuery(
              { inquiryId: { $in: missingInquiryIds } },
              eventId,
              'inquiryId husbandName wifeName surname zoneName gate isVip tierCode status attendance isDeleted couplePhoto r2Media mediaProvider'
            ).catch(() => [])
          : Promise.resolve([]),
        scanPassIds.length > 0
          ? Pass.find({ passId: { $in: scanPassIds } }).select('passId status firstScannedAt').lean()
          : Promise.resolve([])
      ]);

      const fallbackRegMap = new Map(fallbackRegs.map((r) => [r.inquiryId, r]));
      const passStatusMap = new Map(passDocs.map((p) => [p.passId, p]));

      feed = recentScans
        .filter((s) => {
          const reg = s.inquiryId ? fallbackRegMap.get(s.inquiryId) : null;
          if (reg && (reg.isDeleted === true || reg.status === 'rejected' || reg.status === 'replaced')) {
            return false;
          }
          if ((s.result || 'ACCEPTED') === 'ACCEPTED') {
            if (reg && reg.attendance === 'unmarked') return false;
            const pDoc = s.passId ? passStatusMap.get(s.passId) : null;
            if (pDoc && (!pDoc.firstScannedAt || pDoc.status !== 'ACTIVE')) return false;
          }
          return true;
        })
        .map(s => {
          const reg = s.inquiryId ? fallbackRegMap.get(s.inquiryId) : null;

          const coupleName = reg
            ? `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim()
            : (s.inquiryId ? `Couple (${s.inquiryId})` : 'Attendee');

          const station = s.stationNumber ? stationMap.get(s.stationNumber) : null;
          const operatorName = s.operatorName || station?.operatorName || 'Security Guard';
          const operatorPhone = s.operatorPhone || station?.operatorPhone || '';
          const gate = s.gate || station?.gate || reg?.gate || 'Gate Entrance';

          return {
            scanId: s.scanId,
            passId: s.passId,
            inquiryId: s.inquiryId,
            result: s.result || 'ACCEPTED',
            deviceId: s.deviceId,
            stationNumber: s.stationNumber || station?.stationNumber || null,
            gate,
            operatorName,
            operatorPhone,
            zoneName: reg?.zoneName || null,
            isVip: Boolean(reg?.isVip),
            couplePhoto: resolveScannerCouplePhoto(reg),
            coupleName,
            timestamp: s.receivedAtServer || s.createdAt || s.scannedAtDevice
          };
        });
    }

    if (!feed || feed.length === 0) {
      // Fallback: Check Pass documents with firstScannedAt to display admitted passes
      const passFilter = {
        ...((eventId && eventId !== 'all') ? queryFilter : {}),
        firstScannedAt: { $ne: null },
        ...(requestedStation && !isNaN(requestedStation) ? { 'firstScannedBy.stationNumber': requestedStation } : {})
      };
      const scannedPasses = await Pass.find(passFilter)
        .sort({ firstScannedAt: -1, updatedAt: -1 })
        .limit(25)
        .lean();

      if (scannedPasses && scannedPasses.length > 0) {
        const passInquiryIds = scannedPasses.map(p => p.inquiryId).filter(Boolean);
        let passRegMap = new Map();
        if (passInquiryIds.length > 0) {
          try {
            const passRegs = await findRegistrationsByQuery(
              { inquiryId: { $in: passInquiryIds } },
              eventId,
              'inquiryId husbandName wifeName surname zoneName gate isVip tierCode couplePhoto r2Media mediaProvider'
            );
            for (const r of passRegs) {
              passRegMap.set(r.inquiryId, r);
            }
          } catch (_) {}
        }

        feed = scannedPasses.map(p => {
          const reg = p.inquiryId ? passRegMap.get(p.inquiryId) : null;
          const coupleName = reg && reg.husbandName
            ? `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim()
            : (p.inquiryId ? `Couple (${p.inquiryId})` : 'Attendee');

          const stNum = p.firstScannedBy?.stationNumber || null;
          const station = stNum ? stationMap.get(stNum) : (stations.length > 0 ? stations[0] : null);
          const operatorName = station?.operatorName || p.firstScannedBy?.operatorUserId || 'Security Guard';
          const operatorPhone = station?.operatorPhone || '';
          const gate = p.firstScannedBy?.gate || station?.gate || reg?.gate || 'Gate Entrance';

          return {
            scanId: `PASS_${p.passId}`,
            passId: p.passId,
            inquiryId: p.inquiryId,
            result: 'ACCEPTED',
            deviceId: p.firstScannedBy?.deviceId || 'GATE-SCANNER',
            stationNumber: stNum || station?.stationNumber || 1,
            gate,
            operatorName,
            operatorPhone,
            zoneName: reg?.zoneName || null,
            isVip: Boolean(reg?.isVip),
            couplePhoto: resolveScannerCouplePhoto(reg),
            coupleName,
            timestamp: p.firstScannedAt || p.updatedAt
          };
        });
      }
    }

    const payload = {
      success: true,
      count: feed.length,
      lastResetAt: eventResetAt,
      feed
    };
    const feedEtag = `W/"feed-${feedCacheKey}-${feed.length}-${feed[0]?.passId || feed[0]?.scanId || '0'}-${eventResetAt || '0'}"`;
    feedResponseCache.set(feedCacheKey, {
      data: payload,
      etag: feedEtag,
      expiry: Date.now() + FEED_CACHE_TTL_MS
    });
    res.set('ETag', feedEtag);
    res.set('Cache-Control', 'private, max-age=2');
    return res.json(payload);
  } catch (err) {
    console.error('[getScannerLiveFeed Error]:', err);
    return res.status(500).json({ error: 'Failed to fetch scanner live feed.' });
  }
}



