import crypto from 'crypto';
import sharp from 'sharp';
import { FreeSeatLink } from '../../models/FreeSeatLink.js';
import { Registration } from '../../models/Registration.js';
import { Event } from '../../models/Event.js';
import { getNextSequence } from '../../models/Counter.js';
import { storageService } from '../../services/storage.service.js';
import { r2Provider } from '../../integrations/r2/r2.provider.js';
import { qrPassService } from '../passes/qrPass.service.js';
import { invitationCardService } from '../../services/invitationCard.service.js';
import { sendUtilityTemplate } from '../../integrations/whatsapp/whatsapp.service.js';
import { communicationSchedulerService } from '../../services/communicationScheduler.service.js';
import { resolveModelsForEvent, getOct25Database, isMegaEventRecord, resolveEventInquiryPrefix, LEAD_INQUIRY_ID_REGEX } from '../../db/megaEventDb.js';
import { isEventAllowedForUser } from '../../middleware/auth.js';
import { resolveTierCode } from '../../policies/upgrade.policy.js';
import { eventService } from '../events/event.service.js';
import { env } from '../../config/env.js';
import { formatToDDMMYYYY } from '../../utils/dateFormat.js';
import { warmRegistrationMediaCache, invalidateRegistrationMediaCache } from '../media/media.controller.js';

function userHasFeature(user, key) {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN') return true;
  const effective = user.effectiveFeatures || user.features || {};
  return effective[key] === true;
}

function isVvipLinkRecord(link) {
  return Boolean(link && (link.linkType === 'VVIP_GUEST' || String(link.code || '').toLowerCase() === 'vvip'));
}

/**
 * Returns the authorized event identifiers (id/slug/date) for STAFF (Karna) and EVENT_ADMIN (Vidura),
 * or null for SUPER_ADMIN (Krishna). Always enforces role visibility AND per-user assignedEvents.
 */
async function getAuthorizedEventIdentifiers(user) {
  const userRole = user?.role;
  if (userRole === 'SUPER_ADMIN') return null;

  const [primEvents, octEvents] = await Promise.all([
    Event.find({}).select('id slug date visibleToAdmin visibleToStaff isMegaEvent targetDatabase').lean(),
    getOct25Database().Event.find({}).select('id slug date visibleToAdmin visibleToStaff isMegaEvent targetDatabase').lean().catch(() => [])
  ]);

  const merged = [...primEvents, ...(octEvents || [])];
  const seen = new Set();
  const allowedIds = new Set();

  for (const ev of merged) {
    const key = ev.id || ev.slug;
    if (!key || seen.has(key)) continue;
    seen.add(key);

    const isRoleVisible = userRole === 'STAFF' ? ev.visibleToStaff === true : ev.visibleToAdmin !== false;
    if (isRoleVisible && isEventAllowedForUser(user, ev)) {
      [ev.id, ev.slug, ev.date].filter(Boolean).forEach((val) => allowedIds.add(String(val)));
    }
  }
  return allowedIds;
}

/**
 * Admin/Staff: Get Free Seat links (full access when ON; hidden/403 when OFF; scoped by assigned events)
 * GET /api/admin/free-seats?programId=...
 */
export const getAdminFreeSeatLinks = async (req, res) => {
  try {
    const canViewFreeSeats = userHasFeature(req.user, 'free_seats');
    const canViewVvip = userHasFeature(req.user, 'vvip_guests');
    const { programId } = req.query;
    const query = programId && programId !== 'all' ? { programId } : {};

    const allowedIds = await getAuthorizedEventIdentifiers(req.user);
    if (allowedIds !== null) {
      if (programId && programId !== 'all' && !allowedIds.has(String(programId))) {
        return res.json({
          success: true,
          links: [],
          stats: { totalLinks: 0, vvipGuestLinks: 0, influencer2999Links: 0, guest2999Links: 0, guestCustomLinks: 0, totalClaimedSeats: 0 }
        });
      }
      if (!programId || programId === 'all') {
        query.programId = { $in: Array.from(allowedIds) };
      }
    }

    let links = await FreeSeatLink.find(query).sort({ createdAt: -1 }).lean();

    // Also merge from Oct25 database if configured to ensure full visibility
    try {
      const octDb = getOct25Database();
      if (octDb && octDb.FreeSeatLink) {
        const octLinks = await octDb.FreeSeatLink.find(query).sort({ createdAt: -1 }).lean();
        if (octLinks && octLinks.length > 0) {
          const existingCodes = new Set(links.map(l => (l.code || '').toLowerCase()));
          for (const ol of octLinks) {
            const c = (ol.code || '').toLowerCase();
            if (!existingCodes.has(c)) {
              links.push(ol);
              existingCodes.add(c);
            }
          }
        }
      }
    } catch (e) {}

    if (allowedIds !== null) {
      links = links.filter((l) => allowedIds.has(String(l.programId || '')));
    }

    links = links.filter((l) => (isVvipLinkRecord(l) ? canViewVvip : canViewFreeSeats));

    // Enrich each link with real-time registered couples count from its own event database
    const enrichedLinks = await Promise.all(links.map(async (link) => {
      const { Registration: TargetReg } = resolveModelsForEvent(link.programId);
      const countFilter = {
        $or: [
          { freeSeatLinkCode: link.code },
          { freeSeatLinkId: link._id },
          { vipLinkCode: link.code }
        ],
        isDeleted: { $ne: true }
      };
      let liveCount = await TargetReg.countDocuments(countFilter);

      if (TargetReg !== Registration) {
        const primCount = await Registration.countDocuments(countFilter);
        liveCount = Math.max(liveCount, primCount);
      }

      const remaining = link.maxSeats > 0 ? Math.max(0, link.maxSeats - liveCount) : null;
      const isCapacityReached = link.maxSeats > 0 && liveCount >= link.maxSeats;
      const effectiveStatus = (link.status === 'ACTIVE' && isCapacityReached) ? 'HOUSEFULL' : link.status;

      return {
        ...link,
        usedSeats: liveCount,
        remainingSeats: remaining,
        effectiveStatus
      };
    }));

    const totalLinks = enrichedLinks.length;
    const vvipItem = enrichedLinks.find(l => l.linkType === 'VVIP_GUEST' || l.code === 'vvip');
    const vvipGuestLinks = vvipItem ? (vvipItem.maxSeats || 50) : enrichedLinks.filter(l => l.linkType === 'VVIP_GUEST').length;
    const influencer2999Links = enrichedLinks.filter(l => l.linkType === 'INFLUENCER').length;
    const guest2999Links = enrichedLinks.filter(l => l.linkType === 'GUEST_2999').length;
    const guestCustomLinks = enrichedLinks.filter(l => l.linkType === 'GUEST_CUSTOM_TIER' || l.linkType === 'GUEST_ANY_TIER').length;
    const totalClaimedSeats = enrichedLinks.reduce((sum, l) => sum + (l.usedSeats || 0), 0);

    return res.json({
      success: true,
      links: enrichedLinks,
      stats: {
        totalLinks,
        vvipGuestLinks,
        influencer2999Links,
        guest2999Links,
        guestCustomLinks,
        totalClaimedSeats
      }
    });
  } catch (err) {
    console.error('[getAdminFreeSeatLinks] Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to fetch free seat links.', details: err.message });
  }
};

/**
 * Admin/Staff: Create a new Free Seat link (when feature ON; scoped by assigned events)
 * POST /api/admin/free-seats
 */
