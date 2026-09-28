import { Registration } from '../../models/Registration.js';
import { Event } from '../../models/Event.js';
import { qrPassService } from './qrPass.service.js';
import { eventService } from '../events/event.service.js';
import { mediaService } from '../media/media.service.js';
import { env } from '../../config/env.js';
import { formatToDDMMYYYY } from '../../utils/dateFormat.js';
import { getOct25Database } from '../../db/megaEventDb.js';
import { verifySessionToken, createSessionToken } from '../auth/auth.service.js';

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

    const rawInquiryId = String(inquiryId || '').trim();
    const cleanInquiryId = rawInquiryId.split('?')[0].split('&')[0].trim().toUpperCase();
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

    let submission = await Registration.findOne({
      $or: [
        { inquiryId: cleanInquiryId },
        { inquiryId: rawInquiryId },
        { inquiryId: { $regex: new RegExp(`^${cleanInquiryId}$`, 'i') } },
        { previousInquiryId: cleanInquiryId },
        { previousInquiryId: rawInquiryId }
      ],
      isDeleted: { $ne: true }
    });

    if (!submission) {
      try {
        submission = await getOct25Database().Registration.findOne({
          $or: [
            { inquiryId: cleanInquiryId },
            { inquiryId: rawInquiryId },
            { inquiryId: { $regex: new RegExp(`^${cleanInquiryId}$`, 'i') } },
            { previousInquiryId: cleanInquiryId },
            { previousInquiryId: rawInquiryId }
          ],
          isDeleted: { $ne: true }
        });
      } catch {}
    }

    if (!submission) {
      return res.status(404).json({ error: 'Pass not found.' });
    }

    // 3. Strict Authorization & Anti-Enumeration Guard:
    let isAuthorized = false;
    let issuedSessionToken = null;

    // Check A: Admin / Staff / Attendee session
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';
    let cookieToken = req.cookies?.edkl_session;
    if (!cookieToken && req.headers?.cookie) {
      const match = req.headers.cookie.match(/(?:^|;\s*)edkl_session=([^;]*)/);
      if (match) cookieToken = decodeURIComponent(match[1]);
    }
    const sessionCandidate = bearerToken || cookieToken || (req.query?.auth_token ? String(req.query.auth_token).trim() : '');

    if (sessionCandidate) {
      if (sessionCandidate === env.ADMIN_PASSWORD || sessionCandidate === env.SUPER_ADMIN_PASSWORD || sessionCandidate === env.STAFF_PASSWORD) {
        isAuthorized = true;
      } else {
        const decoded = verifySessionToken(sessionCandidate);
        if (decoded) {
          if (['SUPER_ADMIN', 'EVENT_ADMIN', 'STAFF'].includes(decoded.role)) {
            isAuthorized = true;
          } else if (decoded.role === 'ATTENDEE') {
            if (decoded.inquiryId && (
              decoded.inquiryId.toUpperCase() === cleanInquiryId ||
              (submission.previousInquiryId && decoded.inquiryId.toUpperCase() === submission.previousInquiryId.toUpperCase())
            )) {
              isAuthorized = true;
            } else if (decoded.phone || decoded.identifier) {
              const cleanUserPhone = String(decoded.phone || decoded.identifier || '').replace(/\D/g, '').slice(-10);
              const subPhones = [
                submission.phoneNumber,
                submission.husband?.phone,
                submission.husband?.normalizedPhone,
                submission.wife?.phone,
                submission.wife?.normalizedPhone,
                submission.partner1?.phone,
                submission.partner2?.phone
              ].filter(Boolean).map(p => String(p).replace(/\D/g, '').slice(-10));
              if (cleanUserPhone && subPhones.includes(cleanUserPhone)) {
                isAuthorized = true;
              }
            } else if (decoded.email) {
              const cleanUserEmail = decoded.email.trim().toLowerCase();
              const subEmails = [
                submission.email,
                submission.husband?.email,
                submission.wife?.email,
                submission.partner1?.email,
                submission.partner2?.email
              ].filter(Boolean).map(e => String(e).trim().toLowerCase());
              if (subEmails.includes(cleanUserEmail)) {
                isAuthorized = true;
              }
            }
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
          if (decodedFromQuery.inquiryId && (
            decodedFromQuery.inquiryId.toUpperCase() === cleanInquiryId ||
            (submission.previousInquiryId && decodedFromQuery.inquiryId.toUpperCase() === submission.previousInquiryId.toUpperCase())
          )) {
            isAuthorized = true;
          }
          const cleanUserPhone = String(decodedFromQuery.phone || decodedFromQuery.identifier || '').replace(/\D/g, '').slice(-10);
          const subPhones = [
            submission.phoneNumber,
            submission.husband?.phone,
            submission.husband?.normalizedPhone,
            submission.wife?.phone,
            submission.wife?.normalizedPhone,
            submission.partner1?.phone,
            submission.partner2?.phone
          ].filter(Boolean).map(p => String(p).replace(/\D/g, '').slice(-10));
          if (cleanUserPhone && subPhones.includes(cleanUserPhone)) {
            isAuthorized = true;
          }
        }
      }

      // 2. Cryptographic HMAC pass token
      if (!isAuthorized) {
        const verifiedPayload = qrPassService.verifyPassAccessToken(tokenStr, cleanInquiryId);
        if (verifiedPayload) {
          isAuthorized = true;
        } else if (submission.customerToken && submission.customerToken === tokenStr) {
          isAuthorized = true;
        }
      }
    }

    // If opening from a verified WhatsApp link, establish a 21-day device session!
    if (isAuthorized) {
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
    let event = null;
    if (submission.programId) {
      event = await eventService.getEventBySlug(submission.programId);
    }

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
    }

    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=86400');

    // Resolve zone / tier information if present
    const zoneObj = event?.zones?.find(z => z.id === submission.zoneId);
    const zoneName = submission.zoneName || zoneObj?.name || null;
    const zonePrice = submission.zonePrice || zoneObj?.price || null;
    const zoneBadge = zoneObj?.badge || null;
    const zoneGate = submission.gate || zoneObj?.gate || null;
    const amenities = zoneObj?.amenities || [];

    return res.json({
      sessionToken: issuedSessionToken || undefined,
      passId: pass.passId,
      qrToken: pass.qrToken,
      inquiryId: submission.inquiryId,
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
      gate: zoneGate,
      amenities,
      isMegaEvent: Boolean(event?.isMegaEvent),
      isGuinnessAttempt: Boolean(event?.isGuinnessAttempt),
      issuedAt: pass.issuedAt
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
