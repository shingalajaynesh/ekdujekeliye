import { TrackingLink } from '../../models/TrackingLink.js';
import { Registration } from '../../models/Registration.js';
import { Event } from '../../models/Event.js';
import { Team100Member } from '../../models/Team100Member.js';
import { eventService } from '../events/event.service.js';
import { resolveModelsForEvent, getOct25Database } from '../../db/megaEventDb.js';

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

    let query = {};
    if (programId && programId !== 'all') {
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
    const linkCodes = links.map(l => l.code);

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
          amount: { $ifNull: ['$payment.amount', { $ifNull: ['$zonePrice', 999] }] },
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
        statsMap.set(String(item._id).toUpperCase(), item);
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
      programId: rawProgramId = 'prog-25oct-mega-seminar-2026',
      targetZoneId = 'zone-heartbeat',
      notes = ''
    } = req.body;

    const MEGA_IDS = ['prog-25oct-mega-seminar-2026', 'couple-seminar-25-october-2026', '25-10-2026', '2026-10-25'];
    const programId = (!rawProgramId || rawProgramId === 'all' || MEGA_IDS.includes(rawProgramId) || rawProgramId.includes('25oct') || rawProgramId.includes('25-10'))
      ? 'prog-25oct-mega-seminar-2026'
      : rawProgramId;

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
    const targetZone = programConfig?.seatingZones?.find(z => z.id === targetZoneId) || {
      id: 'zone-heartbeat',
      name: 'Heartbeat (હાર્ટબીટ પાસ)',
      price: 999
    };

    const newLink = await TrackingLink.create({
      name: name.trim(),
      code: cleanCode,
      phone: (phone || '').trim(),
      programId,
      programName: programConfig?.name || 'Ek Duje Ke Liye World Record Couple Seminar',
      targetZoneId: targetZone.id,
      targetZoneName: targetZone.name,
      targetPrice: targetZone.price || 999,
      paymentMode: 'ONLINE_ONLY',
      notes: notes.trim(),
      status: 'ACTIVE',
      createdBy: req.user?.username || req.user?.email || 'superadmin'
    });

    // Also sync to oct25 dedicated database
    try {
      const octDb = getOct25Database();
      const OctTrackingLink = octDb.connection.models.TrackingLink || octDb.connection.model('TrackingLink', TrackingLink.schema, 'tracking_links');
      await OctTrackingLink.findOneAndUpdate(
        { code: cleanCode },
        { $set: newLink.toObject() },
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
    const { name, phone, status, notes, targetZoneId } = req.body;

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

    if (name) link.name = name.trim();
    if (phone !== undefined) link.phone = phone.trim();
    if (status) link.status = status;
    if (notes !== undefined) link.notes = notes.trim();

    if (targetZoneId && targetZoneId !== link.targetZoneId) {
      const programConfig = await getProgramConfig(link.programId);
      const targetZone = programConfig?.seatingZones?.find(z => z.id === targetZoneId);
      if (targetZone) {
        link.targetZoneId = targetZone.id;
        link.targetZoneName = targetZone.name;
        link.targetPrice = targetZone.price || 999;
      }
    }

    await link.save();

    // Mirror to octDb if available
    try {
      const octDb = getOct25Database();
      const OctTrackingLink = octDb.connection.models.TrackingLink || octDb.connection.model('TrackingLink', TrackingLink.schema, 'tracking_links');
      await OctTrackingLink.findOneAndUpdate(
        { code: link.code },
        { $set: link.toObject() },
        { upsert: true }
      );
    } catch (e) {}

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
    let deleted = await TrackingLink.findByIdAndDelete(id);

    try {
      const octDb = getOct25Database();
      const OctTrackingLink = octDb.connection.models.TrackingLink || octDb.connection.model('TrackingLink', TrackingLink.schema, 'tracking_links');
      const octDeleted = await OctTrackingLink.findByIdAndDelete(id);
      if (!deleted && octDeleted) deleted = octDeleted;
    } catch (e) {}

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

    const { Registration: TargetReg } = resolveModelsForEvent(link.programId);
    const codeAliases = [link.code];
    if (link.code === 'YARITU' || link.code === 'GJ05') {
      codeAliases.push('YARITU', 'GJ05', 'GJ-05', 'GJ05YARITU', 'YARRITU');
    }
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
      .select('inquiryId husbandName wifeName surname phoneNumber zoneName zonePrice status payment createdAt')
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
        registeredAt: reg.createdAt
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

    const TRACKING_ALIASES = {
      'GJ05': 'YARITU',
      'GJ-05': 'YARITU',
      'GJ05YARITU': 'YARITU',
      'YARRITU': 'YARITU',
      'JAYDEEPBHAIVEKARIYA': 'JAYDEEP',
      'JAYDEEPBHAI': 'JAYDEEP'
    };
    const code = TRACKING_ALIASES[rawCode] || rawCode;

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

    if (!member && link) {
      try {
        member = await Team100Member.findOne({
          status: 'ACTIVE',
          $or: [
            { referralCode: link.code },
            { name: link.name }
          ]
        }).lean();
      } catch (e) {}
    }

    if (!link && member) {
      link = {
        _id: member._id,
        name: member.name,
        code: member.referralCode,
        targetZoneId: 'zone-heartbeat',
        targetZoneName: 'Heartbeat (હાર્ટબીટ પાસ)',
        targetPrice: 999,
        paymentMode: 'BOTH',
        programId: member.programId || 'prog-25oct-mega-seminar-2026'
      };
    }

    if (!link && !member) {
      return res.json({
        success: false,
        isTrackingLink: false,
        error: 'Tracking link not found or inactive'
      });
    }

    let registeredCount = 0;
    let allocatedSeats = member ? (member.allocatedSeats || member.targetCount || 50) : (link.targetQuota || 0);

    if (member) {
      try {
        const { Registration: TargetReg } = resolveModelsForEvent(member.programId || link?.programId || 'prog-25oct-mega-seminar-2026');
        const codeList = (member.promoCodes || []).map(p => p.code).filter(Boolean);
        const memberOr = [
          { team100MemberId: member._id },
          { team100ReferralCode: member.referralCode },
          { trackingLinkCode: member.referralCode },
          ...(codeList.length > 0 ? [{ 'promoCode.code': { $in: codeList } }] : [])
        ];
        registeredCount = await TargetReg.countDocuments({
          isDeleted: { $ne: true },
          $and: [
            { $or: memberOr },
            { $or: [{ status: 'approved' }, { 'payment.status': 'captured' }] }
          ]
        });
      } catch (e) {}
    }

    const remainingSeats = Math.max(0, allocatedSeats - registeredCount);
    const isHousefull = member ? (allocatedSeats > 0 && registeredCount >= allocatedSeats) : false;
    const paymentMode = member ? 'BOTH' : (link.paymentMode || 'ONLINE_ONLY');

    return res.json({
      success: true,
      isTrackingLink: true,
      hasCashQuota: Boolean(member),
      paymentMode,
      trackingLink: {
        id: link._id,
        name: link.name,
        code: link.code,
        targetZoneId: link.targetZoneId || 'zone-heartbeat',
        targetZoneName: link.targetZoneName || 'Heartbeat (હાર્ટબીટ પાસ)',
        targetPrice: link.targetPrice || 999,
        paymentMode,
        programId: link.programId || 'prog-25oct-mega-seminar-2026',
        hasCashQuota: Boolean(member),
        allocatedSeats,
        remainingSeats
      },
      ambassador: member ? {
        id: member._id,
        name: member.name,
        maskedPhone: member.phone ? `${String(member.phone).slice(0, 5)} ***${String(member.phone).slice(-2)}` : '',
        referralCode: member.referralCode,
        programId: member.programId || 'prog-25oct-mega-seminar-2026',
        allocatedSeats,
        registeredCount,
        remainingSeats,
        isHousefull,
        isOpen: !isHousefull,
        status: isHousefull ? 'HOUSEFULL' : 'ACTIVE',
        promoCodes: member.promoCodes || [],
        activeTiers: (member.promoCodes || []).filter(p => p.isActive).map(p => p.tierId)
      } : null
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

    const TRACKING_ALIASES = {
      'GJ05': 'YARITU',
      'GJ-05': 'YARITU',
      'GJ05YARITU': 'YARITU',
      'YARRITU': 'YARITU',
      'JAYDEEPBHAIVEKARIYA': 'JAYDEEP',
      'JAYDEEPBHAI': 'JAYDEEP'
    };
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

    if (!link && !member) {
      return res.status(404).json({
        success: false,
        error: `Tracking link "${rawCode}" was not found or is currently inactive.`
      });
    }

    if (!link && member) {
      link = {
        _id: member._id,
        name: member.name,
        code: member.referralCode,
        programId: member.programId || 'prog-25oct-mega-seminar-2026',
        programName: 'Ek Duje Ke Liye World Record Couple Seminar',
        targetZoneId: 'zone-heartbeat',
        targetZoneName: 'Heartbeat (હાર્ટબીટ પાસ)',
        targetPrice: 999,
        paymentMode: 'ONLINE_ONLY',
        clickCount: 0,
        quota: member.allocatedSeats || member.targetCount || 50
      };
    }

    // Increment click count asynchronously if it's a real TrackingLink document
    if (link && link._id && typeof link.save === 'function') {
      TrackingLink.updateOne({ _id: link._id }, { $inc: { clickCount: 1 } }).exec();
    }

    // Query confirmed registrations using TargetReg
    const { Registration: TargetReg } = resolveModelsForEvent(link.programId);

    const codeAliases = Array.from(new Set([code, rawCode, link.code]));
    if (code === 'YARITU' || rawCode === 'GJ05' || link.code === 'YARITU' || link.code === 'GJ05') {
      codeAliases.push('YARITU', 'GJ05', 'GJ-05', 'GJ05YARITU', 'YARRITU');
    }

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
      .select('husbandName wifeName surname phoneNumber createdAt zoneName')
      .lean();

    const confirmedCount = confirmedRegs.length;
    const totalRevenue = confirmedCount * (link.targetPrice || 999);
    const quota = link.quota || member?.allocatedSeats || member?.targetCount || null;
    const remainingSeats = quota ? Math.max(0, quota - confirmedCount) : null;

    // Mask phone numbers for public privacy: 9876543210 -> 98765***10
    const maskedCouples = confirmedRegs.slice(0, 50).map(r => {
      const h = r.husbandName ? r.husbandName.trim() : '';
      const w = r.wifeName ? r.wifeName.trim() : '';
      const s = r.surname ? r.surname.trim() : '';
      const couple = `${h} & ${w} ${s ? s[0] + '***' : ''}`.trim() || 'Respected Couple';

      let maskedPhone = '';
      if (r.phoneNumber) {
        const raw = String(r.phoneNumber).replace(/\D/g, '');
        if (raw.length >= 10) {
          maskedPhone = `${raw.slice(0, 5)}***${raw.slice(-2)}`;
        } else {
          maskedPhone = `${raw.slice(0, 3)}***`;
        }
      }

      return {
        coupleName: couple,
        maskedPhone,
        registeredAt: r.createdAt,
        zoneName: r.zoneName || link.targetZoneName
      };
    });

    return res.json({
      success: true,
      partner: {
        name: link.name,
        code: link.code,
        programId: link.programId,
        programName: link.programName,
        targetZoneId: link.targetZoneId,
        targetZoneName: link.targetZoneName,
        targetPrice: link.targetPrice || 999,
        paymentMode: 'ONLINE_ONLY',
        confirmedCount,
        quota,
        remainingSeats,
        totalRevenue,
        clickCount: (link.clickCount || 0) + 1,
        couples: maskedCouples
      }
    });
  } catch (error) {
    console.error('getPublicTrackingStats error:', error);
    return res.status(500).json({ success: false, error: error.message || 'Failed to fetch tracking stats' });
  }
}
