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
export const CANONICAL_5_TIERS = [
  { tierId: 'zone-heartbeat', tierName: 'Heartbeat', tierPrice: 999, prefix: '9', defaultActive: true },
  { tierId: 'zone-warm-hug', tierName: 'Warm Hug', tierPrice: 1499, prefix: '14', defaultActive: false },
  { tierId: 'zone-pure-love', tierName: 'Pure Love', tierPrice: 2999, prefix: '29', defaultActive: false },
  { tierId: 'zone-beloved', tierName: 'Beloved', tierPrice: 3499, prefix: '34', defaultActive: false },
  { tierId: 'zone-forever-love', tierName: 'Forever Love', tierPrice: 4999, prefix: '49', defaultActive: false }
];

/**
 * Self-heal and sync missing tiers for an ambassador so all 5 canonical tiers always exist.
 * Guarantees Heartbeat (999) is active by default.
 */
export async function healAndSyncMemberTiers(member, event) {
  const rawFirstName = (member.name || '').trim().split(/\s+/)[0] || 'EDKL';
  const cleanFirstName = rawFirstName.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const existingCodes = Array.isArray(member.promoCodes) ? member.promoCodes : [];

  let needsSave = false;
  const healedCodes = [];

  for (const canonical of CANONICAL_5_TIERS) {
    const existing = existingCodes.find(p =>
      p.tierId === canonical.tierId ||
      p.tierPrice === canonical.tierPrice ||
      (p.tierName && p.tierName.toLowerCase().includes(canonical.tierName.toLowerCase()))
    );

    const code = existing?.code || `${cleanFirstName}${canonical.prefix}`;
    // Heartbeat (999) is ALWAYS active by default!
    let isActive = canonical.defaultActive;
    if (canonical.tierPrice === 999) {
      isActive = true;
    } else {
      isActive = Boolean(existing?.isActive);
    }

    if (!existing || existing.isActive !== isActive || existingCodes.length !== 5) {
      needsSave = true;
    }

    const promoPayload = {
      code,
      description: `Team 100 Ambassador (${member.name}) - ${canonical.tierName}`,
      discountType: 'FLAT',
      discountValue: 0,
      minOrderAmount: 0,
      applicableEvents: [member.programId, event?.id, event?.slug, event?.date].filter(Boolean),
      applicableZones: [canonical.tierId],
      isActive,
      validFrom: new Date()
    };

    try {
      const primaryDoc = await PromoCode.findOneAndUpdate(
        { code },
        { $set: promoPayload },
        { upsert: true, new: true }
      );
      await promoService._syncToOct25(primaryDoc, 'upsert');
    } catch (_) {}

    healedCodes.push({
      tierId: canonical.tierId,
      tierName: canonical.tierName,
      tierPrice: canonical.tierPrice,
      code,
      isActive
    });
  }

  if (needsSave || existingCodes.length !== 5) {
    await Team100Member.updateOne({ _id: member._id }, { $set: { promoCodes: healedCodes } });
    member.promoCodes = healedCodes;
  }

  return healedCodes;
}

