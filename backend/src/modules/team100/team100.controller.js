import { Team100Member } from '../../models/Team100Member.js';
import { Event } from '../../models/Event.js';
import { Registration } from '../../models/Registration.js';
import { PromoCode } from '../../models/PromoCode.js';
import { promoService } from '../payments/promo.service.js';
import { resolveModelsForEvent, getOct25Database } from '../../db/megaEventDb.js';

/**
 * Helper to auto-generate tier promo codes for a Team 100 Ambassador.
 * Formula: [FirstName][PricePrefix]
 * Example: "Rahul Parmar" ->
 *  - 999  -> RAHUL9
 *  - 1499 -> RAHUL14
 *  - 2999 -> RAHUL29
 *  - 3499 -> RAHUL34
 *  - 4999 -> RAHUL49
 */
export async function generateAndSyncTierPromoCodes(memberName, event) {
  if (!event || !event.zones || !Array.isArray(event.zones) || event.zones.length === 0) {
    return [];
  }

  const rawFirstName = (memberName || '').trim().split(/\s+/)[0] || 'EDKL';
  const cleanFirstName = rawFirstName.toUpperCase().replace(/[^A-Z0-9]/g, '');

  const promoCodeEntries = [];

  for (const zone of event.zones) {
    const price = Number(zone.price) || 0;
    // Price prefix formula: if 3 digits (e.g. 999) -> first digit '9'; if >= 4 digits (e.g. 1499, 2999) -> first 2 digits
    const priceStr = String(price);
    const prefix = priceStr.length <= 3 ? priceStr.slice(0, 1) : priceStr.slice(0, 2);
    const code = `${cleanFirstName}${prefix}`;

    const promoPayload = {
      code,
      description: `Team 100 Ambassador (${memberName}) - ${zone.name}`,
      discountType: 'FLAT',
      discountValue: 0, // 0 discount tracking code as confirmed by user
      minOrderAmount: 0,
      applicableEvents: [event.id, event.slug, event.date].filter(Boolean),
      applicableZones: [zone.id],
      isActive: true,
      validFrom: new Date()
    };

    // Upsert promo code in primary DB
    const primaryCodeDoc = await PromoCode.findOneAndUpdate(
      { code },
      { $set: promoPayload },
      { upsert: true, new: true }
    );

    // Sync to dedicated Oct 25 Mega Event DB
    await promoService._syncToOct25(primaryCodeDoc, 'upsert');

    promoCodeEntries.push({
      tierId: zone.id,
      tierName: zone.name,
      tierPrice: price,
      code
    });
  }

  return promoCodeEntries;
}

/**
 * Public: Get Live Scoreboard Leaderboard for Team 100
 * GET /api/team100/scoreboard?programId=...
 */
export const getPublicScoreboard = async (req, res) => {
  try {
    const programId = req.query.programId || 'prog-25oct-mega-seminar-2026';
    const { Event: TargetEvent, Registration: TargetReg } = resolveModelsForEvent(programId);

    const event = await TargetEvent.findOne({
      $or: [{ id: programId }, { slug: programId }]
    }).lean();

    const members = await Team100Member.find({
      $or: [{ programId }, { programId: event?.id || 'prog-25oct-mega-seminar-2026' }],
      status: 'ACTIVE'
    }).lean();

    // Enrich with live registration numbers
    const enriched = await Promise.all(members.map(async (m) => {
      const codeList = (m.promoCodes || []).map(p => p.code).filter(Boolean);
      const cleanPhone = String(m.phone || '').replace(/\D/g, '').slice(-10);

      // Query registered couples attributed to this ambassador
      const matchCriteria = {
        isDeleted: { $ne: true },
        $or: [
          { team100MemberId: m._id },
          { team100ReferralCode: m.referralCode },
          ...(codeList.length > 0 ? [{ 'promoCode.code': { $in: codeList } }] : [])
        ]
      };

      const [paidCount, inquiriesCount] = await Promise.all([
        TargetReg.countDocuments({
          ...matchCriteria,
          $or: [{ status: 'approved' }, { 'payment.status': 'captured' }]
        }),
        TargetReg.countDocuments(matchCriteria)
      ]);

      // Calculate tier breakdown
      const tierBreakdown = {};
      if (m.promoCodes && Array.isArray(m.promoCodes)) {
        for (const p of m.promoCodes) {
          tierBreakdown[p.tierName] = await TargetReg.countDocuments({
            ...matchCriteria,
            'promoCode.code': p.code,
            $or: [{ status: 'approved' }, { 'payment.status': 'captured' }]
          });
        }
      }

      // Mask phone for public privacy: e.g. 98765 ***10
      const maskedPhone = cleanPhone.length === 10
        ? `${cleanPhone.slice(0, 5)} ***${cleanPhone.slice(-2)}`
        : 'Confidential';

      const progressPercent = m.targetCount > 0
        ? Math.min(100, Math.round((paidCount / m.targetCount) * 100))
        : 0;

      return {
        _id: m._id,
        name: m.name,
        maskedPhone,
        referralCode: m.referralCode,
        targetCount: m.targetCount || 50,
        registeredCount: paidCount,
        inquiriesCount,
        progressPercent,
        promoCodes: m.promoCodes || [],
        tierBreakdown
      };
    }));

    // Sort by registeredCount descending for the live race
    enriched.sort((a, b) => b.registeredCount - a.registeredCount);

    // Assign race ranks
    const rankedMembers = enriched.map((item, index) => ({
      ...item,
      rank: index + 1
    }));

    const totalCouples = rankedMembers.reduce((sum, item) => sum + item.registeredCount, 0);
    const totalGoal = rankedMembers.reduce((sum, item) => sum + item.targetCount, 0);

    res.json({
      success: true,
      eventName: event?.name || 'Ek Duje Ke Liye Mega Seminar',
      eventDate: event?.date || '2026-10-25',
      programId,
      totalMembers: rankedMembers.length,
      totalCouples,
      totalGoal,
      leaderboard: rankedMembers,
      podium: rankedMembers.slice(0, 3)
    });
  } catch (err) {
    console.error('[getPublicScoreboard] Error:', err);
    res.status(500).json({ error: 'Failed to fetch public scoreboard.', details: err.message });
  }
};

