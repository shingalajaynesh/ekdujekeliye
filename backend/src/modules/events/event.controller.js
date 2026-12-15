import { eventService } from './event.service.js';
import { Event } from '../../models/Event.js';
import { Registration } from '../../models/Registration.js';
import { WhatsappMessage } from '../../models/WhatsappMessage.js';
import { generateEventSlug } from '../../utils/slug.js';
import { storageService } from '../../services/storage.service.js';
import { invalidateDashboardCache } from '../admin/admin.controller.js';
import { clearSubmissionsCache } from '../registrations/admin-registration.controller.js';
import { getOct25Database, resolveEventInquiryPrefix } from '../../db/megaEventDb.js';
import { env } from '../../config/env.js';
import { parseDateToISO } from '../../utils/dateFormat.js';
import { invitationCardService } from '../../services/invitationCard.service.js';
import { optimizeOverlayToWebp } from '../event-card/eventCard.service.js';
import { isEventAllowedForUser } from '../../middleware/auth.js';
import { recordAuditLog } from '../../services/auditLog.service.js';
import { validateZoneEdits, loadZoneUsage } from '../../policies/zoneEdit.policy.js';

export const getPublicEvents = async (req, res) => {
  try {
    const events = await eventService.getPublicEvents();
    res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=30, stale-while-revalidate=120');
    res.json(events);
  } catch (err) {
    console.error('[getPublicEvents Error]:', err);
    res.status(500).json({ error: 'Server error fetching events.', details: err.message });
  }
};

export const getEventBySlug = async (req, res) => {
  try {
    const event = await eventService.getEventBySlug(req.params.slug);
    if (!event) return res.status(404).json({ error: 'Event not found.' });
    res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=30, stale-while-revalidate=120');
    res.json(event);
  } catch (err) {
    console.error('[getEventBySlug Error]:', err);
    res.status(500).json({ error: 'Server error fetching event details.', details: err.message });
  }
};

export const getEventOptions = async (req, res) => {
  try {
    const options = await eventService.getEventOptions();
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.json(options);
  } catch (err) {
    console.error('[getEventOptions Error]:', err);
    res.status(500).json({ error: 'Server error fetching event options.', details: err.message });
  }
};

export const getAdminEvents = async (req, res) => {
  try {
    const isExplicitAdminRoute = req.baseUrl?.includes('/admin') || req.path?.includes('/summary');
    if (!req.user || !req.user.authenticated) {
      if (isExplicitAdminRoute) {
        return res.status(req.authError?.status || 401).json({
          error: req.authError?.error || 'Unauthorized. Administrator credentials required.',
          code: req.authError?.code
        });
      }
      return await getPublicEvents(req, res);
    }
    const events = await eventService.getAdminEvents();
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    // Root business boundary: Enforce event scoping by role + per-user assignedEvents
    const userRole = req.user?.role;
    if (userRole === 'STAFF') {
      const staffEvents = events.filter((e) => e.visibleToStaff === true && isEventAllowedForUser(req.user, e));
      return res.json(staffEvents);
    }
    if (userRole === 'EVENT_ADMIN') {
      const adminEvents = events.filter((e) => e.visibleToAdmin !== false && isEventAllowedForUser(req.user, e));
      return res.json(adminEvents);
    }

    return res.json(events);
  } catch (err) {
    console.error('[getAdminEvents Error]:', err);
    res.status(500).json({ error: 'Server error fetching admin events.', details: err.message });
  }
};

