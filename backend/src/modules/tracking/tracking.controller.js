import { TrackingLink } from '../../models/TrackingLink.js';
import { Registration } from '../../models/Registration.js';
import { Event } from '../../models/Event.js';
import { Team100Member } from '../../models/Team100Member.js';
import { FreeSeatLink } from '../../models/FreeSeatLink.js';
import { eventService } from '../events/event.service.js';
import { resolveModelsForEvent, getOct25Database } from '../../db/megaEventDb.js';
import { isEventAllowedForUser } from '../../middleware/auth.js';

/** Replies 403 and returns true when the admin is not assigned to this link's event. */
function denyLinkEvent(req, res, eventId) {
  if (isEventAllowedForUser(req.user, String(eventId || ''))) return false;
  res.status(403).json({ success: false, error: 'Access Denied: You are not assigned to this event.', code: 'EVENT_NOT_ASSIGNED' });
  return true;
}

export const TRACKING_ALIASES = {
  'GJ05': 'YARITU',
  'GJ-05': 'YARITU',
  'GJ05YARITU': 'YARITU',
  'YARRITU': 'YARITU',
  'JAYDEEPBHAIVEKARIYA': 'JAYDEEP',
  'JAYDEEPBHAI': 'JAYDEEP',
  'CALLING': 'EKDL',
  'EKDLCALLING': 'EKDL',
  'CALLINGTEAM': 'EKDL',
  'MILANGHADIYA': 'MILAN',
  'JIGRAA': 'MILAN',
  'JIGRAAEVENT': 'MILAN'
};

export const CANONICAL_MEGA_TIERS = [
  { id: 'zone-forever-love', name: 'Forever Love', price: 4999 },
  { id: 'zone-beloved', name: 'Beloved', price: 3499 },
  { id: 'zone-pure-love', name: 'Pure Love', price: 2999 },
  { id: 'zone-warm-hug', name: 'Warm Hug', price: 1499 },
  { id: 'zone-heartbeat', name: 'Heartbeat (હાર્ટબીટ પાસ)', price: 999 }
];

export function getCodeAliases(code) {
  const norm = String(code || '').trim().toUpperCase();
  const canonical = TRACKING_ALIASES[norm] || norm;
  const aliases = new Set([norm, canonical]);
  for (const [alias, target] of Object.entries(TRACKING_ALIASES)) {
    if (target === canonical || target === norm || alias === canonical) {
      aliases.add(alias);
      aliases.add(target);
    }
  }
  return Array.from(aliases);
}

/** Tiers of the link's event. The 25 Oct tier list is only a fallback for that finished event's records. */
function eventZonesFor(programConfig, programId) {
  const zones = programConfig?.seatingZones?.length ? programConfig.seatingZones : programConfig?.zones;
  if (Array.isArray(zones) && zones.length > 0) return zones;
  return programId === 'prog-25oct-mega-seminar-2026' ? CANONICAL_MEGA_TIERS : [];
}

async function getProgramConfig(programId) {
  try {
    return await eventService.getEventBySlug(programId) || await Event.findOne({
      $or: [{ id: programId }, { slug: programId }]
    }).lean();
  } catch {
    return null;
  }
}

/**
 * Super Admin: List all tracking links with live aggregated registration counts and revenue
 */
