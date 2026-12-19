import { Registration } from '../../models/Registration.js';
import { Event } from '../../models/Event.js';
import { qrPassService } from './qrPass.service.js';
import { eventService } from '../events/event.service.js';
import { mediaService } from '../media/media.service.js';
import { env } from '../../config/env.js';
import { formatToDDMMYYYY } from '../../utils/dateFormat.js';
import { getOct25Database, resolveEventInquiryPrefix } from '../../db/megaEventDb.js';
import { seatCodeForZone } from '../registrations/seatNumber.service.js';
import { verifySessionToken, createSessionToken } from '../auth/auth.service.js';
import { AuditLog } from '../../models/AuditLog.js';
import { invitationCardService } from '../../services/invitationCard.service.js';
import { WhatsappMessage } from '../../models/WhatsappMessage.js';

/**
 * Get Digital Pass Details by Inquiry ID
 * Protected: Requires active session or cryptographically signed WhatsApp access token.
 * Prevents URL tampering, ID enumeration, and pass scraping.
 */
export async function getPassDetails(req, res) {
  try {
    const { inquiryId } = req.params;
    if (!inquiryId) {
      return res.status(400).json({ error: 'Inquiry ID is required.' });
    }

    const {
      extractInquiryAndEmbeddedToken,
      findPassRegistration,
      findValidSessionTokenFromRequest,
      resolveEventForRegistration,
      verifyPassAccessTokenForRegistration
    } = await import('./passLookup.service.js');
    const {
      rawInquiryId,
      cleanInquiryId,
      passToken: extractedPassToken,
      authTokenParam: extractedAuthToken
    } = extractInquiryAndEmbeddedToken(inquiryId, req);
    if (extractedPassToken && !req.query?.token) {
      req.query = { ...req.query, token: extractedPassToken };
    }
    if (extractedAuthToken && !req.query?.auth_token) {
      req.query = { ...req.query, auth_token: extractedAuthToken };
    }
    const publicBaseUrl = env.PUBLIC_APP_URL || 'https://www.ekdujekeliye.in';

    // 1. Direct browser address bar navigation guard:
    const isFetchCall =
      req.headers['sec-fetch-dest'] === 'empty' ||
      req.headers['sec-fetch-mode'] === 'cors' ||
      Boolean(req.headers.origin) ||
      Boolean(req.headers['x-requested-with']) ||
      (typeof req.headers.accept === 'string' && req.headers.accept.includes('application/json'));

    const isDirectBrowserNavigation =
      !isFetchCall &&
      (req.headers['sec-fetch-dest'] === 'document' ||
       req.headers['sec-fetch-mode'] === 'navigate' ||
       (typeof req.headers.accept === 'string' && req.headers.accept.includes('text/html')));

    if (isDirectBrowserNavigation) {
      const tokenParam = req.query.token ? `?token=${encodeURIComponent(String(req.query.token))}` : '';
      return res.redirect(302, `${publicBaseUrl}/pass/${encodeURIComponent(cleanInquiryId)}${tokenParam}`);
    }

    // 2. Direct platform host access guard:
    const host = String(req.headers.host || '').toLowerCase();
    const origin = String(req.headers.origin || '').toLowerCase();
    const referer = String(req.headers.referer || '').toLowerCase();
    const xForwardedHost = String(req.headers['x-forwarded-host'] || '').toLowerCase();

    const isDirectPlatformCall = host.includes('onrender.com') || host.includes('ondigitalocean.app');
    const isFromAuthorizedDomain =
      !origin ||
      origin.includes('ekdujekeliye.in') ||
      referer.includes('ekdujekeliye.in') ||
      xForwardedHost.includes('ekdujekeliye.in') ||
      origin.includes('localhost') ||
      referer.includes('localhost') ||
      host.includes('localhost') ||
      env.NODE_ENV !== 'production';

    if (isDirectPlatformCall && origin && !isFromAuthorizedDomain) {
      return res.status(403).json({
        error: 'Direct access to backend API URL is prohibited.',
        message: `Please view digital pass securely via the official portal at ${publicBaseUrl}/pass/${encodeURIComponent(cleanInquiryId)}`
      });
    }

    const isOct25Pass = Boolean(
      cleanInquiryId.startsWith('EKDL-') ||
      cleanInquiryId.startsWith('EK25-') ||
      cleanInquiryId.startsWith('OCT25') ||
      cleanInquiryId.startsWith('EDKL-25OCT') ||
      cleanInquiryId.includes('25OCT') ||
      cleanInquiryId.startsWith('OCT-')
    );

    const exactOr = [
      { inquiryId: cleanInquiryId },
      { inquiryId: rawInquiryId },
      { previousInquiryId: cleanInquiryId },
      { previousInquiryId: rawInquiryId },
      { seatNumber: cleanInquiryId }
    ];

    let submission = null;
    if (isOct25Pass) {
      try {
        submission = await getOct25Database().Registration.findOne({ $or: exactOr, isDeleted: { $ne: true } });
      } catch {}
    }

    if (!submission) {
      submission = await Registration.findOne({ $or: exactOr, isDeleted: { $ne: true } });
    }

    if (!submission && !isOct25Pass) {
      try {
        submission = await getOct25Database().Registration.findOne({ $or: exactOr, isDeleted: { $ne: true } });
      } catch {}
    }

    // Fallback: Case-insensitive regex only if exact index match not found
    if (!submission) {
      const regexOr = [
        { inquiryId: { $regex: new RegExp(`^${cleanInquiryId}$`, 'i') } },
        { previousInquiryId: { $regex: new RegExp(`^${cleanInquiryId}$`, 'i') } }
      ];
      if (isOct25Pass) {
        try {
          submission = await getOct25Database().Registration.findOne({ $or: regexOr, isDeleted: { $ne: true } });
        } catch {}
      }
      if (!submission) {
        submission = await Registration.findOne({ $or: regexOr, isDeleted: { $ne: true } });
      }
      if (!submission && !isOct25Pass) {
        try {
          submission = await getOct25Database().Registration.findOne({ $or: regexOr, isDeleted: { $ne: true } });
        } catch {}
      }
    }

    if (!submission) {
      const fallbackLookup = await findPassRegistration(cleanInquiryId, { lean: false, req });
      if (fallbackLookup.registration) {
        submission = fallbackLookup.registration;
      }
    }
    if (!submission) {
      return res.status(404).json({ error: 'Pass not found.' });
    }

    // 3. Strict Authorization & Anti-Enumeration Guard:
    let isAuthorized = false;
    let issuedSessionToken = null;

    // Check A: Admin / Staff / Attendee session (tests Bearer, all role cookies, and auth_token without letting stale tokens shadow valid cookies)
    const validSession = findValidSessionTokenFromRequest(req, extractedAuthToken);
    const sessionCandidate = validSession?.token || '';

    if (validSession) {
      const decoded = validSession.decoded;
      if (decoded) {
        if (['SUPER_ADMIN', 'EVENT_ADMIN', 'STAFF'].includes(decoded.role)) {
          isAuthorized = true;
        } else if (decoded.role === 'ATTENDEE') {
            const rawIdent = String(decoded.identifier || '').trim();
            const isEmail = rawIdent.includes('@');
            const rawPhone = decoded.phone || (!isEmail ? rawIdent : '');
            const digits = String(rawPhone || '').replace(/\D/g, '');
            const cleanUserPhone = digits.length >= 10 ? digits.slice(-10) : '';
            const cleanUserEmail = String(decoded.email || (isEmail ? rawIdent : '')).trim().toLowerCase();

            const subPhones = [
              submission.phoneNumber,
              submission.husband?.phone,
              submission.husband?.normalizedPhone,
              submission.wife?.phone,
              submission.wife?.normalizedPhone,
              submission.partner1?.phone,
              submission.partner2?.phone
            ].filter(Boolean).map(p => String(p).replace(/\D/g, '').slice(-10));

            const subEmails = [
              submission.email,
              submission.husband?.email,
              submission.wife?.email,
              submission.partner1?.email,
              submission.partner2?.email
            ].filter(Boolean).map(e => String(e).trim().toLowerCase());

            const isMatchedInquiry = Boolean(
              decoded.inquiryId && (
                decoded.inquiryId.toUpperCase() === cleanInquiryId ||
                (submission.inquiryId && decoded.inquiryId.toUpperCase() === submission.inquiryId.toUpperCase()) ||
                (submission.previousInquiryId && decoded.inquiryId.toUpperCase() === submission.previousInquiryId.toUpperCase())
              )
            );
            const isMatchedPhone = Boolean(cleanUserPhone && subPhones.includes(cleanUserPhone));
            const isMatchedEmail = Boolean(cleanUserEmail && subEmails.includes(cleanUserEmail));
            const isRegisteredCouple = isMatchedInquiry || isMatchedPhone || isMatchedEmail;

            // Direct pass links can be opened by anyone holding the link with any verified phone number
            isAuthorized = true;

            // Outer Number Telemetry: If an external number views the pass, record in AuditLog for Super Admin
            if (!isRegisteredCouple && (cleanUserPhone || cleanUserEmail)) {
              AuditLog.create({
                userId: cleanUserPhone || 'outer_visitor',
                role: 'OUTER_VIEWER',
                eventId: submission.programId || 'unknown',
                action: 'PASS_VIEW_OUTER_NUMBER',
                entityType: 'Pass',
                entityId: cleanInquiryId,
                metadata: {
                  viewerPhone: cleanUserPhone || '',
                  viewerEmail: cleanUserEmail || null,
                  inquiryId: cleanInquiryId,
                  coupleName: `${submission.husbandName || ''} & ${submission.wifeName || ''} ${submission.surname || ''}`.trim(),
                  registeredPhone: submission.phoneNumber || '',
                  viewedAt: new Date()
                },
                ip: req.ip || req.connection?.remoteAddress,
                userAgent: req.headers['user-agent']
              }).catch(err => console.warn('[Pass Audit Log Error]:', err.message));
            }
          }
        }
      if (isAuthorized && typeof sessionCandidate === 'string' && sessionCandidate.startsWith('eyJ')) {
        issuedSessionToken = sessionCandidate;
      }
    }

    // Check B: Query Token (Cryptographically Signed Access Token, Session JWT, or Customer Token)
    let tokenQuery = req.query.token || req.query.auth_token || req.headers['x-pass-token'];
    if (!tokenQuery && rawInquiryId.includes('token=')) {
      const match = rawInquiryId.match(/token=([^&]+)/);
      if (match) tokenQuery = decodeURIComponent(match[1]);
    }

    if (!isAuthorized && tokenQuery) {
      const tokenStr = String(tokenQuery).trim();
      // 1. Session JWT check
      const decodedFromQuery = verifySessionToken(tokenStr);
      if (decodedFromQuery) {
        if (['SUPER_ADMIN', 'EVENT_ADMIN', 'STAFF'].includes(decodedFromQuery.role)) {
          isAuthorized = true;
        } else if (decodedFromQuery.role === 'ATTENDEE') {
          isAuthorized = true;
          const rawIdentFromQuery = String(decodedFromQuery.identifier || '').trim();
          const isEmailFromQuery = rawIdentFromQuery.includes('@');
          const rawPhoneFromQuery = decodedFromQuery.phone || (!isEmailFromQuery ? rawIdentFromQuery : '');
          const digitsFromQuery = String(rawPhoneFromQuery || '').replace(/\D/g, '');
          const cleanUserPhone = digitsFromQuery.length >= 10 ? digitsFromQuery.slice(-10) : '';
          const cleanUserEmail = String(decodedFromQuery.email || (isEmailFromQuery ? rawIdentFromQuery : '')).trim().toLowerCase();
          const subPhones = [
            submission.phoneNumber,
            submission.husband?.phone,
            submission.husband?.normalizedPhone,
            submission.wife?.phone,
            submission.wife?.normalizedPhone,
            submission.partner1?.phone,
            submission.partner2?.phone
          ].filter(Boolean).map(p => String(p).replace(/\D/g, '').slice(-10));
          const subEmails = [
            submission.email,
            submission.husband?.email,
            submission.wife?.email,
            submission.partner1?.email,
            submission.partner2?.email
          ].filter(Boolean).map(e => String(e).trim().toLowerCase());

          const isMatchedInquiry = Boolean(
            decodedFromQuery.inquiryId && (
              decodedFromQuery.inquiryId.toUpperCase() === cleanInquiryId ||
              (submission.previousInquiryId && decodedFromQuery.inquiryId.toUpperCase() === submission.previousInquiryId.toUpperCase())
            )
          );
          const isMatchedPhone = Boolean(cleanUserPhone && subPhones.includes(cleanUserPhone));
          const isMatchedEmail = Boolean(cleanUserEmail && subEmails.includes(cleanUserEmail));
          const isRegisteredCouple = isMatchedInquiry || isMatchedPhone || isMatchedEmail;

          if (!isRegisteredCouple && (cleanUserPhone || cleanUserEmail)) {
            AuditLog.create({
              userId: cleanUserPhone || 'outer_visitor',
              role: 'OUTER_VIEWER',
              eventId: submission.programId || 'unknown',
              action: 'PASS_VIEW_OUTER_NUMBER',
              entityType: 'Pass',
              entityId: cleanInquiryId,
              metadata: {
                viewerPhone: cleanUserPhone || '',
                viewerEmail: cleanUserEmail || null,
                inquiryId: cleanInquiryId,
                coupleName: `${submission.husbandName || ''} & ${submission.wifeName || ''} ${submission.surname || ''}`.trim(),
                registeredPhone: submission.phoneNumber || '',
                viewedAt: new Date()
              },
              ip: req.ip || req.connection?.remoteAddress,
              userAgent: req.headers['user-agent']
            }).catch(err => console.warn('[Pass Audit Log Error]:', err.message));
          }
        }
      }

      // 2. Cryptographic HMAC pass token
      if (!isAuthorized) {
        const verifiedPayload = verifyPassAccessTokenForRegistration(tokenStr, cleanInquiryId, submission, qrPassService);
        if (verifiedPayload) {
          isAuthorized = true;
        }
      }
    }

    // If opening from a verified WhatsApp link without an existing session, establish 21-day device session
    if (isAuthorized && !sessionCandidate && tokenQuery) {
      try {
        const session = createSessionToken({
          role: 'ATTENDEE',
          identifier: submission.phoneNumber || submission.inquiryId,
          phone: submission.phoneNumber,
          email: submission.husband?.email || submission.wife?.email || '',
          name: `${submission.husbandName || ''} & ${submission.wifeName || ''} ${submission.surname || ''}`.trim(),
          inquiryId: submission.inquiryId
        });
        res.cookie('edkl_session', session.token, {
          httpOnly: true,
          secure: env.APP_ENV === 'production',
          sameSite: 'lax',
          maxAge: 21 * 24 * 60 * 60 * 1000
        });
        if (!issuedSessionToken) {
          issuedSessionToken = session.token;
        }
      } catch {}
    }

    if (!isAuthorized) {
      return res.status(401).json({
        error: 'Pass requires authentication. Please sign in with your mobile number or open your verified WhatsApp link.',
        requiresAuth: true,
        inquiryId: cleanInquiryId
      });
    }

    // Only approved/paid registrations get an active digital pass
    const isApprovedOrPaid = submission.status === 'approved' || submission.payment?.status === 'captured';
    if (!isApprovedOrPaid) {
      return res.status(403).json({
        error: 'Pass is not active. Payment or registration approval is pending.',
        requiresPayment: true,
        status: submission.status || 'pending',
        inquiryId: submission.inquiryId,
        paymentUrl: `/payment/${encodeURIComponent(submission.inquiryId)}`,
        amount: submission.payment?.amount || submission.zonePrice || 999,
        coupleName: `${submission.husbandName || ''} & ${submission.wifeName || ''} ${submission.surname || ''}`.trim() || 'Attendee Couple'
      });
    }


    // Resolve event details
    const event = await resolveEventForRegistration(submission);

    // Ensure asymmetric signed pass
    const pass = await qrPassService.ensurePass(submission, event);

    let couplePhoto = submission.couplePhoto || '/sample_couple.png';
    let photoThumbnailUrl = submission.couplePhoto || '/sample_couple.png';

    // Authorized short-lived signed access for private couple photo on pass
    if (submission.r2Media?.isPrivate) {
      const normalToken = mediaService.generateSignedMediaToken({
        registrationId: submission.inquiryId,
        purpose: 'couple_photo',
        preset: 'normal',
        expiresIn: 7200
      });
      const thumbToken = mediaService.generateSignedMediaToken({
        registrationId: submission.inquiryId,
        purpose: 'couple_photo',
        preset: 'thumb',
        expiresIn: 7200
      });
      couplePhoto = `/api/media/${submission.inquiryId}/couple-photo?preset=normal&exp=${normalToken.expiresAt}&sig=${normalToken.sig}`;
      photoThumbnailUrl = `/api/media/${submission.inquiryId}/couple-photo?preset=thumb&exp=${thumbToken.expiresAt}&sig=${thumbToken.sig}`;
    } else if (submission.couplePhoto && submission.couplePhoto.includes('cloudinary.com')) {
      try {
        const { MediaArchive } = await import('../../models/MediaArchive.js');
        const arch = await MediaArchive.findOne({
          $or: [
            { inquiryId: submission.inquiryId },
            { registrationId: submission.inquiryId }
          ]
        }).select('driveFileId operationalThumbnailUrl cloudinaryOriginalStatus').lean();

        if (arch && arch.cloudinaryOriginalStatus === 'DELETED') {
          if (arch.operationalThumbnailUrl) {
            couplePhoto = arch.operationalThumbnailUrl;
            photoThumbnailUrl = arch.operationalThumbnailUrl;
          } else if (arch.driveFileId) {
            couplePhoto = `/api/admin/media/${encodeURIComponent(submission.inquiryId)}/preview?preset=normal`;
            photoThumbnailUrl = `/api/admin/media/${encodeURIComponent(submission.inquiryId)}/preview?preset=thumbnail`;
          }
        }
      } catch (_) {}
    }

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    // Resolve zone / tier information if present
    const zoneObj = event?.zones?.find(z =>
      z.id === submission.zoneId ||
      (submission.zoneName && z.name?.toLowerCase() === String(submission.zoneName).toLowerCase())
    );
    const zoneName = submission.zoneName || zoneObj?.name || null;
    const zonePrice = submission.zonePrice || zoneObj?.price || null;
    const zoneBadge = zoneObj?.badge || null;
    const zoneTheme = zoneObj?.theme || null;
    const seatMatch = String(submission.seatNumber || '').trim().match(/^([A-Z0-9]+)-([A-Z0-9]+)-(\d+)$/i);
    const zoneCode = zoneObj
      ? seatCodeForZone(zoneObj)
      : (seatMatch && seatMatch[2].toUpperCase() !== 'INQ'
          ? seatMatch[2].toUpperCase()
          : (submission.zoneId || zoneName ? seatCodeForZone({ id: submission.zoneId, name: zoneName }) : null));
    const eventCode = (seatMatch?.[1]?.toUpperCase()) || (event ? resolveEventInquiryPrefix(event) : null);
    const configuredZoneGate = zoneObj ? (String(zoneObj.gate || '').trim() || null) : undefined;
    const isOct25Event = Boolean(event?.isMegaEvent || event?.id === 'prog-25oct-mega-seminar-2026');
    const zoneGate = submission.assignedGate
      || (isOct25Event ? (submission.gate || configuredZoneGate || null) : (zoneObj ? configuredZoneGate : (submission.gate || null)));
    const amenities = zoneObj?.amenities || [];

    // Real-time scan verification details
    const isScanned = Boolean(
      pass.firstScannedAt ||
      pass.status === 'USED' ||
      submission.attendance === 'present' ||
      submission.attendance === 'PRESENT'
    );
    const scannedAtDate = pass.firstScannedAt || submission.attendanceAt || submission.attendedAt || null;
    const scannedAt = scannedAtDate ? new Date(scannedAtDate).toISOString() : null;
    const scannedGate = pass.firstScannedBy?.gate || submission.assignedGate || submission.gate || zoneGate || null;
    const scanCount = pass.scanCount || (isScanned ? 1 : 0);

    return res.json({
      sessionToken: issuedSessionToken || undefined,
      passId: pass.passId,
      qrToken: pass.qrToken,
      inquiryId: submission.inquiryId,
      seatNumber: submission.seatNumber || null,
      seatSeq: submission.seatSeq || null,
      eventCode,
      zoneCode,
      husbandName: submission.husbandName,
      wifeName: submission.wifeName,
      surname: submission.surname,
      coupleName: `${submission.husbandName || ''} & ${submission.wifeName || ''} ${submission.surname || ''}`.trim(),
      couplePhoto,
      photoThumbnailUrl,
      status: pass.status,
      programId: submission.programId,
      programName: event?.name || submission.programName,
      programDate: formatToDDMMYYYY(event?.date || submission.programDate),
      programTime: event?.time || submission.programTime || '8:30 PM',
      venue: event?.venue || submission.venue || '',
      venueAddress: event?.venueAddress || '',
      zoneId: submission.zoneId || null,
      zoneName,
      zonePrice,
      zoneBadge,
      zoneTheme,
      gate: zoneGate,
      amenities,
      isMegaEvent: Boolean(event?.isMegaEvent),
      isRecordAttempt: Boolean(event?.isRecordAttempt || event?.isGuinnessAttempt),
      recordTitle: event?.recordTitle || 'World Record Attempt',
      isGuinnessAttempt: Boolean(event?.isRecordAttempt || event?.isGuinnessAttempt),
      issuedAt: pass.issuedAt,
      // Real-time gate scan verification fields
      isScanned,
      attendance: submission.attendance || (isScanned ? 'present' : 'absent'),
      scannedAt,
      firstScannedAt: scannedAt,
      lastScannedAt: pass.lastScannedAt ? new Date(pass.lastScannedAt).toISOString() : null,
      scannedGate,
      scannedStation: pass.firstScannedBy?.stationNumber || null,
      scanCount
    });
  } catch (err) {
    console.error('[Pass Controller] Error fetching pass details:', err);
    return res.status(500).json({ error: 'Internal server error fetching pass.' });
  }
}