export const createEvent = async (req, res) => {
  const {
    name,
    shortName,
    date,
    time,
    capacity,
    price,
    currency,
    city,
    venue,
    venueAddress,
    mapUrl,
    description,
    headline,
    subheadline,
    highlights,
    instructions,
    heroImage,
    posterImage,
    contactPhone,
    contactWhatsapp,
    contactEmail,
    speakerName,
    speakerTitle,
    speakerImage,
    speakerBio,
    ctaLabel,
    passTitle,
    passInstructions,
    seoTitle,
    seoDescription,
    registrationMode,
    externalRegistrationUrl,
    featured,
    sortOrder,
    status,
    isDateFinal,
    isInquiryClosed,
    personalizedInvitationEnabled,
    cardTemplate,
    cardTemplateUrl,
    photoShape,
    heartX,
    heartY,
    heartWidth,
    heartHeight,
    photoZoom,
    photoOffsetY,
    idBoxX,
    idBoxY,
    idBoxWidth,
    idBoxHeight,
    idBoxColor,
    photoLink,
    visibleToPublic,
    visibleToStaff,
    visibleToAdmin,
    isRegistrationOpen,
    isPaymentEnabled,
    communicationsEnabled,
    earlyRegistrationMode,
    paymentOpeningNote,
    paymentAccount
  } = req.body;

  if (!name || !date || !capacity) {
    return res.status(400).json({ error: 'Name, date, and capacity are required.' });
  }

  try {
    const maxProg = await Event.findOne({ sequenceNumber: { $exists: true } }).sort({ sequenceNumber: -1 });
    const sequenceNumber = maxProg && maxProg.sequenceNumber ? maxProg.sequenceNumber + 1 : 1;

    let slug = req.body.slug ? req.body.slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') : generateEventSlug(name, city, date);
    const existingSlug = await Event.findOne({ slug });
    if (existingSlug) slug = `${slug}-${Date.now().toString().slice(-4)}`;

    const isOct25 = Boolean(env.OCT25_DB_NAME && req.body.targetDatabase === env.OCT25_DB_NAME);
    const EventModelToUse = isOct25 ? getOct25Database().Event : Event;

    const cleanCardTpl = String(cardTemplate || cardTemplateUrl || '').trim();
    const id = `prog-${Date.now()}`;
    const newEvent = new EventModelToUse({
      id,
      sequenceNumber,
      name,
      shortName: shortName || '',
      slug,
      city: city || '',
      venue: venue || '',
      venueAddress: venueAddress || '',
      mapUrl: mapUrl || '',
      description: description || '',
      headline: headline || '',
      subheadline: subheadline || '',
      highlights: Array.isArray(highlights) ? highlights : [],
      instructions: instructions || '',
      heroImage: heroImage || '',
      posterImage: posterImage || '',
      cardTemplate: cleanCardTpl || null,
      cardTemplateUrl: cleanCardTpl,
      price: price !== undefined ? Number(price) : 1500,
      currency: currency || 'INR',
      contactPhone: contactPhone || '',
      contactWhatsapp: contactWhatsapp || '',
      contactEmail: contactEmail || '',
      speakerName: speakerName || '',
      speakerTitle: speakerTitle || '',
      speakerImage: speakerImage || '',
      speakerBio: speakerBio || '',
      ctaLabel: ctaLabel || '',
      passTitle: passTitle || '',
      passInstructions: passInstructions || '',
      seoTitle: seoTitle || '',
      seoDescription: seoDescription || '',
      status: status || 'upcoming',
      registrationMode: registrationMode || 'internal',
      externalRegistrationUrl: externalRegistrationUrl || '',
      featured: featured === true || featured === 'true',
      sortOrder: sortOrder ? Number(sortOrder) : 0,
      date: parseDateToISO(date),
      time: time || '8:30 PM',
      capacity: Number(capacity),
      isDateFinal: isDateFinal !== undefined ? (isDateFinal === true || isDateFinal === 'true') : true,
      isInquiryClosed: isInquiryClosed === true || isInquiryClosed === 'true',
      isRegistrationOpen: isRegistrationOpen !== undefined ? (isRegistrationOpen === true || isRegistrationOpen === 'true') : true,
      isPaymentEnabled: isPaymentEnabled !== undefined ? (isPaymentEnabled === true || isPaymentEnabled === 'true') : true,
      communicationsEnabled: communicationsEnabled !== undefined ? (communicationsEnabled === true || communicationsEnabled === 'true') : true,
      earlyRegistrationMode: earlyRegistrationMode === true || earlyRegistrationMode === 'true',
      paymentOpeningNote: paymentOpeningNote ? String(paymentOpeningNote).trim() : '',
      paymentAccount: paymentAccount ? String(paymentAccount).trim() : 'primary',
      personalizedInvitationEnabled: personalizedInvitationEnabled !== undefined
        ? (personalizedInvitationEnabled === true || personalizedInvitationEnabled === 'true')
        : true,
      photoShape: ['heart', 'circle', 'rectangle'].includes(photoShape) ? photoShape : 'heart',
      heartX: heartX !== undefined ? Number(heartX) : 157,
      heartY: heartY !== undefined ? Number(heartY) : 91,
      heartWidth: heartWidth !== undefined ? Number(heartWidth) : 260,
      heartHeight: heartHeight !== undefined ? Number(heartHeight) : 312,
      photoZoom: photoZoom !== undefined ? Number(photoZoom) : 0.55,
      photoOffsetY: photoOffsetY !== undefined ? Number(photoOffsetY) : 0,
      idBoxX: idBoxX !== undefined && idBoxX !== null && idBoxX !== '' ? Number(idBoxX) : null,
      idBoxY: idBoxY !== undefined && idBoxY !== null && idBoxY !== '' ? Number(idBoxY) : null,
      idBoxWidth: idBoxWidth !== undefined && idBoxWidth !== null && idBoxWidth !== '' ? Number(idBoxWidth) : null,
      idBoxHeight: idBoxHeight !== undefined && idBoxHeight !== null && idBoxHeight !== '' ? Number(idBoxHeight) : null,
      idBoxColor: idBoxColor ? String(idBoxColor).trim() : '',
      photoLink: photoLink || '',
      hasZones: Boolean(req.body.hasZones),
      isRecordAttempt: Boolean(req.body.isRecordAttempt ?? req.body.isGuinnessAttempt),
      recordTitle: req.body.recordTitle ? String(req.body.recordTitle).trim() : 'World Record Attempt',
      isGuinnessAttempt: Boolean(req.body.isRecordAttempt ?? req.body.isGuinnessAttempt),
      recordAttemptLogoUrl: req.body.recordAttemptLogoUrl ? String(req.body.recordAttemptLogoUrl).trim() : '',
      visibleToPublic: visibleToPublic !== undefined ? Boolean(visibleToPublic) : true,
      visibleToStaff: visibleToStaff !== undefined ? Boolean(visibleToStaff) : false,
      visibleToAdmin: visibleToAdmin !== undefined ? Boolean(visibleToAdmin) : true,
      targetDatabase: isOct25 ? env.OCT25_DB_NAME : 'primary',
      zones: Array.isArray(req.body.zones) ? validateZoneEdits([], req.body.zones) : []
    });

    await newEvent.save();
    eventService.invalidateCache();
    invalidateDashboardCache();
    res.status(201).json({ success: true, message: 'Event program created successfully.', program: newEvent });
  } catch (err) {
    if (err.code === 'INVALID_TIER') return res.status(400).json({ error: err.message, code: err.code });
    res.status(500).json({ error: `Server error creating event: ${err.message}` });
  }
};

