import crypto from 'crypto';
import sharp from 'sharp';
import { Registration } from '../../models/Registration.js';
import { Event } from '../../models/Event.js';
import { eventService } from '../events/event.service.js';
import { Counter, getNextSequence } from '../../models/Counter.js';
import { Team100Member } from '../../models/Team100Member.js';
import { TrackingLink } from '../../models/TrackingLink.js';
import { promoService } from '../payments/promo.service.js';
import { storageService } from '../../services/storage.service.js';
import { mediaService } from '../media/media.service.js';
import { r2Provider } from '../../integrations/r2/r2.provider.js';
import { sendUtilityTemplate } from '../../integrations/whatsapp/whatsapp.service.js';
import { communicationSchedulerService } from '../../services/communicationScheduler.service.js';
import { invitationCardService } from '../../services/invitationCard.service.js';
import { resolveModelsForEvent, getOct25Database, resolveEventInquiryPrefix } from '../../db/megaEventDb.js';
import { TransactionReadinessPolicy } from '../../policies/transactionReadiness.policy.js';
import { resolveAuthoritativePrice } from '../../policies/capacity.policy.js';
import { qrPassService } from '../passes/qrPass.service.js';
import { FreeSeatLink } from '../../models/FreeSeatLink.js';
import { formatToDDMMYYYY } from '../../utils/dateFormat.js';

const registrationLocks = new Set();

