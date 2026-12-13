import { VipLink } from '../../models/VipLink.js';
import { Event } from '../../models/Event.js';
import { Registration } from '../../models/Registration.js';
import { getOct25Database, resolveModelsForEvent } from '../../db/megaEventDb.js';
import { isEventAllowedForUser } from '../../middleware/auth.js';
import {
  computeEventZonesAvailability,
  findEventZone,
  getEventCandidateZones,
  getEventLiveBookedCount,
  isEventClosedForRegistration
} from '../events/eventZone.helper.js';

/**
 * Public endpoint to check VIP link status, housefull state, and remaining seats
 * GET /api/vip-links/check?code=...
 */
export const checkVipLink = async (req, res) => {
  try {
    const rawCode = (req.query.code || '').trim().toLowerCase();

    // If no code supplied, return invitation-required guidance
    if (!rawCode) {
      return res.status(400).json({
        found: false,
        isOpen: false,
        status: 'CLOSED',
        error: 'કૃપા કરીને આયોજકો દ્વારા આપેલ માન્ય VIP આમંત્રણ લિંકનો ઉપયોગ કરો (VIP Invitation Link is required).'
      });
    }

    const link = await VipLink.findOne({ code: rawCode }).lean();

    // If specific code not found, return 404
    if (!link) {
      return res.status(404).json({
        found: false,
        isOpen: false,
        status: 'CLOSED',
        error: 'આ VIP આમંત્રણ લિંક અમાન્ય છે અથવા સમાપ્ત થઈ ગઈ છે (Invalid or expired VIP invitation link).'
      });
    }

    // Resolve event details for venue, time, and zones
    const { Event: TargetEvent, Registration: TargetReg } = resolveModelsForEvent(link.programId);
    let event = await TargetEvent.findOne({
      $or: [{ id: link.programId }, { slug: link.programId }]
    }).lean();

    if (!event) {
      event = await Event.findOne({
        $or: [{ id: link.programId }, { slug: link.programId }]
      }).lean();
    }

    // Live verification of capacity from actual database records (both isolated & primary fallback)
    let liveCount = await TargetReg.countDocuments({
      vipLinkCode: link.code,
      programId: link.programId,
      isDeleted: { $ne: true }
    });
    if (TargetReg !== Registration) {
      const primCount = await Registration.countDocuments({
        vipLinkCode: link.code,
        programId: link.programId,
        isDeleted: { $ne: true }
      });
      liveCount = Math.max(liveCount, primCount);
    }

    // Resolve dynamic event zones and live availability
    const isAnyTierAllowed = Boolean(link.allowAnyTier);
    const allowedTiers = Array.isArray(link.allowedTiers) ? link.allowedTiers : [];
    const availableZones = await computeEventZonesAvailability(
      event,
      TargetReg,
      isAnyTierAllowed ? allowedTiers : [],
      link.programId
    );
    const assignedZone = !isAnyTierAllowed && link.targetZoneId
      ? (availableZones.find((z) => z.id === link.targetZoneId) || findEventZone(event, link.targetZoneId))
      : null;

    const isEventClosed = isEventClosedForRegistration(event);
    const liveEventBooked = event ? await getEventLiveBookedCount(TargetReg, event, link.programId) : 0;
    const eventCap = Number(event?.capacity || 0) || (Array.isArray(event?.zones) ? event.zones.reduce((s, z) => s + Number(z.capacity || 0), 0) : 0);
    const isEventCapacityReached = Boolean(event?.status === 'housefull' || event?.isHousefull === true || (eventCap > 0 && liveEventBooked >= eventCap));
    const isTargetZoneSoldOut = Boolean(!isAnyTierAllowed && assignedZone?.isSoldOut);
    const areAllAnyTiersSoldOut = Boolean(
      isAnyTierAllowed &&
      availableZones.length > 0 &&
      availableZones.every((z) => z.isSoldOut)
    );
    const isZoneCapacityExceeded = isTargetZoneSoldOut || areAllAnyTiersSoldOut;
    const isLinkCapacityExceeded = link.maxSeats > 0 && liveCount >= link.maxSeats;

    let effectiveStatus = link.status;
    if (isEventClosed || effectiveStatus === 'CLOSED') {
      effectiveStatus = 'CLOSED';
    } else if (effectiveStatus === 'ACTIVE' && (isLinkCapacityExceeded || isZoneCapacityExceeded || isEventCapacityReached)) {
      effectiveStatus = 'HOUSEFULL';
    }

    const isOpen = effectiveStatus === 'ACTIVE' && !isLinkCapacityExceeded && !isZoneCapacityExceeded && !isEventCapacityReached;

    res.json({
      found: true,
      isOpen,
      status: effectiveStatus,
      code: link.code,
      name: link.name,
      category: link.category || 'CUSTOM',
      sponsorName: link.sponsorName || '',
      inviterName: link.inviterName || '',
      inviterPhone: link.inviterPhone || '',
      allowAnyTier: isAnyTierAllowed,
      allowedTiers,
      availableZones,
      targetZoneId: isAnyTierAllowed ? null : (link.targetZoneId || assignedZone?.id || null),
      targetZoneName: isAnyTierAllowed
        ? 'Any Event Tier'
        : (link.targetZoneName || assignedZone?.name || ''),
      zonePrice: isAnyTierAllowed ? null : (assignedZone?.price ?? null),
      zoneGate: isAnyTierAllowed ? '' : (assignedZone?.gate || ''),
      zoneBadge: isAnyTierAllowed ? '' : (assignedZone?.badge || ''),
      zoneSubtitle: isAnyTierAllowed ? '' : (assignedZone?.subtitle || ''),
      zoneAmenities: isAnyTierAllowed ? [] : (assignedZone?.amenities || []),
      programId: link.programId,
      programName: event?.name || link.programName || 'Ek Duje Ke Liye',
      programDate: event?.date || link.programDate || '',
      programTime: event?.time || '8:30 PM',
      venue: event?.venue || '',
      city: event?.city || '',
      maxSeats: link.maxSeats,
      usedSeats: liveCount,
      approvedSeats: link.approvedSeats,
      remainingSeats: link.maxSeats > 0 ? Math.max(0, link.maxSeats - liveCount) : null,
      message: isOpen
        ? 'VIP રજીસ્ટ્રેશન ખુલ્લું છે.'
        : effectiveStatus === 'HOUSEFULL'
          ? isZoneCapacityExceeded
            ? `આ ટિકિટ ઝોન (${assignedZone?.name || 'Tier'}) પર ઉપલબ્ધ તમામ બેઠકો પૂર્ણ થઈ ગયેલ છે.`
            : `આ લિંક (${link.name}) પર ઉપલબ્ધ તમામ VIP બેઠકો પૂર્ણ થઈ ગયેલ છે (Housefull).`
          : 'આ VIP એન્ટ્રી લિંક હાલમાં બંધ છે.'
    });
  } catch (err) {
    console.error('[checkVipLink] Error:', err);
    res.status(500).json({ error: 'Failed to verify VIP link status.', details: err.message });
  }
};