export async function getAdminTrackingLinks(req, res) {
  try {
    const { programId } = req.query;
    const MEGA_IDS = ['prog-25oct-mega-seminar-2026', 'couple-seminar-25-october-2026', '25-10-2026', '2026-10-25'];
    const isMega = programId && (MEGA_IDS.includes(programId) || programId.includes('25oct') || programId.includes('25-10') || programId.includes('mega'));

    if (programId && programId !== 'all' && denyLinkEvent(req, res, programId)) return;

    let query = {};
    if ((!programId || programId === 'all') && !isEventAllowedForUser(req.user, '__every_event__')) {
      // "All events" for an admin limited to some events = their events only.
      const assigned = (Array.isArray(req.user?.assignedEvents) ? req.user.assignedEvents : []).filter((e) => e && e !== 'all');
      query = { programId: { $in: assigned } };
    } else if (programId && programId !== 'all') {
      if (isMega) {
        query = { programId: { $in: [...MEGA_IDS, programId] } };
      } else {
        query = { programId };
      }
    }

    let links = await TrackingLink.find(query).sort({ createdAt: -1 }).lean();

    // If no links found in primary DB, check Oct 25 isolated DB if applicable
    if (links.length === 0) {
      try {
        const octDb = getOct25Database();
        const OctTrackingLink = octDb.connection.models.TrackingLink || octDb.connection.model('TrackingLink', TrackingLink.schema, 'tracking_links');
        const octLinks = await OctTrackingLink.find(query).sort({ createdAt: -1 }).lean();
        if (octLinks.length > 0) {
          links = octLinks;
        }
      } catch (err) {
        // Fallback silently if oct DB is not accessible
      }
    }

    if (links.length === 0) {
      return res.json({
        success: true,
        links: [],
        stats: {
          totalLinks: 0,
          totalRegistrations: 0,
          totalRevenue: 0
        }
      });
    }

    const linkIds = links.map(l => l._id);
    const linkCodes = Array.from(new Set(links.flatMap(l => getCodeAliases(l.code))));

    // Aggregate confirmed & total registrations per tracking link using resolveModelsForEvent
    const targetProgramId = programId && programId !== 'all' ? programId : 'prog-25oct-mega-seminar-2026';
    const { Registration: TargetReg } = resolveModelsForEvent(targetProgramId);

    const matchQuery = {
      isDeleted: { $ne: true },
      $or: [
        { trackingLinkId: { $in: linkIds } },
        { trackingLinkCode: { $in: linkCodes } },
        { team100ReferralCode: { $in: linkCodes } }
      ]
    };
    if (programId && programId !== 'all') {
      matchQuery.programId = programId;
    }

    const regAgg = await TargetReg.aggregate([
      {
        $match: matchQuery
      },
      {
        $project: {
          trackingLinkId: 1,
          trackingLinkCode: 1,
          team100ReferralCode: 1,
          status: 1,
          paymentStatus: '$payment.status',
          amount: { $ifNull: ['$payment.amount', { $ifNull: ['$zonePrice', 0] }] },
          isConfirmed: {
            $or: [
              { $eq: ['$status', 'approved'] },
              { $eq: ['$payment.status', 'captured'] }
            ]
          }
        }
      },
      {
        $group: {
          _id: { $ifNull: ['$trackingLinkCode', { $ifNull: ['$team100ReferralCode', '$trackingLinkId'] }] },
          totalCount: { $sum: 1 },
          confirmedCount: {
            $sum: { $cond: ['$isConfirmed', 1, 0] }
          },
          confirmedRevenue: {
            $sum: { $cond: ['$isConfirmed', '$amount', 0] }
          }
        }
      }
    ]);

    const statsMap = new Map();
    regAgg.forEach(item => {
      if (item._id) {
        const rawKey = String(item._id).toUpperCase();
        const normKey = TRACKING_ALIASES[rawKey] || rawKey;
        const current = statsMap.get(normKey) || {
          totalCount: 0,
          confirmedCount: 0,
          confirmedRevenue: 0
        };
        current.totalCount += item.totalCount;
        current.confirmedCount += item.confirmedCount;
        current.confirmedRevenue += item.confirmedRevenue;
        statsMap.set(normKey, current);
        if (normKey !== rawKey) {
          statsMap.set(rawKey, current);
        }
      }
    });

    let overallTotalRegs = 0;
    let overallTotalRevenue = 0;

    const enrichedLinks = links.map(link => {
      const agg = statsMap.get(link.code.toUpperCase()) || statsMap.get(String(link._id)) || {
        totalCount: 0,
        confirmedCount: 0,
        confirmedRevenue: 0
      };
      overallTotalRegs += agg.confirmedCount;
      overallTotalRevenue += agg.confirmedRevenue;

      return {
        ...link,
        allowedTiers: link.allowedTiers && link.allowedTiers.length > 0 ? link.allowedTiers : [link.targetZoneId].filter(Boolean),
        registeredCount: agg.confirmedCount,
        inquiriesCount: agg.totalCount,
        totalRevenue: agg.confirmedRevenue
      };
    });

    return res.json({
      success: true,
      links: enrichedLinks,
      stats: {
        totalLinks: enrichedLinks.length,
        totalRegistrations: overallTotalRegs,
        totalRevenue: overallTotalRevenue
      }
    });
  } catch (error) {
    console.error('getAdminTrackingLinks error:', error);
    return res.status(500).json({ success: false, error: error.message || 'Failed to fetch tracking links' });
  }
}

/**
 * Super Admin: Create a new tracking link
 */
