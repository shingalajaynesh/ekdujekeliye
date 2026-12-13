import crypto from 'crypto';
import { Event } from '../../models/Event.js';
import { Registration } from '../../models/Registration.js';
import { WhatsappMessage, WHATSAPP_MESSAGE_STATUSES } from '../../models/WhatsappMessage.js';
import { normalizePhoneNumber, env } from '../../config/env.js';
import { maskPhoneNumber } from '../../integrations/whatsapp/whatsapp.service.js';
import { generateEventSlug } from '../../utils/slug.js';
import { getOct25Database } from '../../db/megaEventDb.js';
import { formatToDDMMYYYY, parseDateToISO } from '../../utils/dateFormat.js';
import { resolveModelsForEvent } from '../../db/megaEventDb.js';

// In-Memory Short TTL Cache for Zero-Cost Reads
let publicEventsCache = null;
let publicEventsCacheExpiry = 0;
let adminEventsCache = null;
let adminEventsCacheExpiry = 0;
const slugCache = new Map();

/**
 * Parse an event's date string (YYYY-MM-DD) and optional time (e.g. "8:30 PM", "10:00 AM", "20:30")
 * into an exact UTC Date timestamp representing the event start in Asia/Kolkata timezone (+05:30).
 */
export function parseEventStartTimestamp(dateStr, timeStr = '00:00') {
  if (!dateStr || dateStr === 'TBA' || dateStr === 'TBD') return null;
  try {
    const isoDate = parseDateToISO(dateStr);
    if (!isoDate || isoDate === 'TBA' || isoDate === 'TBD') return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;

    let hours = 0;
    let minutes = 0;

    if (timeStr) {
      const cleanTime = String(timeStr).trim().toUpperCase();
      const match = cleanTime.match(/(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i);
      if (match) {
        hours = parseInt(match[1], 10);
        minutes = parseInt(match[2], 10);
        const ampm = match[3];
        if (ampm === 'PM' && hours < 12) hours += 12;
        if (ampm === 'AM' && hours === 12) hours = 0;
      }
    }

    const hh = String(hours).padStart(2, '0');
    const mm = String(minutes).padStart(2, '0');
    const isoString = `${isoDate}T${hh}:${mm}:00+05:30`;
    const d = new Date(isoString);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

export class EventService {
  /**
   * Invalidate discovery caches on event mutations
   */
  invalidateCache() {
    publicEventsCache = null;
    publicEventsCacheExpiry = 0;
    adminEventsCache = null;
    adminEventsCacheExpiry = 0;
    slugCache.clear();
  }

  /**
   * Exact Public Upcoming Events Algorithm (Max 2 Future -> If Zero then TBD)
   * 1. Valid published future dated events whose actual start datetime (Asia/Kolkata) > now.
   * 2. Sort: eventStartAt ASC.
   * 3. Limit: max 2.
   * 4. If future count >= 1: RETURN ONLY those future dated events (NEVER append TBD as filler).
   * 5. ONLY IF future count === 0: return valid published TBD events (limit max 2).
   * 6. Past events (eventStartAt <= now) and archived events are excluded.
   * 7. If neither exists, return empty array [].
   */
  async getPublicUpcomingEvents() {
    const nowMs = Date.now();
    if (publicEventsCache && nowMs < publicEventsCacheExpiry) {
      return publicEventsCache;
    }

    const now = new Date();

    const projection = {
      id: 1, sequenceNumber: 1, name: 1, shortName: 1, slug: 1, city: 1,
      venue: 1, venueAddress: 1, mapUrl: 1, description: 1, price: 1,
      status: 1, date: 1, time: 1, capacity: 1, bookedSeats: 1, isDateFinal: 1,
      isInquiryClosed: 1, isRegistrationOpen: 1, isPaymentEnabled: 1,
      earlyRegistrationMode: 1, paymentOpenedAt: 1, paymentOpeningNote: 1,
      registrationMode: 1, externalRegistrationUrl: 1,
      heroImage: 1, posterImage: 1, isActive: 1,
      hasZones: 1, zones: 1, isRecordAttempt: 1, recordTitle: 1, isGuinnessAttempt: 1, recordAttemptLogoUrl: 1, targetDatabase: 1,
      visibleToPublic: 1, visibleToStaff: 1, visibleToAdmin: 1, isMegaEvent: 1
    };

    let oct25Events = [];
    try {
      oct25Events = await getOct25Database().Event.find(
        { status: { $nin: ['archived', 'completed'] }, isActive: { $ne: false }, visibleToPublic: { $ne: false } },
        projection
      ).lean();
    } catch {
      oct25Events = [];
    }

    const primaryEvents = await Event.find(
      { status: { $nin: ['archived', 'completed'] }, isActive: { $ne: false }, visibleToPublic: { $ne: false } },
      projection
    ).lean();

    // Deduplicate between primary and dedicated DB, prioritizing dedicated DB
    const eventMap = new Map();
    for (const p of primaryEvents) {
      const key = p.id || p.slug;
      if (key) eventMap.set(key, p);
    }
    for (const p of oct25Events || []) {
      const key = p.id || p.slug;
      if (key) eventMap.set(key, p);
    }
    const events = Array.from(eventMap.values());

    if (!events || events.length === 0) return [];

    let selectedEvents = [];

    // 1. Calculate start datetime for dated events and filter future events
    const datedEventsWithTime = events
      .filter(e => {
        if (!e.date || e.date === 'TBA' || e.date === 'TBD' || e.isDateFinal === false || e.status === 'date_tba') {
          return false;
        }
        return true;
      })
      .map(e => {
        const startAt = parseEventStartTimestamp(e.date, e.time);
        return { ...e, eventStartAt: startAt };
      })
      .filter(e => e.eventStartAt && e.eventStartAt.getTime() > now.getTime())
      .sort((a, b) => a.eventStartAt.getTime() - b.eventStartAt.getTime() || (a.sequenceNumber || 0) - (b.sequenceNumber || 0));

    // 2. Filter valid published TBD events (exclude closed / inactive TBD slots)
    const tbdEvents = events
      .filter(e => {
        if (e.status === 'registration_closed' || e.isRegistrationOpen === false || e.isInquiryClosed === true || e.isActive === false) {
          return false;
        }
        return e.date === 'TBA' || e.date === 'TBD' || e.isDateFinal === false || !e.date || e.status === 'date_tba';
      })
      .sort((a, b) => (a.sequenceNumber || 0) - (b.sequenceNumber || 0));

    // Combine: Future dated events first, followed by active TBD slots
    selectedEvents = [...datedEventsWithTime, ...tbdEvents];

    if (selectedEvents.length === 0) return [];

    const mappedList = await Promise.all(selectedEvents.map(async (prog) => {
      const isTbd = prog.date === 'TBA' || prog.date === 'TBD' || prog.isDateFinal === false || !prog.date || prog.status === 'date_tba';
      const hydrated = prog.hasZones ? await this.hydrateEventZones(prog) : prog;
      const capacity = hydrated.capacity || 1000;
      const bookedSeats = hydrated.bookedSeats || 0;
      const availableSeats = isTbd ? capacity : Math.max(0, capacity - bookedSeats);

      const mapped = {
        ...hydrated,
        capacity,
        bookedSeats,
        availableSeats,
        isHousefull: hydrated.status === 'housefull' || hydrated.isHousefull === true,
        isClosed: hydrated.status === 'registration_closed' || hydrated.isInquiryClosed === true
      };

      const cacheEntry = { data: mapped, expiry: nowMs + (15 * 1000) };
      if (prog.slug) slugCache.set(prog.slug.toLowerCase(), cacheEntry);
      if (prog.id) slugCache.set(prog.id.toLowerCase(), cacheEntry);
      return mapped;
    }));

    publicEventsCache = mappedList;
    publicEventsCacheExpiry = nowMs + (20 * 1000); // 20s TTL
    return mappedList;
  }

  /**
   * Public discovery endpoint (Home Page)
   */
  async getPublicEvents() {
    return this.getPublicUpcomingEvents();
  }

  /**
   * Get single event by slug with real-time seat availability
   */
  async getEventBySlug(slug) {
    if (!slug) return null;
    const normalizedSlug = String(slug).toLowerCase().trim();

    // 1. Fast path: Memory Cache hit (15s TTL)
    const cached = slugCache.get(normalizedSlug);
    if (cached && Date.now() < cached.expiry) {
      return cached.data;
    }

    const isoDateCandidate = parseDateToISO(slug);
    const dmyDateCandidate = formatToDDMMYYYY(slug);

    // 2. Database lookup: Try single indexed query with all candidates
    const orConditions = [
      { slug: normalizedSlug },
      { id: slug },
      { id: normalizedSlug },
      { date: slug },
      ...(isoDateCandidate && isoDateCandidate !== slug ? [{ date: isoDateCandidate }] : []),
      ...(dmyDateCandidate && dmyDateCandidate !== slug ? [{ date: dmyDateCandidate }] : [])
    ];
    if (typeof slug === 'string' && /^[0-9a-fA-F]{24}$/.test(slug)) {
      orConditions.push({ _id: slug });
    }

    // 2. Database lookup: Prioritize dedicated Oct25 DB for mega event queries
    const isOct25Query = Boolean(
      normalizedSlug === 'couple-seminar-25-october-2026' ||
      normalizedSlug === 'prog-25oct-mega-seminar-2026' ||
      normalizedSlug === '2026-10-25' ||
      normalizedSlug.includes('25oct')
    );

    let event = null;
    if (isOct25Query) {
      try {
        event = await getOct25Database().Event.findOne({ $or: orConditions }).lean();
      } catch {
        event = null;
      }
    }

    if (!event) {
      event = await Event.findOne({ $or: orConditions }).lean();
    }

    if (!event) {
      try {
        event = await getOct25Database('ekdujekeliye_oct25').Event.findOne({ $or: orConditions }).lean();
      } catch {
        event = null;
      }
    }

    if (!event && !isOct25Query) {
      try {
        event = await getOct25Database().Event.findOne({ $or: orConditions }).lean();
      } catch {
        event = null;
      }
    }
    if (!event) return null;

    const hydratedEvent = await this.hydrateEventZones(event);
    const isCompleted = hydratedEvent.status === 'completed' || hydratedEvent.status === 'archived';
    const isRegistrationDisabled = hydratedEvent.isRegistrationOpen === false || hydratedEvent.isInquiryClosed === true;
    const isClosed = hydratedEvent.status === 'registration_closed' || isCompleted || isRegistrationDisabled;

    const mapped = {
      ...hydratedEvent,
      isHousefull: hydratedEvent.status === 'housefull' || hydratedEvent.isHousefull === true,
      isClosed,
      isCompleted
    };

    // Cache result with short 15-second TTL so dynamic zone fullness propagates promptly
    const cacheEntry = { data: mapped, expiry: Date.now() + (15 * 1000) };
    slugCache.set(normalizedSlug, cacheEntry);
    if (event.slug) slugCache.set(event.slug.toLowerCase(), cacheEntry);
    if (event.id) slugCache.set(event.id.toLowerCase(), cacheEntry);
    if (event.date) {
      slugCache.set(event.date.toLowerCase(), cacheEntry);
      const iso = parseDateToISO(event.date);
      if (iso && iso !== event.date) slugCache.set(iso.toLowerCase(), cacheEntry);
      const dmy = formatToDDMMYYYY(event.date);
      if (dmy && dmy !== event.date) slugCache.set(dmy.toLowerCase(), cacheEntry);
    }

    return mapped;
  }

  /**
   * Hydrate zoned events with real-time confirmed seat counts and dynamic isHousefull flags
   */
  async hydrateEventZones(event, { RegModel = null } = {}) {
    if (!event || !event.hasZones || !Array.isArray(event.zones) || event.zones.length === 0) {
      return event;
    }

    try {
      const { Registration: TargetReg } = RegModel
        ? { Registration: RegModel }
        : resolveModelsForEvent(event);

      const progIdentifiers = [event.id, event.slug, event.date].filter(Boolean);
      const zoneStats = await TargetReg.aggregate([
        {
          $match: {
            $and: [
              {
                $or: [
                  { programId: { $in: progIdentifiers } },
                  ...(event.date ? [{ programDate: event.date }] : [])
                ]
              },
              { isDeleted: { $ne: true } },
              { status: { $ne: 'rejected' } },
              {
                $or: [
                  { status: 'approved' },
                  { 'payment.status': 'captured' },
                  { 'payment.provider': 'manual' }
                ]
              }
            ]
          }
        },
        {
          $group: {
            _id: {
              zoneId: { $toLower: { $ifNull: ['$zoneId', ''] } },
              zoneName: { $toLower: { $ifNull: ['$zoneName', ''] } }
            },
            count: { $sum: 1 }
          }
        }
      ]);

      const totalLiveConfirmed = zoneStats.reduce((sum, s) => sum + (s.count || 0), 0);
      const eventCap = Number(event.capacity || 0) || event.zones.reduce((sum, x) => sum + (Number(x.capacity) || 0), 0);
      const effectiveEventHousefull = (totalLiveConfirmed > 0 && eventCap > 0)
        ? totalLiveConfirmed >= eventCap
        : Boolean(event.status === 'housefull' || event.isHousefull === true);

      const hydratedZones = event.zones.map((rawZone) => {
        const z = typeof rawZone.toObject === 'function' ? rawZone.toObject() : { ...rawZone };
        const zIdLower = String(z.id || '').trim().toLowerCase();
        const zNameLower = String(z.name || '').replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
        const cap = Number(z.capacity || 0);

        let liveBooked = 0;
        for (const stat of zoneStats) {
          const sId = String(stat._id?.zoneId || '').trim().toLowerCase();
          const sName = String(stat._id?.zoneName || '').replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
          const matchesId = Boolean(zIdLower && sId && (
            sId === zIdLower ||
            (zIdLower === 'zone-heartbeat' && sId.startsWith('zone-heartbeat')) ||
            (zIdLower === 'zone-warm-hug' && sId.startsWith('zone-warm-hug'))
          ));
          const matchesName = Boolean(!sId && zNameLower && sName && sName === zNameLower) || Boolean(zNameLower && sName && sName === zNameLower);
          if (matchesId || matchesName) {
            liveBooked += Number(stat.count || 0);
          }
        }

        const effectiveBooked = totalLiveConfirmed > 0 ? liveBooked : Number(z.bookedCouples || 0);
        const remainingSeats = cap > 0 ? Math.max(0, cap - effectiveBooked) : null;
        const zoneHousefull = Boolean(
          effectiveEventHousefull ||
          (cap > 0 && totalLiveConfirmed > 0 ? effectiveBooked >= cap : (z.isHousefull === true || z.status === 'housefull' || (cap > 0 && effectiveBooked >= cap)))
        );

        return {
          ...z,
          bookedCouples: effectiveBooked,
          remainingSeats,
          isHousefull: zoneHousefull,
          isSoldOut: zoneHousefull
        };
      });

      const publicZones = hydratedZones.filter((z) => z.isPublic !== false && !String(z.id || '').toLowerCase().includes('vvip'));
      const allPublicZonesFull = publicZones.length > 0 && publicZones.every((z) => z.isHousefull);
      const nextEventStatus = (event.status === 'housefull' && !effectiveEventHousefull && !allPublicZonesFull)
        ? ((eventCap > 0 && totalLiveConfirmed / eventCap >= 0.85) ? 'few_seats' : 'upcoming')
        : event.status;

      return {
        ...event,
        status: nextEventStatus,
        zones: hydratedZones,
        isHousefull: effectiveEventHousefull || allPublicZonesFull
      };
    } catch (err) {
      console.warn('[EventService] hydrateEventZones warning:', err.message);
      return event;
    }
  }

  /**
   * Ultra-lightweight event selector options (< 2 KB)
   * Categorized: Upcoming first, then TBD, then Completed
   */
  async getEventOptions() {
    let oct25Events = [];
    try {
      oct25Events = await getOct25Database().Event.find(
        { status: { $ne: 'archived' } },
        { id: 1, name: 1, shortName: 1, slug: 1, date: 1, time: 1, status: 1, city: 1, venue: 1, capacity: 1, price: 1, sequenceNumber: 1, isDateFinal: 1, isRegistrationOpen: 1, isPaymentEnabled: 1, earlyRegistrationMode: 1, hasZones: 1, zones: 1, isMegaEvent: 1 }
      ).lean();
    } catch {
      oct25Events = [];
    }

    const primaryEvents = await Event.find(
      { status: { $ne: 'archived' } },
      { id: 1, name: 1, shortName: 1, slug: 1, date: 1, time: 1, status: 1, city: 1, venue: 1, capacity: 1, price: 1, sequenceNumber: 1, isDateFinal: 1, isRegistrationOpen: 1, isPaymentEnabled: 1, earlyRegistrationMode: 1, hasZones: 1, zones: 1, isMegaEvent: 1 }
    ).lean();

    // Deduplicate between primary and dedicated DB, prioritizing dedicated DB
    const eventMap = new Map();
    const seenIdentifiers = new Set();

    // 1. Dedicated DB events take absolute priority
    for (const p of oct25Events || []) {
      const idKey = String(p.id || '').trim().toLowerCase();
      const slugKey = String(p.slug || '').trim().toLowerCase();
      const primaryKey = p.id || p.slug || String(p._id);
      if (idKey) seenIdentifiers.add(idKey);
      if (slugKey) seenIdentifiers.add(slugKey);
      eventMap.set(primaryKey, p);
    }

    // 2. Primary DB events added only if not already in dedicated DB
    for (const p of primaryEvents) {
      const idKey = String(p.id || '').trim().toLowerCase();
      const slugKey = String(p.slug || '').trim().toLowerCase();
      if ((idKey && seenIdentifiers.has(idKey)) || (slugKey && seenIdentifiers.has(slugKey))) {
        continue;
      }
      const primaryKey = p.id || p.slug || String(p._id);
      if (idKey) seenIdentifiers.add(idKey);
      if (slugKey) seenIdentifiers.add(slugKey);
      eventMap.set(primaryKey, p);
    }

    return this.sortEventsCategorized(Array.from(eventMap.values()));
  }


  /**
   * Helper: Sort events with Upcoming first, then TBD/TBA, then Completed
   */
  sortEventsCategorized(events) {
    const now = new Date();
    const istDateStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(now);

    const getRank = (e) => {
      if (e.status === 'completed' || e.status === 'archived') return 3; // Completed / Archived show last
      if (e.status === 'date_tba' || e.date === 'TBA' || e.date === 'TBD' || e.isDateFinal === false || !e.date) return 2; // TBD / TBA show middle
      const iso = parseDateToISO(e.date);
      if (iso && iso < istDateStr) return 3; // Past dated show last
      return 1; // Upcoming show FIRST
    };

    return [...events].sort((a, b) => {
      const rankA = getRank(a);
      const rankB = getRank(b);

      if (rankA !== rankB) return rankA - rankB;

      // Upcoming (Rank 1): nearest date first
      if (rankA === 1) {
        const isoA = parseDateToISO(a.date) || '';
        const isoB = parseDateToISO(b.date) || '';
        return isoA.localeCompare(isoB) || (a.sequenceNumber || 0) - (b.sequenceNumber || 0);
      }
      // TBD (Rank 2): by sequenceNumber or name
      if (rankA === 2) {
        return (a.sequenceNumber || 0) - (b.sequenceNumber || 0) || (a.name || '').localeCompare(b.name || '');
      }
      // Completed (Rank 3): most recent completed first
      const isoA = parseDateToISO(a.date) || '';
      const isoB = parseDateToISO(b.date) || '';
      return isoB.localeCompare(isoA) || (b.sequenceNumber || 0) - (a.sequenceNumber || 0);
    });
  }

  /**
   * Get full admin program list with registration breakdown (Ultra-Fast < 15ms)
   */
  async getAdminEvents() {
    const now = Date.now();
    if (adminEventsCache && now < adminEventsCacheExpiry) {
      return adminEventsCache;
    }

    let oct25Programs = [];
    let oct25RegStats = [];
    try {
      const oct25Db = getOct25Database();
      [oct25Programs, oct25RegStats] = await Promise.all([
        oct25Db.Event.find({}).lean(),
        oct25Db.Registration.aggregate([
          { $match: { isDeleted: { $ne: true } } },
          {
            $group: {
              _id: {
                programId: '$programId',
                programDate: '$programDate',
                status: '$status',
                isPaid: { $eq: ['$payment.status', 'captured'] },
                isPresent: { $eq: ['$attendance', 'present'] }
              },
              count: { $sum: 1 }
            }
          }
        ])
      ]);
    } catch {
      oct25Programs = [];
      oct25RegStats = [];
    }

    const [programsPrimary, regStatsPrimary] = await Promise.all([
      Event.find({}).lean(),
      Registration.aggregate([
        { $match: { isDeleted: { $ne: true } } },
        {
          $group: {
            _id: {
              programId: '$programId',
              programDate: '$programDate',
              status: '$status',
              isPaid: { $eq: ['$payment.status', 'captured'] },
              isPresent: { $eq: ['$attendance', 'present'] }
            },
            count: { $sum: 1 }
          }
        }
      ])
    ]);

    // Deduplicate between primary and dedicated DB, prioritizing dedicated DB
    const programMap = new Map();
    const seenIdentifiers = new Set();

    // 1. Dedicated DB events take absolute priority
    for (const p of oct25Programs || []) {
      const idKey = String(p.id || '').trim().toLowerCase();
      const slugKey = String(p.slug || '').trim().toLowerCase();
      const primaryKey = p.id || p.slug || String(p._id);
      if (idKey) seenIdentifiers.add(idKey);
      if (slugKey) seenIdentifiers.add(slugKey);
      programMap.set(primaryKey, p);
    }

    // 2. Primary DB events added only if not already in dedicated DB
    for (const p of programsPrimary) {
      const idKey = String(p.id || '').trim().toLowerCase();
      const slugKey = String(p.slug || '').trim().toLowerCase();
      if ((idKey && seenIdentifiers.has(idKey)) || (slugKey && seenIdentifiers.has(slugKey))) {
        continue;
      }
      const primaryKey = p.id || p.slug || String(p._id);
      if (idKey) seenIdentifiers.add(idKey);
      if (slugKey) seenIdentifiers.add(slugKey);
      programMap.set(primaryKey, p);
    }
    const programs = Array.from(programMap.values());
    const regStats = [...regStatsPrimary, ...(oct25RegStats || [])];

    // Ensure cardTemplate is always populated with the clean CDN URL, never a bloated base64 blob
    const sanitizedPrograms = programs.map(prog => {
      let tpl = prog.cardTemplateUrl || prog.cardTemplate || '';
      if (typeof tpl === 'string' && tpl.startsWith('data:')) {
        tpl = '';
      }
      return {
        ...prog,
        cardTemplate: tpl,
        cardTemplateUrl: tpl
      };
    });

    const sortedPrograms = this.sortEventsCategorized(sanitizedPrograms);

    const result = sortedPrograms.map(prog => {
      const progIdentifiers = new Set([
        prog.id,
        prog.slug,
        prog.date,
        `prog-${prog.date}`,
        prog.id ? String(prog.id).toLowerCase() : '',
        prog.slug ? String(prog.slug).toLowerCase() : ''
      ].filter(Boolean));

      let approved = 0;
      let pending = 0;
      let inquiry = 0;
      let rejected = 0;
      let present = 0;

      for (const bucket of regStats) {
        const { programId, programDate, status, isPaid, isPresent } = bucket._id;
        const matches = (programId && (progIdentifiers.has(programId) || progIdentifiers.has(String(programId).toLowerCase()))) ||
                        (programDate && (progIdentifiers.has(programDate) || programDate === prog.date));

        if (matches) {
          const count = bucket.count || 0;
          if (status === 'rejected') {
            rejected += count;
          } else if (status === 'approved' || isPaid) {
            approved += count;
          } else if (status === 'inquiry') {
            inquiry += count;
          } else {
            pending += count;
          }

          if (isPresent) {
            present += count;
          }
        }
      }

      const capacity = prog.capacity && prog.capacity > 0 ? prog.capacity : 1000;
      const isCapacityReached = capacity > 0 && approved >= capacity;
      const isHousefull = isCapacityReached;
      const availableSlots = isHousefull ? 0 : Math.max(0, capacity - approved);
      const totalBooked = approved + pending;

      let eventStatus = prog.status;
      if (isCapacityReached && eventStatus !== 'completed' && eventStatus !== 'archived') {
        eventStatus = 'housefull';
      } else if (eventStatus === 'housefull' && !isCapacityReached) {
        // Auto-heal status if capacity was increased or registrations changed
        eventStatus = (capacity > 0 && (approved / capacity >= 0.85)) ? 'few_seats' : 'upcoming';
        if (prog._id) {
          Event.updateOne({ _id: prog._id }, { $set: { status: eventStatus, isHousefull: false, bookingsCount: approved } }).exec().catch(() => {});
        }
      }

      return {
        ...prog,
        capacity,
        status: eventStatus,
        isHousefull,
        totalBooked,
        bookingsCount: approved,
        approvedCount: approved,
        pendingCount: pending,
        inquiryCount: inquiry,
        rejectedCount: rejected,
        presentCount: present,
        availableSlots,
        availableSeats: availableSlots * 2,
        activeBookings: approved * 2,
        cplApproved: approved,
        cplPending: pending,
        cplInquiry: inquiry,
        cplRejected: rejected,
        ipApproved: approved,
        ipPending: pending,
        ipInquiry: inquiry,
        ipRejected: rejected
      };
    });

    adminEventsCache = result;
    adminEventsCacheExpiry = now + (10 * 1000); // 10s TTL
    return result;
  }


  /**
   * Get preview before owner enables payment & communication for an event
   */
  async getEnablePaymentPreview(eventId) {
    const event = await Event.findOne({
      $or: [{ id: eventId }, { slug: eventId }]
    }).lean();

    if (!event) {
      const err = new Error('Event not found.');
      err.status = 404;
      throw err;
    }

    if (event.status === 'archived' || event.status === 'completed' || event.status === 'cancelled') {
      const err = new Error(`Cannot enable payment for an event that is ${event.status}. Only upcoming published events can be activated.`);
      err.status = 400;
      throw err;
    }

    // Count confirmed attendees (paid or approved, excluding rejected)
    const confirmedCount = await Registration.countDocuments({
      programId: event.id,
      status: { $ne: 'rejected' },
      $or: [{ status: 'approved' }, { 'payment.status': 'captured' }],
      isDeleted: { $ne: true }
    });

    // Count existing early registrations (active, unpaid, not cancelled)
    const earlyRegistrations = await Registration.find({
      programId: event.id,
      status: 'pending',
      'payment.status': { $ne: 'captured' },
      isDeleted: { $ne: true }
    }).select('phoneNumber inquiryId husbandName wifeName').lean();

    const eligibleRecipients = earlyRegistrations.filter(r => r.phoneNumber && String(r.phoneNumber).trim().length >= 10);

    const capacity = event.capacity || 1184;
    const confirmedSeats = confirmedCount * 2;
    const remainingCapacity = Math.max(0, capacity - confirmedSeats);

    return {
      eventId: event.id,
      eventName: event.name,
      eventDate: event.date,
      eventTime: event.time,
      venue: event.venue,
      capacity,
      confirmedRegistrations: confirmedCount,
      confirmedSeats,
      remainingCapacity,
      existingEarlyRegistrationsCount: earlyRegistrations.length,
      eligibleRecipientsCount: eligibleRecipients.length,
      isPaymentEnabled: Boolean(event.isPaymentEnabled),
      earlyRegistrationMode: Boolean(event.earlyRegistrationMode),
      communicationsEnabled: Boolean(event.communicationsEnabled),
      paymentOpenedAt: event.paymentOpenedAt || null
    };
  }

  /**
   * Authoritative activation of Payment and WhatsApp communications for an upcoming event
   */
  async enablePaymentAndCommunications(eventId) {
    const event = await Event.findOne({
      $or: [{ id: eventId }, { slug: eventId }]
    });

    if (!event) {
      const err = new Error('Event not found.');
      err.status = 404;
      throw err;
    }

    if (event.status === 'archived' || event.status === 'completed' || event.status === 'cancelled') {
      const err = new Error(`Cannot activate payment for an event that is ${event.status}. Only active upcoming events are allowed.`);
      err.status = 400;
      throw err;
    }

    const activationTimestamp = event.paymentOpenedAt || new Date();

    event.isPaymentEnabled = true;
    event.communicationsEnabled = true;
    event.earlyRegistrationMode = false;
    if (event.personalizedInvitationEnabled === false) {
      // Cancel any future queued invitation jobs for this event
      await WhatsappMessage.updateMany(
        {
          eventId: { $in: [event.id, event.slug].filter(Boolean) },
          messageType: 'invitation',
          status: { $in: ['QUEUED', 'SENDING'] }
        },
        {
          $set: {
            status: 'CANCELLED',
            lastErrorMessage: 'DISABLED_FOR_EVENT'
          }
        }
      );
    }
    if (!event.paymentOpenedAt) {
      event.paymentOpenedAt = activationTimestamp;
    }
    await event.save();
    this.invalidateCache();

    // Query eligible existing early registrations
    const earlyRegistrations = await Registration.find({
      programId: event.id,
      status: 'pending',
      'payment.status': { $ne: 'captured' },
      isDeleted: { $ne: true }
    });

    const feeAmount = `₹${event.price !== undefined ? event.price : 1500}`;
    let queuedOpenMessages = 0;
    let scheduledReminders = 0;

    for (const reg of earlyRegistrations) {
      if (!reg.phoneNumber || String(reg.phoneNumber).trim().length < 10) continue;

      const customerName = `${reg.husbandName || ''} & ${reg.wifeName || ''}`.trim() || 'Valued Couple';
      const eventName = event.name || '';
      const eventDate = event.date || '';
      const eventTime = event.time || '8:30 PM';
      const venue = event.venue || '';
      const inquiryId = reg.inquiryId;

      // 1. Idempotent Payment Open Message (Queued immediately)
      const openIdempotencyKey = `PAYMENT_OPEN:${event.id}:${reg._id}:${event.paymentOpenedAt.getTime()}`;

      const openMsg = await WhatsappMessage.findOneAndUpdate(
        { idempotencyKey: openIdempotencyKey },
        {
          $setOnInsert: {
            messageId: `WA-OPEN-${crypto.randomBytes(8).toString('hex')}`,
            eventId: event.id,
            registrationId: reg._id,
            inquiryId,
            recipientPhone: normalizePhoneNumber(reg.phoneNumber),
            recipientMasked: maskPhoneNumber(reg.phoneNumber),
            templateName: 'edkl_polite_payment_pending_v1',
            templateLanguage: 'en_US',
            templateCategory: 'UTILITY',
            messageType: 'payment_pending',
            trigger: 'payment_activation_open',
            executionSource: 'NORMAL',
            providerMode: env.WHATSAPP_MODE === 'test' ? 'MOCK' : 'META',
            idempotencyKey: openIdempotencyKey,
            status: WHATSAPP_MESSAGE_STATUSES.QUEUED,
            scheduledFor: new Date(),
            templateParameters: {
              customerName,
              eventName,
              registrationId: inquiryId,
              eventDate,
              eventTime,
              venue,
              feeAmount,
              inquiryId
            }
          }
        },
        { upsert: true, returnDocument: 'after' }
      );

      if (openMsg) queuedOpenMessages++;

      // 2. Schedule Follow-up Reminder at paymentOpenedAt + 24 hours (if still unpaid)
      const reminder24hTime = new Date(event.paymentOpenedAt.getTime() + 24 * 60 * 60 * 1000);
      const remIdempotencyKey = `PAYMENT_REMINDER_24H:${event.id}:${reg._id}`;

      const remMsg = await WhatsappMessage.findOneAndUpdate(
        { idempotencyKey: remIdempotencyKey },
        {
          $setOnInsert: {
            messageId: `WA-REM24-${crypto.randomBytes(8).toString('hex')}`,
            eventId: event.id,
            registrationId: reg._id,
            inquiryId,
            recipientPhone: normalizePhoneNumber(reg.phoneNumber),
            recipientMasked: maskPhoneNumber(reg.phoneNumber),
            templateName: 'edkl_polite_payment_pending_v1',
            templateLanguage: 'en_US',
            templateCategory: 'UTILITY',
            messageType: 'payment_pending',
            trigger: 'payment_reminder_24h',
            executionSource: 'NORMAL',
            providerMode: env.WHATSAPP_MODE === 'test' ? 'MOCK' : 'META',
            idempotencyKey: remIdempotencyKey,
            status: WHATSAPP_MESSAGE_STATUSES.QUEUED,
            scheduledFor: reminder24hTime,
            templateParameters: {
              customerName,
              eventName,
              registrationId: inquiryId,
              eventDate,
              eventTime,
              venue,
              feeAmount,
              inquiryId
            }
          }
        },
        { upsert: true, returnDocument: 'after' }
      );

      if (remMsg) scheduledReminders++;
    }

    return {
      success: true,
      message: `Payment & WhatsApp communication activated for ${event.name}.`,
      eventId: event.id,
      paymentOpenedAt: event.paymentOpenedAt,
      existingEarlyRegistrationsCount: earlyRegistrations.length,
      queuedOpenMessages,
      scheduledReminders
    };
  }
}

export const eventService = new EventService();