import { communicationSchedulerService } from '../../services/communicationScheduler.service.js';

export const updateEvent = async (req, res) => {
  const { id } = req.params;
  try {
    const eventQuery = {
      $or: [
        { id },
        { slug: id },
        { date: id },
        ...(typeof id === 'string' && id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : [])
      ]
    };
    let event = await Event.findOne(eventQuery);
    let oct25Event = null;
    try {
      oct25Event = await getOct25Database().Event.findOne(eventQuery);
    } catch {
      oct25Event = null;
    }

    // Cross-link by business id if document was matched by Mongo _id in one database
    if (!event && oct25Event?.id) {
      event = await Event.findOne({ id: oct25Event.id });
    } else if (!oct25Event && event?.id) {
      try {
        oct25Event = await getOct25Database().Event.findOne({ id: event.id });
      } catch {
        oct25Event = null;
      }
    }

    const isOct25 = Boolean(oct25Event || event?.isMegaEvent || event?.targetDatabase === env.OCT25_DB_NAME);
    if (!event && !oct25Event) return res.status(404).json({ error: 'Event program not found.' });
    if (!event && oct25Event) event = oct25Event;

    const previousDate = event.date;
    const previousTime = event.time;
    const previousVenue = event.venue;
    const previousName = event.name;
    const previousStatus = event.status;
    const previousCardTemplate = event.cardTemplate || event.cardTemplateUrl;
    const previousPhotoShape = event.photoShape;
    const previousHeartX = event.heartX;
    const previousHeartY = event.heartY;
    const previousHeartWidth = event.heartWidth;
    const previousHeartHeight = event.heartHeight;
    const previousPhotoZoom = event.photoZoom;
    const previousPhotoOffsetY = event.photoOffsetY;
    const previousIdBoxX = event.idBoxX;
    const previousIdBoxY = event.idBoxY;
    const previousIdBoxWidth = event.idBoxWidth;
    const previousIdBoxHeight = event.idBoxHeight;
    const previousIdBoxColor = event.idBoxColor;

    const updates = { ...req.body };
    delete updates._id;
    delete updates.__v;
    delete updates.createdAt;
    delete updates.updatedAt;
    delete updates.id;
    delete updates.sequenceNumber;
    delete updates.archiveStats;
    delete updates.archiveStatus;
    if (Array.isArray(updates.zones)) {
      updates.zones = updates.zones.map(z => {
        const { _id, ...rest } = z;
        return rest;
      });
    }
    if (req.user?.role !== 'SUPER_ADMIN' && req.user?.role !== 'EVENT_ADMIN') {
      delete updates.visibleToPublic;
      delete updates.visibleToStaff;
      delete updates.visibleToAdmin;
    } else {
      if (updates.visibleToStaff !== undefined) updates.visibleToStaff = Boolean(updates.visibleToStaff);
      if (updates.visibleToPublic !== undefined) updates.visibleToPublic = Boolean(updates.visibleToPublic);
      if (updates.visibleToAdmin !== undefined) updates.visibleToAdmin = Boolean(updates.visibleToAdmin);
    }

    if (updates.date) {
      updates.date = parseDateToISO(updates.date);
    }
    if (updates.capacity !== undefined) {
      updates.capacity = Number(updates.capacity);
    }
    if (updates.price !== undefined) updates.price = Number(updates.price);
    if (updates.sortOrder !== undefined) updates.sortOrder = Number(updates.sortOrder);
    if (updates.heartX !== undefined) updates.heartX = Number(updates.heartX);
    if (updates.heartY !== undefined) updates.heartY = Number(updates.heartY);
    if (updates.heartWidth !== undefined) updates.heartWidth = Number(updates.heartWidth);
    if (updates.heartHeight !== undefined) updates.heartHeight = Number(updates.heartHeight);
    if (updates.photoZoom !== undefined) updates.photoZoom = Number(updates.photoZoom);
    if (updates.photoOffsetY !== undefined) updates.photoOffsetY = Number(updates.photoOffsetY);
    if (updates.photoShape !== undefined) {
      updates.photoShape = ['heart', 'circle', 'rectangle'].includes(updates.photoShape)
        ? updates.photoShape
        : 'heart';
    }
    for (const numKey of ['idBoxX', 'idBoxY', 'idBoxWidth', 'idBoxHeight']) {
      if (updates[numKey] !== undefined) {
        updates[numKey] =
          updates[numKey] === null || updates[numKey] === ''
            ? null
            : Number(updates[numKey]);
      }
    }
    if (updates.idBoxColor !== undefined) updates.idBoxColor = String(updates.idBoxColor || '').trim();
    if (updates.personalizedInvitationEnabled !== undefined) {
      updates.personalizedInvitationEnabled =
        updates.personalizedInvitationEnabled === true ||
        updates.personalizedInvitationEnabled === 'true';
    }
    if (updates.photoLink !== undefined) updates.photoLink = String(updates.photoLink).trim();
    for (const boolKey of ['isRegistrationOpen', 'isPaymentEnabled', 'communicationsEnabled', 'earlyRegistrationMode']) {
      if (updates[boolKey] !== undefined) {
        updates[boolKey] = updates[boolKey] === true || updates[boolKey] === 'true';
      }
    }

    if (
      updates.cardTemplate !== undefined ||
      updates.cardTemplateUrl !== undefined ||
      req.body.clearCardTemplate === true
    ) {
      const tpl = updates.cardTemplate ?? updates.cardTemplateUrl;
      if (tpl && String(tpl).trim()) {
        const cleanTpl = String(tpl).trim();
        updates.cardTemplate = cleanTpl;
        updates.cardTemplateUrl = cleanTpl;
      } else if (
        req.body.clearCardTemplate === true ||
        updates.cardTemplate === '' ||
        updates.cardTemplate === null ||
        updates.cardTemplateUrl === '' ||
        updates.cardTemplateUrl === null
      ) {
        updates.cardTemplate = null;
        updates.cardTemplateUrl = '';
      } else {
        delete updates.cardTemplate;
        delete updates.cardTemplateUrl;
      }
    }

    // Tier editor: server-side rules (ids, codes, capacity >= approved, no removing tiers in use)
    if (Array.isArray(updates.zones)) {
      const TierRegModel = (isOct25 || (env.OCT25_DB_NAME && event.targetDatabase === env.OCT25_DB_NAME))
        ? getOct25Database().Registration
        : Registration;
      try {
        updates.zones = validateZoneEdits(event.zones || [], updates.zones, await loadZoneUsage(TierRegModel, event));
      } catch (tierErr) {
        if (tierErr.code === 'INVALID_TIER') return res.status(400).json({ error: tierErr.message, code: tierErr.code });
        throw tierErr;
      }
    }

    // Dynamic capacity & status normalization:
    // Ensure that increasing capacity (event or zone) automatically re-opens booking, and reaching capacity marks housefull
    const isZonedUpdate = (updates.hasZones ?? event.hasZones) && Array.isArray(updates.zones) && updates.zones.length > 0;
    const zonesCapSum = isZonedUpdate ? updates.zones.reduce((sum, z) => sum + Number(z.capacity || 0), 0) : 0;
    const prevZonesCapSum = Array.isArray(event.zones) ? event.zones.reduce((sum, z) => sum + Number(z.capacity || 0), 0) : 0;
    const targetCapacity = (isZonedUpdate && zonesCapSum > 0 && (updates.capacity === undefined || (zonesCapSum !== prevZonesCapSum && Number(updates.capacity) === Number(event.capacity))))
      ? zonesCapSum
      : (updates.capacity !== undefined ? Number(updates.capacity) : (event.capacity || 1000));
    if (isZonedUpdate && zonesCapSum > 0 && targetCapacity === zonesCapSum) {
      updates.capacity = targetCapacity;
    }

    const RegModel = (isOct25 || (env.OCT25_DB_NAME && event.targetDatabase === env.OCT25_DB_NAME))
      ? getOct25Database().Registration
      : Registration;
    const progIds = [event.id, event.slug, event.date, id].filter(Boolean);
    const approvedCount = await RegModel.countDocuments({
      $or: [
        { programId: { $in: progIds } },
        ...(event.date && !['TBD', 'TBA'].includes(String(event.date).toUpperCase()) ? [{ programDate: event.date }] : [])
      ],
      status: 'approved',
      isDeleted: { $ne: true }
    });

    const isCapacityReached = targetCapacity > 0 && approvedCount >= targetCapacity;
    const capacityIncreased = targetCapacity > Number(event.capacity || 0) || zonesCapSum > prevZonesCapSum;

    if (isCapacityReached) {
      if (updates.status !== 'completed' && updates.status !== 'archived') {
        updates.status = 'housefull';
        updates.isHousefull = true;
      }
    } else {
      // Capacity is not full: if status was or is 'housefull', auto-reopen to 'few_seats' or 'upcoming'
      if (updates.status === 'housefull' || (!updates.status && event.status === 'housefull')) {
        updates.status = (targetCapacity > 0 && (approvedCount / targetCapacity >= 0.85)) ? 'few_seats' : 'upcoming';
      }
      updates.isHousefull = false;
      const explicitClosedStatus = ['registration_closed', 'completed', 'archived'].includes(updates.status);
      if ((event.status === 'housefull' || event.isHousefull === true || capacityIncreased) && !explicitClosedStatus) {
        updates.isInquiryClosed = false;
        updates.isRegistrationOpen = true;
      }
    }
    updates.bookingsCount = approvedCount;

    if (Array.isArray(updates.zones)) {
      const cleanedZones = updates.zones.map((z) => {
        const { _id, isSoldOut, remainingSeats, ...rest } = z;
        return {
          ...rest,
          capacity: Number(rest.capacity || 0),
          price: Number(rest.price || 0),
          // Clear stale housefull flags on admin capacity edits so live counts re-evaluate cleanly
          isHousefull: false,
          status: rest.status === 'housefull' ? '' : (rest.status || '')
        };
      });
      const hydratedForSave = await eventService.hydrateEventZones(
        {
          id: event.id,
          slug: event.slug,
          date: updates.date || event.date,
          targetDatabase: event.targetDatabase,
          status: updates.status || event.status,
          isHousefull: updates.isHousefull,
          hasZones: updates.hasZones !== undefined ? Boolean(updates.hasZones) : event.hasZones,
          zones: cleanedZones
        },
        { RegModel }
      );
      updates.zones = (hydratedForSave.zones || cleanedZones).map((z) => ({
        ...z,
        status: z.isHousefull ? 'housefull' : ''
      }));
    }

    if (event) {
      Object.assign(event, updates);
      await event.save();
    }
    if (oct25Event && String(oct25Event._id) !== String(event?._id)) {
      Object.assign(oct25Event, updates);
      await oct25Event.save();
    }
    eventService.invalidateCache();
    invalidateDashboardCache();

    // Invalidate cached invitation cards so newly uploaded template/coordinates reflect everywhere
    const cardVisualsChanged = (previousCardTemplate !== (event.cardTemplate || event.cardTemplateUrl)) ||
      (previousPhotoShape !== event.photoShape) ||
      (previousHeartX !== event.heartX) ||
      (previousHeartY !== event.heartY) ||
      (previousHeartWidth !== event.heartWidth) ||
      (previousHeartHeight !== event.heartHeight) ||
      (previousPhotoZoom !== event.photoZoom) ||
      (previousPhotoOffsetY !== event.photoOffsetY) ||
      (previousIdBoxX !== event.idBoxX) ||
      (previousIdBoxY !== event.idBoxY) ||
      (previousIdBoxWidth !== event.idBoxWidth) ||
      (previousIdBoxHeight !== event.idBoxHeight) ||
      (previousIdBoxColor !== event.idBoxColor);

    if (cardVisualsChanged) {
      await Registration.updateMany(
        { programId: { $in: [event.id, event.slug, id].filter(Boolean) } },
        { $set: { invitationHash: null, invitationCardUrl: null, invitationKey: null } }
      );
      // Invalidate queued WhatsApp invitation messages so freshest rendered card is attached
      await WhatsappMessage.updateMany(
        {
          eventId: { $in: [event.id, event.slug, id].filter(Boolean) },
          status: 'QUEUED',
          $or: [
            { messageType: 'invitation' },
            { templateName: 'edkl_personal_invitation_24h_v2' }
          ]
        },
        {
          $set: {
            'templateParameters.headerImageUrl': null,
            'templateParameters.imageUrl': null,
            'templateParameters.invitationImageUrl': null
          }
        }
      );
    }

    // Trigger schedule & registration cascades if details changed
    const scheduleOrDetailsChanged = previousDate !== event.date || previousTime !== event.time || previousVenue !== event.venue || previousName !== event.name;
    if (scheduleOrDetailsChanged) {
      await Registration.updateMany(
        { programId: { $in: [event.id, event.slug, id].filter(Boolean) } },
        {
          $set: {
            programDate: event.date,
            programTime: event.time,
            programVenue: event.venue,
            programName: event.name
          }
        }
      );
      await communicationSchedulerService.handleEventDetailsUpdated(event);
    }

    if (event.status === 'cancelled' && previousStatus !== 'cancelled') {
      await communicationSchedulerService.handleEventCancelled(event, { notifyAttendees: Boolean(req.body.notifyAttendees) });
    }

    res.json({ success: true, message: 'Event program updated successfully.', program: event });
  } catch (err) {
    res.status(500).json({ error: `Server error updating event: ${err.message}` });
  }
};