/**
 * Admin: Get all VIP links with real-time submission metrics, optionally filtered by programId
 * GET /api/admin/vip-links?programId=...
 */
export const getVipLinks = async (req, res) => {
  try {
    const { programId } = req.query;
    const userRole = req.user?.role || 'ANON';
    const query = programId && programId !== 'all' ? { programId } : {};

    let staffEvents = null;
    if (userRole === 'STAFF') {
      const [primStaffEvents, octStaffEvents] = await Promise.all([
        Event.find({ visibleToStaff: true }).select('id slug date isMegaEvent targetDatabase').lean(),
        getOct25Database().Event.find({ visibleToStaff: true }).select('id slug date isMegaEvent targetDatabase').lean().catch(() => [])
      ]);
      const merged = [...primStaffEvents, ...octStaffEvents];
      const seen = new Set();
      staffEvents = merged.filter(e => {
        const id = e.id || e.slug;
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return isEventAllowedForUser(req.user, e);
      });
      if (!staffEvents || staffEvents.length === 0) {
        return res.json({ success: true, links: [], data: [] });
      }
      const allowedIds = staffEvents.flatMap(e => [e.id, e.slug, e.date].filter(Boolean));
      if (programId && programId !== 'all') {
        const isAllowed = staffEvents.some(e => e.id === programId || e.slug === programId || e.date === programId);
        if (!isAllowed) {
          return res.json({ success: true, links: [], data: [] });
        }
      } else {
        query.programId = { $in: allowedIds };
      }
    }

    if (userRole === 'EVENT_ADMIN') {
      const [hiddenEvents, allVisibleEvents] = await Promise.all([
        Event.find({ visibleToAdmin: false }).select('id slug date').lean(),
        req.user?.eventAccessMode === 'SELECTED'
          ? Event.find({ visibleToAdmin: { $ne: false } }).select('id slug date isMegaEvent targetDatabase').lean()
          : Promise.resolve([])
      ]);
      if (req.user?.eventAccessMode === 'SELECTED') {
        const allowedAdminEvents = allVisibleEvents.filter((e) => isEventAllowedForUser(req.user, e));
        if (allowedAdminEvents.length === 0) {
          return res.json({ success: true, links: [], data: [] });
        }
        const allowedIds = allowedAdminEvents.flatMap((e) => [e.id, e.slug, e.date].filter(Boolean));
        if (programId && programId !== 'all') {
          const isAllowed = allowedAdminEvents.some((e) => e.id === programId || e.slug === programId || e.date === programId);
          if (!isAllowed) {
            return res.json({ success: true, links: [], data: [] });
          }
        } else {
          query.programId = { $in: allowedIds };
        }
      } else if (hiddenEvents && hiddenEvents.length > 0) {
        const hiddenIds = hiddenEvents.flatMap(e => [e.id, e.slug, e.date].filter(Boolean));
        if (programId && programId !== 'all') {
          const isHidden = hiddenEvents.some(e => e.id === programId || e.slug === programId || e.date === programId);
          if (isHidden) {
            return res.json({ success: true, links: [], data: [] });
          }
        } else {
          query.programId = { $nin: hiddenIds };
        }
      }
    }

    const links = await VipLink.find(query).sort({ createdAt: -1 }).lean();

    // Refresh live counts for all links from each link's target event database
    const enriched = await Promise.all(links.map(async (l) => {
      const { Registration: TargetReg } = resolveModelsForEvent(l.programId);
      const baseFilter = {
        vipLinkCode: l.code,
        programId: l.programId,
        isDeleted: { $ne: true }
      };

      let liveCount = await TargetReg.countDocuments(baseFilter);
      let liveApproved = await TargetReg.countDocuments({ ...baseFilter, status: 'approved' });

      if (TargetReg !== Registration) {
        const [primCount, primApproved] = await Promise.all([
          Registration.countDocuments(baseFilter),
          Registration.countDocuments({ ...baseFilter, status: 'approved' })
        ]);
        liveCount = Math.max(liveCount, primCount);
        liveApproved = Math.max(liveApproved, primApproved);
      }

      return {
        ...l,
        usedSeats: liveCount,
        approvedSeats: liveApproved,
        remainingSeats: l.maxSeats > 0 ? Math.max(0, l.maxSeats - liveCount) : null
      };
    }));

    res.json({ success: true, links: enriched, data: enriched });
  } catch (err) {
    console.error('[getVipLinks] Error:', err);
    res.status(500).json({ error: 'Failed to fetch VIP links.', details: err.message });
  }
};

