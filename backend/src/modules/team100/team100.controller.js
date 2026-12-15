import { Team100Member } from '../../models/Team100Member.js';
import { Event } from '../../models/Event.js';
import { Registration } from '../../models/Registration.js';
import { PromoCode } from '../../models/PromoCode.js';
import { FreeSeatLink } from '../../models/FreeSeatLink.js';
import { promoService } from '../payments/promo.service.js';
import { resolveModelsForEvent, getOct25Database } from '../../db/megaEventDb.js';
import { isEventAllowedForUser } from '../../middleware/auth.js';

/** Replies 403 and returns true when the admin is not assigned to this event. */
function denyMemberEvent(req, res, eventId) {
  if (isEventAllowedForUser(req.user, String(eventId || ''))) return false;
  res.status(403).json({ error: 'Access Denied: You are not assigned to this event.', code: 'EVENT_NOT_ASSIGNED' });
  return true;
}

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
  const existingCodes = Array.isArray(member.promoCodes) ? member.promoCodes : [];
  if (existingCodes.length === 5 && !existingCodes.some(p => !p.code || !p.tierId)) {
    return existingCodes;
  }

  const rawFirstName = (member.name || '').trim().split(/\s+/)[0] || 'EDKL';
  const cleanFirstName = rawFirstName.toUpperCase().replace(/[^A-Z0-9]/g, '');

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

// In-Memory cache for Team 100 scoreboard and admin members
const scoreboardCache = new Map();
const team100AdminCache = new Map();
const SCOREBOARD_CACHE_TTL = 15 * 1000; // 15s TTL
const ADMIN_CACHE_TTL = 10 * 1000; // 10s TTL

export function clearTeam100Cache() {
  scoreboardCache.clear();
  team100AdminCache.clear();
}

/**
 * Public: Get Live Scoreboard Leaderboard for Team 100
 * GET /api/team100/scoreboard?programId=...
 */