export const duplicateEvent = async (req, res) => {
  const { id } = req.params;
  try {
    const source = await Event.findOne({ id }).lean();
    if (!source) return res.status(404).json({ error: 'Source event not found to duplicate.' });

    const maxProg = await Event.findOne({ sequenceNumber: { $exists: true } }).sort({ sequenceNumber: -1 });
    const sequenceNumber = maxProg && maxProg.sequenceNumber ? maxProg.sequenceNumber + 1 : 1;

    const newId = `prog-${Date.now()}`;
    const newName = `${source.name} (Copy)`;
    const newSlug = `${source.slug || generateEventSlug(source.name, source.city, 'TBD')}-${Date.now().toString().slice(-4)}`;

    const clonedEvent = new Event({
      ...source,
      _id: undefined,
      id: newId,
      sequenceNumber,
      name: newName,
      slug: newSlug,
      date: 'TBD',
      status: 'upcoming',
      isDateFinal: false,
      bookingsCount: 0,
      archiveStatus: 'NOT_REQUIRED',
      archiveScheduledAt: null,
      archiveRequestedAt: null,
      archiveStartedAt: null,
      archiveCompletedAt: null,
      archiveStats: {
        totalAssets: 0,
        queuedAssets: 0,
        copyingAssets: 0,
        archivedAssets: 0,
        failedAssets: 0,
        totalBytes: 0,
        lastWorkerAt: null
      }
    });

    await clonedEvent.save();
    eventService.invalidateCache();
    res.status(201).json({ success: true, message: 'Event duplicated successfully.', program: clonedEvent });
  } catch (err) {
    res.status(500).json({ error: `Server error duplicating event: ${err.message}` });
  }
};