/**
 * Admin: Get All Team 100 Members with full details & metrics
 * GET /api/team100/members?programId=...
 */
export const getTeam100Members = async (req, res) => {
  try {
    const { programId } = req.query;
    const query = programId && programId !== 'all' ? { programId } : {};

    const members = await Team100Member.find(query).sort({ createdAt: -1 }).lean();

    // Enrich live stats
    const enriched = await Promise.all(members.map(async (m) => {
      const { Registration: TargetReg } = resolveModelsForEvent(m.programId);
      const codeList = (m.promoCodes || []).map(p => p.code).filter(Boolean);

      const matchCriteria = {
        isDeleted: { $ne: true },
        $or: [
          { team100MemberId: m._id },
          { team100ReferralCode: m.referralCode },
          ...(codeList.length > 0 ? [{ 'promoCode.code': { $in: codeList } }] : [])
        ]
      };

      const [paidCount, inquiriesCount] = await Promise.all([
        TargetReg.countDocuments({
          ...matchCriteria,
          $or: [{ status: 'approved' }, { 'payment.status': 'captured' }]
        }),
        TargetReg.countDocuments(matchCriteria)
      ]);

      return {
        ...m,
        registeredCount: paidCount,
        inquiriesCount,
        progressPercent: m.targetCount > 0
          ? Math.min(100, Math.round((paidCount / m.targetCount) * 100))
          : 0
      };
    }));

    // Dynamic sort by registeredCount descending
    enriched.sort((a, b) => b.registeredCount - a.registeredCount);

    const ranked = enriched.map((item, index) => ({
      ...item,
      rank: index + 1
    }));

    const totalCouples = ranked.reduce((sum, item) => sum + item.registeredCount, 0);
    const activeCount = ranked.filter(m => m.status === 'ACTIVE').length;

    res.json({
      success: true,
      members: ranked,
      stats: {
        totalMembers: ranked.length,
        activeMembers: activeCount,
        totalCouples,
        topPerformer: ranked[0] || null
      }
    });
  } catch (err) {
    console.error('[getTeam100Members] Error:', err);
    res.status(500).json({ error: 'Failed to fetch Team 100 members.', details: err.message });
  }
};

/**
 * Admin: Create New Team 100 Member & Auto-Generate Tier Codes
 * POST /api/team100/members
 */