export async function createTrackingLink(req, res) {
  try {
    const {
      name,
      code,
      phone,
      programId: rawProgramId,
      targetZoneId,
      allowedTiers: rawAllowedTiers,
      notes = ''
    } = req.body;

    const MEGA_IDS = ['prog-25oct-mega-seminar-2026', 'couple-seminar-25-october-2026', '25-10-2026', '2026-10-25'];
    if (!rawProgramId || rawProgramId === 'all') {
      return res.status(400).json({ success: false, error: 'Choose the event for this tracking link.' });
    }
    const programId = (MEGA_IDS.includes(rawProgramId) || rawProgramId.includes('25oct') || rawProgramId.includes('25-10'))
      ? 'prog-25oct-mega-seminar-2026'
      : rawProgramId;
    if (denyLinkEvent(req, res, rawProgramId) || denyLinkEvent(req, res, programId)) return;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, error: 'Partner / Campaign Name is required' });
    }

    const cleanCode = (code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleanCode || cleanCode.length < 2) {
      return res.status(400).json({ success: false, error: 'Tracking code must be at least 2 alphanumeric characters' });
    }

    // Check code uniqueness
    const existing = await TrackingLink.findOne({ code: cleanCode });
    if (existing) {
      return res.status(400).json({ success: false, error: `Tracking code "${cleanCode}" is already in use by ${existing.name}` });
    }

    const programConfig = await getProgramConfig(programId);
    if (!programConfig) {
      return res.status(404).json({ success: false, error: 'Event not found for this tracking link.' });
    }
    const availableZones = eventZonesFor(programConfig, programId);

    const cleanAllowedTiers = Array.isArray(rawAllowedTiers) && rawAllowedTiers.length > 0
      ? rawAllowedTiers.filter(Boolean)
      : [targetZoneId].filter(Boolean);

    const primaryZoneId = cleanAllowedTiers[0];
    const targetZone = primaryZoneId && availableZones.find(z => z.id === primaryZoneId);
    const unknownTier = cleanAllowedTiers.find(id => !availableZones.some(z => z.id === id));
    if (!targetZone || unknownTier) {
      return res.status(400).json({ success: false, error: `Tier "${unknownTier || primaryZoneId || ''}" is not a tier of this event.` });
    }

    const newLink = await TrackingLink.create({
      name: name.trim(),
      code: cleanCode,
      phone: (phone || '').trim(),
      programId,
      programName: programConfig.name,
      targetZoneId: targetZone.id,
      targetZoneName: targetZone.name,
      targetPrice: Number(targetZone.price) || 0,
      allowedTiers: cleanAllowedTiers,
      paymentMode: 'ONLINE_ONLY',
      notes: notes.trim(),
      status: 'ACTIVE',
      createdBy: req.user?.username || req.user?.email || 'superadmin'
    });

    // Also sync to oct25 dedicated database
    try {
      const octDb = getOct25Database();
      const OctTrackingLink = octDb.connection.models.TrackingLink || octDb.connection.model('TrackingLink', TrackingLink.schema, 'tracking_links');
      const syncData = newLink.toObject ? newLink.toObject() : { ...newLink };
      delete syncData._id;
      delete syncData.__v;
      await OctTrackingLink.findOneAndUpdate(
        { code: cleanCode },
        { $set: syncData },
        { upsert: true }
      );
    } catch (e) {
      console.warn('[createTrackingLink] oct25 sync error:', e.message);
    }

    return res.status(201).json({
      success: true,
      message: 'Tracking link created successfully',
      link: newLink
    });
  } catch (error) {
    console.error('createTrackingLink error:', error);
    return res.status(500).json({ success: false, error: error.message || 'Failed to create tracking link' });
  }
}

/**
 * Super Admin: Update tracking link
 */