/**
 * Admin: Create a new custom VIP link with seat limits bound to a specific event
 * POST /api/admin/vip-links
 */
export const createVipLink = async (req, res) => {
  try {
    if (req.user?.role === 'STAFF') {
      return res.status(403).json({ error: 'Forbidden: Staff cannot create VIP links.' });
    }
    const {
      name,
      code,
      programId,
      category = 'CUSTOM',
      sponsorName = '',
      inviterName = '',
      inviterPhone = '',
      targetZoneId = null,
      targetZoneName = '',
      allowAnyTier = false,
      allowedTiers = [],
      maxSeats = 0,
      status = 'ACTIVE',
      notes = ''
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Link name is required.' });
    }

    if (!programId) {
      return res.status(400).json({ error: 'Program/Event is required to generate a dynamic VIP link.' });
    }

    // Generate or clean slug code
    let cleanCode = (code || '').trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-');
    if (!cleanCode) {
      cleanCode = `vip-${Math.random().toString(36).substring(2, 8)}`;
    }

    // Check code collision
    const existing = await VipLink.findOne({ code: cleanCode });
    if (existing) {
      return res.status(400).json({ error: `Link code "${cleanCode}" is already in use. Please choose another slug.` });
    }

    // Resolve event details & zones
    const { Event: TargetEvent } = resolveModelsForEvent(programId);
    let event = await TargetEvent.findOne({
      $or: [{ id: programId }, { slug: programId }]
    }).lean();

    if (!event) {
      event = await Event.findOne({
        $or: [{ id: programId }, { slug: programId }]
      }).lean();
    }

    if (!isEventAllowedForUser(req.user, event || programId)) {
      return res.status(403).json({ error: 'Access Denied: You are not assigned to this event.' });
    }

    const isAnyTier = Boolean(allowAnyTier);
    const cleanAllowedTiers = Array.isArray(allowedTiers)
      ? allowedTiers.map((t) => String(t).trim()).filter(Boolean)
      : [];

    let resolvedZoneId = null;
    let resolvedZoneName = '';
    const eventZones = getEventCandidateZones(event);
    if (isAnyTier) {
      resolvedZoneId = null;
      resolvedZoneName = targetZoneName?.trim() || 'Any Event Tier';
    } else if (targetZoneId && eventZones.length > 0) {
      const matchZone = findEventZone(event, targetZoneId);
      if (matchZone) {
        resolvedZoneId = matchZone.id;
        resolvedZoneName = matchZone.name;
      }
    } else if (targetZoneName) {
      resolvedZoneName = targetZoneName.trim();
    }

    const link = new VipLink({
      name: name.trim(),
      code: cleanCode,
      category: ['TITLE_SPONSOR', 'POWERED_BY', 'CO_POWERED_BY', 'SUPPORTED_BY', 'VIP_GUEST', 'CUSTOM'].includes(category)
        ? category
        : 'CUSTOM',
      sponsorName: sponsorName.trim(),
      inviterName: inviterName.trim(),
      inviterPhone: inviterPhone.trim(),
      targetZoneId: resolvedZoneId,
      targetZoneName: resolvedZoneName,
      allowAnyTier: isAnyTier,
      allowedTiers: isAnyTier ? cleanAllowedTiers : [],
      programId: event?.id || programId,
      programName: event?.name || 'Ek Duje Ke Liye',
      programDate: event?.date || '',
      maxSeats: Math.max(0, Number(maxSeats) || 0),
      status: ['ACTIVE', 'HOUSEFULL', 'CLOSED'].includes(status) ? status : 'ACTIVE',
      notes: notes.trim(),
      isDefault: false,
      createdBy: req.user?.username || 'admin'
    });

    await link.save();
    res.status(201).json({
      success: true,
      link,
      data: link,
      message: `VIP link created: /vip-entry?code=${cleanCode}`
    });
  } catch (err) {
    console.error('[createVipLink] Error:', err);
    res.status(500).json({ error: 'Failed to create VIP link.', details: err.message });
  }
};