export async function generateAndSyncTierPromoCodes(memberName, event) {
  const rawFirstName = (memberName || '').trim().split(/\s+/)[0] || 'EDKL';
  const cleanFirstName = rawFirstName.toUpperCase().replace(/[^A-Z0-9]/g, '');

  const promoCodeEntries = [];

  for (const tier of CANONICAL_5_TIERS) {
    const code = `${cleanFirstName}${tier.prefix}`;
    const isActive = tier.defaultActive;

    const promoPayload = {
      code,
      description: `Team 100 Ambassador (${memberName}) - ${tier.tierName}`,
      discountType: 'FLAT',
      discountValue: 0,
      minOrderAmount: 0,
      applicableEvents: [event?.id, event?.slug, event?.date].filter(Boolean),
      applicableZones: [tier.tierId],
      isActive,
      validFrom: new Date()
    };

    const primaryCodeDoc = await PromoCode.findOneAndUpdate(
      { code },
      { $set: promoPayload },
      { upsert: true, new: true }
    );

    await promoService._syncToOct25(primaryCodeDoc, 'upsert');

    promoCodeEntries.push({
      tierId: tier.tierId,
      tierName: tier.tierName,
      tierPrice: tier.tierPrice,
      code,
      isActive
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
      const memberOr = [
        { team100MemberId: m._id },
        { team100ReferralCode: m.referralCode },
        ...(codeList.length > 0 ? [{ 'promoCode.code': { $in: codeList } }] : [])
      ];

      const [paidCount, inquiriesCount] = await Promise.all([
        TargetReg.countDocuments({
          isDeleted: { $ne: true },
          $and: [
            { $or: memberOr },
            { $or: [{ status: 'approved' }, { 'payment.status': 'captured' }] }
          ]
        }),
        TargetReg.countDocuments({
          isDeleted: { $ne: true },
          $or: memberOr
        })
      ]);

      // Calculate tier breakdown
      const tierBreakdown = {};
      if (m.promoCodes && Array.isArray(m.promoCodes)) {
        for (const p of m.promoCodes) {
          tierBreakdown[p.tierName] = await TargetReg.countDocuments({
            isDeleted: { $ne: true },
            $and: [
              {
                $or: [
                  { 'promoCode.code': p.code },
                  { $and: [{ $or: memberOr }, { zoneId: p.tierId }] }
                ]
              },
              { $or: [{ status: 'approved' }, { 'payment.status': 'captured' }] }
            ]
          });
        }
      }

      // Mask phone for public privacy: e.g. 98765 ***10
      const maskedPhone = cleanPhone.length === 10
        ? `${cleanPhone.slice(0, 5)} ***${cleanPhone.slice(-2)}`
        : 'Confidential';

        const effectiveAllocated = m.allocatedSeats || m.targetCount || 50;
        const progressPercent = effectiveAllocated > 0
          ? Math.min(100, Math.round((paidCount / effectiveAllocated) * 100))
          : 0;

        return {
          _id: m._id,
          name: m.name,
          maskedPhone,
          referralCode: m.referralCode,
          targetCount: m.targetCount || 50,
          allocatedSeats: effectiveAllocated,
          registeredCount: paidCount,
          inquiriesCount,
          progressPercent,
          promoCodes: m.promoCodes || [],
          activeTiers: (m.promoCodes || []).filter(p => p.isActive).map(p => p.tierId),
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
    const isSuperAdmin = req.user?.role === 'SUPER_ADMIN';
    const { programId } = req.query;
    const query = programId && programId !== 'all' ? { programId } : {};

    const members = await Team100Member.find(query).sort({ createdAt: -1 }).lean();

    // Enrich live stats & auto-heal missing tiers
    const enriched = await Promise.all(members.map(async (m) => {
      const healedPromoCodes = await healAndSyncMemberTiers(m);
      m.promoCodes = healedPromoCodes;

      const { Registration: TargetReg } = resolveModelsForEvent(m.programId);
      const codeList = (m.promoCodes || []).map(p => p.code).filter(Boolean);

      const memberOr = [
        { team100MemberId: m._id },
        { team100ReferralCode: m.referralCode },
        ...(codeList.length > 0 ? [{ 'promoCode.code': { $in: codeList } }] : [])
      ];

      const [paidRegs, inquiriesCount] = await Promise.all([
        TargetReg.find({
          isDeleted: { $ne: true },
          $and: [
            { $or: memberOr },
            { $or: [{ status: 'approved' }, { 'payment.status': 'captured' }] }
          ]
        }).select('payment zonePrice').lean(),
        TargetReg.countDocuments({
          isDeleted: { $ne: true },
          $or: memberOr
        })
      ]);

      const paidCount = paidRegs.length;
      const totalRevenue = paidRegs.reduce((sum, r) => sum + (r.payment?.amount !== undefined ? r.payment.amount : (r.zonePrice || 0)), 0);

      const effectiveAllocated = m.allocatedSeats || m.targetCount || 50;
      const isHousefull = effectiveAllocated > 0 && paidCount >= effectiveAllocated;
      const isOpen = m.status === 'ACTIVE' && !isHousefull;
      return {
        ...m,
        allocatedSeats: effectiveAllocated,
        isHousefull,
        isOpen,
        remainingSeats: Math.max(0, effectiveAllocated - paidCount),
        registeredCount: paidCount,
        inquiriesCount,
        totalRevenue: isSuperAdmin ? totalRevenue : undefined,
        progressPercent: effectiveAllocated > 0
          ? Math.min(100, Math.round((paidCount / effectiveAllocated) * 100))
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
    const totalRevenue = ranked.reduce((sum, item) => sum + (item.totalRevenue || 0), 0);
    const activeCount = ranked.filter(m => m.status === 'ACTIVE').length;

    res.json({
      success: true,
      members: ranked,
      stats: {
        totalMembers: ranked.length,
        activeMembers: activeCount,
        totalCouples,
        totalRevenue: isSuperAdmin ? totalRevenue : undefined,
        topPerformer: ranked[0] || null
      }
    });
  } catch (err) {
    console.error('[getTeam100Members] Error:', err);
    res.status(500).json({ error: 'Failed to fetch Team 100 members.', details: err.message });
  }
};

/**
 * Admin: Get All Registrations & Revenue for a Specific Team 100 Member
 * GET /api/team100/members/:id/registrations
 */
export const getTeam100MemberRegistrations = async (req, res) => {
  try {
    const isSuperAdmin = req.user?.role === 'SUPER_ADMIN';
    const { id } = req.params;
    const member = await Team100Member.findById(id).lean();
    if (!member) {
      return res.status(404).json({ error: 'Team 100 Ambassador not found.' });
    }

    const { Registration: TargetReg } = resolveModelsForEvent(member.programId);
    const codeList = (member.promoCodes || []).map(p => p.code).filter(Boolean);

    const memberOr = [
      { team100MemberId: member._id },
      { team100ReferralCode: member.referralCode },
      ...(codeList.length > 0 ? [{ 'promoCode.code': { $in: codeList } }] : [])
    ];

    let registrations = await TargetReg.find({
      isDeleted: { $ne: true },
      $or: memberOr
    })
      .sort({ createdAt: -1 })
      .select('-paymentScreenshot')
      .lean();

    if (TargetReg !== Registration) {
      const primaryRegs = await Registration.find({
        isDeleted: { $ne: true },
        $or: memberOr
      })
        .sort({ createdAt: -1 })
        .select('-paymentScreenshot')
        .lean().catch(() => []);

      if (primaryRegs.length > 0) {
        const seen = new Set(registrations.map(r => r.inquiryId));
        for (const p of primaryRegs) {
          if (!seen.has(p.inquiryId)) {
            registrations.push(p);
            seen.add(p.inquiryId);
          }
        }
        registrations.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      }
    }

    let totalRevenue = 0;
    let confirmedCount = 0;
    let pendingCount = 0;

    const couples = registrations.map(reg => {
      const isPaid = reg.payment?.status === 'captured' || reg.status === 'approved';
      const amount = reg.payment?.amount !== undefined ? reg.payment.amount : (reg.zonePrice || 0);
      if (isPaid) {
        totalRevenue += amount;
        confirmedCount++;
      } else {
        pendingCount++;
      }

      return {
        _id: reg._id,
        inquiryId: reg.inquiryId,
        husbandName: reg.husband?.name || reg.husbandName || '',
        wifeName: reg.wife?.name || reg.wifeName || '',
        surname: reg.surname || '',
        phoneNumber: reg.phoneNumber || reg.husband?.mobile || reg.wife?.mobile || '',
        husbandPhone: reg.husband?.mobile || reg.phoneNumber || '',
        wifePhone: reg.wife?.mobile || '',
        zoneName: reg.zoneName || 'Standard',
        zonePrice: isSuperAdmin ? (reg.zonePrice || 0) : undefined,
        amount: isSuperAdmin ? amount : 0,
        status: reg.status || 'pending',
        paymentStatus: reg.payment?.status || (isPaid ? 'captured' : 'pending'),
        paymentProvider: Boolean(
          (reg.payment?.razorpayPaymentId && String(reg.payment.razorpayPaymentId).startsWith('pay_')) ||
          (reg.payment?.paymentId && String(reg.payment.paymentId).startsWith('pay_')) ||
          reg.payment?.utr
        ) ? (reg.payment?.provider || 'razorpay') : 'cash',
        collectorName: member.name,
        team100ReferralCode: reg.team100ReferralCode || member.referralCode,
        promoCode: reg.promoCode?.code || '',
        createdAt: reg.createdAt
      };
    });

    res.json({
      success: true,
      member: {
        _id: member._id,
        name: member.name,
        phone: member.phone,
        referralCode: member.referralCode,
        allocatedSeats: member.allocatedSeats || member.targetCount || 50
      },
      summary: {
        totalCouples: registrations.length,
        confirmedCouples: confirmedCount,
        pendingCouples: pendingCount,
        totalRevenue: isSuperAdmin ? totalRevenue : undefined
      },
      registrations: couples
    });
  } catch (err) {
    console.error('[getTeam100MemberRegistrations] Error:', err);
    res.status(500).json({ error: 'Failed to fetch ambassador registrations.', details: err.message });
  }
};

/**
 * Admin: Create New Team 100 Member & Auto-Generate Tier Codes
 * POST /api/team100/members
 */
export const createTeam100Member = async (req, res) => {
  try {
    const { name, phone, programId, targetCount = 50, allocatedSeats = 50, notes = '' } = req.body;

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
      allocatedSeats: Math.max(1, Number(allocatedSeats) || Number(targetCount) || 50),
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
    const { name, phone, targetCount, allocatedSeats, status, notes, promoCodes } = req.body;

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
    if (allocatedSeats !== undefined) member.allocatedSeats = Math.max(1, Number(allocatedSeats) || 50);

    // Support updating tier promo codes active toggle
    if (promoCodes !== undefined && Array.isArray(promoCodes)) {
      member.promoCodes = promoCodes;
      // Sync promo codes active status in PromoCode collections
      for (const p of promoCodes) {
        if (p.code) {
          await PromoCode.updateOne(
            { code: p.code },
            { $set: { isActive: Boolean(p.isActive) } }
          );
          try {
            const octDb = getOct25Database();
            await octDb.PromoCode.updateOne(
              { code: p.code },
              { $set: { isActive: Boolean(p.isActive) } }
            );
          } catch (_) {}
        }
      }
    }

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
    const AMBASSADOR_ALIASES = {
      'GJ05': 'YARITU',
      'GJ-05': 'YARITU',
      'GJ05YARITU': 'YARITU',
      'YARRITU': 'YARITU',
      'JAYDEEPBHAIVEKARIYA': 'JAYDEEP',
      'JAYDEEPBHAI': 'JAYDEEP'
    };
    const aliasCode = AMBASSADOR_ALIASES[cleanCode] || (cleanCode.startsWith('YARRITU') ? cleanCode.replace('YARRITU', 'YARITU') : cleanCode);
    const member = await Team100Member.findOne({
      $or: [
        { referralCode: new RegExp(`^${cleanCode}$`, 'i') },
        { referralCode: new RegExp(`^${aliasCode}$`, 'i') },
        { 'promoCodes.code': cleanCode },
        { 'promoCodes.code': aliasCode }
      ]
    }).lean();

    if (!member) {
      return res.status(404).json({ error: 'Ambassador not found.' });
    }

    const healedPromoCodes = await healAndSyncMemberTiers(member);
    member.promoCodes = healedPromoCodes;

    // Check live capacity and housefull status from actual registrations
    const { Registration: TargetReg } = resolveModelsForEvent(member.programId);
    const codeList = (member.promoCodes || []).map(p => p.code).filter(Boolean);
    const memberOr = [
      { team100MemberId: member._id },
      { team100ReferralCode: member.referralCode },
      { trackingLinkCode: member.referralCode },
      ...(codeList.length > 0 ? [{ 'promoCode.code': { $in: codeList } }] : [])
    ];

    const registeredCount = await TargetReg.countDocuments({
      isDeleted: { $ne: true },
      $and: [
        { $or: memberOr },
        { $or: [{ status: 'approved' }, { 'payment.status': 'captured' }] }
      ]
    });

    const allocatedSeats = member.allocatedSeats || member.targetCount || 50;
    const isHousefull = allocatedSeats > 0 && registeredCount >= allocatedSeats;
    const isOpen = member.status === 'ACTIVE' && !isHousefull;
    const effectiveStatus = !isOpen ? (isHousefull ? 'HOUSEFULL' : 'CLOSED') : 'ACTIVE';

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
        allocatedSeats,
        registeredCount,
        remainingSeats: Math.max(0, allocatedSeats - registeredCount),
        isHousefull,
        isOpen,
        status: effectiveStatus,
        promoCodes: member.promoCodes || [],
        activeTiers: (member.promoCodes || []).filter(p => p.isActive).map(p => p.tierId)
      }
    });
  } catch (err) {
    console.error('[getAmbassadorByCode] Error:', err);
    res.status(500).json({ error: 'Failed to find ambassador.', details: err.message });
  }
};