export const createFreeSeatLink = async (req, res) => {
  try {
    const {
      name,
      code,
      programId,
      linkType = 'GUEST_2999',
      targetZoneId,
      maxSeats = 0,
      notes = ''
    } = req.body;

    const requiredFeature = linkType === 'VVIP_GUEST' ? 'vvip_guests' : 'free_seats';
    if (!userHasFeature(req.user, requiredFeature)) {
      return res.status(403).json({
        success: false,
        error: `Access Denied: "${requiredFeature}" is turned OFF for your account.`
      });
    }

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, error: 'Link name / title is required.' });
    }

    if (!programId) {
      return res.status(400).json({ success: false, error: 'Program / Event is required.' });
    }

    // Resolve Event
    let event = await eventService.getEventBySlug(programId) || await Event.findOne({
      $or: [{ id: programId }, { slug: programId }]
    }).lean();

    if (!event) {
      return res.status(404).json({ success: false, error: 'Selected event not found.' });
    }

    const allowedIds = await getAuthorizedEventIdentifiers(req.user);
    if (allowedIds !== null && !allowedIds.has(String(event.id || programId))) {
      return res.status(403).json({ success: false, error: 'Access denied: You are not authorized to create links for this event.' });
    }

    const category = linkType === 'VVIP_GUEST' ? 'VVIP' : (linkType === 'INFLUENCER' ? 'INFLUENCER' : 'GUEST');

    // Resolve Zone & Tier Pricing dynamically from selected Event
    let selectedZone = null;
    const isOct25Mega = isMegaEventRecord(event);
    const eventZones = [
      ...(Array.isArray(event.zones) ? event.zones : []),
      ...(Array.isArray(event.seatingZones) ? event.seatingZones : [])
    ];

    if (linkType === 'VVIP_GUEST') {
      selectedZone = eventZones.find(z => z.id === 'zone-vvip-guest' || (z.id && z.id.includes('vvip')));
      if (!selectedZone) {
        selectedZone = {
          id: 'zone-vvip-guest',
          name: 'Special VVIP Guest (સ્પેશિયલ VVIP ગેસ્ટ)',
          price: 0,
          gate: isOct25Mega ? 'Gate B' : ''
        };
      }
    } else if (linkType === 'INFLUENCER' || linkType === 'GUEST_2999') {
      selectedZone = eventZones.find(z => z.price === 2999 || z.price === 3000 || (z.id && z.id.includes('pure-love')));
      if (!selectedZone && eventZones.length > 0 && !isOct25Mega) {
        selectedZone = eventZones[0];
      }
      if (!selectedZone) {
        selectedZone = isOct25Mega
          ? { id: 'zone-pure-love', name: 'Pure Love', price: 2999, gate: 'Gate C1 - C2' }
          : { id: 'zone-complimentary-pass', name: 'Complimentary Pass', price: Number(event.price || 0), gate: '' };
      }
    } else {
      if (targetZoneId && eventZones.length > 0) {
        selectedZone = eventZones.find(z => z.id === targetZoneId);
      }
      if (!selectedZone && eventZones.length > 0) {
        selectedZone = eventZones[0];
      }
      if (!selectedZone) {
        selectedZone = {
          id: 'zone-custom-guest',
          name: 'Special Guest Pass',
          price: Number(event.price || 0),
          gate: ''
        };
      }
    }

    // Generate clean slug code
    let cleanCode = (code || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    if (!cleanCode) {
      const prefix = linkType === 'VVIP_GUEST' ? 'vvip' : (linkType === 'INFLUENCER' ? 'inf' : 'guest');
      const tierShort = selectedZone.price || 'free';
      cleanCode = `${prefix}-${tierShort}-${Math.random().toString(36).substring(2, 7)}`;
    }

    // Check collision
    const existing = await FreeSeatLink.findOne({ code: cleanCode });
    if (existing) {
      return res.status(400).json({
        success: false,
        error: `Link code "${cleanCode}" is already in use. Please specify another slug.`
      });
    }

    const newLink = new FreeSeatLink({
      name: name.trim(),
      code: cleanCode,
      linkType,
      category,
      programId: event.id || programId,
      programName: event.name || 'Ek Duje Ke Liye',
      programDate: event.date || '',
      targetZoneId: selectedZone.id || 'zone-custom-guest',
      targetZoneName: selectedZone.name || 'Complimentary Pass',
      targetPrice: selectedZone.price ?? 0,
      gate: selectedZone.gate ? String(selectedZone.gate).trim() : null,
      allowAnyTier: Boolean(req.body.allowAnyTier || linkType === 'GUEST_ANY_TIER'),
      maxSeats: Math.max(0, parseInt(maxSeats, 10) || 0),
      usedSeats: 0,
      status: 'ACTIVE',
      notes: (notes || '').trim(),
      createdBy: req.user?.name || req.user?.phone || req.user?.email || req.user?.role || 'admin'
    });

    await newLink.save();

    // Mirror to oct25 database only if event belongs to Oct 25 Mega DB
    try {
      if (isOct25Mega && env.OCT25_DB_NAME) {
        const octDb = getOct25Database();
        await octDb.FreeSeatLink.findOneAndUpdate(
          { code: cleanCode },
          { $set: newLink.toObject() },
          { upsert: true }
        );
      }
    } catch (e) {
      console.warn('[createFreeSeatLink] oct25 sync error:', e.message);
    }

    return res.status(201).json({
      success: true,
      message: 'Free seat link created successfully.',
      link: newLink
    });
  } catch (err) {
    console.error('[createFreeSeatLink] Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to create free seat link.', details: err.message });
  }
};

/**
 * Admin/Staff: Ensure Special VVIP Guest invitation link for a target event
 * POST /api/admin/free-seats/batch-vvip
 */