export const deleteEvent = async (req, res) => {
  const { id } = req.params;
  try {
    if (id === 'prog-25oct-mega-seminar-2026') {
      return res.status(400).json({ error: 'Cannot delete the primary active mega event.' });
    }

    const event = await Event.findOne({ id });
    if (!event) return res.status(404).json({ error: 'Event program not found.' });

    // Strict safety check: Never delete an event that has customer registrations/submissions
    const [primaryRegCount, oct25Db] = await Promise.all([
      Registration.countDocuments({
        $or: [{ programId: id }, { programDate: event.date }]
      }),
      (async () => {
        try { return getOct25Database(); } catch { return null; }
      })()
    ]);

    let oct25RegCount = 0;
    if (oct25Db?.Registration) {
      oct25RegCount = await oct25Db.Registration.countDocuments({
        $or: [{ programId: id }, { programDate: event.date }]
      });
    }

    const totalRegs = primaryRegCount + oct25RegCount;
    if (totalRegs > 0) {
      return res.status(400).json({
        error: `Cannot delete event "${event.name}" because it contains ${totalRegs} registered couples. Past or completed events cannot be deleted.`
      });
    }

    const deleted = await Event.findOneAndDelete({ id });
    eventService.invalidateCache();
    invalidateDashboardCache();
    res.json({ success: true, message: 'Event program deleted successfully.' });
  } catch (err) {
    res.status(500).json({ error: `Server error deleting event: ${err.message}` });
  }
};