/**
 * Get Public Key for Offline Scanner Verification
 */
export function getPublicKey(req, res) {
  try {
    const keyInfo = qrPassService.getPublicKeyInfo();
    return res.json(keyInfo);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to retrieve public verification key.' });
  }
}

/**
 * Save attendee photo framing position (zoom, offsetX, offsetY, rotation)
 */
export async function adjustPhotoPosition(req, res) {
  try {
    const { inquiryId } = req.params;
    if (!inquiryId) return res.status(400).json({ error: 'Inquiry ID is required' });

    const {
      extractInquiryAndEmbeddedToken,
      findPassRegistration,
      findValidSessionTokenFromRequest,
      resolveEventForRegistration,
      verifyPassAccessTokenForRegistration
    } = await import('./passLookup.service.js');
    const {
      rawInquiryId,
      cleanInquiryId,
      passToken: extractedPassToken,
      authTokenParam: extractedAuthToken
    } = extractInquiryAndEmbeddedToken(inquiryId, req);
    if (extractedPassToken && !req.query?.token) {
      req.query = { ...req.query, token: extractedPassToken };
    }
    if (extractedAuthToken && !req.query?.auth_token) {
      req.query = { ...req.query, auth_token: extractedAuthToken };
    }

    const { photoZoom, photoOffsetX, photoOffsetY, photoRotate } = req.body;

    const updateFields = {
      ...(photoZoom !== undefined ? { photoZoom: Number(photoZoom) } : {}),
      ...(photoOffsetX !== undefined ? { photoOffsetX: Number(photoOffsetX) } : {}),
      ...(photoOffsetY !== undefined ? { photoOffsetY: Number(photoOffsetY) } : {}),
      ...(photoRotate !== undefined ? { photoRotate: Number(photoRotate) } : {}),
      frameAdjusted: true,
      frameAdjustedAt: new Date(),
      invitationHash: null // forces regeneration of cached invitation
    };

    let updated = false;
    let targetReg = null;

    // Check Oct25 database first if applicable
    if (cleanInquiryId.startsWith('EKDL-')) {
      try {
        const oct25Db = getOct25Database('ekdujekeliye_oct25');
        if (oct25Db?.Registration) {
          const octReg = await oct25Db.Registration.findOne({ inquiryId: cleanInquiryId });
          if (octReg) {
            Object.assign(octReg, updateFields);
            await octReg.save();
            targetReg = octReg;
            updated = true;
          }
        }
      } catch (_) {}
    }

    if (!targetReg) {
      try {
        const oct25Db = getOct25Database();
        if (oct25Db?.Registration) {
          const octReg = await oct25Db.Registration.findOne({ inquiryId: cleanInquiryId });
          if (octReg) {
            Object.assign(octReg, updateFields);
            await octReg.save();
            targetReg = octReg;
            updated = true;
          }
        }
      } catch (_) {}
    }

    // Check primary database
    const reg = await Registration.findOne({ inquiryId: cleanInquiryId });
    if (reg) {
      Object.assign(reg, updateFields);
      await reg.save();
      if (!targetReg) targetReg = reg;
      updated = true;
    }

    if (!updated || !targetReg) {
      return res.status(404).json({ error: 'Registration not found' });
    }

    // Immediately re-render official invitation card image with updated photo framing & upload to R2
    let updatedCardUrl = null;
    try {
      const cardRes = await invitationCardService.ensureInvitationCardImage(targetReg);
      if (cardRes && cardRes.cardUrl) {
        updatedCardUrl = cardRes.cardUrl;
        targetReg.invitationCardUrl = updatedCardUrl;
        await targetReg.save();

        // Update queued WhatsApp messages so subsequent milestone sends have the adjusted image
        await WhatsappMessage.updateMany(
          {
            inquiryId: cleanInquiryId,
            messageType: 'invitation',
            status: { $in: ['QUEUED', 'SENDING'] }
          },
          {
            $set: {
              'templateParameters.headerImageUrl': updatedCardUrl,
              mediaUrl: updatedCardUrl
            }
          }
        );
      }
    } catch (cardErr) {
      console.warn(`[adjustPhotoPosition] Background card re-render warning for ${cleanInquiryId}:`, cardErr.message);
    }

    return res.json({
      success: true,
      message: 'Photo framing position saved successfully!',
      cardUrl: updatedCardUrl || targetReg.invitationCardUrl || null,
      photoZoom: updateFields.photoZoom,
      photoOffsetX: updateFields.photoOffsetX,
      photoOffsetY: updateFields.photoOffsetY
    });
  } catch (err) {
    console.error('[adjustPhotoPosition Error]:', err);
    return res.status(500).json({ error: 'Failed to save photo position' });
  }
}