export const createBatchVvipLinks = async (req, res) => {
  try {
    if (!userHasFeature(req.user, 'vvip_guests')) {
      return res.status(403).json({ success: false, error: 'Access Denied: "vvip_guests" is turned OFF for your account.' });
    }

    const allowedIds = await getAuthorizedEventIdentifiers(req.user);
    const { programId, count = 50 } = req.body;
    let event = null;
    if (programId) {
      const { Event: TargetEvent } = resolveModelsForEvent(programId);
      if (TargetEvent) {
        event = await TargetEvent.findOne({ $or: [{ id: programId }, { slug: programId }] }).lean();
      }
      if (!event) {
        event = await eventService.getEventBySlug(programId) || await Event.findOne({
          $or: [{ id: programId }, { slug: programId }]
        }).lean();
      }
    } else {
      const upcoming = await eventService.getAdminEvents();
      const visibleUpcoming = allowedIds === null
        ? upcoming
        : upcoming.filter((e) => allowedIds.has(String(e.id || e.slug || '')));
      event = visibleUpcoming.find((e) => e.status !== 'completed' && e.status !== 'archived') || visibleUpcoming[0] || null;
    }

    if (!event) {
      return res.status(404).json({ success: false, error: 'Selected event not found.' });
    }

    if (allowedIds !== null && !allowedIds.has(String(event.id || event.slug || ''))) {
      return res.status(403).json({ success: false, error: 'Access denied: You are not authorized to manage VVIP links for this event.' });
    }

    const isOct25Mega = isMegaEventRecord(event);
    const vvipCode = isOct25Mega ? 'vvip' : `vvip-${resolveEventInquiryPrefix(event).toLowerCase()}`;
    const eventZones = [...(Array.isArray(event.zones) ? event.zones : []), ...(Array.isArray(event.seatingZones) ? event.seatingZones : [])];
    const vvipZone = eventZones.find((z) => z.id === 'zone-vvip-guest' || (z.id && z.id.includes('vvip')));
    const resolvedGate = vvipZone?.gate ? String(vvipZone.gate).trim() : (isOct25Mega ? 'Gate B' : '');
    const resolvedZoneName = vvipZone?.name || (isOct25Mega ? 'Special VVIP Guest (Gate B)' : 'Special VVIP Guest');

    if (isOct25Mega) {
      await FreeSeatLink.deleteMany({ code: /^vvip-\d+/i });
      try {
        const octDb = getOct25Database();
        await octDb.FreeSeatLink.deleteMany({ code: /^vvip-\d+/i });
      } catch (e) {}
    }

    let vvipLink = await FreeSeatLink.findOne({ code: vvipCode });
    if (!vvipLink) {
      vvipLink = new FreeSeatLink({
        name: `Special VVIP Guest Pass (${Number(count) || 50} સીટ્સ)`,
        code: vvipCode,
        linkType: 'VVIP_GUEST',
        category: 'VVIP',
        programId: event.id,
        programName: event.name || 'Ek Duje Ke Liye',
        programDate: event.date || '',
        targetZoneId: vvipZone?.id || 'zone-vvip-guest',
        targetZoneName: resolvedZoneName,
        targetPrice: 0,
        gate: resolvedGate,
        maxSeats: Number(count) || 50,
        usedSeats: 0,
        status: 'ACTIVE',
        notes: `Special VVIP Guest Complimentary Pass (${Number(count) || 50} Seats Single Link)`,
        createdBy: 'superadmin'
      });
      await vvipLink.save();
    } else {
      vvipLink.programId = event.id;
      vvipLink.programName = event.name || vvipLink.programName;
      vvipLink.programDate = event.date || vvipLink.programDate;
      vvipLink.maxSeats = Number(count) || 50;
      vvipLink.targetZoneId = vvipZone?.id || 'zone-vvip-guest';
      vvipLink.targetZoneName = resolvedZoneName;
      vvipLink.gate = resolvedGate;
      vvipLink.status = 'ACTIVE';
      await vvipLink.save();
    }

    if (isOct25Mega) {
      try {
        const octDb = getOct25Database();
        await octDb.FreeSeatLink.findOneAndUpdate(
          { code: vvipCode },
          { $set: vvipLink.toObject() },
          { upsert: true }
        );
      } catch (e) {}
    }

    return res.json({
      success: true,
      message: `Successfully ensured single /${vvipCode} link with ${vvipLink.maxSeats} seats.`,
      link: vvipLink
    });
  } catch (err) {
    console.error('[createBatchVvipLinks] Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to ensure VVIP link.', details: err.message });
  }
};

/**
 * Admin/Staff: Update Free Seat link (when feature ON; scoped by assigned events)
 * PUT /api/admin/free-seats/:id
 */
export const updateFreeSeatLink = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, status, maxSeats, notes, targetZoneId, linkType, allowAnyTier } = req.body;

    let link = await FreeSeatLink.findById(id);
    let fromOctDb = false;
    if (!link) {
      try {
        const octDb = getOct25Database();
        if (octDb && octDb.FreeSeatLink) {
          link = await octDb.FreeSeatLink.findById(id);
          if (link) fromOctDb = true;
        }
      } catch (e) {}
    }

    if (!link) {
      return res.status(404).json({ success: false, error: 'Free seat link not found.' });
    }

    const needsVvip = isVvipLinkRecord(link) || linkType === 'VVIP_GUEST';
    const requiredFeature = needsVvip ? 'vvip_guests' : 'free_seats';
    if (!userHasFeature(req.user, requiredFeature)) {
      return res.status(403).json({
        success: false,
        error: `Access Denied: "${requiredFeature}" is turned OFF for your account.`
      });
    }

    const allowedIds = await getAuthorizedEventIdentifiers(req.user);
    if (allowedIds !== null && !allowedIds.has(String(link.programId || ''))) {
      return res.status(403).json({ success: false, error: 'Access denied: You are not authorized to update links for this event.' });
    }

    if (name) link.name = name.trim();
    if (status) link.status = status;
    if (maxSeats !== undefined) link.maxSeats = Math.max(0, parseInt(maxSeats, 10) || 0);
    if (notes !== undefined) link.notes = notes.trim();

    if (linkType) {
      link.linkType = linkType;
      link.category = linkType === 'VVIP_GUEST' ? 'VVIP' : (linkType === 'INFLUENCER' ? 'INFLUENCER' : 'GUEST');
    }

    if (allowAnyTier !== undefined) {
      link.allowAnyTier = Boolean(allowAnyTier);
    }

    if (targetZoneId || (linkType && (linkType === 'VVIP_GUEST' || linkType === 'INFLUENCER' || linkType === 'GUEST_2999'))) {
      const { Event: TargetEvent } = resolveModelsForEvent(link.programId);
      let event = null;
      if (TargetEvent) {
        event = await TargetEvent.findOne({
          $or: [{ id: link.programId }, { slug: link.programId }]
        }).lean();
      }
      if (!event) {
        event = await eventService.getEventBySlug(link.programId) || await Event.findOne({
          $or: [{ id: link.programId }, { slug: link.programId }]
        }).lean();
      }

      const isOct25Mega = isMegaEventRecord(event);
      const eventZones = [
        ...((event?.seatingZones && Array.isArray(event.seatingZones)) ? event.seatingZones : []),
        ...((event?.zones && Array.isArray(event.zones)) ? event.zones : []),
        ...(isOct25Mega ? [
          { id: 'zone-heartbeat', name: 'Heartbeat', price: 999, gate: 'Gate C / Gate D' },
          { id: 'zone-warm-hug', name: 'Warm Hug', price: 1499, gate: 'Gate C / Gate D' },
          { id: 'zone-pure-love', name: 'Pure Love', price: 2999, gate: 'Gate C1 - C2' },
          { id: 'zone-beloved', name: 'Beloved', price: 3499, gate: 'Gate C1 - C2' },
          { id: 'zone-forever-love', name: 'Forever Love', price: 4999, gate: 'Gate C1 - C2' },
          { id: 'zone-vvip-guest', name: 'Special VVIP Guest', price: 0, gate: 'Gate B' }
        ] : [])
      ];

      const effectiveLinkType = linkType || link.linkType;
      const effectiveZoneId = targetZoneId || link.targetZoneId;

      let selectedZone = null;
      if (effectiveLinkType === 'VVIP_GUEST') {
        selectedZone = eventZones.find(z => z.id === 'zone-vvip-guest' || (z.id && z.id.includes('vvip')));
      } else if (effectiveLinkType === 'INFLUENCER' || effectiveLinkType === 'GUEST_2999') {
        selectedZone = eventZones.find(z => z.price === 2999 || z.price === 3000 || (z.id && z.id.includes('pure-love')));
        if (!selectedZone && eventZones.length > 0 && !isOct25Mega) {
          selectedZone = eventZones[0];
        }
      } else if (effectiveZoneId) {
        selectedZone = eventZones.find(z => z.id === effectiveZoneId);
      }

      if (selectedZone) {
        link.targetZoneId = selectedZone.id;
        link.targetZoneName = selectedZone.name;
        link.targetPrice = selectedZone.price;
        link.gate = selectedZone.gate ? String(selectedZone.gate).trim() : null;
      }
    }

    await link.save();

    // Mirror update across databases
    try {
      if (fromOctDb) {
        await FreeSeatLink.findOneAndUpdate(
          { code: link.code },
          { $set: link.toObject ? link.toObject() : link },
          { upsert: true }
        );
      } else if (env.OCT25_DB_NAME) {
        const octDb = getOct25Database();
        if (octDb && octDb.FreeSeatLink) {
          await octDb.FreeSeatLink.findOneAndUpdate(
            { code: link.code },
            { $set: link.toObject ? link.toObject() : link },
            { upsert: true }
          );
        }
      }
    } catch (e) {
      console.warn('[updateFreeSeatLink] Mirror warning:', e.message);
    }

    return res.json({
      success: true,
      message: 'Free seat link updated successfully.',
      link
    });
  } catch (err) {
    console.error('[updateFreeSeatLink] Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to update free seat link.', details: err.message });
  }
};