export const getPublicScoreboard = async (req, res) => {
  try {
    const programId = req.query.programId || 'prog-25oct-mega-seminar-2026';
    const cacheKey = String(programId);
    const now = Date.now();
    const cached = scoreboardCache.get(cacheKey);
    if (cached && now < cached.expiry) {
      res.set('Cache-Control', 'public, max-age=15, s-maxage=30, stale-while-revalidate=60');
      return res.json(cached.data);
    }

    const { Event: TargetEvent, Registration: TargetReg } = resolveModelsForEvent(programId);

    const event = await TargetEvent.findOne({
      $or: [{ id: programId }, { slug: programId }]
    }).lean();

    const members = await Team100Member.find({
      $or: [{ programId }, { programId: event?.id || 'prog-25oct-mega-seminar-2026' }],
      status: 'ACTIVE'
    }).lean();

    if (!members || members.length === 0) {
      const emptyPayload = {
        success: true,
        eventName: event?.name || 'Ek Duje Ke Liye Mega Seminar',
        eventDate: event?.date || '2026-10-25',
        programId,
        totalMembers: 0,
        totalCouples: 0,
        totalGoal: 0,
        leaderboard: [],
        podium: []
      };
      return res.json(emptyPayload);
    }

    // Index members for O(1) matching
    const memberByIdMap = new Map();
    const memberByRefCodeMap = new Map();
    const memberByPromoCodeMap = new Map();
    const statsByMember = new Map();

    for (const m of members) {
      const mId = String(m._id);
      memberByIdMap.set(mId, m);
      statsByMember.set(mId, { paidCount: 0, inquiriesCount: 0, tierBreakdown: {} });
      if (m.referralCode) {
        memberByRefCodeMap.set(String(m.referralCode).toUpperCase(), mId);
      }
      if (Array.isArray(m.promoCodes)) {
        for (const p of m.promoCodes) {
          if (p.code) {
            memberByPromoCodeMap.set(String(p.code).toUpperCase(), mId);
          }
        }
      }
    }

    // Single Batch Query across registrations instead of N+1 loop
    const regDocs = await TargetReg.find({
      isDeleted: { $ne: true },
      $or: [
        { team100MemberId: { $in: Array.from(memberByIdMap.keys()) } },
        { team100ReferralCode: { $in: Array.from(memberByRefCodeMap.keys()) } },
        { 'promoCode.code': { $in: Array.from(memberByPromoCodeMap.keys()) } }
      ]
    }).select('team100MemberId team100ReferralCode promoCode.code status payment zoneId zoneName').lean();

    for (const reg of regDocs) {
      const mId = (reg.team100MemberId && memberByIdMap.has(String(reg.team100MemberId)))
        ? String(reg.team100MemberId)
        : (reg.team100ReferralCode && memberByRefCodeMap.has(String(reg.team100ReferralCode).toUpperCase()))
          ? memberByRefCodeMap.get(String(reg.team100ReferralCode).toUpperCase())
          : (reg.promoCode?.code && memberByPromoCodeMap.has(String(reg.promoCode.code).toUpperCase()))
            ? memberByPromoCodeMap.get(String(reg.promoCode.code).toUpperCase())
            : null;

      if (!mId) continue;
      const stats = statsByMember.get(mId);
      if (!stats) continue;

      stats.inquiriesCount++;
      const isPaid = reg.status === 'approved' || reg.payment?.status === 'captured';
      if (isPaid) {
        stats.paidCount++;
        const pCode = reg.promoCode?.code ? String(reg.promoCode.code).toUpperCase() : null;
        const member = memberByIdMap.get(mId);
        const matchedPromo = (member?.promoCodes || []).find(p => p.code && p.code.toUpperCase() === pCode);
        const tierName = matchedPromo?.tierName || reg.zoneName || 'Standard';
        stats.tierBreakdown[tierName] = (stats.tierBreakdown[tierName] || 0) + 1;
      }
    }

    // Map enriched members
    const enriched = members.map((m) => {
      const mId = String(m._id);
      const stats = statsByMember.get(mId) || { paidCount: 0, inquiriesCount: 0, tierBreakdown: {} };
      const paidCount = stats.paidCount;
      const inquiriesCount = stats.inquiriesCount;
      const cleanPhone = String(m.phone || '').replace(/\D/g, '').slice(-10);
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
        tierBreakdown: stats.tierBreakdown
      };
    });

    enriched.sort((a, b) => b.registeredCount - a.registeredCount);

    const rankedMembers = enriched.map((item, index) => ({
      ...item,
      rank: index + 1
    }));

    const totalCouples = rankedMembers.reduce((sum, item) => sum + item.registeredCount, 0);
    const totalGoal = rankedMembers.reduce((sum, item) => sum + item.targetCount, 0);

    const responsePayload = {
      success: true,
      eventName: event?.name || 'Ek Duje Ke Liye Mega Seminar',
      eventDate: event?.date || '2026-10-25',
      programId,
      totalMembers: rankedMembers.length,
      totalCouples,
      totalGoal,
      leaderboard: rankedMembers,
      podium: rankedMembers.slice(0, 3)
    };

    scoreboardCache.set(cacheKey, { data: responsePayload, expiry: now + SCOREBOARD_CACHE_TTL });
    res.set('Cache-Control', 'public, max-age=15, s-maxage=30, stale-while-revalidate=60');
    res.json(responsePayload);
  } catch (err) {
    console.error('[getPublicScoreboard] Error:', err);
    res.status(500).json({ error: 'Failed to fetch scoreboard.', details: err.message });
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
    if (programId && programId !== 'all' && denyMemberEvent(req, res, programId)) return;
    let query = programId && programId !== 'all' ? { programId } : {};
    let scopeKey = programId || 'all';
    if ((!programId || programId === 'all') && !isEventAllowedForUser(req.user, '__every_event__')) {
      // "All events" for an admin limited to some events = their events only (own cache slot).
      const assigned = (Array.isArray(req.user?.assignedEvents) ? req.user.assignedEvents : []).filter((e) => e && e !== 'all').sort();
      query = { programId: { $in: assigned } };
      scopeKey = `only:${assigned.join(',')}`;
    }
    const cacheKey = `${isSuperAdmin ? 'sa' : 'st'}_${scopeKey}`;
    const now = Date.now();

    const cached = team100AdminCache.get(cacheKey);
    if (cached && now < cached.expiry) {
      return res.json(cached.data);
    }

    const members = await Team100Member.find(query).sort({ createdAt: -1 }).lean();

    if (!members || members.length === 0) {
      const emptyPayload = {
        success: true,
        members: [],
        stats: { totalMembers: 0, activeMembers: 0, totalCouples: 0, totalRevenue: isSuperAdmin ? 0 : undefined, topPerformer: null }
      };
      return res.json(emptyPayload);
    }

    // Index members for O(1) matching
    const memberByIdMap = new Map();
    const memberByRefCodeMap = new Map();
    const memberByPromoCodeMap = new Map();
    const statsByMemberId = new Map();

    for (const m of members) {
      const mId = String(m._id);
      memberByIdMap.set(mId, m);
      statsByMemberId.set(mId, { paidCount: 0, inquiriesCount: 0, totalRevenue: 0 });
      if (m.referralCode) {
        memberByRefCodeMap.set(String(m.referralCode).toUpperCase(), mId);
      }
      if (Array.isArray(m.promoCodes)) {
        for (const p of m.promoCodes) {
          if (p.code) {
            memberByPromoCodeMap.set(String(p.code).toUpperCase(), mId);
          }
        }
      }
    }

    const targetProgramId = programId && programId !== 'all' ? programId : 'prog-25oct-mega-seminar-2026';
    const { Registration: TargetReg } = resolveModelsForEvent(targetProgramId);

    const [regDocs, priDocs] = await Promise.all([
      TargetReg.find({
        isDeleted: { $ne: true },
        $or: [
          { team100MemberId: { $in: Array.from(memberByIdMap.keys()) } },
          { team100ReferralCode: { $in: Array.from(memberByRefCodeMap.keys()) } },
          { 'promoCode.code': { $in: Array.from(memberByPromoCodeMap.keys()) } }
        ]
      }).select('team100MemberId team100ReferralCode promoCode.code status payment zonePrice').lean(),
      (TargetReg !== Registration) ? Registration.find({
        isDeleted: { $ne: true },
        $or: [
          { team100MemberId: { $in: Array.from(memberByIdMap.keys()) } },
          { team100ReferralCode: { $in: Array.from(memberByRefCodeMap.keys()) } },
          { 'promoCode.code': { $in: Array.from(memberByPromoCodeMap.keys()) } }
        ]
      }).select('team100MemberId team100ReferralCode promoCode.code status payment zonePrice').lean().catch(() => []) : []
    ]);

    const allRegistrations = [...regDocs, ...priDocs];
    for (const reg of allRegistrations) {
      const mId = (reg.team100MemberId && memberByIdMap.has(String(reg.team100MemberId)))
        ? String(reg.team100MemberId)
        : (reg.team100ReferralCode && memberByRefCodeMap.has(String(reg.team100ReferralCode).toUpperCase()))
          ? memberByRefCodeMap.get(String(reg.team100ReferralCode).toUpperCase())
          : (reg.promoCode?.code && memberByPromoCodeMap.has(String(reg.promoCode.code).toUpperCase()))
            ? memberByPromoCodeMap.get(String(reg.promoCode.code).toUpperCase())
            : null;

      if (!mId) continue;
      const stats = statsByMemberId.get(mId);
      if (!stats) continue;

      stats.inquiriesCount++;
      const isPaid = reg.status === 'approved' || reg.payment?.status === 'captured';
      if (isPaid) {
        stats.paidCount++;
        const amount = (reg.payment?.amount !== undefined) ? reg.payment.amount : (reg.zonePrice || 0);
        stats.totalRevenue += Number(amount) || 0;
      }
    }

    const enriched = members.map((m) => {
      const mId = String(m._id);
      const stats = statsByMemberId.get(mId) || { paidCount: 0, inquiriesCount: 0, totalRevenue: 0 };
      const paidCount = stats.paidCount;
      const inquiriesCount = stats.inquiriesCount;
      const totalRevenue = stats.totalRevenue;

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
    });

    // Dynamic sort by registeredCount descending
    enriched.sort((a, b) => b.registeredCount - a.registeredCount);

    const ranked = enriched.map((item, index) => ({
      ...item,
      rank: index + 1
    }));

    const totalCouples = ranked.reduce((sum, item) => sum + item.registeredCount, 0);
    const totalRevenue = ranked.reduce((sum, item) => sum + (item.totalRevenue || 0), 0);
    const activeCount = ranked.filter(m => m.status === 'ACTIVE').length;

    const responsePayload = {
      success: true,
      members: ranked,
      stats: {
        totalMembers: ranked.length,
        activeMembers: activeCount,
        totalCouples,
        totalRevenue: isSuperAdmin ? totalRevenue : undefined,
        topPerformer: ranked[0] || null
      }
    };

    team100AdminCache.set(cacheKey, { data: responsePayload, expiry: now + ADMIN_CACHE_TTL });
    res.json(responsePayload);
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
    if (denyMemberEvent(req, res, member.programId)) return;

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
    if (denyMemberEvent(req, res, programId)) return;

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
    clearTeam100Cache();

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
    if (denyMemberEvent(req, res, member.programId)) return;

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
    clearTeam100Cache();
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
    if (denyMemberEvent(req, res, member.programId)) return;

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
    clearTeam100Cache();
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

    // Check if code was transferred to or created as a Free Seat Link
    let freeSeat = null;
    try {
      freeSeat = await FreeSeatLink.findOne({
        $or: [
          { code: cleanCode.toLowerCase() },
          { code: aliasCode.toLowerCase() },
          { code: cleanCode },
          { code: aliasCode }
        ],
        status: 'ACTIVE'
      }).lean();
    } catch (_) {}

    if (freeSeat) {
      return res.json({
        success: true,
        isFreeSeat: true,
        redirectUrl: `/free-pass?code=${encodeURIComponent(freeSeat.code)}`,
        ambassador: {
          id: freeSeat._id,
          name: freeSeat.name,
          referralCode: freeSeat.code.toUpperCase(),
          programId: freeSeat.programId,
          allocatedSeats: freeSeat.maxSeats,
          registeredCount: freeSeat.usedSeats || 0,
          remainingSeats: Math.max(0, (freeSeat.maxSeats || 20) - (freeSeat.usedSeats || 0)),
          isHousefull: (freeSeat.usedSeats || 0) >= (freeSeat.maxSeats || 20),
          isOpen: (freeSeat.usedSeats || 0) < (freeSeat.maxSeats || 20),
          status: 'ACTIVE',
          isFreeSeat: true,
          freePassUrl: `/free-pass?code=${encodeURIComponent(freeSeat.code)}`
        }
      });
    }

    if (!member) {
      return res.status(404).json({ error: 'Ambassador not found.' });
    }

    if (member.status === 'TRANSFERRED') {
      return res.status(404).json({ error: 'This ambassador link has been transferred to a dedicated free tier.' });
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