export const createTeam100Member = async (req, res) => {
  try {
    const { name, phone, programId, targetCount = 50, notes = '' } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Ambassador name is required.' });
    }

    const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
    if (!cleanPhone || cleanPhone.length !== 10) {
      return res.status(400).json({ error: 'Valid 10-digit mobile number is required.' });
    }

    if (!programId) {
      return res.status(400).json({ error: 'Event program slot is required.' });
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

    if (!event) {
      return res.status(404).json({ error: 'Event slot not found.' });
    }

    // Generate unique referral code (e.g. RAHUL or RAHUL-PARMAR)
    const rawFirst = name.trim().split(/\s+/)[0].toUpperCase().replace(/[^A-Z0-9]/g, '');
    let baseRef = rawFirst;
    let refCode = baseRef;
    let collision = await Team100Member.findOne({ referralCode: refCode });
    if (collision) {
      const rawLast = (name.trim().split(/\s+/)[1] || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      refCode = rawLast ? `${baseRef}-${rawLast}` : `${baseRef}-${Math.floor(10 + Math.random() * 90)}`;
    }

    // Auto-generate tier promo codes according to formula
    const promoCodes = await generateAndSyncTierPromoCodes(name, event);

    const member = new Team100Member({
      name: name.trim(),
      phone: cleanPhone,
      referralCode: refCode,
      programId: event.id,
      programName: event.name,
      programDate: event.date,
      targetCount: Math.max(1, Number(targetCount) || 50),
      promoCodes,
      status: 'ACTIVE',
      notes: notes.trim(),
      createdBy: req.user?.username || 'admin'
    });

    await member.save();

    res.status(201).json({
      success: true,
      member,
      message: `Ambassador "${member.name}" added to Team 100 with ${promoCodes.length} tier promo codes!`
    });
  } catch (err) {
    console.error('[createTeam100Member] Error:', err);
    res.status(500).json({ error: 'Failed to create Team 100 member.', details: err.message });
  }
};

/**
 * Admin: Update Team 100 Member
 * PATCH /api/team100/members/:id
 */
export const updateTeam100Member = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phone, targetCount, status, notes } = req.body;

    const member = await Team100Member.findById(id);
    if (!member) {
      return res.status(404).json({ error: 'Team 100 member not found.' });
    }

    if (name !== undefined) member.name = name.trim();
    if (phone !== undefined) {
      const clean = String(phone).replace(/\D/g, '').slice(-10);
      if (clean && clean.length === 10) member.phone = clean;
    }
    if (targetCount !== undefined) member.targetCount = Math.max(1, Number(targetCount) || 50);
    if (status !== undefined && ['ACTIVE', 'INACTIVE'].includes(status)) {
      member.status = status;
      // Also update promo codes active status
      const codeList = (member.promoCodes || []).map(p => p.code).filter(Boolean);
      if (codeList.length > 0) {
        await PromoCode.updateMany(
          { code: { $in: codeList } },
          { $set: { isActive: status === 'ACTIVE' } }
        );
        try {
          const octDb = getOct25Database();
          await octDb.PromoCode.updateMany(
            { code: { $in: codeList } },
            { $set: { isActive: status === 'ACTIVE' } }
          );
        } catch (_) {}
      }
    }
    if (notes !== undefined) member.notes = notes.trim();

    await member.save();
    res.json({ success: true, member, message: `Member "${member.name}" updated successfully.` });
  } catch (err) {
    console.error('[updateTeam100Member] Error:', err);
    res.status(500).json({ error: 'Failed to update member.', details: err.message });
  }
};

/**
 * Admin: Delete Team 100 Member
 * DELETE /api/team100/members/:id
 */
export const deleteTeam100Member = async (req, res) => {
  try {
    const { id } = req.params;
    const member = await Team100Member.findById(id);
    if (!member) {
      return res.status(404).json({ error: 'Team 100 member not found.' });
    }

    // Deactivate promo codes
    const codeList = (member.promoCodes || []).map(p => p.code).filter(Boolean);
    if (codeList.length > 0) {
      await PromoCode.updateMany(
        { code: { $in: codeList } },
        { $set: { isActive: false } }
      );
      try {
        const octDb = getOct25Database();
        await octDb.PromoCode.updateMany(
          { code: { $in: codeList } },
          { $set: { isActive: false } }
        );
      } catch (_) {}
    }

    await Team100Member.findByIdAndDelete(id);
    res.json({ success: true, message: `Member "${member.name}" removed from Team 100.` });
  } catch (err) {
    console.error('[deleteTeam100Member] Error:', err);
    res.status(500).json({ error: 'Failed to delete member.', details: err.message });
  }
};

/**
 * Public: Lookup Ambassador details by Referral Code or Promo Code
 * GET /api/team100/ambassador/:code
 */
export const getAmbassadorByCode = async (req, res) => {
  try {
    const rawCode = (req.params.code || '').trim();
    if (!rawCode) {
      return res.status(400).json({ error: 'Code is required.' });
    }

    const cleanCode = rawCode.toUpperCase();
    const member = await Team100Member.findOne({
      status: 'ACTIVE',
      $or: [
        { referralCode: new RegExp(`^${cleanCode}$`, 'i') },
        { 'promoCodes.code': cleanCode }
      ]
    }).lean();

    if (!member) {
      return res.status(404).json({ error: 'Ambassador not found.' });
    }

    const cleanPhone = String(member.phone || '').replace(/\D/g, '').slice(-10);
    const maskedPhone = cleanPhone.length === 10
      ? `${cleanPhone.slice(0, 5)} ***${cleanPhone.slice(-2)}`
      : '';

    res.json({
      success: true,
      ambassador: {
        id: member._id,
        name: member.name,
        maskedPhone,
        referralCode: member.referralCode,
        programId: member.programId,
        promoCodes: member.promoCodes || []
      }
    });
  } catch (err) {
    console.error('[getAmbassadorByCode] Error:', err);
    res.status(500).json({ error: 'Failed to find ambassador.', details: err.message });
  }
};