/**
 * Admin/Staff: Delete Free Seat link (when feature ON; scoped by assigned events)
 * DELETE /api/admin/free-seats/:id
 */
export const deleteFreeSeatLink = async (req, res) => {
  try {
    const { id } = req.params;
    let link = await FreeSeatLink.findById(id).lean();
    if (!link) {
      try {
        const octDb = getOct25Database();
        if (octDb && octDb.FreeSeatLink) {
          link = await octDb.FreeSeatLink.findById(id).lean();
        }
      } catch (e) {}
    }

    if (!link) {
      return res.status(404).json({ success: false, error: 'Free seat link not found.' });
    }

    const requiredFeature = isVvipLinkRecord(link) ? 'vvip_guests' : 'free_seats';
    if (!userHasFeature(req.user, requiredFeature)) {
      return res.status(403).json({
        success: false,
        error: `Access Denied: "${requiredFeature}" is turned OFF for your account.`
      });
    }

    const allowedIds = await getAuthorizedEventIdentifiers(req.user);
    if (allowedIds !== null && !allowedIds.has(String(link.programId || ''))) {
      return res.status(403).json({ success: false, error: 'Access denied: You are not authorized to delete links for this event.' });
    }

    await FreeSeatLink.findByIdAndDelete(id);

    try {
      if (env.OCT25_DB_NAME) {
        const octDb = getOct25Database();
        await octDb.FreeSeatLink.deleteOne({ $or: [{ _id: link._id }, { code: link.code }] });
      }
    } catch (e) {}

    return res.json({
      success: true,
      message: `Free seat link "${link.code}" deleted successfully.`
    });
  } catch (err) {
    console.error('[deleteFreeSeatLink] Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to delete free seat link.', details: err.message });
  }
};

/**
 * Admin/Staff: Get all couples registered via this Free Seat link
 * GET /api/admin/free-seats/:id/registrations
 */
export const getFreeSeatLinkRegistrations = async (req, res) => {
  try {
    const { id } = req.params;
    let link = await FreeSeatLink.findById(id).lean();

    if (!link) {
      try {
        const octDb = getOct25Database();
        link = await octDb.FreeSeatLink.findById(id).lean();
      } catch (e) {}
    }

    if (!link) {
      return res.status(404).json({ success: false, error: 'Free seat link not found.' });
    }

    const requiredFeature = isVvipLinkRecord(link) ? 'vvip_guests' : 'free_seats';
    if (!userHasFeature(req.user, requiredFeature)) {
      return res.status(403).json({
        success: false,
        error: `Access Denied: "${requiredFeature}" is turned OFF for your account.`
      });
    }

    const allowedIds = await getAuthorizedEventIdentifiers(req.user);
    if (allowedIds !== null && !allowedIds.has(String(link.programId || ''))) {
      return res.status(403).json({ success: false, error: 'Access denied: You are not authorized to view registrations for this event.' });
    }

    const { Registration: TargetReg } = resolveModelsForEvent(link.programId);
    const codePattern = new RegExp(`^${link.code.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, 'i');
    const query = {
      isDeleted: { $ne: true },
      $or: [
        { freeSeatLinkCode: codePattern },
        { freeSeatLinkId: link._id },
        { vipLinkCode: codePattern }
      ]
    };

    let registrations = await TargetReg.find(query)
      .sort({ createdAt: -1 })
      .select('inquiryId husbandName wifeName surname phoneNumber zoneName zonePrice gate status payment couplePhoto r2Media createdAt')
      .lean();

    if (TargetReg !== Registration) {
      try {
        const primRegs = await Registration.find(query)
          .sort({ createdAt: -1 })
          .select('inquiryId husbandName wifeName surname phoneNumber zoneName zonePrice gate status payment couplePhoto r2Media createdAt')
          .lean();
        if (primRegs && primRegs.length > 0) {
          const seenIds = new Set(registrations.map(r => r.inquiryId));
          for (const pr of primRegs) {
            if (!seenIds.has(pr.inquiryId)) {
              seenIds.add(pr.inquiryId);
              registrations.push(pr);
            }
          }
        }
      } catch (e) {}
    }

    return res.json({
      success: true,
      link,
      registrations: registrations.map(reg => {
        const hasValidPhoto = reg.couplePhoto && reg.couplePhoto !== '/sample_couple.png' && !reg.couplePhoto.includes('sample_couple.png');
        const resolvedPhoto = hasValidPhoto
          ? reg.couplePhoto
          : (reg.r2Media?.normalUrl || (reg.r2Media?.key ? `/api/media/${reg.inquiryId}/couple-photo?preset=normal` : null));

        return {
          inquiryId: reg.inquiryId,
          coupleName: `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim(),
          phone: reg.phoneNumber,
          zoneName: reg.zoneName || link.targetZoneName,
          gate: reg.gate || link.gate || 'Main Gate',
          amount: 0,
          status: reg.status,
          couplePhoto: resolvedPhoto || null,
          hasPhoto: Boolean(resolvedPhoto),
          paymentStatus: reg.payment?.status || 'captured',
          registeredAt: reg.createdAt
        };
      })
    });
  } catch (err) {
    console.error('[getFreeSeatLinkRegistrations] Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to fetch registered couples.', details: err.message });
  }
};

/**
 * Public: Resolve Free Seat Link code during page load
 * GET /api/free-seats/resolve?code=...
 */