export const getEnablePaymentPreview = async (req, res) => {
  const { id } = req.params;
  try {
    const preview = await eventService.getEnablePaymentPreview(id);
    res.json({ success: true, preview });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Error fetching payment activation preview.' });
  }
};

export const enablePaymentAndCommunications = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await eventService.enablePaymentAndCommunications(id);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Error activating payment & communications.' });
  }
};

export const uploadCardTemplate = async (req, res) => {
  const { id } = req.params;
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No template image file provided.' });
    }

    const event = await Event.findOne({
      $or: [
        { id },
        { slug: id },
        { date: id },
        ...(typeof id === 'string' && id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : [])
      ]
    });
    if (!event) return res.status(404).json({ error: 'Event program not found.' });

    let templateBuffer = req.file.buffer;
    let templateMime = req.file.mimetype;
    try {
      templateBuffer = await optimizeOverlayToWebp(req.file.buffer, 1080, 1920);
      templateMime = 'image/webp';
    } catch (optErr) {
      console.warn('[uploadCardTemplate] WebP optimization skipped:', optErr.message);
    }

    // Upload optimized template to R2 / storage service
    const base64Data = `data:${templateMime};base64,${templateBuffer.toString('base64')}`;
    const uploadedUrl = await storageService.upload({
      data: base64Data,
      folder: 'event-templates',
      filename: `card_template_${event.id || event.slug}_${Date.now()}`
    });

    event.cardTemplate = uploadedUrl;
    event.cardTemplateUrl = uploadedUrl;
    let detectedMetrics = null;
    try {
      detectedMetrics = await invitationCardService.detectTemplateMetrics(templateBuffer);
    } catch (detectErr) {
      console.warn('[uploadCardTemplate] Auto-detect skipped:', detectErr.message);
    }
    await event.save();
    await Registration.updateMany(
      { programId: { $in: [event.id, event.slug, id].filter(Boolean) } },
      { $set: { invitationHash: null, invitationCardUrl: null } }
    );
    eventService.invalidateCache();

    res.json({
      success: true,
      message: 'Invitation card template uploaded successfully.',
      cardTemplate: uploadedUrl,
      cardTemplateUrl: uploadedUrl,
      detectedMetrics,
      program: event
    });
  } catch (err) {
    console.error('[uploadCardTemplate Error]:', err);
    res.status(500).json({ error: err.message || 'Failed to upload card template.' });
  }
};