/**
 * Admin: Update VIP link (status, seats, name, sponsorName, category, notes, zone, inviter)
 * PATCH /api/admin/vip-links/:id
 */
export const updateVipLink = async (req, res) => {
  try {
    if (req.user?.role === 'STAFF') {
      return res.status(403).json({ error: 'Forbidden: Staff cannot modify VIP links.' });
    }
    const { id } = req.params;
    const {
      name,
      maxSeats,
      status,
      notes,
      programId,
      category,
      sponsorName,
      inviterName,
      inviterPhone,
      targetZoneId,
      targetZoneName,
      allowAnyTier,
      allowedTiers
    } = req.body;

    const link = await VipLink.findById(id);
    if (!link) {
      return res.status(404).json({ error: 'VIP link not found.' });
    }
    if (!isEventAllowedForUser(req.user, link.programId) || (programId && !isEventAllowedForUser(req.user, programId))) {
      return res.status(403).json({ error: 'Access Denied: You are not assigned to this event.' });
    }

    if (name !== undefined) link.name = name.trim();
    if (category !== undefined) link.category = category;
    if (sponsorName !== undefined) link.sponsorName = sponsorName.trim();
    if (inviterName !== undefined) link.inviterName = inviterName.trim();
    if (inviterPhone !== undefined) link.inviterPhone = inviterPhone.trim();
    if (maxSeats !== undefined) link.maxSeats = Math.max(0, Number(maxSeats) || 0);
    if (status !== undefined && ['ACTIVE', 'HOUSEFULL', 'CLOSED'].includes(status)) {
      link.status = status;
    }
    if (notes !== undefined) link.notes = notes.trim();

    if (allowAnyTier !== undefined) {
      link.allowAnyTier = Boolean(allowAnyTier);
    }
    if (Array.isArray(allowedTiers)) {
      link.allowedTiers = link.allowAnyTier ? allowedTiers.map((t) => String(t).trim()).filter(Boolean) : [];
    }

    const effectiveProgramId = programId || link.programId;
    if (link.allowAnyTier) {
      link.targetZoneId = null;
      link.targetZoneName = 'Any Event Tier';
    } else if (targetZoneId !== undefined) {
      if (!targetZoneId) {
        link.targetZoneId = null;
        link.targetZoneName = '';
      } else {
        const { Event: TargetEvent } = resolveModelsForEvent(effectiveProgramId);
        let event = await TargetEvent.findOne({
          $or: [{ id: effectiveProgramId }, { slug: effectiveProgramId }]
        }).lean();
        if (!event) {
          event = await Event.findOne({
            $or: [{ id: effectiveProgramId }, { slug: effectiveProgramId }]
          }).lean();
        }
        const zonesList = [
          ...(Array.isArray(event?.zones) ? event.zones : []),
          ...(Array.isArray(event?.seatingZones) ? event.seatingZones : [])
        ];
        const matchZone = zonesList.find(z => z.id === targetZoneId);
        link.targetZoneId = targetZoneId;
        link.targetZoneName = matchZone ? matchZone.name : (targetZoneName || '');
      }
    } else if (targetZoneName !== undefined) {
      link.targetZoneName = targetZoneName.trim();
    }

    if (programId && programId !== link.programId) {
      const event = await Event.findOne({ $or: [{ id: programId }, { slug: programId }] }).lean();
      if (event) {
        link.programId = event.id;
        link.programName = event.name;
        link.programDate = event.date;
      }
    }

    await link.save();
    res.json({
      success: true,
      link,
      data: link,
      message: 'VIP link updated successfully.'
    });
  } catch (err) {
    console.error('[updateVipLink] Error:', err);
    res.status(500).json({ error: 'Failed to update VIP link.', details: err.message });
  }
};

