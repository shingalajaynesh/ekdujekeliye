import crypto from 'crypto';
import sharp from 'sharp';
import { Registration } from '../../models/Registration.js';
import { Event } from '../../models/Event.js';
import { VipLink } from '../../models/VipLink.js';
import { eventService } from '../events/event.service.js';
import { getNextSequence } from '../../models/Counter.js';
import { storageService } from '../../services/storage.service.js';
import { r2Provider } from '../../integrations/r2/r2.provider.js';
import { qrPassService } from '../passes/qrPass.service.js';
import { invitationCardService } from '../../services/invitationCard.service.js';
import { sendUtilityTemplate } from '../../integrations/whatsapp/whatsapp.service.js';
import { communicationSchedulerService } from '../../services/communicationScheduler.service.js';
import { clearSubmissionsCache } from './registration.controller.js';
import { resolveModelsForEvent, resolveEventInquiryPrefix, LEAD_INQUIRY_ID_REGEX } from '../../db/megaEventDb.js';
import { recordAuditLog } from '../../services/auditLog.service.js';
import { warmRegistrationMediaCache, invalidateRegistrationMediaCache } from '../media/media.controller.js';
import {
  cleanZoneDisplayName,
  findEventZone,
  getEventCandidateZones,
  getZoneLiveBookedCount,
  isEventClosedForRegistration
} from '../events/eventZone.helper.js';
import {
  ensureAndDispatchComplimentaryPass,
  incrementEventCapacity
} from '../events/complimentaryPass.helper.js';