export const uploadEventAsset = async (req, res) => {
  const { id } = req.params;
  const assetType = req.body.assetType || 'heroImage';
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided.' });
    }

    let uploadBuffer = req.file.buffer;
    let uploadMime = req.file.mimetype;
    if (assetType === 'cardTemplate') {
      try {
        uploadBuffer = await optimizeOverlayToWebp(req.file.buffer, 1080, 1920);
        uploadMime = 'image/webp';
      } catch (optErr) {
        console.warn('[uploadEventAsset] Template WebP optimization skipped:', optErr.message);
      }
    }

    const base64Data = `data:${uploadMime};base64,${uploadBuffer.toString('base64')}`;
    const uploadedUrl = await storageService.upload({
      data: base64Data,
      folder: 'event-assets',
      filename: `event_${assetType}_${id || Date.now()}_${Date.now()}`
    });

    let detectedMetrics = null;
    if (assetType === 'cardTemplate') {
      try {
        detectedMetrics = await invitationCardService.detectTemplateMetrics(uploadBuffer);
      } catch (detectErr) {
        console.warn('[uploadEventAsset] Template auto-detect skipped:', detectErr.message);
      }
    }

    if (id && id !== 'new') {
      const event = await Event.findOne({
        $or: [
          { id },
          { slug: id },
          { date: id },
          ...(typeof id === 'string' && id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : [])
        ]
      });
      if (event) {
        if (assetType === 'heroImage') event.heroImage = uploadedUrl;
        else if (assetType === 'posterImage') event.posterImage = uploadedUrl;
        else if (assetType === 'speakerImage') event.speakerImage = uploadedUrl;
        // cardTemplate is NOT applied here: the template and its detected photo window go live together
        // when the admin saves the event (updateEvent then redraws every couple's card). Applying it now
        // drew cards with the new template but the old photo window.
        if (assetType !== 'cardTemplate') await event.save();
        eventService.invalidateCache();
      }
    }

    res.json({
      success: true,
      message: 'Image uploaded successfully.',
      url: uploadedUrl,
      assetType,
      detectedMetrics
    });
  } catch (err) {
    console.error('[uploadEventAsset Error]:', err);
    res.status(500).json({ error: err.message || 'Failed to upload image.' });
  }
};

