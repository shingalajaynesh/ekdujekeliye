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
import { resolveModelsForEvent, getOct25Database } from '../../db/megaEventDb.js';
import { eventService } from '../events/event.service.js';
import { env } from '../../config/env.js';
import { formatToDDMMYYYY } from '../../utils/dateFormat.js';
import { warmRegistrationMediaCache, invalidateRegistrationMediaCache } from '../media/media.controller.js';

/**
 * Super Admin: Get all Free Seat links with real-time registration counts and metrics
 * GET /api/admin/free-seats?programId=...
 */
export const getAdminFreeSeatLinks = async (req, res) => {
  try {
    const { programId } = req.query;
    const query = programId && programId !== 'all' ? { programId } : {};

    const userRole = req.user?.role;
    if (userRole === 'EVENT_ADMIN') {
      const hiddenEvents = await Event.find({ visibleToAdmin: false }).select('id slug date').lean();
      if (hiddenEvents && hiddenEvents.length > 0) {
        const hiddenIds = hiddenEvents.flatMap(e => [e.id, e.slug, e.date].filter(Boolean));
        if (programId && programId !== 'all') {
          const isHidden = hiddenEvents.some(e => e.id === programId || e.slug === programId || e.date === programId);
          if (isHidden) {
            return res.json({ success: true, links: [], stats: { totalLinks: 0, vvipGuestLinks: 0, influencer2999Links: 0, guest2999Links: 0, guestCustomLinks: 0, totalClaimedSeats: 0 } });
          }
        } else {
          query.programId = { $nin: hiddenIds };
        }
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

    const targetProgramId = programId && programId !== 'all' ? programId : 'prog-25oct-mega-seminar-2026';
    const { Registration: TargetReg } = resolveModelsForEvent(targetProgramId);

    // Enrich each link with real-time registered couples count
    const enrichedLinks = await Promise.all(links.map(async (link) => {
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
 * Super Admin: Create a new Free Seat link
 * POST /api/admin/free-seats
 */
export const createFreeSeatLink = async (req, res) => {
  try {
    if (req.user?.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, error: 'Forbidden: Only Super Administrator can create free seat links. Vidura operations have read-only access.' });
    }

    const {
      name,
      code,
      programId,
      linkType = 'GUEST_2999',
      targetZoneId,
      maxSeats = 0,
      notes = ''
    } = req.body;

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

    const category = linkType === 'VVIP_GUEST' ? 'VVIP' : (linkType === 'INFLUENCER' ? 'INFLUENCER' : 'GUEST');

    // Resolve Zone & Tier Pricing
    let selectedZone = null;
    const isOct25Mega = Boolean(event.isMegaEvent || event.id === 'prog-25oct-mega-seminar-2026');
    const eventZones = event.zones || event.seatingZones || [];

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
      if (!selectedZone) {
        selectedZone = {
          id: 'zone-pure-love',
          name: 'Pure Love',
          price: isOct25Mega ? 2999 : 3000,
          gate: isOct25Mega ? 'Gate C1 - C2' : ''
        };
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
          price: Number(event.price || 1500),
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
      targetZoneId: selectedZone.id || 'zone-pure-love',
      targetZoneName: selectedZone.name || 'Pure Love',
      targetPrice: selectedZone.price ?? 0,
      gate: selectedZone.gate ? String(selectedZone.gate).trim() : null,
      maxSeats: Math.max(0, parseInt(maxSeats, 10) || 0),
      usedSeats: 0,
      status: 'ACTIVE',
      notes: (notes || '').trim(),
      createdBy: req.user?.username || req.user?.email || 'superadmin'
    });

    await newLink.save();

    // Mirror to oct25 database if configured
    try {
      if (env.OCT25_DB_NAME) {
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
 * Super Admin: Batch generate up to 50 Special VVIP Guest invitation links
 * POST /api/admin/free-seats/batch-vvip
 */
export const createBatchVvipLinks = async (req, res) => {
  try {
    if (req.user?.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, error: 'Forbidden: Only Super Administrator can generate VVIP links.' });
    }

    const { programId = 'prog-25oct-mega-seminar-2026', count = 50 } = req.body;
    const { Event: TargetEvent } = resolveModelsForEvent(programId);
    let event = null;
    if (TargetEvent) {
      event = await TargetEvent.findOne({
        $or: [{ id: programId }, { slug: programId }]
      }).lean();
    }
    if (!event) {
      event = await eventService.getEventBySlug(programId) || await Event.findOne({
        $or: [{ id: programId }, { slug: programId }]
      }).lean();
    }

    if (!event) {
      return res.status(404).json({ success: false, error: 'Selected event not found.' });
    }

    // Clean up any old batch entries
    await FreeSeatLink.deleteMany({ code: /^vvip-\d+/i });
    try {
      const octDb = getOct25Database();
      await octDb.FreeSeatLink.deleteMany({ code: /^vvip-\d+/i });
    } catch (e) {}

    let vvipLink = await FreeSeatLink.findOne({ code: 'vvip' });
    if (!vvipLink) {
      vvipLink = new FreeSeatLink({
        name: 'Special VVIP Guest Pass (૫૦ સીટ્સ)',
        code: 'vvip',
        linkType: 'VVIP_GUEST',
        category: 'VVIP',
        programId: event.id,
        programName: event.name || 'Ek Duje Ke Liye World Record Couple Seminar',
        programDate: event.date || '2026-10-25',
        targetZoneId: 'zone-vvip-guest',
        targetZoneName: 'Special VVIP Guest (Gate B)',
        targetPrice: 0,
        gate: 'Gate B',
        maxSeats: Number(count) || 50,
        usedSeats: 0,
        status: 'ACTIVE',
        notes: 'Special VVIP Guest Complimentary Pass (50 Seats Single Link)',
        createdBy: 'superadmin'
      });
      await vvipLink.save();
    } else {
      vvipLink.maxSeats = Number(count) || 50;
      vvipLink.targetZoneId = 'zone-vvip-guest';
      vvipLink.targetZoneName = 'Special VVIP Guest (Gate B)';
      vvipLink.gate = 'Gate B';
      vvipLink.status = 'ACTIVE';
      await vvipLink.save();
    }

    try {
      const octDb = getOct25Database();
      await octDb.FreeSeatLink.findOneAndUpdate(
        { code: 'vvip' },
        { $set: vvipLink.toObject() },
        { upsert: true }
      );
    } catch (e) {}

    return res.json({
      success: true,
      message: 'Successfully ensured single /vvip link with 50 seats.',
      link: vvipLink
    });
  } catch (err) {
    console.error('[createBatchVvipLinks] Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to ensure VVIP link.', details: err.message });
  }
};

/**
 * Super Admin: Update Free Seat link
 * PUT /api/admin/free-seats/:id
 */
export const updateFreeSeatLink = async (req, res) => {
  try {
    if (req.user?.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, error: 'Forbidden: Only Super Administrator can update free seat links. Vidura operations have read-only access.' });
    }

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

      const isOct25Mega = Boolean(event?.isMegaEvent || event?.id === 'prog-25oct-mega-seminar-2026');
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
 * Super Admin: Delete Free Seat link
 * DELETE /api/admin/free-seats/:id
 */
export const deleteFreeSeatLink = async (req, res) => {
  try {
    if (req.user?.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, error: 'Forbidden: Only Super Administrator can delete free seat links.' });
    }

    const { id } = req.params;
    const link = await FreeSeatLink.findByIdAndDelete(id);

    if (!link) {
      return res.status(404).json({ success: false, error: 'Free seat link not found.' });
    }

    try {
      if (env.OCT25_DB_NAME) {
        const octDb = getOct25Database();
        await octDb.FreeSeatLink.deleteOne({ code: link.code });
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
 * Super Admin: Get all couples registered via this Free Seat link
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

    if (req.user?.role === 'EVENT_ADMIN') {
      const hiddenEvents = await Event.find({ visibleToAdmin: false }).select('id slug date').lean();
      if (hiddenEvents && hiddenEvents.length > 0) {
        const isHidden = hiddenEvents.some(e => e.id === link.programId || e.slug === link.programId || e.date === link.programId);
        if (isHidden) {
          return res.status(403).json({ success: false, error: 'Access denied: You are not authorized to view registrations for this event.' });
        }
      }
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
      programName: event?.name || link.programName || 'Ek Duje Ke Liye - World Record Couple Seminar',
      programDate: event?.date || link.programDate || '2026-10-25',
      programTime: event?.time || link.programTime || '1:30 PM',
      venue: event?.venue || link.venue || 'Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat',
      city: event?.city || link.city || 'Surat',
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

    // Global VVIP capacity check (maximum 50 couples)
    if (link.linkType === 'VVIP_GUEST' || link.targetZoneId === 'zone-vvip-guest') {
      const vvipLiveCount = await RegModel.countDocuments({
        $or: [
          { zoneId: 'zone-vvip-guest' },
          { inquiryId: /^EKDL-VVIP-/i }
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

    // Generate unique Inquiry ID with Tier Prefix (e.g. EKDL-VVIP-xx, EKDL-FL-xxx, EKDL-BL-xxx, EKDL-PL-xxx, EKDL-WH-xxx, EKDL-HB-xxxx)
    const resolveTierPrefix = () => {
      const zoneId = (targetZoneId || '').toLowerCase();
      const linkType = (link.linkType || '').toUpperCase();
      if (zoneId.includes('vvip') || linkType.includes('VVIP')) return 'VVIP';
      if (zoneId.includes('forever-love') || targetPrice >= 4999) return 'FL';
      if (zoneId.includes('beloved') || targetPrice >= 3499) return 'BL';
      if (zoneId.includes('pure-love') || targetPrice === 2999) return 'PL';
      if (zoneId.includes('warm-hug') || targetPrice === 1499) return 'WH';
      if (zoneId.includes('heartbeat') || targetPrice === 999) return 'HB';
      return 'GN';
    };

    const tierCode = resolveTierPrefix();
    let inquiryId = '';

    if (event.isMegaEvent || event.hasZones) {
      const counterKey = `inquiryNumber_${event.id}_${tierCode}`;
      const padLength = tierCode === 'VVIP' ? 2 : ((tierCode === 'HB' || link.targetPrice === 999) ? 4 : 3);
      for (let attempt = 0; attempt < 50; attempt++) {
        const counterVal = await getNextSequence(counterKey);
        const candidateId = `EKDL-${tierCode}-${String(counterVal).padStart(padLength, '0')}`;
        const exists = await RegModel.findOne({ inquiryId: candidateId }).select('_id').lean();
        if (!exists) {
          inquiryId = candidateId;
          break;
        }
      }
    } else {
      const seqPad = String(event.sequenceNumber || 1).padStart(2, '0');
      const counterKey = `inquiryNumber_${event.id}`;
      for (let attempt = 0; attempt < 50; attempt++) {
        const counterVal = await getNextSequence(counterKey);
        const candidateId = `EK${seqPad}-IP-${String(counterVal).padStart(2, '0')}`;
        const exists = await RegModel.findOne({ inquiryId: candidateId }).select('_id').lean();
        if (!exists) {
          inquiryId = candidateId;
          break;
        }
      }
    }

    if (!inquiryId) {
      const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
      inquiryId = `EKDL-${tierCode}-${rand}`;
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
            eventDate: formatToDDMMYYYY(event.date) || '25-10-2026',
            eventTime: event.time || '8:30 PM',
            venue: event.venue || 'Sardar Smruti Bhavan, Surat',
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
              eventName: event.name || 'Ek Duje Ke Liye - World Record Couple Seminar',
              eventDate: formatToDDMMYYYY(event.date) || '25-10-2026',
              eventTime: event.time || '1:30 PM',
              venue: event.venue || 'Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat',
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