export const manualInviteeRegistration = async (req, res) => {
  const { husbandName, wifeName, surname, phoneNumber, programId, zoneId, targetZoneId } = req.body;
  if (!husbandName || !wifeName || !surname || !phoneNumber || !programId) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  const cleanPhone = String(phoneNumber || '').replace(/\D/g, '').slice(-10);
  if (!cleanPhone || cleanPhone.length !== 10) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
  }

  try {
    const program = await eventService.getEventBySlug(programId) || await Event.findOne({
      $or: [{ id: programId }, { slug: programId }, { date: programId }]
    }).lean();
    if (!program) return res.status(404).json({ error: 'Program not found.' });

    const { Registration: RegModel, Event: ProgramEvtModel } = resolveModelsForEvent(program);

    const progIdentifiers = [program.id, program.slug, program.date].filter(Boolean);
    const eventFilter = {
      $or: [
        { programId: { $in: progIdentifiers } },
        ...(program.date ? [{ programDate: program.date }] : [])
      ]
    };

    // Duplicate check for VIP / manual invite
    const existing = await RegModel.findOne({
      phoneNumber: { $in: [cleanPhone, `91${cleanPhone}`, `+91${cleanPhone}`] },
      ...eventFilter,
      status: { $ne: 'rejected' },
      inquiryId: { $not: LEAD_INQUIRY_ID_REGEX }, // Step-1 leads never block this flow
      isDeleted: { $ne: true }
    });

    if (existing) {
      return res.status(400).json({
        error: `This mobile number is already registered for this event date (${existing.inquiryId}).`
      });
    }

    // Generate authoritative VIP Inquiry ID dynamically scoped to event prefix (EK09-IP-01, EK10-IP-01, or EKDL-IP-01 for Mega)
    const eventPrefix = program.sequenceNumber || program.isMegaEvent ? resolveEventInquiryPrefix(program) : null;
    const counterKey = program.id ? `manualInquiryNumber_${program.id}` : 'manualInquiryNumber';

    let inquiryId = '';
    for (let attempt = 0; attempt < 50; attempt++) {
      const counterVal = await getNextSequence(counterKey);
      const candidateId = eventPrefix
        ? `${eventPrefix}-IP-${String(counterVal).padStart(2, '0')}`
        : `IP-${String(counterVal).padStart(2, '0')}`;

      const exists = await RegModel.findOne({ inquiryId: candidateId }).select('_id').lean();
      if (!exists) {
        inquiryId = candidateId;
        break;
      }
    }

    if (!inquiryId) {
      const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
      inquiryId = eventPrefix ? `${eventPrefix}-IP-${rand}` : `IP-${rand}`;
    }

    let couplePhotoUrl = '/sample_couple.png';
    let r2MediaData = null;
    const couplePhotoFile = req.files && req.files['couplePhoto'] ? req.files['couplePhoto'][0] : null;

    if (couplePhotoFile && couplePhotoFile.buffer) {
      try {
        const opaqueMediaId = crypto.randomBytes(16).toString('hex');
        const eventKey = program.sequenceNumber ? `EK${String(program.sequenceNumber).padStart(2, '0')}` : (inquiryId.split('-')[0] || 'EK06');
        const baseKey = `prod/events/${eventKey}/registrations/${inquiryId}/couple/${opaqueMediaId}`;
        const thumbKey = `${baseKey}/thumb.webp`;
        const normalKey = `${baseKey}/normal.webp`;
        const largeKey = `${baseKey}/large.webp`;

        // Generate WebP variants via Sharp
        const [thumbBuf, normBuf, largeBuf] = await Promise.all([
          sharp(couplePhotoFile.buffer).rotate().resize(240, null, { withoutEnlargement: true }).webp({ quality: 80, effort: 4 }).toBuffer(),
          sharp(couplePhotoFile.buffer).rotate().resize(720, null, { withoutEnlargement: true }).webp({ quality: 82, effort: 4 }).toBuffer(),
          sharp(couplePhotoFile.buffer).rotate().resize(1200, null, { withoutEnlargement: true }).webp({ quality: 85, effort: 4 }).toBuffer()
        ]);

        // Upload directly to private R2 bucket
        await Promise.all([
          r2Provider.putObject({ bucket: r2Provider.privateBucket, key: thumbKey, body: thumbBuf, contentType: 'image/webp', cacheControl: 'private, max-age=3600, no-transform' }),
          r2Provider.putObject({ bucket: r2Provider.privateBucket, key: normalKey, body: normBuf, contentType: 'image/webp', cacheControl: 'private, max-age=3600, no-transform' }),
          r2Provider.putObject({ bucket: r2Provider.privateBucket, key: largeKey, body: largeBuf, contentType: 'image/webp', cacheControl: 'private, max-age=3600, no-transform' })
        ]);

        r2MediaData = {
          status: 'R2_PRIMARY',
          bucket: r2Provider.privateBucket,
          isPrivate: true,
          key: normalKey,
          thumbKey,
          normalKey,
          largeKey,
          verifiedAt: new Date()
        };
        couplePhotoUrl = `/api/media/${inquiryId}/couple-photo?preset=normal`;
      } catch (uploadErr) {
        console.error(`[ManualInvitee] Direct private R2 upload failed for ${inquiryId}, falling back to storageService:`, uploadErr.message);
        try {
          const base64Data = `data:${couplePhotoFile.mimetype};base64,${couplePhotoFile.buffer.toString('base64')}`;
          couplePhotoUrl = await storageService.upload({
            data: base64Data,
            folder: 'couplePhotos',
            filename: `${inquiryId}_couple`
          });
        } catch (storageErr) {
          console.error(`[ManualInvitee] Fallback storage upload failed for ${inquiryId}:`, storageErr.message);
        }
      }
    }

    let resolvedZone = null;
    const requestedZoneId = zoneId || targetZoneId;
    const zonesList = [
      ...(Array.isArray(program.zones) ? program.zones : []),
      ...(Array.isArray(program.seatingZones) ? program.seatingZones : [])
    ];
    if (requestedZoneId && zonesList.length > 0) {
      resolvedZone = zonesList.find(z => z.id === requestedZoneId);
    }

    const sub = new RegModel({
      inquiryId,
      customerToken: crypto.randomBytes(16).toString('hex'),
      husbandName,
      wifeName,
      surname,
      phoneNumber: cleanPhone,
      isVip: true,
      zoneId: resolvedZone ? resolvedZone.id : null,
      zoneName: resolvedZone ? resolvedZone.name : null,
      zonePrice: resolvedZone ? resolvedZone.price : null,
      gate: resolvedZone ? resolvedZone.gate : null,
      programId: program.id,
      programName: program.name,
      programDate: program.date,
      programTime: program.time || '8:30 PM',
      whatsappOptIn: req.body.whatsappOptIn !== false && req.body.whatsappOptIn !== 'false',
      whatsappOptInAt: new Date(),
      whatsappConsentSource: 'manual_vip_invite',
      couplePhoto: couplePhotoUrl,
      mediaProvider: r2MediaData ? 'R2' : 'CLOUDINARY',
      ...(r2MediaData ? { r2Media: r2MediaData } : {}),
      status: 'approved',
      payment: {
        provider: 'manual_invite',
        status: 'captured',
        amount: 0,
        currency: 'INR',
        paidAt: new Date()
      }
    });

    await sub.save();
    if (RegModel !== Registration) {
      await Registration.findOneAndUpdate(
        { inquiryId: sub.inquiryId },
        { $set: sub.toObject ? sub.toObject() : { ...sub } },
        { upsert: true, new: true }
      ).catch(() => {});
    }

    // Authoritative Cryptographic Pass Generation for VIP Guest (Async Non-Blocking)
    qrPassService.ensurePass(sub, program)
      .then(async () => {
        const customerName = `${husbandName} & ${wifeName}`.trim();
        // Generate personalized invitation card for VIP (pass & invitation message, NO payment confirmation)
        let headerImageUrl = sub.couplePhoto || 'https://www.ekdujekeliye.in/sample_couple.png';
        try {
          const cardRes = await invitationCardService.ensureInvitationCardImage(sub, program);
          if (cardRes && cardRes.cardUrl) {
            headerImageUrl = cardRes.cardUrl;
          }
        } catch (cardErr) {
          console.warn('[ManualInvitee] Invitation card generation warning:', cardErr.message);
        }

        await sendUtilityTemplate({
          recipientPhone: phoneNumber,
          templateKey: 'edkl_personal_invitation_24h_v2',
          languageCode: 'en_US',
          variables: {
            customerName,
            eventName: program.name || 'Ek Duje Ke Liye Seminar',
            eventDate: program.date || 'TBD',
            eventTime: program.time || '8:30 PM',
            venue: program.venue || 'Sardar Smruti Bhavan, Surat',
            registrationId: inquiryId,
            inquiryId,
            headerImageUrl
          },
          idempotencyKey: `VIP_INVITATION_PASS:${sub._id}:${inquiryId}`,
          registrationId: sub._id,
          eventId: program.id,
          inquiryId,
          trigger: 'vip_invitation_pass'
        });

        // Automatically schedule future milestones (48h pass reminder & post-event feedback)
        await communicationSchedulerService.scheduleRegistrationLifecycle(sub, program);
      })
      .catch((passErr) => console.warn('[ManualInvitee] Background Pass or WhatsApp notice:', passErr.message));

    clearSubmissionsCache();
    void recordAuditLog({
      req,
      res,
      category: 'PASS',
      action: 'VIP_PASS_MANUAL_CREATED',
      entityType: 'Registration',
      entityId: inquiryId,
      eventId: program.id,
      summary: `Issued manual VIP pass ${inquiryId} for ${husbandName} & ${wifeName} (+91 ${cleanPhone})`,
      metadata: {
        inquiryId,
        recipientPhone: cleanPhone,
        programId: program.id,
        zoneName: resolvedZone?.name || null
      }
    });
    res.json({ success: true, data: sub });
  } catch (err) {
    console.error('[ManualInvitee] Error creating manual invitee:', err);
    res.status(500).json({ error: 'Error creating manual invitee.' });
  }
};

