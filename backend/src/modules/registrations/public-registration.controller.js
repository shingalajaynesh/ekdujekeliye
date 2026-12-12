import crypto from 'crypto';
import sharp from 'sharp';
import { registrationService } from './registration.service.js';
import { Registration } from '../../models/Registration.js';
import { MediaArchive } from '../../models/MediaArchive.js';
import { mediaService } from '../media/media.service.js';
import { clearSubmissionsCache } from './registration.controller.js';
import { getOct25Database } from '../../db/megaEventDb.js';
import { storageService } from '../../services/storage.service.js';
import { r2Provider } from '../../integrations/r2/r2.provider.js';
import { warmRegistrationMediaCache, invalidateRegistrationMediaCache } from '../media/media.controller.js';
import { eventService } from '../events/event.service.js';
import { invitationCardService } from '../../services/invitationCard.service.js';
import { createSessionToken } from '../auth/auth.service.js';
import { qrPassService } from '../passes/qrPass.service.js';
import { env } from '../../config/env.js';

export const submitRegistration = async (req, res) => {
  const {
    husbandName,
    wifeName,
    surname,
    phoneNumber,
    programId,
    whatsappOptIn,
    zoneId,
    husband,
    wife,
    anniversaryDate,
    primaryContact
  } = req.body;

  let parsedHusband = {};
  if (husband) {
    try { parsedHusband = typeof husband === 'string' ? JSON.parse(husband) : husband; } catch {}
  }
  if (!parsedHusband.name) parsedHusband.name = req.body.husbandName || husbandName;
  if (!parsedHusband.phone && !parsedHusband.mobile) parsedHusband.phone = req.body.husbandMobile || req.body.husbandPhone || phoneNumber;
  if (!parsedHusband.email) parsedHusband.email = req.body.husbandEmail;
  if (parsedHusband.mobile && !parsedHusband.phone) parsedHusband.phone = parsedHusband.mobile;

  let parsedWife = {};
  if (wife) {
    try { parsedWife = typeof wife === 'string' ? JSON.parse(wife) : wife; } catch {}
  }
  if (!parsedWife.name) parsedWife.name = req.body.wifeName || wifeName;
  if (!parsedWife.phone && !parsedWife.mobile) parsedWife.phone = req.body.wifeMobile || req.body.wifePhone;
  if (!parsedWife.email) parsedWife.email = req.body.wifeEmail;
  if (parsedWife.mobile && !parsedWife.phone) parsedWife.phone = parsedWife.mobile;

  const effectiveHName = husbandName || parsedHusband.name;
  const effectiveWName = wifeName || parsedWife.name;
  const effectivePhone = phoneNumber || parsedHusband.phone || parsedWife.phone;

  if (!effectiveHName || !effectiveWName || !surname || !effectivePhone || !programId) {
    return res.status(400).json({ error: 'All fields including couple names, phone number, and program slot are required.' });
  }

  // Step-1 lead capture ("Next" clicked before choosing a category): saves an inquiry lead only.
  if (req.body.leadOnly === 'true' || req.body.leadOnly === true) {
    try {
      const lead = await registrationService.captureLead({
        husbandName: effectiveHName,
        wifeName: effectiveWName,
        surname,
        phoneNumber: effectivePhone,
        programId,
        whatsappOptIn: whatsappOptIn === true || whatsappOptIn === 'true' || whatsappOptIn === 'on'
      });
      if (lead.created) clearSubmissionsCache();
      return res.status(200).json({ success: true });
    } catch (err) {
      return res.status(err.status || 500).json({ error: err.message || 'Server error saving inquiry.' });
    }
  }

  const couplePhotoFile = req.files && req.files['couplePhoto'] ? req.files['couplePhoto'][0] : null;

  try {
    const result = await registrationService.createRegistration({
      husbandName: effectiveHName,
      wifeName: effectiveWName,
      surname,
      phoneNumber: effectivePhone,
      programId,
      couplePhotoFile,
      whatsappOptIn: whatsappOptIn === true || whatsappOptIn === 'true' || whatsappOptIn === 'on',
      zoneId: zoneId || null,
      husband: parsedHusband,
      wife: parsedWife,
      anniversaryDate: anniversaryDate || req.body.anniversaryDate,
      primaryContact: primaryContact || req.body.primaryContact || 'husband',
      referralCode: req.body.referralCode || req.body.ref,
      promoCode: req.body.promoCode || req.body.promo,
      paymentMode: req.body.paymentMode || req.body.paymentMethod
    });

    clearSubmissionsCache();

    res.status(200).json({
      success: true,
      message: result.isTeam100Cash
        ? (result.isAutoApproved
            ? `Registration confirmed! Cash payment received via Ambassador ${result.team100MemberName || ''}.`
            : `Registration submitted! Cash payment pending verification via Ambassador ${result.team100MemberName || ''}.`)
        : (result.earlyRegistration
            ? 'Early registration received successfully. Online payment will open shortly.'
            : 'Registration created successfully. Please proceed with payment.'),
      inquiryId: result.inquiryId,
      customerToken: result.customerToken,
      amount: result.amount,
      programName: result.programName,
      zoneId: result.zoneId || null,
      zoneName: result.zoneName || null,
      earlyRegistration: Boolean(result.earlyRegistration),
      isPaymentEnabled: Boolean(result.isPaymentEnabled),
      isTeam100Cash: Boolean(result.isTeam100Cash),
      isAutoApproved: Boolean(result.isAutoApproved),
      team100MemberName: result.team100MemberName || null
    });
  } catch (err) {
    if (err.alreadyRegistered) {
      return res.status(400).json({
        error: err.message,
        alreadyRegistered: true,
        inquiryId: err.inquiryId,
        status: err.statusType,
        customerToken: err.customerToken
      });
    }
    res.status(err.status || 500).json({ error: err.message || 'Server error processing registration.' });
  }
};