export async function updateTrackingLink(req, res) {
  try {
    const { id } = req.params;
    const { name, phone, status, notes, targetZoneId, allowedTiers } = req.body;

    let link = await TrackingLink.findById(id);
    let octLink = null;
    try {
      const octDb = getOct25Database();
      const OctTrackingLink = octDb.connection.models.TrackingLink || octDb.connection.model('TrackingLink', TrackingLink.schema, 'tracking_links');
      octLink = await OctTrackingLink.findById(id);
      if (!link && octLink) link = octLink;
    } catch (e) {}

    if (!link) {
      return res.status(404).json({ success: false, error: 'Tracking link not found' });
    }
    if (denyLinkEvent(req, res, link.programId)) return;

    if (name) link.name = name.trim();
    if (phone !== undefined) link.phone = phone.trim();
    if (status) link.status = status;
    if (notes !== undefined) link.notes = notes.trim();

    if (Array.isArray(allowedTiers)) {
      link.allowedTiers = allowedTiers.filter(Boolean);
    }

    const effectiveZoneId = targetZoneId || (link.allowedTiers && link.allowedTiers.length > 0 ? link.allowedTiers[0] : link.targetZoneId);
    if (effectiveZoneId) {
      const programConfig = await getProgramConfig(link.programId);
      const availableZones = eventZonesFor(programConfig, link.programId);
      const targetZone = availableZones.find(z => z.id === effectiveZoneId);
      if (targetZone) {
        link.targetZoneId = targetZone.id;
        link.targetZoneName = targetZone.name;
        link.targetPrice = Number(targetZone.price) || 0;
      }
    }

    await link.save();

    // Mirror to octDb if available (strip immutable _id)
    try {
      const octDb = getOct25Database();
      const OctTrackingLink = octDb.connection.models.TrackingLink || octDb.connection.model('TrackingLink', TrackingLink.schema, 'tracking_links');
      const syncData = link.toObject ? link.toObject() : { ...link };
      delete syncData._id;
      delete syncData.__v;
      await OctTrackingLink.findOneAndUpdate(
        { code: link.code },
        { $set: syncData },
        { upsert: true }
      );
    } catch (e) {
      console.warn('[updateTrackingLink] oct25 sync error:', e.message);
    }

    return res.json({
      success: true,
      message: 'Tracking link updated successfully',
      link
    });
  } catch (error) {
    console.error('updateTrackingLink error:', error);
    return res.status(500).json({ success: false, error: error.message || 'Failed to update tracking link' });
  }
}

/**
 * Super Admin: Delete tracking link
 */
export async function deleteTrackingLink(req, res) {
  try {
    const { id } = req.params;
    // Check the link's event before anything is deleted.
    let target = await TrackingLink.findById(id).select('programId').lean();
    if (!target) {
      try {
        const octDb = getOct25Database();
        const OctTrackingLink = octDb.connection.models.TrackingLink || octDb.connection.model('TrackingLink', TrackingLink.schema, 'tracking_links');
        target = await OctTrackingLink.findById(id).select('programId').lean();
      } catch (e) {}
    }
    if (target && denyLinkEvent(req, res, target.programId)) return;

    let deleted = await TrackingLink.findByIdAndDelete(id);

    try {
      const octDb = getOct25Database();
      const OctTrackingLink = octDb.connection.models.TrackingLink || octDb.connection.model('TrackingLink', TrackingLink.schema, 'tracking_links');
      const octDeleted = await OctTrackingLink.findOneAndDelete({
        $or: [
          ...(id ? [{ _id: id }] : []),
          ...(deleted?.code ? [{ code: deleted.code }] : [])
        ]
      });
      if (!deleted && octDeleted) deleted = octDeleted;
    } catch (e) {
      console.warn('[deleteTrackingLink] oct25 delete error:', e.message);
    }

    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Tracking link not found' });
    }

    return res.json({
      success: true,
      message: `Tracking link "${deleted.code}" deleted successfully`
    });
  } catch (error) {
    console.error('deleteTrackingLink error:', error);
    return res.status(500).json({ success: false, error: error.message || 'Failed to delete tracking link' });
  }
}

/**
 * Super Admin: Get all couples registered via this tracking link
 */
