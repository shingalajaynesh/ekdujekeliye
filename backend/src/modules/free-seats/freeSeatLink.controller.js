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

/**
 * Super Admin: Get all Free Seat links with real-time registration counts and metrics
 * GET /api/admin/free-seats?programId=...
 */
export const getAdminFreeSeatLinks = async (req, res) => {
  try {
    const { programId } = req.query;
    const query = programId && programId !== 'all' ? { programId } : {};

    let links = await FreeSeatLink.find(query).sort({ createdAt: -1 }).lean();

    // Secondary DB fallback for mega event if needed
    if (links.length === 0 && programId && (programId.includes('25oct') || programId.includes('mega'))) {
      try {
        const octDb = getOct25Database();
        const octLinks = await octDb.FreeSeatLink.find(query).sort({ createdAt: -1 }).lean();
        if (octLinks.length > 0) links = octLinks;
      } catch (e) {}
    }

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
    const influencer2999Links = enrichedLinks.filter(l => l.linkType === 'INFLUENCER').length;
    const guest2999Links = enrichedLinks.filter(l => l.linkType === 'GUEST_2999').length;
    const guestCustomLinks = enrichedLinks.filter(l => l.linkType === 'GUEST_CUSTOM_TIER').length;
    const totalClaimedSeats = enrichedLinks.reduce((sum, l) => sum + (l.usedSeats || 0), 0);

    return res.json({
      success: true,
      links: enrichedLinks,
      stats: {
        totalLinks,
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

    const category = linkType === 'INFLUENCER' ? 'INFLUENCER' : 'GUEST';

    // Resolve Zone & Tier Pricing
    let selectedZone = null;
    const eventZones = event.zones || event.seatingZones || [];

    if (linkType === 'INFLUENCER' || linkType === 'GUEST_2999') {
      // Must fall under 2999 Tier (Pure Love)
      selectedZone = eventZones.find(z => z.price === 2999 || (z.id && z.id.includes('pure-love')));
      if (!selectedZone) {
        selectedZone = {
          id: 'zone-pure-love',
          name: 'Pure Love (પ્યોર લવ પાસ)',
          price: 2999,
          gate: 'Gate B'
        };
      }
    } else {
      // GUEST_CUSTOM_TIER: Can choose any tier (e.g. 999, 1499, 2999, 3499, 4999)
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
          price: 2999,
          gate: 'Main Gate'
        };
      }
    }

    // Generate clean slug code
    let cleanCode = (code || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    if (!cleanCode) {
      const prefix = linkType === 'INFLUENCER' ? 'inf' : 'guest';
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
      targetPrice: selectedZone.price || 2999,
      gate: selectedZone.gate || 'Gate B',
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
 * Super Admin: Update Free Seat link
 * PUT /api/admin/free-seats/:id
 */
export const updateFreeSeatLink = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, status, maxSeats, notes } = req.body;

    let link = await FreeSeatLink.findById(id);
    if (!link) {
      return res.status(404).json({ success: false, error: 'Free seat link not found.' });
    }

    if (name) link.name = name.trim();
    if (status) link.status = status;
    if (maxSeats !== undefined) link.maxSeats = Math.max(0, parseInt(maxSeats, 10) || 0);
    if (notes !== undefined) link.notes = notes.trim();

    await link.save();

    // Mirror update
    try {
      if (env.OCT25_DB_NAME) {
        const octDb = getOct25Database();
        await octDb.FreeSeatLink.findOneAndUpdate(
          { code: link.code },
          { $set: link.toObject() },
          { upsert: true }
        );
      }
    } catch (e) {}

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

    const { Registration: TargetReg } = resolveModelsForEvent(link.programId);
    const registrations = await TargetReg.find({
      isDeleted: { $ne: true },
      $or: [
        { freeSeatLinkCode: link.code },
        { freeSeatLinkId: link._id },
        { vipLinkCode: link.code }
      ]
    })
      .sort({ createdAt: -1 })
      .select('inquiryId husbandName wifeName surname phoneNumber zoneName zonePrice gate status payment couplePhoto createdAt')
      .lean();

    return res.json({
      success: true,
      link,
      registrations: registrations.map(reg => ({
        inquiryId: reg.inquiryId,
        coupleName: `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim(),
        phone: reg.phoneNumber,
        zoneName: reg.zoneName || link.targetZoneName,
        gate: reg.gate || link.gate || 'Main Gate',
        amount: 0,
        status: reg.status,
        couplePhoto: reg.couplePhoto || '/sample_couple.png',
        paymentStatus: reg.payment?.status || 'captured',
        registeredAt: reg.createdAt
      }))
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

    const { Registration: TargetReg } = resolveModelsForEvent(link.programId);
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

    // Resolve event details
    let event = await eventService.getEventBySlug(link.programId) || await Event.findOne({
      $or: [{ id: link.programId }, { slug: link.programId }]
    }).lean();

    const isLinkCapacityExceeded = link.maxSeats > 0 && liveCount >= link.maxSeats;
    let effectiveStatus = link.status;
    if (effectiveStatus === 'ACTIVE' && isLinkCapacityExceeded) {
      effectiveStatus = 'HOUSEFULL';
    }

    const isOpen = effectiveStatus === 'ACTIVE' && !isLinkCapacityExceeded;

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
      programTime: event?.time || '8:30 PM',
      venue: event?.venue || '',
      city: event?.city || '',
      targetZoneId: link.targetZoneId,
      targetZoneName: link.targetZoneName,
      targetPrice: link.targetPrice,
      gate: link.gate || 'Main Gate',
      maxSeats: link.maxSeats,
      usedSeats: liveCount,
      remainingSeats: link.maxSeats > 0 ? Math.max(0, link.maxSeats - liveCount) : null,
      message: isOpen
        ? (link.category === 'INFLUENCER' ? 'ઇન્ફ્લુએન્સર ફ્રી પાસ રજીસ્ટ્રેશન ખુલ્લું છે.' : 'ગેસ્ટ કોમ્પ્લિમેન્ટરી પાસ રજીસ્ટ્રેશન ખુલ્લું છે.')
        : 'આ લિંક પર ઉપલબ્ધ તમામ બેઠકો પૂર્ણ થઈ ગયેલ છે (Housefull).'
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

    // Resolve event
    let event = await eventService.getEventBySlug(link.programId) || await Event.findOne({
      $or: [{ id: link.programId }, { slug: link.programId }]
    }).lean();

    if (!event) {
      return res.status(400).json({ error: 'Event slot for this link was not found.' });
    }

    const { Registration: RegModel } = resolveModelsForEvent(event);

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

    // Generate unique Inquiry ID with Tier Prefix (e.g. EKDL-PL-xxx, EKDL-WH-xxx)
    const resolveTierPrefix = () => {
      const zoneId = (link.targetZoneId || '').toLowerCase();
      if (zoneId.includes('forever-love')) return 'FL';
      if (zoneId.includes('beloved')) return 'BL';
      if (zoneId.includes('pure-love') || link.targetPrice === 2999) return 'PL';
      if (zoneId.includes('warm-hug') || link.targetPrice === 1499) return 'WH';
      if (zoneId.includes('heartbeat') || link.targetPrice === 999) return 'HB';
      return 'GN';
    };

    const tierCode = resolveTierPrefix();
    let inquiryId = '';

    if (event.isMegaEvent || event.hasZones) {
      const counterKey = `inquiryNumber_${event.id}_${tierCode}`;
      for (let attempt = 0; attempt < 50; attempt++) {
        const counterVal = await getNextSequence(counterKey);
        const candidateId = `EKDL-${tierCode}-${String(counterVal).padStart(3, '0')}`;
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
    const couplePhotoFile = req.files && req.files['couplePhoto'] ? req.files['couplePhoto'][0] : null;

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
        console.error(`[submitFreeSeatRegistration] R2 upload error for ${inquiryId}:`, uploadErr.message);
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
      isVip: true,
      freeSeatLinkId: link._id,
      freeSeatLinkCode: link.code,
      freeSeatLinkName: link.name,
      freeSeatType: link.category,
      vipLinkCode: link.code,
      vipLinkName: link.name,
      vipCategory: link.category === 'INFLUENCER' ? 'INFLUENCER' : 'VIP_GUEST',
      zoneId: link.targetZoneId,
      zoneName: link.targetZoneName,
      zonePrice: link.targetPrice || 2999,
      gate: link.gate || 'Main Gate',
      programId: event.id,
      programName: event.name,
      programDate: event.date,
      programTime: event.time || '8:30 PM',
      couplePhoto: couplePhotoUrl,
      mediaProvider: r2MediaData ? 'R2' : 'CLOUDINARY',
      ...(r2MediaData ? { r2Media: r2MediaData } : {}),
      status: 'approved',
      payment: {
        provider: 'free',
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

    // Increment usedSeats on link
    link.usedSeats = (link.usedSeats || 0) + 1;
    if (link.maxSeats > 0 && link.usedSeats >= link.maxSeats) {
      link.status = 'HOUSEFULL';
    }
    await link.save().catch(() => {});

    // Ensure cryptographic QR pass and send WhatsApp confirmation
    qrPassService.ensurePass(reg, event)
      .then(async () => {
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

        await sendUtilityTemplate({
          recipientPhone: cleanPhone,
          templateKey: 'edkl_personal_invitation_24h_v2',
          languageCode: 'en_US',
          variables: {
            customerName,
            eventName: event.name || 'Ek Duje Ke Liye Seminar',
            eventDate: event.date || 'TBD',
            eventTime: event.time || '8:30 PM',
            venue: event.venue || 'Surat',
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

        await communicationSchedulerService.scheduleRegistrationLifecycle(reg, event);
      })
      .catch((err) => console.warn('[FreeSeatRegistration] Pass or WhatsApp error:', err.message));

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
