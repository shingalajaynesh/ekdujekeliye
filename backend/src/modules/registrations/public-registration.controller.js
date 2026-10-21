import { registrationService } from './registration.service.js';
import { Registration } from '../../models/Registration.js';
import { MediaArchive } from '../../models/MediaArchive.js';
import { mediaService } from '../media/media.service.js';
import { clearSubmissionsCache } from './registration.controller.js';
import { getOct25Database } from '../../db/megaEventDb.js';
import { storageService } from '../../services/storage.service.js';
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

    let isOct25 = false;
    let existing = await Registration.findOne({
      $or: [
        { inquiryId: cleanInquiryId, isDeleted: { $ne: true } },
        { inquiryId: inquiryId.trim(), isDeleted: { $ne: true } },
        { inquiryId: cleanInquiryId }
      ]
    });

    if (!existing) {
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

    if (!existing) return res.status(404).json({ error: 'Registration not found.' });

    const couplePhotoFile = req.files && req.files['couplePhoto'] ? req.files['couplePhoto'][0] : null;
    if (!couplePhotoFile) {
      return res.status(400).json({ error: 'Please select a couple photo to upload.' });
    }

    const base64Data = `data:${couplePhotoFile.mimetype};base64,${couplePhotoFile.buffer.toString('base64')}`;
    const couplePhotoUrl = await storageService.upload({
      data: base64Data,
      folder: 'couplePhotos',
      filename: `${existing.inquiryId}_couple`
    });

    existing.couplePhoto = couplePhotoUrl;
    existing.photoThumbnailUrl = couplePhotoUrl;
    existing.invitationHash = null;
    existing.invitationCardUrl = null;
    if (existing.frameExportStatus === 'EXPORTED') {
      existing.frameExportStatus = 'MODIFIED';
    }
    await existing.save();

    clearSubmissionsCache();

    return res.status(200).json({
      success: true,
      message: 'Couple photo uploaded successfully.',
      couplePhoto: couplePhotoUrl,
      inquiryId: existing.inquiryId
    });
  } catch (err) {
    console.error(`[uploadCouplePhotoPublic] Error for ${inquiryId}:`, err);
    return res.status(500).json({ error: err.message || 'Failed to upload couple photo.' });
  }
};