export const resolveFreeSeatCode = async (req, res) => {
  try {
    const rawCode = String(req.query.code || '').trim().toLowerCase();
    if (!rawCode) {
      return res.status(400).json({
        found: false,
        isOpen: false,
        status: 'CLOSED',
        error: 'કૃપા કરીને માન્ય ફ્રી પાસ લિંકનો ઉપયોગ કરો (Valid Free Seat link code is required).'
      });
    }

    let link = await FreeSeatLink.findOne({ code: rawCode }).lean();
    if (!link) {
      try {
        const octDb = getOct25Database();
        link = await octDb.FreeSeatLink.findOne({ code: rawCode }).lean();
      } catch (e) {}
    }

    if (!link) {
      return res.status(404).json({
        found: false,
        isOpen: false,
        status: 'CLOSED',
        error: 'આ લિંક અમાન્ય છે અથવા સમાપ્ત થઈ ગઈ છે (Invalid or expired Free Seat link).'
      });
    }

    const { Registration: TargetReg, Event: TargetEvent } = resolveModelsForEvent(link.programId);
    let liveCount = await TargetReg.countDocuments({
      $or: [
        { freeSeatLinkCode: link.code },
        { freeSeatLinkId: link._id },
        { vipLinkCode: link.code }
      ],
      isDeleted: { $ne: true }
    });

    if (TargetReg !== Registration) {
      const primCount = await Registration.countDocuments({
        $or: [
          { freeSeatLinkCode: link.code },
          { freeSeatLinkId: link._id },
          { vipLinkCode: link.code }
        ],
        isDeleted: { $ne: true }
      });
      liveCount = Math.max(liveCount, primCount);
    }

    // Resolve authoritative event details directly from target event model
    let event = null;
    if (TargetEvent) {
      event = await TargetEvent.findOne({
        $or: [{ id: link.programId }, { slug: link.programId }]
      }).lean();
    }
    if (!event) {
      event = await eventService.getEventBySlug(link.programId) || await Event.findOne({
        $or: [{ id: link.programId }, { slug: link.programId }]
      }).lean();
    }

    const isEventClosed = Boolean(
      event && (
        event.status === 'completed' ||
        event.status === 'archived' ||
        event.status === 'registration_closed' ||
        event.isInquiryClosed === true ||
        event.isRegistrationOpen === false
      )
    );

    const isLinkCapacityExceeded = link.maxSeats > 0 && liveCount >= link.maxSeats;
    let effectiveStatus = link.status;
    if (isEventClosed || effectiveStatus === 'CLOSED') {
      effectiveStatus = 'CLOSED';
    } else if (effectiveStatus === 'ACTIVE' && isLinkCapacityExceeded) {
      effectiveStatus = 'HOUSEFULL';
    }

    const isAnyTierAllowed = Boolean(link.allowAnyTier || link.linkType === 'GUEST_ANY_TIER' || link.code === 'freeguest');

    // Build available seating tiers
    let rawCandidateZones = [];
    const rawZones = [
      ...((event?.seatingZones && Array.isArray(event.seatingZones)) ? event.seatingZones : []),
      ...((event?.zones && Array.isArray(event.zones)) ? event.zones : [])
    ];

    const isOct25Public = Boolean(event?.isMegaEvent || event?.id === 'prog-25oct-mega-seminar-2026');
    if (rawZones.length > 0) {
      const seenZoneIds = new Set();
      for (const z of rawZones) {
        if (!seenZoneIds.has(z.id)) {
          seenZoneIds.add(z.id);
          rawCandidateZones.push({
            id: z.id,
            name: z.name,
            price: z.price || 0,
            gate: z.gate || '',
            capacity: Number(z.capacity || 0),
            bookedCouples: Number(z.bookedCouples || 0)
          });
        }
      }
    } else if (isOct25Public) {
      rawCandidateZones = [
        { id: 'zone-forever-love', name: 'Forever Love (ફોરેવર લવ પાસ)', price: 4999, gate: 'Gate C1 - C2', capacity: 200, bookedCouples: 0 },
        { id: 'zone-beloved', name: 'Beloved (બિલવ્ડ પાસ)', price: 3499, gate: 'Gate C1 - C2', capacity: 200, bookedCouples: 0 },
        { id: 'zone-pure-love', name: 'Pure Love (પ્યોર લવ પાસ)', price: 2999, gate: 'Gate C1 - C2', capacity: 624, bookedCouples: 0 },
        { id: 'zone-warm-hug', name: 'Warm Hug (વોર્મ હગ પાસ)', price: 1499, gate: 'Gate C / Gate D', capacity: 1110, bookedCouples: 0 },
        { id: 'zone-heartbeat', name: 'Heartbeat (હાર્ટબીટ પાસ)', price: 999, gate: 'Gate C / Gate D', capacity: 918, bookedCouples: 0 }
      ];
    }

    // Query live authoritative bookings per zone from TargetReg
    const progMatch = {
      $or: [
        { programId: { $in: [event?.id, event?.slug, event?.date, link.programId].filter(Boolean) } },
        ...(event?.date ? [{ programDate: event.date }] : [])
      ],
      isDeleted: { $ne: true },
      status: 'approved'
    };

    const zoneAgg = await TargetReg.aggregate([
      { $match: progMatch },
      {
        $group: {
          _id: { $ifNull: ['$zoneId', '$zoneName'] },
          count: { $sum: 1 }
        }
      }
    ]).catch(() => []);

    const zoneCountMap = new Map();
    (zoneAgg || []).forEach((item) => {
      if (item._id) {
        zoneCountMap.set(String(item._id).toLowerCase(), item.count);
        const clean = String(item._id).replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
        if (clean) zoneCountMap.set(clean, item.count);
      }
    });

    const availableZones = rawCandidateZones.map((z) => {
      const zIdLower = (z.id || '').toLowerCase();
      const zClean = (z.name || '').replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
      const booked = zoneCountMap.get(zIdLower) || zoneCountMap.get(zClean) || Number(z.bookedCouples || 0);
      const cap = Number(z.capacity || 0);
      const isSoldOut = cap > 0 && booked >= cap;
      const remaining = cap > 0 ? Math.max(0, cap - booked) : null;
      return {
        id: z.id,
        name: z.name,
        price: z.price || 0,
        gate: z.gate || '',
        capacity: cap,
        bookedCouples: booked,
        remainingSeats: remaining,
        isSoldOut
      };
    });

    // Determine target zone sold-out status for dedicated links
    let isTargetZoneSoldOut = false;
    if (!isAnyTierAllowed && link.targetZoneId) {
      const targetedZone = availableZones.find((z) => z.id === link.targetZoneId);
      if (targetedZone && targetedZone.isSoldOut) {
        isTargetZoneSoldOut = true;
        effectiveStatus = 'HOUSEFULL';
      }
    }

    // For any-tier links, check if all tiers are sold out
    const allTiersSoldOut = isAnyTierAllowed && availableZones.length > 0 && availableZones.every((z) => z.isSoldOut);
    if (allTiersSoldOut) {
      effectiveStatus = 'HOUSEFULL';
    }

    const isOpen = effectiveStatus === 'ACTIVE' && !isLinkCapacityExceeded && !isTargetZoneSoldOut && !allTiersSoldOut;

    let housefullMessage = 'આ લિંક પર ઉપલબ્ધ તમામ બેઠકો પૂર્ણ થઈ ગયેલ છે (Housefull).';
    if (isEventClosed || effectiveStatus === 'CLOSED') {
      housefullMessage = 'આ કાર્યક્રમ સંપન્ન થઈ ગયેલ છે અને રજીસ્ટ્રેશન બંધ છે (This event has concluded. Registrations are closed).';
    } else if (isTargetZoneSoldOut) {
      housefullMessage = `આ બેઠક શ્રેણી (${link.targetZoneName}) ની તમામ બેઠકો પૂર્ણ (Housefull) થઈ ગઈ છે.`;
    }

    return res.json({
      found: true,
      isOpen,
      status: effectiveStatus,
      code: link.code,
      name: link.name,
      linkType: link.linkType,
      category: link.category,
      programId: link.programId,
      programName: event?.name || link.programName || 'Ek Duje Ke Liye',
      programDate: event?.date || link.programDate || '',
      programTime: event?.time || link.programTime || '8:30 PM',
      venue: event?.venue || link.venue || '',
      city: event?.city || link.city || '',
      targetZoneId: link.targetZoneId,
      targetZoneName: link.targetZoneName,
      targetPrice: link.targetPrice,
      gate: link.gate || 'Main Gate',
      allowAnyTier: isAnyTierAllowed,
      availableZones,
      maxSeats: link.maxSeats,
      usedSeats: liveCount,
      remainingSeats: link.maxSeats > 0 ? Math.max(0, link.maxSeats - liveCount) : null,
      message: isOpen
        ? (link.category === 'INFLUENCER' ? 'ઇન્ફ્લુએન્સર ફ્રી પાસ રજીસ્ટ્રેશન ખુલ્લું છે.' : 'ગેસ્ટ કોમ્પ્લિમેન્ટરી પાસ રજીસ્ટ્રેશન ખુલ્લું છે.')
        : housefullMessage
    });
  } catch (err) {
    console.error('[resolveFreeSeatCode] Error:', err);
    return res.status(500).json({ found: false, isOpen: false, error: 'Failed to verify free seat link.' });
  }
};

/**
 * Public: Submit Registration via Free Seat Link (100% Free / Direct Pass Issuance)
 * POST /api/free-seats/submit
 */