export const getRegistrationStatus = async (req, res) => {
  const { inquiryId } = req.params;
  try {
    const rawId = String(inquiryId || '').trim();
    const cleanId = rawId.split('?')[0].split('&')[0].trim();
    const result = await registrationService.getStatus(cleanId);
    if (!result) return res.status(404).json({ error: 'Registration not found.' });

    // If valid token is provided in query or header, auto-establish 21-day attendee device session
    const tokenCandidate = req.query?.token || req.query?.auth_token || req.headers['x-customer-token'];
    let sessionToken = null;
    if (tokenCandidate) {
      const cleanToken = String(tokenCandidate).trim();
      const isValidCustomerToken = Boolean(result.customerToken && result.customerToken === cleanToken);
      const isVerifiedPassToken = Boolean(qrPassService.verifyPassAccessToken(cleanToken, cleanId));

      if (isValidCustomerToken || isVerifiedPassToken) {
        try {
          const session = createSessionToken({
            role: 'ATTENDEE',
            identifier: result.phoneNumber || result.inquiryId,
            phone: result.phoneNumber,
            email: result.husband?.email || result.wife?.email || result.email || '',
            name: `${result.husbandName || ''} & ${result.wifeName || ''} ${result.surname || ''}`.trim(),
            inquiryId: result.inquiryId
          });
          res.cookie('edkl_session', session.token, {
            httpOnly: true,
            secure: env.APP_ENV === 'production',
            sameSite: 'lax',
            maxAge: 21 * 24 * 60 * 60 * 1000
          });
          sessionToken = session.token;
        } catch (_) {}
      }
    }

    res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=120, stale-while-revalidate=3600');
    res.json({
      ...result,
      ...(sessionToken ? { sessionToken } : {})
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error retrieving status.' });
  }
};

export const getCouplePhotoRedirect = async (req, res) => {
  const { inquiryId } = req.params;
  try {
    let sub = await Registration.findOne({ inquiryId }, { couplePhoto: 1, programId: 1 }).lean();
    if (!sub) {
      try {
        sub = await getOct25Database().Registration.findOne({ inquiryId }, { couplePhoto: 1, programId: 1 }).lean();
      } catch {}
    }
    if (!sub || !sub.couplePhoto) {
      return res.redirect(302, '/sample_couple.png');
    }

    // Check if verified archive exists in Google Drive
    const archive = await MediaArchive.findOne({
      registrationId: inquiryId,
      status: { $in: ['VERIFIED', 'ARCHIVED'] }
    }).select('status driveFileId cloudinaryOriginalStatus').lean();

    if (archive && archive.driveFileId) {
      const token = mediaService.generateSignedMediaToken({
        registrationId: inquiryId,
        archiveId: archive._id ? archive._id.toString() : '',
        purpose: 'preview',
        preset: 'normal'
      });
      return res.redirect(302, `/api/admin/media/${encodeURIComponent(inquiryId)}/preview?preset=normal&exp=${token.expiresAt}&sig=${token.sig}`);
    }

    if (sub.couplePhoto.startsWith('/api/media/') || sub.couplePhoto.startsWith('http://') || sub.couplePhoto.startsWith('https://')) {
      return res.redirect(302, sub.couplePhoto);
    }
    return res.redirect(302, '/sample_couple.png');
  } catch (err) {
    res.status(500).json({ error: 'Error redirecting to photo.' });
  }
};

export const getPaymentScreenshotRedirect = async (req, res) => {
  const { inquiryId } = req.params;
  try {
    let sub = await Registration.findOne({ inquiryId }, { paymentScreenshot: 1, customerToken: 1 }).lean();
    if (!sub) {
      try {
        sub = await getOct25Database().Registration.findOne({ inquiryId }, { paymentScreenshot: 1, customerToken: 1 }).lean();
      } catch {}
    }
    if (!sub || !sub.paymentScreenshot) {
      return res.status(404).json({ error: 'Screenshot not found.' });
    }

    // Access Authorization:
    // 1. Authenticated administrator (req.user set by auth middleware)
    const isAdmin = Boolean(req.user && (req.user.role === 'SUPER_ADMIN' || req.user.role === 'EVENT_ADMIN' || req.user.authenticated));

    // 2. Client-scoped token: Allow client access via ?token=... or Header x-customer-token
    const clientToken = (req.query?.token ? String(req.query.token).trim() : '') ||
      (req.headers['x-customer-token'] ? String(req.headers['x-customer-token']).trim() : '');
    const isAuthorizedClient = Boolean(clientToken && sub.customerToken && clientToken === sub.customerToken);

    if (!isAdmin && !isAuthorizedClient) {
      return res.status(401).json({
        error: 'Unauthorized: Access to payment screenshots requires administrative credentials or a valid client token (?token=<customerToken>).'
      });
    }

    if (sub.paymentScreenshot.startsWith('http://') || sub.paymentScreenshot.startsWith('https://')) {
      return res.redirect(302, sub.paymentScreenshot);
    }
    return res.status(404).json({ error: 'Screenshot not available.' });
  } catch (err) {
    res.status(500).json({ error: 'Error redirecting to screenshot.' });
  }
};

export const uploadCouplePhotoPublic = async (req, res) => {
  const { inquiryId } = req.params;
  try {
    if (!inquiryId) return res.status(400).json({ error: 'Inquiry ID is required.' });
    const cleanInquiryId = inquiryId.trim().toUpperCase();

    let isOct25 = cleanInquiryId.startsWith('EKDL-') || cleanInquiryId.startsWith('EK25-');
    let existing = null;
    if (isOct25) {
      try {
        existing = await getOct25Database().Registration.findOne({
          $or: [
            { inquiryId: cleanInquiryId, isDeleted: { $ne: true } },
            { inquiryId: inquiryId.trim(), isDeleted: { $ne: true } },
            { inquiryId: cleanInquiryId }
          ]
        });
      } catch {}
    }

    if (!existing) {
      existing = await Registration.findOne({
        $or: [
          { inquiryId: cleanInquiryId, isDeleted: { $ne: true } },
          { inquiryId: inquiryId.trim(), isDeleted: { $ne: true } },
          { inquiryId: cleanInquiryId }
        ]
      });
      if (!existing && !isOct25) {
        try {
          existing = await getOct25Database().Registration.findOne({
            $or: [
              { inquiryId: cleanInquiryId, isDeleted: { $ne: true } },
              { inquiryId: inquiryId.trim(), isDeleted: { $ne: true } },
              { inquiryId: cleanInquiryId }
            ]
          });
          if (existing) isOct25 = true;
        } catch {}
      }
    }

    if (!existing) return res.status(404).json({ error: 'Registration not found.' });
    if (existing.programId === 'prog-25oct-mega-seminar-2026' || existing.programDate === '25-10-2026' || existing.inquiryId?.startsWith('EKDL-')) {
      isOct25 = true;
    }

    const couplePhotoFile = req.files && req.files['couplePhoto'] ? req.files['couplePhoto'][0] : null;
    if (!couplePhotoFile) {
      return res.status(400).json({ error: 'Please select a couple photo to upload.' });
    }

    let photoNormalUrl = `/api/media/${existing.inquiryId}/couple-photo?preset=normal`;
    let photoThumbUrl = `/api/media/${existing.inquiryId}/couple-photo?preset=thumb`;

    try {
      const opaqueMediaId = crypto.randomBytes(16).toString('hex');
      const eventKey = existing.programId?.startsWith('prog-')
        ? (existing.inquiryId.split('-')[0] || 'EK06')
        : (existing.programId || 'EK06');
      const baseKey = `prod/events/${eventKey}/registrations/${existing.inquiryId}/couple/${opaqueMediaId}`;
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
      existing.mediaProvider = 'R2';
      existing.r2Media = {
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
      existing.couplePhoto = photoNormalUrl;
      existing.photoThumbnailUrl = photoThumbUrl;
    } catch (uploadErr) {
      console.error(`[uploadCouplePhotoPublic] Private R2 upload failed for ${existing.inquiryId}, falling back to storage:`, uploadErr.message);
      try {
        const base64Data = `data:${couplePhotoFile.mimetype || 'image/jpeg'};base64,${couplePhotoFile.buffer.toString('base64')}`;
        const couplePhotoUrl = await storageService.upload({
          data: base64Data,
          folder: 'couplePhotos',
          filename: `${existing.inquiryId}_couple`
        });
        existing.couplePhoto = couplePhotoUrl;
        existing.photoThumbnailUrl = couplePhotoUrl;
        const rawKey = couplePhotoUrl.replace(/^https?:\/\/[^/]+\//, '');
        existing.mediaProvider = 'R2';
        existing.r2Media = {
          status: 'R2_PRIMARY',
          bucket: r2Provider.publicBucket,
          isPrivate: false,
          key: rawKey,
          thumbKey: rawKey,
          normalKey: rawKey,
          largeKey: rawKey,
          verifiedAt: new Date()
        };
      } catch (storageErr) {
        console.error(`[uploadCouplePhotoPublic] Storage upload fallback failed for ${existing.inquiryId}:`, storageErr.message);
      }
    }

    existing.invitationHash = null;
    existing.invitationCardUrl = null;
    existing.frameAdjusted = true;
    existing.frameAdjustedAt = new Date();
    await existing.save();

    if (isOct25) {
      try {
        await Registration.updateOne(
          { inquiryId: existing.inquiryId },
          {
            $set: {
              couplePhoto: existing.couplePhoto,
              photoThumbnailUrl: existing.photoThumbnailUrl,
              mediaProvider: existing.mediaProvider,
              r2Media: existing.r2Media,
              invitationHash: null,
              invitationCardUrl: null,
              frameAdjusted: existing.frameAdjusted,
              frameAdjustedAt: existing.frameAdjustedAt
            }
          }
        );
      } catch (mirrorErr) {
        console.warn(`[uploadCouplePhotoPublic] Primary mirror notice:`, mirrorErr.message);
      }
    }

    invalidateRegistrationMediaCache(existing.inquiryId);
    warmRegistrationMediaCache([existing.toObject ? existing.toObject() : existing]);
    clearSubmissionsCache();

    Promise.resolve().then(async () => {
      try {
        const eventObj = await eventService.getEventBySlug(existing.programId);
        await invitationCardService.ensureInvitationCard(existing, eventObj);
      } catch (e) {
        console.warn(`[uploadCouplePhotoPublic] Card regen notice:`, e.message);
      }
    });

    return res.status(200).json({
      success: true,
      message: 'Couple photo uploaded successfully.',
      couplePhoto: existing.couplePhoto,
      photoThumbnailUrl: existing.photoThumbnailUrl,
      inquiryId: existing.inquiryId
    });
  } catch (err) {
    console.error(`[uploadCouplePhotoPublic] Error for ${inquiryId}:`, err);
    return res.status(500).json({ error: err.message || 'Failed to upload couple photo.' });
  }
};