export async function getTrackingLinkRegistrations(req, res) {
  try {
    const { id } = req.params;
    let link = await TrackingLink.findById(id).lean();
    if (!link) {
      try {
        const octDb = getOct25Database();
        const OctTrackingLink = octDb.connection.models.TrackingLink || octDb.connection.model('TrackingLink', TrackingLink.schema, 'tracking_links');
        link = await OctTrackingLink.findById(id).lean();
      } catch (e) {}
    }

    if (!link) {
      return res.status(404).json({ success: false, error: 'Tracking link not found' });
    }
    if (denyLinkEvent(req, res, link.programId)) return;

    const { Registration: TargetReg } = resolveModelsForEvent(link.programId);
    const codeAliases = getCodeAliases(link.code);
    const registrations = await TargetReg.find({
      isDeleted: { $ne: true },
      $or: [
        { trackingLinkId: link._id },
        { trackingLinkCode: { $in: codeAliases } },
        { team100ReferralCode: { $in: codeAliases } },
        { team100MemberName: link.name },
        { 'promoCode.code': { $in: codeAliases.map(c => new RegExp(`^${c}`, 'i')) } }
      ]
    })
      .sort({ createdAt: -1 })
      .select('inquiryId husbandName wifeName surname phoneNumber zoneName zonePrice status payment createdAt couplePhoto')
      .lean();

    return res.json({
      success: true,
      link,
      registrations: registrations.map(reg => ({
        inquiryId: reg.inquiryId,
        coupleName: `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim(),
        phone: reg.phoneNumber,
        zoneName: reg.zoneName || link.targetZoneName,
        amount: reg.payment?.amount || reg.zonePrice || link.targetPrice,
        status: reg.status,
        paymentStatus: reg.payment?.status || 'pending',
        paymentProvider: reg.payment?.provider || 'razorpay',
        registeredAt: reg.createdAt,
        couplePhoto: reg.couplePhoto || '/sample_couple.png'
      }))
    });
  } catch (error) {
    console.error('getTrackingLinkRegistrations error:', error);
    return res.status(500).json({ success: false, error: error.message || 'Failed to fetch registrations' });
  }
}

/**
 * Public: Resolve tracking code during registration form load
 */
export async function resolveTrackingCode(req, res) {
  try {
    const rawCode = String(req.query.code || '').trim().toUpperCase();
    if (!rawCode) {
      return res.status(400).json({ success: false, error: 'Code is required' });
    }

    const code = TRACKING_ALIASES[rawCode] || rawCode;

    // Check FreeSeatLink first (handles 100% free passes transferred from Team 100 or created in Free Seats)
    let freeSeat = null;
    try {
      freeSeat = await FreeSeatLink.findOne({
        $or: [
          { code: rawCode.toLowerCase() },
          { code: code.toLowerCase() },
          { code: rawCode.toUpperCase() },
          { code: code.toUpperCase() }
        ],
        status: 'ACTIVE'
      }).lean();
    } catch (e) {}

    if (freeSeat) {
      let freeSeatEvent = null;
      try {
        const { Event: TargetEvent } = resolveModelsForEvent(freeSeat.programId);
        if (TargetEvent) {
          freeSeatEvent = await TargetEvent.findOne({
            $or: [{ id: freeSeat.programId }, { slug: freeSeat.programId }]
          }).lean();
        }
      } catch (e) {}

      const isFreeSeatEventClosed = freeSeatEvent && (
        freeSeatEvent.status === 'completed' ||
        freeSeatEvent.status === 'archived' ||
        freeSeatEvent.status === 'registration_closed' ||
        freeSeatEvent.isInquiryClosed === true ||
        freeSeatEvent.isRegistrationOpen === false
      );

      if (freeSeat.status === 'CLOSED' || isFreeSeatEventClosed) {
        return res.json({
          success: false,
          isFreeSeat: true,
          isOpen: false,
          isClosed: true,
          error: 'આ કાર્યક્રમ સંપન્ન થઈ ગયેલ છે અને રજીસ્ટ્રેશન બંધ છે (This event has concluded. Registrations are closed).'
        });
      }

      if (freeSeat._id) {
        FreeSeatLink.updateOne({ _id: freeSeat._id }, { $inc: { clickCount: 1 } }).exec().catch(() => {});
        try {
          const octDb = getOct25Database();
          const OctFreeSeatLink = octDb.connection?.models?.FreeSeatLink || octDb.connection?.model('FreeSeatLink', FreeSeatLink.schema, 'free_seat_links');
          if (OctFreeSeatLink) {
            OctFreeSeatLink.updateOne(
              { $or: [{ _id: freeSeat._id }, { code: freeSeat.code }] },
              { $inc: { clickCount: 1 } }
            ).exec().catch(() => {});
          }
        } catch (e) {}
      }

      return res.json({
        success: true,
        isFreeSeat: true,
        redirectUrl: `/free-pass?code=${encodeURIComponent(freeSeat.code)}`,
        freeSeat: {
          id: freeSeat._id,
          code: freeSeat.code,
          name: freeSeat.name,
          targetZoneId: freeSeat.targetZoneId,
          targetZoneName: freeSeat.targetZoneName,
          targetPrice: freeSeat.targetPrice,
          gate: freeSeat.gate
        }
      });
    }

    let link = await TrackingLink.findOne({
      $or: [{ code }, { code: rawCode }],
      status: 'ACTIVE'
    }).lean();

    if (!link) {
      try {
        const octDb = getOct25Database();
        const OctTrackingLink = octDb.connection.models.TrackingLink || octDb.connection.model('TrackingLink', TrackingLink.schema, 'tracking_links');
        link = await OctTrackingLink.findOne({
          $or: [{ code }, { code: rawCode }],
          status: 'ACTIVE'
        }).lean();
      } catch (e) {}
    }

    let member = null;
    try {
      member = await Team100Member.findOne({
        status: 'ACTIVE',
        $or: [
          { referralCode: code },
          { referralCode: rawCode },
          { 'promoCodes.code': code },
          { 'promoCodes.code': rawCode }
        ]
      }).lean();
    } catch (e) {}

    if (member) {
      return res.json({
        success: false,
        isTrackingLink: false,
        isAmbassador: true,
        referralCode: member.referralCode
      });
    }

    if (!link) {
      return res.json({
        success: false,
        isTrackingLink: false,
        error: 'Tracking link not found or inactive'
      });
    }

    let linkEvent = null;
    try {
      const { Event: TargetEvent } = resolveModelsForEvent(link.programId);
      if (TargetEvent) {
        linkEvent = await TargetEvent.findOne({
          $or: [{ id: link.programId }, { slug: link.programId }]
        }).lean();
      }
    } catch (e) {}

    const isLinkEventClosed = linkEvent && (
      linkEvent.status === 'completed' ||
      linkEvent.status === 'archived' ||
      linkEvent.status === 'registration_closed' ||
      linkEvent.isInquiryClosed === true ||
      linkEvent.isRegistrationOpen === false
    );

    if (link.status === 'INACTIVE' || isLinkEventClosed) {
      return res.json({
        success: false,
        isTrackingLink: true,
        isOpen: false,
        isClosed: true,
        error: 'આ કાર્યક્રમ સંપન્ન થઈ ગયેલ છે અને રજીસ્ટ્રેશન બંધ છે (This event has concluded. Registrations are closed).'
      });
    }

    // Increment click count asynchronously on campaign link resolution
    if (link && link._id) {
      TrackingLink.updateOne({ _id: link._id }, { $inc: { clickCount: 1 } }).exec().catch(() => {});
      try {
        const octDb = getOct25Database();
        const OctTrackingLink = octDb.connection?.models?.TrackingLink || octDb.connection?.model('TrackingLink', TrackingLink.schema, 'tracking_links');
        if (OctTrackingLink) {
          OctTrackingLink.updateOne(
            { $or: [{ _id: link._id }, { code: link.code }] },
            { $inc: { clickCount: 1 } }
          ).exec().catch(() => {});
        }
      } catch (e) {}
    }

    return res.json({
      success: true,
      isTrackingLink: true,
      trackingLink: {
        id: link._id,
        name: link.name,
        code: link.code,
        targetZoneId: link.targetZoneId || null,
        targetZoneName: link.targetZoneName || null,
        targetPrice: Number(link.targetPrice) || 0,
        allowedTiers: link.allowedTiers && link.allowedTiers.length > 0 ? link.allowedTiers : [link.targetZoneId].filter(Boolean),
        paymentMode: link.paymentMode || 'ONLINE_ONLY',
        programId: link.programId || 'prog-25oct-mega-seminar-2026'
      }
    });
  } catch (error) {
    console.error('resolveTrackingCode error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
}

/**
 * Public: Live tracking stats page for the partner and public viewers
 * (URL: /track/:code)
 */
export async function getPublicTrackingStats(req, res) {
  try {
    const rawCode = String(req.params.code || '').trim().toUpperCase();
    if (!rawCode) {
      return res.status(400).json({ success: false, error: 'Tracking code is required' });
    }

    const code = TRACKING_ALIASES[rawCode] || rawCode;

    let link = await TrackingLink.findOne({
      $or: [{ code }, { code: rawCode }],
      status: 'ACTIVE'
    });

    if (!link) {
      try {
        const octDb = getOct25Database();
        const OctTrackingLink = octDb.connection.models.TrackingLink || octDb.connection.model('TrackingLink', TrackingLink.schema, 'tracking_links');
        link = await OctTrackingLink.findOne({
          $or: [{ code }, { code: rawCode }],
          status: 'ACTIVE'
        });
      } catch (e) {}
    }

    let freeSeat = null;
    try {
      freeSeat = await FreeSeatLink.findOne({
        $or: [
          { code: rawCode.toLowerCase() },
          { code: code.toLowerCase() },
          { code: rawCode.toUpperCase() },
          { code: code.toUpperCase() }
        ],
        status: 'ACTIVE'
      });
    } catch (e) {}

    let member = null;
    try {
      member = await Team100Member.findOne({
        status: 'ACTIVE',
        $or: [
          { referralCode: code },
          { referralCode: rawCode },
          { 'promoCodes.code': code },
          { 'promoCodes.code': rawCode }
        ]
      }).lean();
    } catch (e) {}

    if (!link && !member && !freeSeat) {
      return res.status(404).json({
        success: false,
        error: `Tracking link "${rawCode}" was not found or is currently inactive.`
      });
    }

    const isFreeSeat = Boolean(freeSeat || link?.paymentMode === 'FREE_SEAT');
    const isCashQuota = !isFreeSeat && Boolean(member || link?.paymentMode === 'CASH_QUOTA');

    if (!link && freeSeat) {
      link = {
        _id: freeSeat._id,
        name: freeSeat.name,
        code: freeSeat.code.toUpperCase(),
        programId: freeSeat.programId || 'prog-25oct-mega-seminar-2026',
        programName: 'Ek Duje Ke Liye World Record Couple Seminar',
        targetZoneId: freeSeat.targetZoneId || 'zone-heartbeat',
        targetZoneName: freeSeat.targetZoneName || 'Heartbeat (હાર્ટબીટ પાસ)',
        targetPrice: typeof freeSeat.targetPrice === 'number' ? freeSeat.targetPrice : 0,
        paymentMode: 'FREE_SEAT',
        clickCount: freeSeat.clickCount || 0,
        quota: freeSeat.maxSeats || 20,
        isFreeSeat: true,
        freeSeatCode: freeSeat.code
      };
    } else if (!link && member) {
      link = {
        _id: member._id,
        name: member.name || member.referralCode,
        code: member.referralCode,
        programId: member.programId || 'prog-25oct-mega-seminar-2026',
        programName: 'Ek Duje Ke Liye World Record Couple Seminar',
        targetZoneId: 'zone-heartbeat',
        targetZoneName: 'Heartbeat (હાર્ટબીટ પાસ)',
        targetPrice: 999,
        paymentMode: 'CASH_QUOTA',
        clickCount: 0,
        quota: member.allocatedSeats || member.targetCount || member.quota || 200
      };
    } else if (link && member) {
      link.name = member.name || link.name;
      link.quota = member.allocatedSeats || member.targetCount || member.quota || link.quota || 200;
    }

    // Increment click count asynchronously in both primary and octDb
    if (link && link._id) {
      TrackingLink.updateOne({ _id: link._id }, { $inc: { clickCount: 1 } }).exec().catch(() => {});
      try {
        const octDb = getOct25Database();
        const OctTrackingLink = octDb.connection?.models?.TrackingLink || octDb.connection?.model('TrackingLink', TrackingLink.schema, 'tracking_links');
        if (OctTrackingLink) {
          OctTrackingLink.updateOne(
            { $or: [{ _id: link._id }, { code: link.code }] },
            { $inc: { clickCount: 1 } }
          ).exec().catch(() => {});
        }
      } catch (e) {}
    } else if (freeSeat && freeSeat._id) {
      FreeSeatLink.updateOne({ _id: freeSeat._id }, { $inc: { clickCount: 1 } }).exec().catch(() => {});
      try {
        const octDb = getOct25Database();
        const OctFreeSeatLink = octDb.connection?.models?.FreeSeatLink || octDb.connection?.model('FreeSeatLink', FreeSeatLink.schema, 'free_seat_links');
        if (OctFreeSeatLink) {
          OctFreeSeatLink.updateOne(
            { $or: [{ _id: freeSeat._id }, { code: freeSeat.code }] },
            { $inc: { clickCount: 1 } }
          ).exec().catch(() => {});
        }
      } catch (e) {}
    }

    // Query confirmed registrations using TargetReg and resolve event details
    const { Registration: TargetReg, Event: TargetEvent } = resolveModelsForEvent(link.programId);
    let event = null;
    if (TargetEvent) {
      event = await TargetEvent.findOne({ $or: [{ id: link.programId }, { slug: link.programId }] }).lean();
    }

    const codeAliases = Array.from(new Set([
      ...getCodeAliases(code),
      ...getCodeAliases(rawCode),
      ...getCodeAliases(link.code)
    ]));

    const regOrConditions = [
      { trackingLinkId: link._id },
      { trackingLinkCode: { $in: codeAliases } },
      { team100ReferralCode: { $in: codeAliases } },
      { team100MemberName: link.name },
      { 'promoCode.code': { $in: codeAliases.map(c => new RegExp(`^${c}`, 'i')) } }
    ];
    if (member?._id) {
      regOrConditions.push({ team100MemberId: member._id });
    }
    if (member?.name) {
      regOrConditions.push({ team100MemberName: member.name });
    }
    if (freeSeat) {
      regOrConditions.push(
        { freeSeatLinkId: freeSeat._id },
        { freeSeatLinkCode: freeSeat.code },
        { freeSeatLinkCode: freeSeat.code.toLowerCase() },
        { freeSeatLinkCode: freeSeat.code.toUpperCase() }
      );
    }

    const confirmedRegs = await TargetReg.find({
      isDeleted: { $ne: true },
      $and: [
        {
          $or: regOrConditions
        },
        {
          $or: [
            { status: 'approved' },
            { 'payment.status': 'captured' }
          ]
        }
      ]
    })
      .sort({ createdAt: -1 })
      .select('inquiryId husbandName wifeName surname phoneNumber createdAt zoneName payment status freeSeatLinkCode couplePhoto')
      .lean();

    const confirmedCount = confirmedRegs.length;
    const totalRevenue = isFreeSeat ? 0 : confirmedRegs.reduce((sum, r) => sum + (r.payment?.amount || r.zonePrice || link.targetPrice || 0), 0);
    const quota = freeSeat?.maxSeats || member?.allocatedSeats || member?.targetCount || member?.quota || link.quota || null;
    const remainingSeats = quota ? Math.max(0, quota - confirmedCount) : null;

    // Full identifiable couple registrations for partner registration table
    const couples = confirmedRegs.map((r, idx) => {
      const h = r.husbandName ? r.husbandName.trim() : '';
      const w = r.wifeName ? r.wifeName.trim() : '';
      const s = r.surname ? r.surname.trim() : '';
      const couple = `${h} & ${w} ${s}`.trim() || 'Respected Couple';

      const phone = r.phoneNumber ? String(r.phoneNumber).trim() : '';
      const isFree = isFreeSeat || r.payment?.provider === 'free_complimentary' || r.freeSeatLinkCode;
      const isCash = !isFree && (isCashQuota || r.payment?.provider === 'cash' || (!r.payment?.provider && r.status === 'approved'));

      return {
        sr: idx + 1,
        inquiryId: r.inquiryId || `REG-${idx + 1}`,
        coupleName: couple,
        couplePhoto: r.couplePhoto || '/sample_couple.png',
        phoneNumber: phone,
        maskedPhone: phone,
        registeredAt: r.createdAt,
        zoneName: r.zoneName || link.targetZoneName || 'Heartbeat (હાર્ટબીટ પાસ)',
        paymentMode: isFree ? '100% Free Complimentary Pass' : (isCash ? 'Cash Quota' : (r.payment?.provider === 'razorpay' ? 'Razorpay Online' : (r.payment?.provider || 'Razorpay Online'))),
        status: r.status === 'approved' ? 'Confirmed' : (r.status || 'Confirmed')
      };
    });

    const hasMultipleTiers = Boolean(link.allowedTiers && link.allowedTiers.length > 1);
    const regUrl = isFreeSeat
      ? `https://www.ekdujekeliye.in/free-pass?code=${encodeURIComponent(freeSeat ? freeSeat.code : link.code)}`
      : hasMultipleTiers
        ? `https://www.ekdujekeliye.in/event/${link.programId}?ref=${encodeURIComponent(link.code)}`
        : `https://www.ekdujekeliye.in/event/${link.programId}?ref=${encodeURIComponent(link.code)}${link.targetZoneId ? `&tier=${encodeURIComponent(link.targetZoneId)}` : ''}`;

    return res.json({
      success: true,
      partner: {
        name: link.name,
        code: link.code,
        programId: link.programId,
        programName: event?.name || link.programName || 'Ek Duje Ke Liye - World Record Couple Seminar',
        programDate: event?.date || '',
        programTime: event?.time || '',
        venue: event?.venue || '',
        city: event?.city || '',
        targetZoneId: link.targetZoneId,
        targetZoneName: link.targetZoneName,
        targetPrice: typeof link.targetPrice === 'number' ? link.targetPrice : 0,
        allowedTiers: link.allowedTiers && link.allowedTiers.length > 0 ? link.allowedTiers : [link.targetZoneId].filter(Boolean),
        paymentMode: isFreeSeat ? 'FREE_SEAT' : (isCashQuota ? 'CASH_QUOTA' : (link.paymentMode || 'ONLINE_ONLY')),
        isCashQuota,
        isFreeSeat,
        registrationUrl: regUrl,
        freePassUrl: isFreeSeat ? regUrl : null,
        confirmedCount,
        quota,
        remainingSeats,
        totalRevenue,
        clickCount: (link.clickCount || 0) + 1,
        couples
      }
    });
  } catch (error) {
    console.error('getPublicTrackingStats error:', error);
    return res.status(500).json({ success: false, error: error.message || 'Failed to fetch tracking stats' });
  }
}