export const updateEventVisibility = async (req, res) => {
  const { id } = req.params;
  const { visibleToPublic, visibleToStaff, visibleToAdmin } = req.body;

  try {
    const query = {
      $or: [
        { id },
        { slug: id },
        { date: id },
        ...(typeof id === 'string' && id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : [])
      ]
    };

    let event = await Event.findOne(query);
    let oct25Event = null;
    try {
      oct25Event = await getOct25Database().Event.findOne(query);
    } catch {
      oct25Event = null;
    }

    if (!event && oct25Event?.id) {
      event = await Event.findOne({ id: oct25Event.id });
    } else if (!oct25Event && event?.id) {
      try {
        oct25Event = await getOct25Database().Event.findOne({ id: event.id });
      } catch {
        oct25Event = null;
      }
    }

    if (!event && !oct25Event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const updates = {};
    if (visibleToPublic !== undefined) {
      updates.visibleToPublic = Boolean(visibleToPublic);
    }
    if (visibleToStaff !== undefined) {
      updates.visibleToStaff = Boolean(visibleToStaff);
    }
    if (visibleToAdmin !== undefined) {
      updates.visibleToAdmin = Boolean(visibleToAdmin);
    }

    if (event) {
      Object.assign(event, updates);
      await event.save();
    }

    if (oct25Event && String(oct25Event._id) !== String(event?._id)) {
      Object.assign(oct25Event, updates);
      await oct25Event.save();
    }

    const refEvent = oct25Event || event;

    eventService.invalidateCache();
    invalidateDashboardCache();
    clearSubmissionsCache();

    return res.json({
      success: true,
      message: 'Event visibility updated successfully.',
      event: {
        id: refEvent.id,
        name: refEvent.name,
        visibleToPublic: refEvent.visibleToPublic,
        visibleToStaff: refEvent.visibleToStaff,
        visibleToAdmin: refEvent.visibleToAdmin
      }
    });
  } catch (err) {
    console.error('[updateEventVisibility Error]:', err);
    return res.status(500).json({ error: 'Server error updating event visibility.', details: err.message });
  }
};

const CARD_PREVIEW_NUMBERS = ['heartX', 'heartY', 'heartWidth', 'heartHeight', 'photoZoom', 'photoOffsetY', 'idBoxX', 'idBoxY', 'idBoxWidth', 'idBoxHeight'];

/**
 * Draws the exact invitation card a couple receives, using the editor's unsaved settings.
 * Nothing is saved or uploaded. Template URLs are limited to this app's own event-assets storage.
 */
export const previewEventCard = async (req, res) => {
  const { id } = req.params;
  try {
    const query = { $or: [{ id }, { slug: id }, { date: id }] };
    let event = await Event.findOne(query).lean();
    let isOct25 = false;
    if (!event) {
      event = await getOct25Database().Event.findOne(query).lean().catch(() => null);
      isOct25 = Boolean(event);
    }
    if (!event) return res.status(404).json({ error: 'Event not found.' });

    const body = req.body || {};
    const overrides = {};
    for (const key of CARD_PREVIEW_NUMBERS) {
      if (body[key] === undefined) continue;
      overrides[key] = body[key] === null || body[key] === '' ? null : Number(body[key]);
      if (overrides[key] !== null && !Number.isFinite(overrides[key])) return res.status(400).json({ error: `${key} must be a number.` });
    }
    if (body.photoShape !== undefined) overrides.photoShape = ['heart', 'circle', 'rectangle'].includes(body.photoShape) ? body.photoShape : 'heart';
    if (body.idBoxColor !== undefined) overrides.idBoxColor = String(body.idBoxColor || '').trim().slice(0, 20);
    const tpl = String(body.cardTemplate || body.cardTemplateUrl || '').trim();
    if (tpl) {
      const current = event.cardTemplate || event.cardTemplateUrl || '';
      if (tpl !== current && !(/^https:\/\//.test(tpl) && /\/event-assets\//.test(tpl)) && !tpl.startsWith('event-assets/')) {
        return res.status(400).json({ error: 'Template must be an image uploaded in the event editor.' });
      }
      overrides.cardTemplate = tpl;
      overrides.cardTemplateUrl = tpl;
    }

    const RegModel = isOct25 ? getOct25Database().Registration : Registration;
    const scope = { isDeleted: { $ne: true }, programId: { $in: [event.id, event.slug].filter(Boolean) } };
    const inquiryId = String(body.inquiryId || '').trim();
    const registration = (inquiryId && await RegModel.findOne({ ...scope, $or: [{ inquiryId }, { seatNumber: inquiryId }] }).lean()) ||
      await RegModel.findOne({
        ...scope,
        status: 'approved',
        $or: [{ 'r2Media.normalKey': { $exists: true } }, { couplePhoto: { $regex: '^https?://' } }]
      }).sort({ updatedAt: -1 }).lean() ||
      { inquiryId: `${resolveEventInquiryPrefix(event)}-INQ-001`, husbandName: 'Sample', wifeName: 'Couple', surname: '', couplePhoto: '' };

    const jpeg = await invitationCardService.generateOfficialCardBuffer(registration, { ...event, ...overrides });
    res.set('Cache-Control', 'no-store');
    return res.json({
      image: `data:image/jpeg;base64,${jpeg.toString('base64')}`,
      couple: registration.seatNumber || registration.inquiryId || ''
    });
  } catch (err) {
    console.error('[previewEventCard Error]:', err.message);
    return res.status(500).json({ error: 'Could not draw the card preview.' });
  }
};