export class RegistrationService {
  async createRegistration(data, options = {}) {
    const {
      husbandName,
      wifeName,
      surname,
      phoneNumber,
      programId,
      couplePhotoFile,
      whatsappOptIn = true,
      zoneId,
      husband,
      wife,
      anniversaryDate,
      primaryContact = 'husband'
    } = data;

    // 1. Fetch Program & verify capacity
    const program = await eventService.getEventBySlug(programId) || await Event.findOne({
      $or: [{ id: programId }, { slug: programId }, { date: programId }]
    }).lean();
    if (!program) {
      const err = new Error('Invalid program/slot selected.');
      err.status = 400;
      throw err;
    }

    // Server-authoritative fail-closed transactional readiness check
    TransactionReadinessPolicy.assertRegistrationReady(program, options);

    const { Registration: RegModel } = resolveModelsForEvent(program);

    // Resolve authoritative price and validate zone eligibility server-side
    const { price: registrationPrice, zone: selectedZone } = resolveAuthoritativePrice({
      event: program,
      zoneId
    });

    // Guard: Prevent public booking of private/VVIP-only tiers
    if (selectedZone && (selectedZone.isPublic === false || selectedZone.id === 'zone-vvip-guest' || selectedZone.id?.toLowerCase().includes('vvip'))) {
      const err = new Error('Special VVIP Guest registrations are private by invitation only and cannot be booked through public registration.');
      err.status = 403;
      err.code = 'PRIVATE_ZONE';
      throw err;
    }

    // Cutoff Guard: Close public registration once event has started
    if (program.date && program.date.toUpperCase() !== 'TBD') {
      const eventStartAt = communicationSchedulerService.parseEventDateTime(program.date, program.time || '8:30 PM');
      const now = (options && options.simulatedNow) ? new Date(options.simulatedNow) : new Date();
      if (eventStartAt && now >= eventStartAt) {
        const err = new Error('Registration closed. This event has already started or concluded.');
        err.status = 400;
        err.code = 'EVENT_STARTED';
        throw err;
      }
    }

    // Normalize phone numbers and spouse names
    const hName = String(husband?.name || husbandName || '').trim();
    const wName = String(wife?.name || wifeName || '').trim();
    const sName = String(surname || '').trim();

    const rawHPhone = String(husband?.phone || husband?.mobile || data?.husbandMobile || phoneNumber || '').trim();
    const cleanHPhone = rawHPhone ? rawHPhone.replace(/\D/g, '').slice(-10) : '';

    const rawWPhone = String(wife?.phone || wife?.mobile || data?.wifeMobile || '').trim();
    const cleanWPhone = rawWPhone ? rawWPhone.replace(/\D/g, '').slice(-10) : '';

    const hEmail = String(husband?.email || data?.husbandEmail || data?.email || '').trim().toLowerCase();
    const wEmail = String(wife?.email || data?.wifeEmail || '').trim().toLowerCase();
    const cleanAnniversary = String(anniversaryDate || '').trim();
    const requiresDualContact = program.isMegaEvent === true;

    const contactPref = (primaryContact === 'wife' && cleanWPhone) || !cleanHPhone ? 'wife' : 'husband';
    const cleanPhone = contactPref === 'wife' ? (cleanWPhone || cleanHPhone) : (cleanHPhone || cleanWPhone);

    if (!cleanPhone || cleanPhone.length !== 10) {
      const err = new Error('કૃપા કરીને સાચો 10-આંકડાનો મોબાઇલ નંબર દાખલ કરો! (Please enter a valid 10-digit mobile number)');
      err.status = 400;
      throw err;
    }

    if (cleanHPhone && cleanHPhone.length !== 10) {
      const err = new Error('કૃપા કરીને પતિનો સાચો 10-આંકડાનો મોબાઇલ નંબર દાખલ કરો! (Please enter a valid 10-digit mobile number for husband)');
      err.status = 400;
      throw err;
    }

    if (cleanWPhone && cleanWPhone.length !== 10) {
      const err = new Error('કૃપા કરીને પત્નીનો સાચો 10-આંકડાનો મોબાઇલ નંબર દાખલ કરો! (Please enter a valid 10-digit mobile number for wife)');
      err.status = 400;
      throw err;
    }

    if (requiresDualContact) {
      const validIndianMobile = (value) => /^[6-9]\d{9}$/.test(value);
      const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
      const validAnniversary = /^\d{4}-\d{2}-\d{2}$/.test(cleanAnniversary) &&
        !Number.isNaN(Date.parse(`${cleanAnniversary}T00:00:00Z`));

      const hasValidHMobile = cleanHPhone && validIndianMobile(cleanHPhone);
      const hasValidWMobile = cleanWPhone && validIndianMobile(cleanWPhone);

      if (!hasValidHMobile && !hasValidWMobile) {
        const err = new Error('કૃપા કરીને પતિ અથવા પત્નીમાંથી કોઈ એકનો સાચો 10-આંકડાનો મોબાઇલ નંબર દાખલ કરો! (At least one valid 10-digit Indian mobile number is required).');
        err.status = 400;
        err.code = 'MOBILE_REQUIRED';
        throw err;
      }
      if (cleanHPhone && !validIndianMobile(cleanHPhone)) {
        const err = new Error('Please provide a valid 10-digit Indian mobile number for husband.');
        err.status = 400;
        err.code = 'INVALID_HUSBAND_MOBILE';
        throw err;
      }
      if (cleanWPhone && !validIndianMobile(cleanWPhone)) {
        const err = new Error('Please provide a valid 10-digit Indian mobile number for wife.');
        err.status = 400;
        err.code = 'INVALID_WIFE_MOBILE';
        throw err;
      }

      const hasHEmail = Boolean(hEmail);
      const hasWEmail = Boolean(wEmail);
      if (!hasHEmail && !hasWEmail) {
        const err = new Error('At least one email address (husband or wife) is required for this event.');
        err.status = 400;
        err.code = 'EMAIL_REQUIRED';
        throw err;
      }
      if (hasHEmail && !validEmail(hEmail)) {
        const err = new Error('Please provide a valid email address for husband.');
        err.status = 400;
        err.code = 'INVALID_HUSBAND_EMAIL';
        throw err;
      }
      if (hasWEmail && !validEmail(wEmail)) {
        const err = new Error('Please provide a valid email address for wife.');
        err.status = 400;
        err.code = 'INVALID_WIFE_EMAIL';
        throw err;
      }
      if (!validAnniversary) {
        const err = new Error('A valid marriage or upcoming wedding date is required.');
        err.status = 400;
        err.code = 'ANNIVERSARY_DATE_REQUIRED';
        throw err;
      }
    }

    const husbandObj = {
      name: hName,
      phone: cleanHPhone || null,
      normalizedPhone: cleanHPhone ? `+91${cleanHPhone}` : null,
      email: hEmail || null,
      normalizedEmail: hEmail || null
    };

    const wifeObj = {
      name: wName,
      phone: cleanWPhone || null,
      normalizedPhone: cleanWPhone ? `+91${cleanWPhone}` : null,
      email: wEmail || null,
      normalizedEmail: wEmail || null
    };

    // In-flight concurrency lock to prevent double-click duplicate creation
    const lockKey = `${cleanPhone}_${program.id}`;
    if (registrationLocks.has(lockKey)) {
      const err = new Error('Registration is currently being processed. Please wait a moment.');
      err.status = 429;
      throw err;
    }
    registrationLocks.add(lockKey);

    try {
      const progIdentifiers = [program.id, program.slug, program.date].filter(Boolean);
      const capacity = program.capacity && program.capacity > 0 ? program.capacity : 1184;

      const eventFilter = {
        $or: [
          { programId: { $in: progIdentifiers } },
          ...(program.date ? [{ programDate: program.date }] : [])
        ]
      };

      // In-flight active pending cutoff: only count pending checkouts initiated within the last 30 minutes.
      // Stale abandoned inquiries (>30m) must never hold up seats or block admin capacity changes.
      const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
      const activeCount = await RegModel.countDocuments({
        $and: [
          eventFilter,
          { isDeleted: { $ne: true } },
          {
            $or: [
              { status: 'approved' },
              { 'payment.status': 'captured' },
              { 'payment.provider': 'manual' },
              { whatsappConsentSource: 'admin_direct' },
              { status: 'pending', createdAt: { $gte: thirtyMinutesAgo } }
            ]
          }
        ]
      });

      const isCapacityReached = capacity > 0 && activeCount >= capacity;
      const isConcluded = program.status === 'completed' || program.status === 'archived';
      const isRegistrationClosed = program.status === 'registration_closed' || program.isInquiryClosed === true || program.isRegistrationOpen === false;

      if (isConcluded || isRegistrationClosed || isCapacityReached) {
        const err = new Error(
          isConcluded
            ? 'This event has concluded. Registrations are closed.'
            : isRegistrationClosed
              ? 'Registrations for this program slot are currently closed.'
              : 'Housefull: This program slot is currently at full capacity.'
        );
        err.status = 400;
        throw err;
      }

      if (selectedZone && selectedZone.capacity > 0) {
        const zoneIdentifiers = Array.from(new Set([
          selectedZone.id,
          selectedZone.id?.toLowerCase(),
          selectedZone.name,
          ...(selectedZone.id === 'zone-heartbeat' || selectedZone.id?.includes('heartbeat') ? ['zone-heartbeat', 'zone-heartbeat-c', 'zone-heartbeat-d'] : []),
          ...(selectedZone.id === 'zone-warm-hug' || selectedZone.id?.includes('warm-hug') ? ['zone-warm-hug', 'zone-warm-hug-c', 'zone-warm-hug-d'] : [])
        ])).filter(Boolean);

        const activeZoneCount = await RegModel.countDocuments({
          $and: [
            eventFilter,
            {
              $or: [
                { zoneId: { $in: zoneIdentifiers } },
                { zoneName: new RegExp(`^${selectedZone.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
              ]
            },
            { isDeleted: { $ne: true } },
            {
              $or: [
                { status: 'approved' },
                { 'payment.status': 'captured' },
                { 'payment.provider': 'manual' },
                { status: 'pending', createdAt: { $gte: thirtyMinutesAgo } }
              ]
            }
          ]
        });
        if (activeZoneCount >= selectedZone.capacity) {
          const err = new Error(`Zone "${selectedZone.name}" is already at full capacity (${activeZoneCount}/${selectedZone.capacity} Housefull).`);
          err.status = 400;
          err.code = 'ZONE_FULL';
          throw err;
        }
      }

      // 2. Strict Per-event duplicate phone check (1 mobile = 1 entry)
      const checkPhones = Array.from(new Set([
        cleanPhone,
        `91${cleanPhone}`,
        `+91${cleanPhone}`,
        ...(cleanHPhone ? [cleanHPhone, `91${cleanHPhone}`, `+91${cleanHPhone}`] : []),
        ...(cleanWPhone ? [cleanWPhone, `91${cleanWPhone}`, `+91${cleanWPhone}`] : [])
      ])).filter(Boolean);

      const checkNormalizedPhones = Array.from(new Set([
        cleanHPhone ? `+91${cleanHPhone}` : null,
        cleanWPhone ? `+91${cleanWPhone}` : null
      ])).filter(Boolean);

      const checkEmails = Array.from(new Set([
        hEmail || null,
        wEmail || null
      ])).filter(Boolean);

      const phoneOr = [
        { phoneNumber: { $in: checkPhones } },
        ...(checkNormalizedPhones.length > 0 ? [
          { 'husband.normalizedPhone': { $in: checkNormalizedPhones } },
          { 'wife.normalizedPhone': { $in: checkNormalizedPhones } }
        ] : []),
        ...(checkEmails.length > 0 ? [
          { 'husband.normalizedEmail': { $in: checkEmails } },
          { 'wife.normalizedEmail': { $in: checkEmails } },
          { email: { $in: checkEmails } }
        ] : [])
      ];

      const phoneFilter = { $or: phoneOr };

      const existingRegistration = await RegModel.findOne({
        $and: [
          phoneFilter,
          eventFilter
        ],
        status: { $ne: 'rejected' },
        isDeleted: { $ne: true }
      });

      if (existingRegistration) {
        // If already approved/paid: completely block re-registering
        if (existingRegistration.status === 'approved' || existingRegistration.payment?.status === 'captured') {
          const err = new Error(`Already registered with a confirmed pass for this event date (${existingRegistration.inquiryId}).`);
          err.status = 400;
          err.alreadyRegistered = true;
          err.inquiryId = existingRegistration.inquiryId;
          err.statusType = existingRegistration.status;
          err.customerToken = existingRegistration.customerToken;
          throw err;
        }

        // A "pending" record may already be paid in Razorpay (checkout callback/webhook missed).
        // Ask Razorpay before superseding so a paid registration is finalized, never replaced.
        if (existingRegistration.payment?.razorpayOrderId) {
          const { paymentService } = await import('../payments/payment.service.js');
          const reconciled = await paymentService.tryAutoReconcileOrder({ submission: existingRegistration });
          if (reconciled) {
            const err = new Error(`Already registered with a confirmed pass for this event date (${reconciled.inquiryId}).`);
            err.status = 400;
            err.alreadyRegistered = true;
            err.inquiryId = reconciled.inquiryId;
            err.statusType = reconciled.status;
            err.customerToken = reconciled.customerToken;
            throw err;
          }
        }

        // If previous attempt was pending/unpaid (e.g. abandoned checkout or link change):
        // Supersede the old abandoned inquiry so the couple can register cleanly with current details!
        await RegModel.updateOne(
          { _id: existingRegistration._id },
          { $set: { status: 'replaced', isDeleted: true, statusNotes: `Superseded by re-registration on ${new Date().toISOString()}` } }
        );
      }

      // 3. Same Couple Duplicate Protection (Same husband + wife + surname on same event)
      const hNameTrimmed = hName;
      const wNameTrimmed = wName;
      const sNameTrimmed = sName;

      if (hNameTrimmed && wNameTrimmed && sNameTrimmed) {
        const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const existingByCouple = await RegModel.findOne({
          husbandName: { $regex: new RegExp(`^${escapeRegExp(hNameTrimmed)}$`, 'i') },
          wifeName: { $regex: new RegExp(`^${escapeRegExp(wNameTrimmed)}$`, 'i') },
          surname: { $regex: new RegExp(`^${escapeRegExp(sNameTrimmed)}$`, 'i') },
          ...eventFilter,
          status: { $ne: 'rejected' },
          isDeleted: { $ne: true }
        });

        if (existingByCouple) {
          // If already approved/paid: completely block re-registering
          if (existingByCouple.status === 'approved') {
            const err = new Error(`This couple (${hNameTrimmed} & ${wNameTrimmed} ${sNameTrimmed}) is already registered with a confirmed pass (${existingByCouple.inquiryId}).`);
            err.status = 400;
            err.alreadyRegistered = true;
            err.inquiryId = existingByCouple.inquiryId;
            err.statusType = existingByCouple.status;
            err.customerToken = existingByCouple.customerToken;
            throw err;
          }

          // If pending/unpaid (e.g., user made a typo in mobile and resubmitted 2 minutes later like Kamlesh):
          // Automatically update the mobile on the existing inquiry rather than creating a duplicate entry!
          if (existingByCouple.status === 'pending' || existingByCouple.status === 'inquiry') {
            existingByCouple.phoneNumber = cleanPhone;
            // A Step-1 lead that now has a chosen category enters checkout as a normal pending registration.
            if (existingByCouple.status === 'inquiry' && selectedZone) {
              existingByCouple.status = 'pending';
            }
            if (couplePhotoFile && couplePhotoFile.buffer) {
              const base64Data = `data:${couplePhotoFile.mimetype};base64,${couplePhotoFile.buffer.toString('base64')}`;
              existingByCouple.couplePhoto = await storageService.upload({
                data: base64Data,
                folder: 'couplePhotos',
                filename: `${existingByCouple.inquiryId}_couple`
              });
            }
            const assignedGate = selectedZone?.gate || existingByCouple.gate || null;

            existingByCouple.gate = assignedGate;
            if (selectedZone) {
              existingByCouple.zoneId = selectedZone.id;
              existingByCouple.zoneName = selectedZone.name;
              existingByCouple.zonePrice = registrationPrice;

              if (existingByCouple.payment) {
                existingByCouple.payment.amount = registrationPrice;
              }

              // Auto-migrate tier prefix if zone changed on a zoned event (e.g., EK09-WH -> EK09-PL)
              if (program.isMegaEvent || program.hasZones) {
                const zoneId = (selectedZone.id || '').toLowerCase();
                let newTierCode = 'GN';
                if (zoneId.includes('vvip') || (selectedZone.name || '').toLowerCase().includes('vvip')) newTierCode = 'VVIP';
                else if (zoneId.includes('forever-love')) newTierCode = 'FL';
                else if (zoneId.includes('beloved')) newTierCode = 'BL';
                else if (zoneId.includes('pure-love')) newTierCode = 'PL';
                else if (zoneId.includes('warm-hug')) newTierCode = 'WH';
                else if (zoneId.includes('heartbeat')) newTierCode = 'HB';
                else {
                  newTierCode = (selectedZone.name || zoneId).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'TR';
                }

                const currentParts = (existingByCouple.inquiryId || '').split('-');
                const currentTierCode = currentParts.length === 3 ? currentParts[1] : null;

                if (currentTierCode && currentTierCode !== newTierCode) {
                  const seqPad = String(program.sequenceNumber || 1).padStart(2, '0');
                  const eventPrefix = program.isMegaEvent ? 'EKDL' : `EK${seqPad}`;
                  const counterKey = `inquiryNumber_${program.id}_${newTierCode}`;
                  const padLength = newTierCode === 'VVIP' ? 2 : (selectedZone.capacity && selectedZone.capacity >= 1000 ? 4 : 3);

                  for (let attempt = 0; attempt < 50; attempt++) {
                    const counterVal = await getNextSequence(counterKey);
                    const candidateId = `${eventPrefix}-${newTierCode}-${String(counterVal).padStart(padLength, '0')}`;
                    const exists = await RegModel.findOne({ inquiryId: candidateId }).select('_id').lean();
                    if (!exists) {
                      existingByCouple.previousInquiryId = existingByCouple.inquiryId;
                      existingByCouple.inquiryId = candidateId;
                      break;
                    }
                  }
                }
              }
            }

            await existingByCouple.save();

            const isEarlyRegistration = Boolean(program.isPaymentEnabled === false || program.earlyRegistrationMode === true || program.communicationsEnabled === false);

            return {
              registration: existingByCouple,
              inquiryId: existingByCouple.inquiryId,
              customerToken: existingByCouple.customerToken,
              amount: existingByCouple.payment?.amount || registrationPrice,
              programName: program.name,
              zoneId: selectedZone ? selectedZone.id : (existingByCouple.zoneId || null),
              zoneName: selectedZone ? selectedZone.name : (existingByCouple.zoneName || null),
              gate: assignedGate,
              earlyRegistration: isEarlyRegistration,
              isPaymentEnabled: !isEarlyRegistration
            };
          }
        }
      }

    // 3. Generate Guaranteed Unique Inquiry ID
    const generateUniqueInquiryId = async () => {
      const seqPad = String(program.sequenceNumber || 1).padStart(2, '0');
      const eventPrefix = program.isMegaEvent ? 'EKDL' : `EK${seqPad}`;

      // Tier-wise pass formatting for zoned events (e.g. EK09-WH-001, EK10-PL-001, or EKDL-WH-001 for mega)
      if (selectedZone && (program.isMegaEvent || program.hasZones)) {
        const zoneId = (selectedZone.id || '').toLowerCase();
        let tierCode = 'GN';
        if (zoneId.includes('vvip') || (selectedZone.name || '').toLowerCase().includes('vvip')) tierCode = 'VVIP';
        else if (zoneId.includes('forever-love')) tierCode = 'FL';
        else if (zoneId.includes('beloved')) tierCode = 'BL';
        else if (zoneId.includes('pure-love')) tierCode = 'PL';
        else if (zoneId.includes('warm-hug')) tierCode = 'WH';
        else if (zoneId.includes('heartbeat')) tierCode = 'HB';
        else {
          tierCode = (selectedZone.name || zoneId).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'TR';
        }

        const counterKey = `inquiryNumber_${program.id}_${tierCode}`;
        const padLength = tierCode === 'VVIP' ? 2 : (selectedZone.capacity && selectedZone.capacity >= 1000 ? 4 : 3);

        for (let attempt = 0; attempt < 50; attempt++) {
          const counterVal = await getNextSequence(counterKey);
          const candidateId = `${eventPrefix}-${tierCode}-${String(counterVal).padStart(padLength, '0')}`;

          const exists = await RegModel.findOne({ inquiryId: candidateId }).select('_id').lean();
          if (!exists) {
            return candidateId;
          }
        }
      }

      const counterKey = program.sequenceNumber ? `inquiryNumber_${program.id}` : 'inquiryNumber';

      for (let attempt = 0; attempt < 50; attempt++) {
        const counterVal = await getNextSequence(counterKey);
        const candidateId = program.sequenceNumber
          ? `${eventPrefix}-${String(counterVal).padStart(2, '0')}`
          : `CPL-${counterVal}`;

        const exists = await RegModel.findOne({ inquiryId: candidateId }).select('_id').lean();
        if (!exists) {
          return candidateId;
        }
      }

      // High entropy fallback
      const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
      return `${eventPrefix}-${rand}`;
    };

    let inquiryId = await generateUniqueInquiryId();

    // 4. Upload photo to private R2 and generate WebP variants
    let couplePhotoUrl = '/sample_couple.png';
    let r2MediaData = null;

    if (couplePhotoFile && couplePhotoFile.buffer) {
      try {
        const opaqueMediaId = crypto.randomBytes(16).toString('hex');
        const eventKey = program.sequenceNumber ? `EK${String(program.sequenceNumber).padStart(2, '0')}` : (inquiryId.split('-')[0] || 'EK06');
        const baseKey = `prod/events/${eventKey}/registrations/${inquiryId}/couple/${opaqueMediaId}`;
        const thumbKey = `${baseKey}/thumb.webp`;
        const normalKey = `${baseKey}/normal.webp`;
        const largeKey = `${baseKey}/large.webp`;

        // Generate WebP variants via Sharp with optimized effort for sub-100ms encoding
        const [thumbBuf, normBuf, largeBuf] = await Promise.all([
          sharp(couplePhotoFile.buffer).rotate().resize(240, null, { withoutEnlargement: true }).webp({ quality: 80, effort: 1 }).toBuffer(),
          sharp(couplePhotoFile.buffer).rotate().resize(720, null, { withoutEnlargement: true }).webp({ quality: 82, effort: 1 }).toBuffer(),
          sharp(couplePhotoFile.buffer).rotate().resize(1200, null, { withoutEnlargement: true }).webp({ quality: 85, effort: 1 }).toBuffer()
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
        console.error(`[RegistrationService] Direct private R2 upload failed for ${inquiryId}, falling back to storageService:`, uploadErr.message);
        try {
          const base64Data = `data:${couplePhotoFile.mimetype};base64,${couplePhotoFile.buffer.toString('base64')}`;
          couplePhotoUrl = await storageService.upload({
            data: base64Data,
            folder: 'couplePhotos',
            filename: `${inquiryId}_couple`
          });
        } catch (storageErr) {
          console.error(`[RegistrationService] Fallback storage upload failed for ${inquiryId}:`, storageErr.message);
        }
      }
    }

    // 5. Generate secure customer lookup token
    const customerToken = crypto.randomBytes(16).toString('hex');
    let amount = registrationPrice;
    let promoDetails = null;
    const incomingPromo = (data?.promoCode || '').toString().trim();
    if (incomingPromo) {
      try {
        const val = await promoService.validatePromoCode({
          code: incomingPromo,
          baseAmount: registrationPrice,
          eventId: program.id,
          zoneId: selectedZone?.id
        });
        if (val && val.valid) {
          promoDetails = val;
          amount = val.finalAmount;
        }
      } catch (promoErr) {
        console.warn(`[RegistrationService] Promo code "${incomingPromo}" could not be applied:`, promoErr.message);
      }
    }

    // Authoritative gate assignment directly from configured event zone
    let assignedGate = selectedZone?.gate || null;

    let teamMember = null;
    let trackingLink = null;
    let isTierActiveForAmbassador = true;
    const explicitRef = String(data?.ref || data?.referralCode || '').trim().toUpperCase();
    const refCode = explicitRef || String(incomingPromo || '').trim().toUpperCase();
    if (refCode) {
      try {
        const TRACKING_ALIASES = {
          'GJ05': 'YARITU',
          'GJ-05': 'YARITU',
          'GJ05YARITU': 'YARITU',
          'YARRITU': 'YARITU',
          'JAYDEEPBHAIVEKARIYA': 'JAYDEEP',
          'JAYDEEPBHAI': 'JAYDEEP',
          'CALLING': 'EKDL',
          'EKDLCALLING': 'EKDL',
          'CALLINGTEAM': 'EKDL',
          'MILANGHADIYA': 'MILAN',
          'JIGRAA': 'MILAN',
          'JIGRAAEVENT': 'MILAN'
        };

        // 1. Check if ref matches an active TrackingLink (Super Admin Online-Only Campaign Links)
        if (explicitRef) {
          const targetTrackingRef = TRACKING_ALIASES[explicitRef] || explicitRef;
          trackingLink = await TrackingLink.findOne({
            $or: [{ code: targetTrackingRef }, { code: explicitRef }],
            status: 'ACTIVE'
          }).lean();

          if (!trackingLink) {
            try {
              const octDb = getOct25Database();
              const OctTrackingLink = octDb.connection?.models?.TrackingLink || octDb.TrackingLink;
              if (OctTrackingLink) {
                trackingLink = await OctTrackingLink.findOne({
                  $or: [{ code: targetTrackingRef }, { code: explicitRef }],
                  status: 'ACTIVE'
                }).lean();
              }
            } catch (e) {}
          }
        }

        // 2. Check Team 100 Member (both explicit and promo)
        const aliasRefCode = TRACKING_ALIASES[refCode] || TRACKING_ALIASES[explicitRef] || (refCode.startsWith('YARRITU') ? refCode.replace('YARRITU', 'YARITU') : refCode);
        
        teamMember = await Team100Member.findOne({
          status: 'ACTIVE',
          $or: [
            { referralCode: refCode },
            { referralCode: aliasRefCode },
            { 'promoCodes.code': refCode },
            { 'promoCodes.code': aliasRefCode }
          ]
        }).lean();

        // Strictly enforce ONLINE ONLY via Razorpay for pure tracking links (non-team member campaigns)
        if (trackingLink && !teamMember && data?.paymentMode === 'cash') {
          throw new Error(`આ ટ્રેકિંગ લિંક (${trackingLink.name}) માટે ફક્ત ઓનલાઇન પેમેન્ટ (Razorpay) માન્ય છે. રોકડ (Cash) સ્વીકાર્ય નથી. કૃપા કરીને ઓનલાઇન પેમેન્ટ દ્વારા રજીસ્ટ્રેશન પૂર્ણ કરો.`);
        }

        // If user submitted an explicit referral code, ensure the ambassador/tracking link exists and is active
        if (explicitRef && !teamMember && !trackingLink) {
          // Check if it's an active FreeSeatLink (complimentary pass)
          const freeSeat = await FreeSeatLink.findOne({
            $or: [{ code: explicitRef.toLowerCase() }, { code: explicitRef.toUpperCase() }],
            status: 'ACTIVE'
          }).lean();
          if (freeSeat) {
            throw new Error(`આ એક ૧૦૦% ફ્રી પાસ કોડ છે (${freeSeat.name}). કૃપા કરીને ફ્રી પાસ પોર્ટલ (/free-pass?code=${encodeURIComponent(freeSeat.code)}) પરથી તમારું નિઃશુલ્ક રજીસ્ટ્રેશન કરો.`);
          }

          const inactiveTracking = await TrackingLink.findOne({
            $or: [{ code: explicitRef }, { code: TRACKING_ALIASES[explicitRef] || explicitRef }]
          }).lean();
          if (inactiveTracking) {
            throw new Error(`આ ટ્રેકિંગ લિંક હાલમાં નિષ્ક્રિય છે (Tracking link is inactive).`);
          }

          const inactiveOrDeleted = await Team100Member.findOne({
            $or: [
              { referralCode: explicitRef },
              { referralCode: aliasRefCode },
              { 'promoCodes.code': explicitRef },
              { 'promoCodes.code': aliasRefCode }
            ]
          }).lean();
          if (inactiveOrDeleted) {
            throw new Error(`આ એમ્બેસેડર લિંક હાલમાં નિષ્ક્રિય છે (Ambassador referral link is inactive).`);
          } else {
            throw new Error(`આ રેફરલ લિંક અમાન્ય અથવા રદ કરેલ છે (Referral link "${explicitRef}" is invalid or has been removed).`);
          }
        }

          // Verify if selected seating tier is enabled for this ambassador
          if (teamMember && selectedZone) {
            const matchedPromo = (teamMember.promoCodes || []).find(
              p => p.tierId === selectedZone.id || p.tierPrice === amount || p.code === refCode || p.code === aliasRefCode
            );
            if (matchedPromo && matchedPromo.isActive === false) {
              isTierActiveForAmbassador = false;
            }
          }
      } catch (err) {
        if (err.message && (err.message.includes('Ambassador') || err.message.includes('Tracking') || err.message.includes('એમ્બેસેડર') || err.message.includes('ટ્રેકિંગ') || err.message.includes('રેફરલ'))) {
          throw err;
        }
      }
    }

    if (teamMember && !isTierActiveForAmbassador) {
      throw new Error(`The selected seating tier (${selectedZone?.name || 'Tier'}) is not currently enabled for Ambassador ${teamMember.name}. Please select an enabled tier.`);
    }

    // Verify if selected seating tier is allowed for this tracking link
    if (trackingLink && selectedZone) {
      const allowedTiers = trackingLink.allowedTiers && trackingLink.allowedTiers.length > 0
        ? trackingLink.allowedTiers
        : [trackingLink.targetZoneId || 'zone-heartbeat'];
      const isAllowedTier = allowedTiers.includes(selectedZone.id) ||
        (selectedZone.id?.includes('heartbeat') && allowedTiers.some(t => t.includes('heartbeat')));
      if (!isAllowedTier) {
        throw new Error(`આ ટ્રેકિંગ લિંક (${trackingLink.name}) માટે પસંદ કરેલ બેઠક શ્રેણી (${selectedZone.name || 'Tier'}) માન્ય નથી. કૃપા કરીને આ લિંક પર ઉપલબ્ધ બેઠક શ્રેણી પસંદ કરો.`);
      }

      // If tracking link specifies an authorized campaign price for this target zone, apply it
      if (Number(trackingLink.targetPrice) > 0 && (selectedZone.id === trackingLink.targetZoneId || allowedTiers.length === 1)) {
        amount = Number(trackingLink.targetPrice);
      }
    }

    // Historical guards for Oct 25 2026 Mega Event ONLY
    const isOct25MegaEvent = Boolean(
      program.isMegaEvent ||
      program.id === 'prog-25oct-mega-seminar-2026' ||
      program.slug === 'couple-seminar-25-october-2026' ||
      program.date === '2026-10-25'
    );

    // 1. Warm Hug tier (₹1,499) was strictly 100% HOUSEFULL for Oct 25 Mega Event
    const isWarmHugZone = isOct25MegaEvent && selectedZone && (
      selectedZone.id === 'zone-warm-hug' ||
      selectedZone.id?.startsWith('zone-warm-hug') ||
      selectedZone.name?.toLowerCase().includes('warm hug') ||
      selectedZone.price === 1499
    );
    if (isWarmHugZone) {
      const err = new Error('વૉર્મ હગ (₹1,499) પાસ સંપૂર્ણપણે હાઉસફુલ / સોલ્ડ આઉટ થઈ ગયેલ છે. આ શ્રેણીમાં હવે કોઈ નવી એન્ટ્રી સ્વીકાર્ય નથી. કૃપા કરીને અન્ય બેઠક શ્રેણી (પ્યોર લવ ₹2,999+) પસંદ કરો. (Warm Hug ₹1,499 passes are completely housefull/sold out).');
      err.status = 400;
      err.code = 'ZONE_FULL';
      throw err;
    }

    // 2. Heartbeat tier (₹999) was strictly HOUSEFULL for public on Oct 25 Mega Event; exclusively open ONLY for Ambassador YARITU
    const isHeartbeatZone = isOct25MegaEvent && selectedZone && (
      selectedZone.id === 'zone-heartbeat' ||
      selectedZone.id?.startsWith('zone-heartbeat') ||
      selectedZone.name?.toLowerCase().includes('heartbeat') ||
      selectedZone.price === 999
    );
    if (isHeartbeatZone) {
      const isYarituAmbassador = teamMember && (
        teamMember.referralCode === 'YARITU' ||
        teamMember.referralCode === 'YARRITU' ||
        teamMember.name === 'YARITU'
      );
      if (!isYarituAmbassador) {
        const err = new Error('હાર્ટબીટ (₹999) પાસ સામાન્ય પબ્લિક અને અન્ય લિંક માટે સંપૂર્ણપણે હાઉસફુલ થઈ ગયેલ છે. આ પાસ ફક્ત અધિકૃત એમ્બેસેડર લિંક દ્વારા જ ઉપલબ્ધ છે. કૃપા કરીને અન્ય બેઠક શ્રેણી (પ્યોર લવ ₹2,999+) પસંદ કરો. (Heartbeat ₹999 passes are housefull. Not available through this link. Please select Pure Love ₹2,999+).');
        err.status = 400;
        err.code = 'ZONE_FULL';
        throw err;
      }
    }

    // Option C: Quota-Guaranteed Auto-Allocation for Team 100 Cash Registrations
    let isWithinQuota = false;
    if (teamMember) {
      if (teamMember.status !== 'ACTIVE') {
        throw new Error(`આ એમ્બેસેડર લિંક હાલમાં નિષ્ક્રિય છે (Ambassador link is inactive).`);
      }
      try {
        const memberCodes = (teamMember.promoCodes || []).map(p => p.code).filter(Boolean);
        const memberOr = [
          { team100MemberId: teamMember._id },
          { team100ReferralCode: teamMember.referralCode },
          { trackingLinkCode: teamMember.referralCode },
          ...(memberCodes.length > 0 ? [{ 'promoCode.code': { $in: memberCodes } }] : [])
        ];
        const confirmedCouplesCount = await RegModel.countDocuments({
          isDeleted: { $ne: true },
          $and: [
            { $or: memberOr },
            { $or: [{ status: 'approved' }, { 'payment.status': 'captured' }] }
          ]
        });
        const quotaLimit = teamMember.allocatedSeats || teamMember.targetCount || 50;
        if (confirmedCouplesCount >= quotaLimit) {
          throw new Error(`આ એમ્બેસેડર લિંક પર ફાળવેલ તમામ ${quotaLimit} બેઠકો પૂર્ણ (Housefull) થઈ ગઈ છે (Ambassador quota has reached capacity / Housefull).`);
        }
        isWithinQuota = true;
      } catch (err) {
        if (err.message && err.message.includes('Housefull')) {
          throw err;
        }
        isWithinQuota = true;
      }
    }

    // Option C: Team 100 Ambassador registrations default to Cash Quota unless explicitly marked online
    const isTeam100CashQuota = Boolean(teamMember && data?.paymentMode !== 'online' && data?.paymentMode !== 'razorpay');
    const isExplicitCash = Boolean(data?.paymentMode === 'cash') || isTeam100CashQuota;
    const regStatus = isExplicitCash && teamMember ? (isWithinQuota ? 'approved' : 'pending') : 'pending';
    const isPaymentCaptured = Boolean(isExplicitCash && teamMember && isWithinQuota);

    // Auto-resolve ambassador promo code for selected tier if not explicitly entered
    let resolvedPromoCode = incomingPromo;
    if (!resolvedPromoCode && teamMember && selectedZone) {
      const matched = (teamMember.promoCodes || []).find(
        p => p.tierId === selectedZone.id ||
             p.tierPrice === selectedZone.price ||
             p.tierPrice === amount ||
             (selectedZone.id && p.tierId && (selectedZone.id.includes(p.tierId) || p.tierId.includes(selectedZone.id))) ||
             (selectedZone.name && p.tierName && p.tierName.toLowerCase().includes(selectedZone.name.toLowerCase()))
      );
      if (matched?.code) {
        resolvedPromoCode = matched.code;
      }
    }

    const newRegistration = new RegModel({
      inquiryId,
      customerToken,
      husbandName: hName,
      wifeName: wName,
      surname: sName,
      phoneNumber: cleanPhone,
      husband: husbandObj,
      wife: wifeObj,
      anniversaryDate: cleanAnniversary || null,
      primaryContact: contactPref,
      whatsappOptIn: Boolean(whatsappOptIn),
      whatsappOptInAt: whatsappOptIn ? new Date() : null,
      whatsappConsentSource: whatsappOptIn ? 'registration_form' : '',
      whatsappMarketingOptIn: false,
      programId: program.id,
      programName: program.name,
      programDate: program.date,
      programTime: program.time || '8:30 PM',
      couplePhoto: couplePhotoUrl,
      mediaProvider: r2MediaData ? 'R2' : 'CLOUDINARY',
      ...(r2MediaData ? { r2Media: r2MediaData } : {}),
      status: regStatus,
      team100MemberId: teamMember ? teamMember._id : null,
      team100MemberName: teamMember ? teamMember.name : null,
      team100ReferralCode: teamMember ? teamMember.referralCode : (refCode || null),
      trackingLinkId: trackingLink ? trackingLink._id : null,
      trackingLinkName: trackingLink ? trackingLink.name : null,
      trackingLinkCode: trackingLink ? trackingLink.code : null,
      ...(promoDetails ? {
        promoCode: {
          code: promoDetails.code,
          discountType: promoDetails.discountType,
          discountValue: promoDetails.discountValue,
          discountAmount: promoDetails.discountAmount,
          appliedAt: new Date()
        }
      } : (resolvedPromoCode ? { promoCode: { code: resolvedPromoCode.toUpperCase(), appliedAt: new Date() } } : {})),
      zoneId: selectedZone ? selectedZone.id : null,
      zoneName: selectedZone ? selectedZone.name : null,
      zonePrice: selectedZone ? amount : null,
      gate: assignedGate,
      payment: {
        provider: isExplicitCash && teamMember ? 'cash' : 'razorpay',
        status: isPaymentCaptured ? 'captured' : 'pending',
        amount,
        currency: 'INR',
        paidAt: isPaymentCaptured ? new Date() : null
      },
      ...(options?.testRunId || data?.testRunId ? { testRunId: options?.testRunId || data?.testRunId } : {})
    });

    // Save with duplicate key retry protection
    let saved = false;
    let retries = 0;
    while (!saved && retries < 5) {
      try {
        await newRegistration.save();
        saved = true;
      } catch (saveErr) {
        if (saveErr.code === 11000 && String(saveErr.message).includes('inquiryId')) {
          retries++;
          inquiryId = await generateUniqueInquiryId();
          newRegistration.inquiryId = inquiryId;
          continue;
        }
        throw saveErr;
      }
    }

    // Auto-archive any previous rejected registration for this couple or phone on this event
    // so it doesn't create duplicate entries in the active admin registrations list
    try {
      const escapeStr = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      await RegModel.updateMany(
        {
          _id: { $ne: newRegistration._id },
          ...eventFilter,
          $or: [
            phoneFilter,
            ...(hNameTrimmed && wNameTrimmed && sNameTrimmed ? [{
              husbandName: { $regex: new RegExp(`^${escapeStr(hNameTrimmed)}$`, 'i') },
              wifeName: { $regex: new RegExp(`^${escapeStr(wNameTrimmed)}$`, 'i') },
              surname: { $regex: new RegExp(`^${escapeStr(sNameTrimmed)}$`, 'i') }
            }] : [])
          ],
          status: 'rejected',
          isDeleted: { $ne: true }
        },
        {
          $set: {
            isDeleted: true,
            deletedAt: new Date(),
            rejectionReason: `Superseded by re-registration (${newRegistration.inquiryId})`
          }
        }
      );
    } catch (archiveErr) {
      console.warn(`[RegistrationService] Could not auto-archive prior rejected registration:`, archiveErr.message);
    }

    const isEarlyRegistration = Boolean(program.isPaymentEnabled === false || program.earlyRegistrationMode === true || program.communicationsEnabled === false);

    const customerName = `${husbandName || ''} & ${wifeName || ''}`.trim() || 'Valued Couple';
    const eventName = program.name || 'Ek Duje Ke Liye Seminar';
    const eventDate = program.date || 'TBD';
    const eventTime = program.time || '8:30 PM';
    const venue = program.venue || 'Sardar Smruti Bhavan, Surat';
    const feeAmount = `₹${amount}`;

    if (isEarlyRegistration) {
      // Early Registration: Send Registration Received Acknowledgment (Payment not open yet)
      try {
        await sendUtilityTemplate({
          recipientPhone: cleanPhone,
          templateKey: 'edkl_registration_received_v1',
          languageCode: 'en_US',
          variables: {
            customerName,
            eventName,
            registrationId: inquiryId,
            eventDate,
            eventTime,
            venue,
            statusText: 'Early Registration Received'
          },
          idempotencyKey: `REGISTRATION_RECEIVED:${newRegistration._id}:${inquiryId}`,
          registrationId: newRegistration._id,
          eventId: program.id,
          inquiryId,
          trigger: 'early_registration_created'
        });
      } catch (msgErr) {
        console.warn('[RegistrationService] Early registration WhatsApp dispatch notice:', msgErr.message);
      }
    } else {
      // Standard Registration with Active Online Payment:
      // Attendee is directed straight to Razorpay online payment on website.
      // Zero immediate WhatsApp noise while user is in active checkout.
      // If customer leaves unpaid, automated 10-minute polite reminder will handle it gracefully.
    }

    // Auto-generate pass and send WhatsApp confirmation if registration was approved
    if (newRegistration.status === 'approved' && isPaymentCaptured) {
      try {
        await qrPassService.ensurePass(newRegistration, program);
      } catch (passErr) {
        console.warn(`[RegistrationService] Team100 pass generation notice for ${inquiryId}:`, passErr.message);
      }

      if (cleanPhone) {
        try {
          await sendUtilityTemplate({
            recipientPhone: cleanPhone,
            templateKey: 'edkl_payment_confirmed_pass_v1',
            languageCode: 'en_US',
            variables: {
              customerName,
              eventName,
              eventDate: formatToDDMMYYYY(program.date) || '25-10-2026',
              eventTime,
              venue,
              registrationId: inquiryId,
              inquiryId
            },
            idempotencyKey: `TEAM100_CASH_CONFIRMED:${newRegistration._id}:${inquiryId}`,
            registrationId: newRegistration._id,
            eventId: program.id,
            inquiryId,
            trigger: 'team100_cash_auto_approved'
          });
        } catch (msgErr) {
          console.warn(`[RegistrationService] Team100 WhatsApp dispatch notice for ${inquiryId}:`, msgErr.message);
        }
      }

      try {
        await communicationSchedulerService.scheduleRegistrationLifecycle(newRegistration, program);
      } catch (lcErr) {
        console.warn(`[RegistrationService] Team100 lifecycle schedule notice for ${inquiryId}:`, lcErr.message);
      }
    }

    return {
      registration: newRegistration,
      inquiryId,
      customerToken,
      amount,
      programName: program.name,
      zoneId: selectedZone ? selectedZone.id : null,
      zoneName: selectedZone ? selectedZone.name : null,
      gate: selectedZone?.gate || null,
      earlyRegistration: isEarlyRegistration,
      isPaymentEnabled: !isEarlyRegistration && !(isExplicitCash && teamMember),
      isTeam100Cash: Boolean(isExplicitCash && teamMember),
      team100MemberName: teamMember ? teamMember.name : null,
      isAutoApproved: Boolean(isExplicitCash && teamMember && isWithinQuota),
      status: newRegistration.status
    };
    } finally {
      registrationLocks.delete(lockKey);
    }
  }

  /**
   * Step-1 lead capture for tiered events ("Next" clicked, category not chosen yet).
   * Saves one `inquiry` record with a temporary EKnn-INQ-nnn number and no zone/amount.
   * Never touches an existing record, never holds a seat, never uploads media or sends messages.
   * The later Pay submit (createRegistration) supersedes the lead and assigns the real tier number.
   */
  async captureLead(data, options = {}) {
    const { husbandName, wifeName, surname, phoneNumber, programId, whatsappOptIn = true } = data;

    const program = await eventService.getEventBySlug(programId) || await Event.findOne({
      $or: [{ id: programId }, { slug: programId }, { date: programId }]
    }).lean();
    if (!program) {
      const err = new Error('Invalid program/slot selected.');
      err.status = 400;
      throw err;
    }

    TransactionReadinessPolicy.assertRegistrationReady(program, options);

    if (!(program.hasZones && Array.isArray(program.zones) && program.zones.length > 0)) {
      const err = new Error('Lead capture is only available for events with ticket categories.');
      err.status = 400;
      err.code = 'LEAD_NOT_SUPPORTED';
      throw err;
    }

    const isConcluded = program.status === 'completed' || program.status === 'archived';
    const isRegistrationClosed = program.status === 'registration_closed' || program.isInquiryClosed === true || program.isRegistrationOpen === false;
    if (isConcluded || isRegistrationClosed) {
      const err = new Error('Registrations for this program slot are currently closed.');
      err.status = 400;
      throw err;
    }
    if (program.date && program.date.toUpperCase() !== 'TBD') {
      const eventStartAt = communicationSchedulerService.parseEventDateTime(program.date, program.time || '8:30 PM');
      if (eventStartAt && Date.now() >= eventStartAt.getTime()) {
        const err = new Error('Registration closed. This event has already started or concluded.');
        err.status = 400;
        err.code = 'EVENT_STARTED';
        throw err;
      }
    }

    const hName = String(husbandName || '').trim();
    const wName = String(wifeName || '').trim();
    const sName = String(surname || '').trim();
    const cleanPhone = String(phoneNumber || '').replace(/\D/g, '').slice(-10);
    if (!hName || !wName || !sName || cleanPhone.length !== 10) {
      const err = new Error('Couple names and a valid 10-digit mobile number are required.');
      err.status = 400;
      throw err;
    }

    const { Registration: RegModel } = resolveModelsForEvent(program);

    const lockKey = `${cleanPhone}_${program.id}`;
    if (registrationLocks.has(lockKey)) {
      const err = new Error('Registration is currently being processed. Please wait a moment.');
      err.status = 429;
      throw err;
    }
    registrationLocks.add(lockKey);

    try {
      const progIdentifiers = [program.id, program.slug, program.date].filter(Boolean);
      const eventFilter = {
        $or: [
          { programId: { $in: progIdentifiers } },
          ...(program.date ? [{ programDate: program.date }] : [])
        ]
      };
      const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const normalizedPhone = `+91${cleanPhone}`;

      // Any active record for this phone or couple on this event (lead, pending, approved) is left untouched.
      const existing = await RegModel.findOne({
        $and: [
          eventFilter,
          {
            $or: [
              { phoneNumber: { $in: [cleanPhone, `91${cleanPhone}`, normalizedPhone] } },
              { 'husband.normalizedPhone': normalizedPhone },
              { 'wife.normalizedPhone': normalizedPhone },
              {
                husbandName: { $regex: new RegExp(`^${escapeRegExp(hName)}$`, 'i') },
                wifeName: { $regex: new RegExp(`^${escapeRegExp(wName)}$`, 'i') },
                surname: { $regex: new RegExp(`^${escapeRegExp(sName)}$`, 'i') }
              }
            ]
          }
        ],
        status: { $ne: 'rejected' },
        isDeleted: { $ne: true }
      }).select('_id').lean();

      if (existing) {
        return { created: false };
      }

      const eventPrefix = resolveEventInquiryPrefix(program);
      const counterKey = `inquiryNumber_${program.id}_INQ`;
      const generateLeadId = async () => {
        for (let attempt = 0; attempt < 50; attempt++) {
          const counterVal = await getNextSequence(counterKey);
          const candidateId = `${eventPrefix}-INQ-${String(counterVal).padStart(3, '0')}`;
          const taken = await RegModel.findOne({ inquiryId: candidateId }).select('_id').lean();
          if (!taken) return candidateId;
        }
        return `${eventPrefix}-INQ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      };

      const lead = new RegModel({
        inquiryId: await generateLeadId(),
        customerToken: crypto.randomBytes(16).toString('hex'),
        husbandName: hName,
        wifeName: wName,
        surname: sName,
        phoneNumber: cleanPhone,
        husband: { name: hName, phone: cleanPhone, normalizedPhone, email: null, normalizedEmail: null },
        wife: { name: wName, phone: null, normalizedPhone: null, email: null, normalizedEmail: null },
        primaryContact: 'husband',
        whatsappOptIn: Boolean(whatsappOptIn),
        whatsappOptInAt: whatsappOptIn ? new Date() : null,
        whatsappConsentSource: whatsappOptIn ? 'registration_form' : '',
        whatsappMarketingOptIn: false,
        programId: program.id,
        programName: program.name,
        programDate: program.date,
        programTime: program.time || '8:30 PM',
        status: 'inquiry',
        zoneId: null,
        zoneName: null,
        zonePrice: null,
        gate: null,
        payment: { provider: 'razorpay', status: 'pending', amount: 0, currency: 'INR', paidAt: null },
        ...(options?.testRunId || data?.testRunId ? { testRunId: options?.testRunId || data?.testRunId } : {})
      });

      for (let retries = 0; ; retries++) {
        try {
          await lead.save();
          break;
        } catch (saveErr) {
          if (saveErr.code === 11000 && String(saveErr.message).includes('inquiryId') && retries < 5) {
            lead.inquiryId = await generateLeadId();
            continue;
          }
          throw saveErr;
        }
      }

      return { created: true, inquiryId: lead.inquiryId };
    } finally {
      registrationLocks.delete(lockKey);
    }
  }

  /**
   * Get registration status by inquiry ID with central media resolution
   */
  async getStatus(inquiryId) {
    if (!inquiryId) return null;
    const rawId = String(inquiryId).trim();
    const formattedId = rawId.split('?')[0].split('&')[0].trim();
    let submission = await Registration.findOne({
      $or: [
        { inquiryId: formattedId },
        { inquiryId: formattedId.toUpperCase() },
        { previousInquiryId: formattedId },
        { previousInquiryId: formattedId.toUpperCase() }
      ],
      isDeleted: { $ne: true }
    }).lean();

    if (!submission) {
      try {
        submission = await getOct25Database().Registration.findOne({
          $or: [
            { inquiryId: formattedId },
            { inquiryId: formattedId.toUpperCase() },
            { previousInquiryId: formattedId },
            { previousInquiryId: formattedId.toUpperCase() }
          ],
          isDeleted: { $ne: true }
        }).lean();
      } catch {
        submission = null;
      }
    }

    if (!submission) {
      try {
        submission = await getOct25Database('ekdujekeliye_oct25').Registration.findOne({
          $or: [
            { inquiryId: formattedId },
            { inquiryId: formattedId.toUpperCase() },
            { previousInquiryId: formattedId },
            { previousInquiryId: formattedId.toUpperCase() }
          ],
          isDeleted: { $ne: true }
        }).lean();
      } catch {
        submission = null;
      }
    }

    if (!submission) return null;

    let program = null;

    // 1. Dynamic lookup by programId / slug
    if (submission.programId) {
      program = await eventService.getEventBySlug(submission.programId);
    }

    // 2. Direct lookup by programDate if date is valid
    if (!program && submission.programDate && submission.programDate !== 'TBD' && submission.programDate !== 'TBA') {
      program = await Event.findOne({ date: submission.programDate }).lean();
    }

    // 3. Dynamic lookup by sequence prefix (e.g. EK06-xx -> sequenceNumber: 6)
    if (!program && submission.inquiryId) {
      const match = String(submission.inquiryId).toUpperCase().match(/^EK(\d{1,2})-/);
      if (match) {
        const seqNum = parseInt(match[1], 10);
        program = await Event.findOne({ sequenceNumber: seqNum }).lean();
      }
    }

    // 4. Fallback lookup by ID with stripped suffixes
    if (!program && submission.programId) {
      program = await Event.findOne({
        $or: [
          { id: submission.programId },
          { id: submission.programId.replace(/-\d+$/, '') },
          { slug: submission.programId }
        ]
      }).lean();
    }

    // 5. Fresh DB lookup: If program was resolved but cardTemplate is null/empty, fetch fresh template from DB
    if (!program?.cardTemplate && !program?.cardTemplateUrl) {
      const isMega = submission.programId === 'prog-25oct-mega-seminar-2026' || String(submission.inquiryId).startsWith('EKDL-');
      const searchConditions = [];
      if (submission.programId) searchConditions.push({ id: submission.programId });
      if (submission.programDate && submission.programDate !== 'TBD') searchConditions.push({ date: submission.programDate });
      if (program?.id) searchConditions.push({ id: program.id });
      if (program?.date) searchConditions.push({ date: program.date });

      if (searchConditions.length > 0) {
        let freshEvent = null;
        if (isMega) {
          try {
            freshEvent = await getOct25Database('ekdujekeliye_oct25').Event.findOne({ $or: searchConditions }).lean();
          } catch (_) {}
          if (!freshEvent) {
            try {
              freshEvent = await getOct25Database().Event.findOne({ $or: searchConditions }).lean();
            } catch (_) {}
          }
        }
        if (!freshEvent) {
          freshEvent = await Event.findOne({ $or: searchConditions }).lean();
        }
        if (freshEvent && (freshEvent.cardTemplate || freshEvent.cardTemplateUrl)) {
          program = { ...(program || {}), ...freshEvent };
        }
      }
    }

    const mediaState = await mediaService.resolveRegistrationMedia(submission, null, program);
    // Prioritize the Event's current active card template over any stale registration cardTemplate!
    // NEVER fall back to legacy /card_template.png with 24 July graphics
    let resolvedTemplate = program?.cardTemplateUrl || program?.cardTemplate || '';
    if (!resolvedTemplate && submission.cardTemplate && !submission.cardTemplate.includes('card_template.png')) {
      resolvedTemplate = submission.cardTemplate;
    }

    let resolvedInvitationCardUrl = submission.invitationCardUrl;
    if (!resolvedInvitationCardUrl) {
      resolvedInvitationCardUrl = `/api/invitations/${encodeURIComponent(submission.inquiryId)}/card.jpg`;
      // Pre-warm card generation in background so subsequent loads hit CDN directly
      invitationCardService.ensureInvitationCardImage(submission, program).catch(err => {
        console.warn(`[getStatus] Background card pre-render notice for ${submission.inquiryId}:`, err.message);
      });
    }

    return {
      ...submission,
      ...mediaState,
      invitationCardUrl: resolvedInvitationCardUrl,
      cardTemplate: resolvedTemplate || null,
      program: program ? {
        ...program,
        cardTemplate: resolvedTemplate || null,
        cardTemplateUrl: resolvedTemplate || null
      } : null
    };
  }
}

export const registrationService = new RegistrationService();