export const submitFreeSeatRegistration = async (req, res) => {
  const { husbandName, wifeName, surname, phoneNumber, code } = req.body;

  if (!husbandName || !wifeName || !phoneNumber || !code) {
    return res.status(400).json({ error: 'Husband name, wife name, phone number, and link code are required.' });
  }

  const cleanPhone = String(phoneNumber).replace(/\D/g, '').slice(-10);
  if (!cleanPhone || cleanPhone.length !== 10) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
  }

  try {
    const rawCode = String(code).trim().toLowerCase();
    let link = await FreeSeatLink.findOne({ code: rawCode });

    if (!link) {
      try {
        const octDb = getOct25Database();
        link = await octDb.FreeSeatLink.findOne({ code: rawCode });
      } catch (e) {}
    }

    if (!link) {
      return res.status(404).json({ error: 'Invalid or expired Free Seat link.' });
    }

    if (link.status === 'HOUSEFULL' || link.status === 'CLOSED') {
      return res.status(403).json({
        error: `HOUSEFULL: આ લિંક (${link.name}) પર રજીસ્ટ્રેશન બંધ છે (Housefull).`,
        housefull: true
      });
    }

    // Resolve authoritative event directly from target event model
    const { Registration: RegModel, Event: TargetEvent } = resolveModelsForEvent(link.programId);
    let event = null;
    if (TargetEvent) {
      event = await TargetEvent.findOne({
        $or: [{ id: link.programId }, { slug: link.programId }]
      }).lean();
    }
    if (!event) {
      event = await eventService.getEventBySlug(link.programId) || await Event.findOne({
        $or: [{ id: link.programId }, { slug: link.programId }]
      }).lean();
    }

    if (!event) {
      return res.status(400).json({ error: 'Event slot for this link was not found.' });
    }

    const isEventClosed = Boolean(
      event.status === 'completed' ||
      event.status === 'archived' ||
      event.status === 'registration_closed' ||
      event.isInquiryClosed === true ||
      event.isRegistrationOpen === false
    );

    if (link.status === 'CLOSED' || isEventClosed) {
      return res.status(400).json({
        error: 'આ કાર્યક્રમ સંપન્ન થઈ ગયેલ છે અને રજીસ્ટ્રેશન બંધ છે (This event has concluded. Registrations are closed).'
      });
    }

    // Live capacity verification
    const liveCount = await RegModel.countDocuments({
      $or: [
        { freeSeatLinkCode: link.code },
        { freeSeatLinkId: link._id },
        { vipLinkCode: link.code }
      ],
      isDeleted: { $ne: true }
    });

    if (link.maxSeats > 0 && liveCount >= link.maxSeats) {
      link.status = 'HOUSEFULL';
      link.usedSeats = liveCount;
      await link.save().catch(() => {});
      return res.status(403).json({
        error: `HOUSEFULL: આ લિંક (${link.name}) પર તમામ ફ્રી બેઠકો પૂર્ણ થઈ ગઈ છે.`,
        housefull: true
      });
    }

    // Scoped VVIP capacity check (per target event, never leaked across other events)
    if (link.linkType === 'VVIP_GUEST' || link.targetZoneId === 'zone-vvip-guest') {
      const vvipLiveCount = await RegModel.countDocuments({
        $and: [
          {
            $or: [
              { programId: { $in: [event.id, event.slug, event.date].filter(Boolean) } },
              ...(event.date ? [{ programDate: event.date }] : [])
            ]
          },
          {
            $or: [
              { zoneId: 'zone-vvip-guest' },
              { inquiryId: /-VVIP-/i }
            ]
          }
        ],
        isDeleted: { $ne: true },
        status: { $ne: 'rejected' }
      });
      const vvipCap = Number(link.maxSeats && link.maxSeats > 0 ? link.maxSeats : 48);
      if (vvipLiveCount >= vvipCap) {
        link.status = 'HOUSEFULL';
        await link.save().catch(() => {});
        return res.status(403).json({
          error: `HOUSEFULL: Special VVIP Guest નો તમામ ${vvipCap} બેઠકોનો ક્વોટા પૂર્ણ થઈ ગયો છે (VVIP Quota Full: ${vvipCap}/${vvipCap}).`,
          housefull: true
        });
      }
    }

    // Duplicate check for mobile on this event
    const existing = await RegModel.findOne({
      phoneNumber: { $in: [cleanPhone, `91${cleanPhone}`, `+91${cleanPhone}`] },
      $or: [
        { programId: { $in: [event.id, event.slug, event.date].filter(Boolean) } },
        ...(event.date ? [{ programDate: event.date }] : [])
      ],
      status: { $ne: 'rejected' },
      inquiryId: { $not: LEAD_INQUIRY_ID_REGEX }, // Step-1 leads never block this flow
      isDeleted: { $ne: true }
    });

    if (existing) {
      return res.status(400).json({
        error: `આ મોબાઇલ નંબર આ ઇવેન્ટ માટે પહેલેથી જ રજીસ્ટર થયેલ છે (${existing.inquiryId}). (Already registered for this date)`
      });
    }

    // Determine target zone and tier (Support dynamic selection if any tier is allowed)
    const isAnyTierAllowed = Boolean(link.allowAnyTier || link.linkType === 'GUEST_ANY_TIER' || link.code === 'freeguest');
    const isOct25FreeSeat = Boolean(event?.isMegaEvent || event?.id === 'prog-25oct-mega-seminar-2026');
    let targetZoneId = link.targetZoneId;
    let targetZoneName = link.targetZoneName;
    let targetPrice = link.targetPrice;
    let targetGate = link.gate || null;

    if (isAnyTierAllowed && req.body.zoneId) {
      const allZones = [
        ...((event?.seatingZones && Array.isArray(event.seatingZones)) ? event.seatingZones : []),
        ...((event?.zones && Array.isArray(event.zones)) ? event.zones : []),
        ...(isOct25FreeSeat ? [
          { id: 'zone-forever-love', name: 'Forever Love (ફોરેવર લવ પાસ)', price: 4999, gate: 'Gate C1 - C2' },
          { id: 'zone-beloved', name: 'Beloved (બિલવ્ડ પાસ)', price: 3499, gate: 'Gate C1 - C2' },
          { id: 'zone-pure-love', name: 'Pure Love (પ્યોર લવ પાસ)', price: 2999, gate: 'Gate C1 - C2' },
          { id: 'zone-warm-hug', name: 'Warm Hug (વોર્મ હગ પાસ)', price: 1499, gate: 'Gate C / Gate D' },
          { id: 'zone-heartbeat', name: 'Heartbeat (હાર્ટબીટ પાસ)', price: 999, gate: 'Gate C / Gate D' }
        ] : [])
      ];
      const match = allZones.find(z => z.id === req.body.zoneId || z.name === req.body.zoneId);
      if (match) {
        targetZoneId = match.id;
        targetZoneName = match.name;
        targetPrice = match.price || 0;
        targetGate = match.gate ? String(match.gate).trim() : null;
      }
    }

    // Canonicalize targetZoneName so database fields never store Gujarati parentheticals
    const cleanCanonicalZoneName = (name, zoneId) => {
      const zId = (zoneId || '').toLowerCase();
      if (zId === 'zone-forever-love' || name?.includes('Forever Love')) return 'Forever Love';
      if (zId === 'zone-beloved' || name?.includes('Beloved')) return 'Beloved';
      if (zId === 'zone-pure-love' || name?.includes('Pure Love')) return 'Pure Love';
      if (zId === 'zone-warm-hug' || name?.includes('Warm Hug')) return 'Warm Hug';
      if (zId === 'zone-heartbeat' || name?.includes('Heartbeat')) return 'Heartbeat';
      if (zId === 'zone-vvip-guest' || name?.includes('Special VVIP Guest')) return 'Special VVIP Guest (સ્પેશિયલ VVIP ગેસ્ટ)';
      return (name || '').replace(/\s*\([^)]*\)/g, '').trim() || name;
    };
    targetZoneName = cleanCanonicalZoneName(targetZoneName, targetZoneId);

    // Strict Zone Capacity Guard: Verify target zone capacity from active registrations
    const allEventZones = [
      ...((event?.zones && Array.isArray(event.zones)) ? event.zones : []),
      ...((event?.seatingZones && Array.isArray(event.seatingZones)) ? event.seatingZones : [])
    ];
    const targetZoneObj = allEventZones.find((z) => z.id === targetZoneId || z.name === targetZoneName);
    const targetZoneCapacity = Number(targetZoneObj?.capacity || 0);

    if (targetZoneCapacity > 0) {
      const cleanTargetZone = (targetZoneName || '').replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
      const currentBookedInZone = await RegModel.countDocuments({
        isDeleted: { $ne: true },
        status: 'approved',
        $and: [
          {
            $or: [
              { programId: { $in: [event.id, event.slug, event.date].filter(Boolean) } },
              ...(event.date ? [{ programDate: event.date }] : [])
            ]
          },
          {
            $or: [
              { zoneId: targetZoneId },
              { zoneName: new RegExp(cleanTargetZone, 'i') }
            ]
          }
        ]
      });

      if (currentBookedInZone >= targetZoneCapacity) {
        return res.status(400).json({
          error: `HOUSEFULL: "${targetZoneName}" ઝોનની તમામ ${targetZoneCapacity} બેઠકો પૂર્ણ થઈ ગયેલ છે. આ ઝોન માટે હવે ફ્રી પાસ રજીસ્ટ્રેશન શક્ય નથી (Selected zone has reached full capacity).`,
          housefull: true,
          zoneId: targetZoneId
        });
      }
    }

    // Generate unique event-scoped Inquiry ID with Tier Prefix (e.g. EK09-WH-001, EK10-PL-001, or EKDL-WH-001 for Oct 25 Mega)
    const eventPrefix = resolveEventInquiryPrefix(event);
    const resolveTierPrefix = () => {
      const zoneId = (targetZoneId || '').toLowerCase();
      const linkType = (link.linkType || '').toUpperCase();
      if (zoneId.includes('vvip') || linkType.includes('VVIP')) return 'VVIP';
      if (isOct25FreeSeat) {
        if (zoneId.includes('forever-love') || targetPrice >= 4999) return 'FL';
        if (zoneId.includes('beloved') || targetPrice >= 3499) return 'BL';
        if (zoneId.includes('pure-love') || targetPrice === 2999) return 'PL';
        if (zoneId.includes('warm-hug') || targetPrice === 1499) return 'WH';
        if (zoneId.includes('heartbeat') || targetPrice === 999) return 'HB';
      }
      if (['zone-complimentary-pass', 'zone-custom-guest'].includes(zoneId)) {
        return 'GN';
      }
      return resolveTierCode({ id: targetZoneId, name: targetZoneName });
    };

    const tierCode = resolveTierPrefix();
    let inquiryId = '';

    if (event.isMegaEvent || event.hasZones || (targetZoneId && !['zone-complimentary-pass', 'zone-custom-guest'].includes(String(targetZoneId).toLowerCase()))) {
      const counterKey = `inquiryNumber_${event.id}_${tierCode}`;
      const padLength = tierCode === 'VVIP' ? 2 : ((tierCode === 'HB' || (isOct25FreeSeat && link.targetPrice === 999)) ? 4 : 3);
      for (let attempt = 0; attempt < 50; attempt++) {
        const counterVal = await getNextSequence(counterKey);
        const candidateId = `${eventPrefix}-${tierCode}-${String(counterVal).padStart(padLength, '0')}`;
        const exists = await RegModel.findOne({ inquiryId: candidateId }).select('_id').lean();
        if (!exists) {
          inquiryId = candidateId;
          break;
        }
      }
    } else {
      const counterKey = `inquiryNumber_${event.id}`;
      for (let attempt = 0; attempt < 50; attempt++) {
        const counterVal = await getNextSequence(counterKey);
        const candidateId = `${eventPrefix}-IP-${String(counterVal).padStart(2, '0')}`;
        const exists = await RegModel.findOne({ inquiryId: candidateId }).select('_id').lean();
        if (!exists) {
          inquiryId = candidateId;
          break;
        }
      }
    }

    if (!inquiryId) {
      const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
      inquiryId = `${eventPrefix}-${tierCode}-${rand}`;
    }

    // Upload Couple Photo if provided
    let couplePhotoUrl = '/sample_couple.png';
    let r2MediaData = null;
    const couplePhotoFile = (req.files && (req.files['couplePhoto']?.[0] || req.files['photo']?.[0])) || req.file || null;

    if (couplePhotoFile && couplePhotoFile.buffer) {
      try {
        const opaqueMediaId = crypto.randomBytes(16).toString('hex');
        const eventKey = event.sequenceNumber ? `EK${String(event.sequenceNumber).padStart(2, '0')}` : (inquiryId.split('-')[0] || 'EK06');
        const baseKey = `prod/events/${eventKey}/registrations/${inquiryId}/couple/${opaqueMediaId}`;
        const thumbKey = `${baseKey}/thumb.webp`;
        const normalKey = `${baseKey}/normal.webp`;
        const largeKey = `${baseKey}/large.webp`;

        const [thumbBuf, normBuf, largeBuf] = await Promise.all([
          sharp(couplePhotoFile.buffer).rotate().resize(240, null, { withoutEnlargement: true }).webp({ quality: 80, effort: 4 }).toBuffer(),
          sharp(couplePhotoFile.buffer).rotate().resize(720, null, { withoutEnlargement: true }).webp({ quality: 82, effort: 4 }).toBuffer(),
          sharp(couplePhotoFile.buffer).rotate().resize(1200, null, { withoutEnlargement: true }).webp({ quality: 85, effort: 4 }).toBuffer()
        ]);

        await Promise.all([
          r2Provider.putObject({ bucket: r2Provider.privateBucket, key: thumbKey, body: thumbBuf, contentType: 'image/webp', cacheControl: 'private, max-age=3600, no-transform' }),
          r2Provider.putObject({ bucket: r2Provider.privateBucket, key: normalKey, body: normBuf, contentType: 'image/webp', cacheControl: 'private, max-age=3600, no-transform' }),
          r2Provider.putObject({ bucket: r2Provider.privateBucket, key: largeKey, body: largeBuf, contentType: 'image/webp', cacheControl: 'private, max-age=3600, no-transform' })
        ]);

        const publicPhotoUrl = r2Provider.getPublicUrl(normalKey);
        r2MediaData = {
          status: 'R2_PRIMARY',
          bucket: r2Provider.privateBucket,
          isPrivate: true,
          key: normalKey,
          thumbKey,
          normalKey,
          largeKey,
          thumbUrl: publicPhotoUrl,
          normalUrl: publicPhotoUrl,
          largeUrl: publicPhotoUrl,
          verifiedAt: new Date()
        };
        couplePhotoUrl = `/api/media/${inquiryId}/couple-photo?preset=normal`;
      } catch (uploadErr) {
        console.error(`[submitFreeSeatRegistration] R2 upload error for ${inquiryId}, attempting storage fallback:`, uploadErr.message);
        try {
          const base64Data = `data:${couplePhotoFile.mimetype || 'image/jpeg'};base64,${couplePhotoFile.buffer.toString('base64')}`;
          const fallbackUrl = await storageService.upload({
            data: base64Data,
            folder: 'couplePhotos',
            filename: `${inquiryId}_couple`
          });
          if (fallbackUrl) couplePhotoUrl = fallbackUrl;
        } catch (storageErr) {
          console.error(`[submitFreeSeatRegistration] Fallback storage upload failed for ${inquiryId}:`, storageErr.message);
        }
      }
    }

    const cleanSurname = (surname || '').trim();
    const cleanHusband = husbandName.trim();
    const cleanWife = wifeName.trim();

    // Create Registration Document with status: 'approved' and zero-payment captured
    const reg = new RegModel({
      inquiryId,
      customerToken: crypto.randomBytes(16).toString('hex'),
      husbandName: cleanHusband,
      wifeName: cleanWife,
      surname: cleanSurname,
      phoneNumber: cleanPhone,
      husband: {
        name: cleanHusband,
        phone: cleanPhone,
        mobile: cleanPhone,
        email: req.body.husbandEmail || null
      },
      wife: {
        name: cleanWife,
        phone: req.body.wifeMobile || null,
        mobile: req.body.wifeMobile || null,
        email: req.body.wifeEmail || null
      },
      anniversaryDate: req.body.anniversaryDate || null,
      primaryContact: req.body.primaryContact || 'husband',
      whatsappOptIn: req.body.whatsappOptIn !== false && req.body.whatsappOptIn !== 'false',
      whatsappOptInAt: new Date(),
      whatsappConsentSource: 'free_seat_form',
      isVip: targetPrice >= 2999 || targetZoneId.includes('vvip') || targetZoneId.includes('pure-love'),
      freeSeatLinkId: link._id,
      freeSeatLinkCode: link.code,
      freeSeatLinkName: link.name,
      freeSeatType: link.category,
      vipLinkCode: link.code,
      vipLinkName: link.name,
      vipCategory: link.category === 'INFLUENCER' ? 'INFLUENCER' : (targetPrice >= 2999 ? 'VIP_GUEST' : 'GUEST'),
      zoneId: targetZoneId,
      zoneName: targetZoneName,
      zonePrice: targetPrice,
      gate: targetGate,
      programId: event.id,
      programName: event.name,
      programDate: event.date,
      programTime: event.time || '1:30 PM',
      couplePhoto: couplePhotoUrl,
      mediaProvider: r2MediaData ? 'R2' : 'CLOUDINARY',
      ...(r2MediaData ? { r2Media: r2MediaData } : {}),
      status: 'approved',
      ticketingPlatform: link.code === 'tickevent' ? 'tickevent' : (link.code === 'fastticket' ? 'fastticket' : (link.code === 'fastigo' ? 'fastigo' : (link.code === 'hisurat' ? 'hisurat' : null))),
      payment: {
        provider: link.code === 'tickevent' ? 'tickevent' : (link.code === 'fastticket' ? 'fastticket' : (link.code === 'fastigo' ? 'fastigo' : (link.code === 'hisurat' ? 'hisurat' : 'free_complimentary'))),
        status: 'captured',
        amount: 0,
        currency: 'INR',
        paidAt: new Date()
      }
    });

    await reg.save();

    // Mirror to primary registration collection if separate
    if (RegModel !== Registration) {
      await Registration.findOneAndUpdate(
        { inquiryId: reg.inquiryId },
        { $set: reg.toObject ? reg.toObject() : { ...reg } },
        { upsert: true, new: true }
      ).catch(() => {});
    }

    // Invalidate and prime media cache immediately
    try {
      invalidateRegistrationMediaCache(reg.inquiryId);
      warmRegistrationMediaCache([reg.toObject ? reg.toObject() : reg]);
    } catch (cacheErr) {}

    // Increment usedSeats on link
    link.usedSeats = (link.usedSeats || 0) + 1;
    if (link.maxSeats > 0 && link.usedSeats >= link.maxSeats) {
      link.status = 'HOUSEFULL';
    }
    await link.save().catch(() => {});

    // Atomically update event zone counters
    if (event?._id && targetZoneId && TargetEvent) {
      await TargetEvent.updateOne(
        {
          _id: event._id,
          'zones.id': targetZoneId,
          'zones.bookedInquiryIds': { $ne: inquiryId }
        },
        {
          $inc: { 'zones.$.bookedCouples': 1, bookingsCount: 1 },
          $addToSet: { 'zones.$.bookedInquiryIds': inquiryId }
        }
      ).catch(() => {});
    }

    // Ensure cryptographic QR pass and send WhatsApp confirmation
    try {
      await qrPassService.ensurePass(reg, event);
    } catch (passErr) {
      console.warn('[FreeSeatRegistration] Pass generation warning:', passErr.message);
    }

    (async () => {
      const customerName = `${cleanHusband} & ${cleanWife}`.trim();
      let headerImageUrl = reg.couplePhoto || 'https://www.ekdujekeliye.in/sample_couple.png';

      try {
        const cardRes = await invitationCardService.ensureInvitationCardImage(reg, event);
        if (cardRes && cardRes.cardUrl) {
          headerImageUrl = cardRes.cardUrl;
        }
      } catch (cardErr) {
        console.warn('[FreeSeatRegistration] Invitation card warning:', cardErr.message);
      }

      let waSent = false;
      try {
        await sendUtilityTemplate({
          recipientPhone: cleanPhone,
          templateKey: 'edkl_personal_invitation_24h_v2',
          languageCode: 'en_US',
          variables: {
            customerName,
            eventName: event.name || 'Ek Duje Ke Liye Seminar',
            eventDate: formatToDDMMYYYY(event.date) || 'TBD',
            eventTime: event.time || '8:30 PM',
            venue: event.venue || '',
            registrationId: inquiryId,
            inquiryId,
            headerImageUrl
          },
          idempotencyKey: `FREE_SEAT_INVITATION:${reg._id}:${inquiryId}`,
          registrationId: reg._id,
          eventId: event.id,
          inquiryId,
          trigger: 'free_seat_invitation'
        });
        waSent = true;
      } catch (invErr) {
        console.warn('[FreeSeatRegistration] Invitation template notice, attempting pass fallback:', invErr.message);
      }

      if (!waSent) {
        try {
          await sendUtilityTemplate({
            recipientPhone: cleanPhone,
            templateKey: 'edkl_payment_confirmed_pass_v1',
            languageCode: 'en_US',
            variables: {
              customerName,
              eventName: event.name || 'Ek Duje Ke Liye Seminar',
              eventDate: formatToDDMMYYYY(event.date) || 'TBD',
              eventTime: event.time || '8:30 PM',
              venue: event.venue || '',
              registrationId: inquiryId,
              inquiryId
            },
            idempotencyKey: `FREE_SEAT_CONFIRMED:${reg._id}:${inquiryId}`,
            registrationId: reg._id,
            eventId: event.id,
            inquiryId,
            trigger: 'free_seat_invitation_fallback'
          });
        } catch (passSendErr) {
          console.warn('[FreeSeatRegistration] WhatsApp pass fallback notice:', passSendErr.message);
        }
      }

      try {
        await communicationSchedulerService.scheduleRegistrationLifecycle(reg, event);
      } catch (lcErr) {
        console.warn('[FreeSeatRegistration] Lifecycle schedule notice:', lcErr.message);
      }
    })().catch((err) => console.warn('[FreeSeatRegistration] WhatsApp async dispatch notice:', err.message));

    return res.json({
      success: true,
      inquiryId,
      status: 'approved',
      husbandName: reg.husbandName,
      wifeName: reg.wifeName,
      programName: reg.programName,
      programDate: reg.programDate,
      programTime: reg.programTime,
      zoneName: reg.zoneName,
      gate: reg.gate,
      venue: event.venue || '',
      message: 'તમારું ફ્રી પાસ રજીસ્ટ્રેશન સફળતાપૂર્વક કન્ફર્મ થઈ ગયું છે! (Complimentary pass confirmed successfully!)'
    });
  } catch (err) {
    console.error('[submitFreeSeatRegistration] Error:', err);
    return res.status(500).json({ error: err.message || 'Server error processing free seat registration.' });
  }
};