/**
 * Admin: 1-Click Toggle VIP link between ACTIVE and HOUSEFULL
 * POST /api/admin/vip-links/:id/toggle
 */
export const toggleVipLinkStatus = async (req, res) => {
  try {
    if (req.user?.role === 'STAFF') {
      return res.status(403).json({ error: 'Forbidden: Staff cannot modify VIP links.' });
    }
    const { id } = req.params;
    const link = await VipLink.findById(id);
    if (!link) {
      return res.status(404).json({ error: 'VIP link not found.' });
    }
    if (!isEventAllowedForUser(req.user, link.programId)) {
      return res.status(403).json({ error: 'Access Denied: You are not assigned to this event.' });
    }

    link.status = link.status === 'ACTIVE' ? 'HOUSEFULL' : 'ACTIVE';
    await link.save();

    res.json({
      success: true,
      link,
      data: link,
      message: `Link "${link.name}" is now ${link.status}!`
    });
  } catch (err) {
    console.error('[toggleVipLinkStatus] Error:', err);
    res.status(500).json({ error: 'Failed to toggle VIP link status.', details: err.message });
  }
};

/**
 * Admin: Delete VIP link
 * DELETE /api/admin/vip-links/:id
 */
export const deleteVipLink = async (req, res) => {
  try {
    if (req.user?.role === 'STAFF') {
      return res.status(403).json({ error: 'Forbidden: Staff cannot delete VIP links.' });
    }
    const { id } = req.params;
    const link = await VipLink.findById(id);
    if (!link) {
      return res.status(404).json({ error: 'VIP link not found.' });
    }
    if (!isEventAllowedForUser(req.user, link.programId)) {
      return res.status(403).json({ error: 'Access Denied: You are not assigned to this event.' });
    }

    await VipLink.findByIdAndDelete(id);
    res.json({ success: true, message: `VIP link "${link.name}" deleted successfully.` });
  } catch (err) {
    console.error('[deleteVipLink] Error:', err);
    res.status(500).json({ error: 'Failed to delete VIP link.', details: err.message });
  }
};
