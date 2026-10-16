import { TrackingLink } from '../../models/TrackingLink.js';
import { Registration } from '../../models/Registration.js';
import { Event } from '../../models/Event.js';
import { eventService } from '../events/event.service.js';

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
    const programId = req.query.programId || 'prog-25oct-mega-seminar-2026';
    const links = await TrackingLink.find({ programId }).sort({ createdAt: -1 }).lean();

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

    // Aggregate confirmed & total registrations per tracking link
    const regAgg = await Registration.aggregate([
      {
        $match: {
          isDeleted: { $ne: true },
          programId,
          $or: [
            { trackingLinkId: { $in: linkIds } },
            { trackingLinkCode: { $in: linkCodes } }
          ]
        }
      },
      {
        $project: {
          trackingLinkId: 1,
          trackingLinkCode: 1,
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
          _id: { $ifNull: ['$trackingLinkCode', '$trackingLinkId'] },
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
      programId = 'prog-25oct-mega-seminar-2026',
      targetZoneId = 'zone-heartbeat',
      notes = ''
    } = req.body;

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
      programName: programConfig?.name || 'Ek Duje Ke Liye Guinness World Record Couple Seminar',
      targetZoneId: targetZone.id,
      targetZoneName: targetZone.name,
      targetPrice: targetZone.price || 999,
      paymentMode: 'ONLINE_ONLY',
      notes: notes.trim(),
      status: 'ACTIVE',
      createdBy: req.user?.username || req.user?.email || 'superadmin'
    });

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

    const link = await TrackingLink.findById(id);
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
    const deleted = await TrackingLink.findByIdAndDelete(id);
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
    const link = await TrackingLink.findById(id).lean();
    if (!link) {
      return res.status(404).json({ success: false, error: 'Tracking link not found' });
    }

    const registrations = await Registration.find({
      isDeleted: { $ne: true },
      $or: [
        { trackingLinkId: link._id },
        { trackingLinkCode: link.code }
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
    const code = String(req.query.code || '').trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ success: false, error: 'Code is required' });
    }

    const link = await TrackingLink.findOne({
      code,
      status: 'ACTIVE'
    }).lean();

    if (!link) {
      return res.json({
        success: false,
        isTrackingLink: false,
        error: 'Tracking link not found or inactive'
      });
    }

    return res.json({
      success: true,
      isTrackingLink: true,
      trackingLink: {
        id: link._id,
        name: link.name,
        code: link.code,
        targetZoneId: link.targetZoneId,
        targetZoneName: link.targetZoneName,
        targetPrice: link.targetPrice,
        paymentMode: 'ONLINE_ONLY',
        programId: link.programId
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
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ success: false, error: 'Tracking code is required' });
    }

    const link = await TrackingLink.findOne({
      code,
      status: 'ACTIVE'
    });

    if (!link) {
      return res.status(404).json({
        success: false,
        error: `Tracking link "${code}" was not found or is currently inactive.`
      });
    }

    // Increment click count asynchronously
    TrackingLink.updateOne({ _id: link._id }, { $inc: { clickCount: 1 } }).exec();

    // Query confirmed registrations
    const confirmedRegs = await Registration.find({
      isDeleted: { $ne: true },
      $and: [
        {
          $or: [
            { trackingLinkId: link._id },
            { trackingLinkCode: link.code }
          ]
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