export const submitVipRequest = async (req, res) => {
  const { husbandName, wifeName, surname, phoneNumber, programId } = req.body;
  if (!husbandName || !wifeName || !phoneNumber) {
    return res.status(400).json({ error: 'Husband name, wife name, and phone number are required.' });
  }

  const cleanPhone = String(phoneNumber).replace(/\D/g, '').slice(-10);
  if (!cleanPhone || cleanPhone.length !== 10) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
  }

  try {
    // 1. Resolve VIP Link & verify capacity
    const linkCode = (req.body.linkCode || req.body.code || '').trim().toLowerCase();
    if (!linkCode) {
      return res.status(400).json({ error: 'VIP invitation link code is required.' });
    }

    const vipLink = await VipLink.findOne({ code: linkCode });
    if (!vipLink) {
      return res.status(404).json({
        error: 'Invalid or expired VIP invitation link.'
      });
    }

    if (vipLink.status === 'HOUSEFULL' || vipLink.status === 'CLOSED') {
      return res.status(403).json({
        error: `HOUSEFULL: આ VIP એન્ટ્રી લિંક (${vipLink.name}) પર રજીસ્ટ્રેશન બંધ છે (Housefull).`,
        housefull: true,
        status: vipLink.status
      });
    }

    // Live count verification from target event database records (plus primary fallback)
    const { Registration: TargetReg, Event: TargetEvent } = resolveModelsForEvent(vipLink.programId);
    let liveCount = await TargetReg.countDocuments({
      vipLinkCode: vipLink.code,
      programId: vipLink.programId,
      isDeleted: { $ne: true }
    });
    if (TargetReg !== Registration) {
      const primCount = await Registration.countDocuments({
        vipLinkCode: vipLink.code,
        programId: vipLink.programId,
        isDeleted: { $ne: true }
      });
      liveCount = Math.max(liveCount, primCount);
    }

    if (vipLink.maxSeats > 0 && liveCount >= vipLink.maxSeats) {
      vipLink.status = 'HOUSEFULL';
      vipLink.usedSeats = liveCount;
      await vipLink.save().catch(() => {});
      return res.status(403).json({
        error: `HOUSEFULL: આ લિંક (${vipLink.name}) પર ઉપલબ્ધ તમામ VIP બેઠકો પૂર્ણ થઈ ગઈ છે.`,
        housefull: true,
        status: 'HOUSEFULL'
      });
    }

    // 2. Resolve Target Event strictly bound to this VIP link
    const targetProgramId = vipLink.programId || programId;
    let program = await eventService.getEventBySlug(targetProgramId);
    if (!program && TargetEvent) {
      program = await TargetEvent.findOne({ $or: [{ id: targetProgramId }, { slug: targetProgramId }] }).lean();
    }
    if (!program) {
      program = await Event.findOne({
        $or: [{ id: targetProgramId }, { slug: targetProgramId }]
      }).lean();
    }

    if (!program) {
      return res.status(400).json({ error: 'Event slot for this VIP invitation was not found.' });
    }

    if (isEventClosedForRegistration(program)) {
      return res.status(400).json({
        error: 'આ કાર્યક્રમ સંપન્ન થઈ ગયેલ છે અને રજીસ્ટ્રેશન બંધ છે (This event has concluded. Registrations are closed).'
      });
    }

    const { Registration: RegModel, Event: ProgramEvtModel } = resolveModelsForEvent(program);

    // 3. Prevent duplicate active registrations for this phone number and event
    const existing = await RegModel.findOne({
      phoneNumber: { $in: [cleanPhone, `91${cleanPhone}`, `+91${cleanPhone}`] },
      $or: [
        { programId: { $in: [program.id, program.slug, program.date].filter(Boolean) } },
        ...(program.date ? [{ programDate: program.date }] : [])
      ],
      status: { $ne: 'rejected' },
      inquiryId: { $not: LEAD_INQUIRY_ID_REGEX }, // Step-1 leads never block this flow
      isDeleted: { $ne: true }
    });

    if (existing) {
      return res.status(400).json({
        error: `આ મોબાઇલ નંબર આ ઇવેન્ટ માટે પહેલેથી જ રજીસ્ટર થયેલ છે (${existing.inquiryId}). (Already registered for this date)`
      });
    }

    // 4. Generate unique event-scoped VIP inquiry ID (EK09-IP-01, EK10-IP-01, or EKDL-IP-01)
    const eventPrefix = program.sequenceNumber || program.isMegaEvent ? resolveEventInquiryPrefix(program) : null;
    const counterKey = program.id ? `manualInquiryNumber_${program.id}` : 'manualInquiryNumber';

    let inquiryId = '';
    for (let attempt = 0; attempt < 50; attempt++) {
      const counterVal = await getNextSequence(counterKey);
      const candidateId = eventPrefix
        ? `${eventPrefix}-IP-${String(counterVal).padStart(2, '0')}`
        : `IP-${String(counterVal).padStart(2, '0')}`;

      const exists = await RegModel.findOne({ inquiryId: candidateId }).select('_id').lean();
      if (!exists) {
        inquiryId = candidateId;
        break;
      }
    }

    if (!inquiryId) {
      const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
      inquiryId = eventPrefix ? `${eventPrefix}-IP-${rand}` : `IP-${rand}`;
    }

    const cleanSurname = (surname || '').trim();

    // 5. Upload Couple Photo if provided
    let couplePhotoUrl = '/sample_couple.png';
    let r2MediaData = null;
    const couplePhotoFile = req.files && req.files['couplePhoto'] ? req.files['couplePhoto'][0] : null;

    if (couplePhotoFile && couplePhotoFile.buffer) {
      try {
        const opaqueMediaId = crypto.randomBytes(16).toString('hex');
        const eventKey = program.sequenceNumber ? `EK${String(program.sequenceNumber).padStart(2, '0')}` : (inquiryId.split('-')[0] || 'EK06');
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
        console.error(`[submitVipRequest] R2 upload error for ${inquiryId}:`, uploadErr.message);
      }
    }

    // Resolve assigned zone dynamically: either selected by guest (when allowAnyTier) or locked by VIP link
    const programZones = getEventCandidateZones(program);
    let assignedZone = null;

    if (vipLink.allowAnyTier && programZones.length > 0) {
      const allowedSet = Array.isArray(vipLink.allowedTiers) && vipLink.allowedTiers.length > 0
        ? new Set(vipLink.allowedTiers.map((t) => String(t).trim().toLowerCase()))
        : null;
      const eligibleZones = allowedSet
        ? programZones.filter((z) => allowedSet.has(String(z.id).toLowerCase()))
        : programZones;

      const requestedZoneKey = String(req.body.zoneId || req.body.targetZoneId || '').trim();
      if (requestedZoneKey) {
        assignedZone = findEventZone({ zones: eligibleZones }, requestedZoneKey);
        if (!assignedZone) {
          return res.status(400).json({
            error: 'પસંદ કરેલ ટિકિટ શ્રેણી આ VIP લિંક માટે માન્ય નથી (Selected ticket tier is not valid for this VIP link).'
          });
        }
      } else if (eligibleZones.length === 1) {
        assignedZone = eligibleZones[0];
      } else if (eligibleZones.length > 1) {
        return res.status(400).json({
          error: 'કૃપા કરીને તમારી પસંદગીની બેઠક શ્રેણી પસંદ કરો (Please select a seating tier).'
        });
      }
    } else if (vipLink.targetZoneId && programZones.length > 0) {
      assignedZone = findEventZone({ zones: programZones }, vipLink.targetZoneId);
    }

    if (assignedZone && assignedZone.capacity > 0) {
      const { Registration: RegModelCheck } = resolveModelsForEvent(program);
      const zoneLiveBooked = await getZoneLiveBookedCount(RegModelCheck, program, assignedZone, program.id);
      if (zoneLiveBooked >= assignedZone.capacity) {
        if (!vipLink.allowAnyTier) {
          vipLink.status = 'HOUSEFULL';
          await vipLink.save().catch(() => {});
        }
        return res.status(403).json({
          error: `HOUSEFULL: "${assignedZone.name}" ઝોનની તમામ ${assignedZone.capacity} બેઠકો પૂર્ણ થઈ ગયેલ છે (Zone is completely full).`,
          housefull: true,
          status: 'HOUSEFULL'
        });
      }
    }

    // 6. Auto-approve VIP registration with ₹0 captured payment (instant pass like Free Seats)
    const reg = new RegModel({
      inquiryId,
      customerToken: crypto.randomBytes(16).toString('hex'),
      husbandName: husbandName.trim(),
      wifeName: wifeName.trim(),
      surname: cleanSurname,
      phoneNumber: cleanPhone,
      isVip: true,
      vipLinkCode: vipLink.code,
      vipLinkName: vipLink.name,
      vipCategory: vipLink.category || 'CUSTOM',
      zoneId: assignedZone ? assignedZone.id : null,
      zoneName: assignedZone ? cleanZoneDisplayName(assignedZone.name) : (vipLink.allowAnyTier ? null : (vipLink.targetZoneName || null)),
      zonePrice: assignedZone ? assignedZone.price : null,
      gate: assignedZone ? assignedZone.gate : null,
      programId: program.id,
      programName: program.name,
      programDate: program.date,
      programTime: program.time || '8:30 PM',
      whatsappOptIn: req.body.whatsappOptIn !== false && req.body.whatsappOptIn !== 'false',
      whatsappOptInAt: new Date(),
      whatsappConsentSource: 'vip_entry_form',
      couplePhoto: couplePhotoUrl,
      mediaProvider: r2MediaData ? 'R2' : 'CLOUDINARY',
      ...(r2MediaData ? { r2Media: r2MediaData } : {}),
      status: 'approved',
      finalization: {
        state: 'COMPLETE',
        passIssued: true,
        completedAt: new Date()
      },
      payment: {
        provider: 'manual_invite',
        status: 'captured',
        amount: 0,
        currency: 'INR',
        paidAt: new Date()
      }
    });

    await reg.save();
    if (RegModel !== Registration) {
      await Registration.findOneAndUpdate(
        { inquiryId: reg.inquiryId },
        { $set: reg.toObject ? reg.toObject() : { ...reg } },
        { upsert: true, new: true }
      ).catch(() => {});
    }

    try {
      invalidateRegistrationMediaCache(reg.inquiryId);
      warmRegistrationMediaCache([reg.toObject ? reg.toObject() : reg]);
    } catch (_) {}

    // Increment used + approved seats on dynamic VIP link and mark Housefull if quota reached
    if (vipLink) {
      const newUsed = (vipLink.usedSeats || 0) + 1;
      vipLink.usedSeats = newUsed;
      vipLink.approvedSeats = (vipLink.approvedSeats || 0) + 1;
      if (vipLink.maxSeats > 0 && newUsed >= vipLink.maxSeats) {
        vipLink.status = 'HOUSEFULL';
      }
      await vipLink.save().catch(() => {});
    }

    await incrementEventCapacity({
      TargetEvent: ProgramEvtModel || TargetEvent || Event,
      event: program,
      zoneId: reg.zoneId,
      inquiryId: reg.inquiryId
    });

    clearSubmissionsCache();

    // Generate QR pass immediately and dispatch invitation card + WhatsApp asynchronously
    await ensureAndDispatchComplimentaryPass({
      reg,
      event: program,
      recipientPhone: cleanPhone,
      logTag: 'VipRegistration',
      invitationIdempotencyPrefix: 'VIP_INVITATION',
      confirmedIdempotencyPrefix: 'VIP_CONFIRMED',
      trigger: 'vip_invitation_pass',
      fallbackTrigger: 'vip_invitation_fallback'
    });

    res.json({
      success: true,
      inquiryId,
      status: 'approved',
      husbandName: reg.husbandName,
      wifeName: reg.wifeName,
      surname: reg.surname,
      programName: reg.programName,
      programDate: reg.programDate,
      programTime: reg.programTime,
      venue: program.venue || '',
      zoneId: reg.zoneId,
      zoneName: reg.zoneName,
      gate: reg.gate,
      message: 'તમારો VIP પાસ સફળતાપૂર્વક કન્ફર્મ થઈ ગયો છે! (VIP pass confirmed successfully!)'
    });
  } catch (err) {
    console.error('[submitVipRequest] Error:', err);
    res.status(500).json({ error: err.message || 'Server error processing VIP request.' });
  }
};
