import { invitationCardService } from '../../services/invitationCard.service.js';
import { Registration } from '../../models/Registration.js';
import { Event } from '../../models/Event.js';
import { r2Provider } from '../../integrations/r2/r2.provider.js';
import { verifySessionToken } from '../auth/auth.service.js';
import { qrPassService } from '../passes/qrPass.service.js';
import { env } from '../../config/env.js';
import {
  extractInquiryAndEmbeddedToken,
  collectValidSessionsFromRequest,
  verifyPassAccessTokenForRegistration
} from '../passes/passLookup.service.js';

function isInvitationAuthorized(req, cleanInquiryId, reg) {
  const { passToken: embeddedPassToken, authTokenParam: embeddedAuthToken } = extractInquiryAndEmbeddedToken(
    req.params?.inquiryId,
    req
  );
  const tokenQuery = req.query?.token || embeddedPassToken || req.query?.auth_token || embeddedAuthToken || req.headers['x-pass-token'];
  const validSessions = collectValidSessionsFromRequest(req, embeddedAuthToken);

  for (const { decoded } of validSessions) {
    if (!decoded) continue;
    if (['SUPER_ADMIN', 'EVENT_ADMIN', 'STAFF'].includes(decoded.role)) return true;
    if (decoded.role === 'ATTENDEE') {
      if (decoded.inquiryId && (
        decoded.inquiryId.toUpperCase() === cleanInquiryId ||
        (reg?.inquiryId && decoded.inquiryId.toUpperCase() === reg.inquiryId.toUpperCase()) ||
        (reg?.previousInquiryId && decoded.inquiryId.toUpperCase() === reg.previousInquiryId.toUpperCase())
      )) return true;
      if (reg) {
        const cleanUserPhone = String(decoded.phone || decoded.identifier || '').replace(/\D/g, '').slice(-10);
        const subPhones = [
          reg.phoneNumber,
          reg.husband?.phone,
          reg.husband?.normalizedPhone,
          reg.wife?.phone,
          reg.wife?.normalizedPhone,
          reg.partner1?.phone,
          reg.partner2?.phone
        ].filter(Boolean).map(p => String(p).replace(/\D/g, '').slice(-10));
        if (cleanUserPhone && subPhones.includes(cleanUserPhone)) return true;
        const cleanUserEmail = String(decoded.email || '').trim().toLowerCase();
        const subEmails = [reg.email, reg.husband?.email, reg.wife?.email, reg.partner1?.email, reg.partner2?.email].filter(Boolean).map(e => String(e).trim().toLowerCase());
        if (cleanUserEmail && subEmails.includes(cleanUserEmail)) return true;
      }
    }
  }

  if (tokenQuery) {
    const tokenStr = String(tokenQuery).trim();
    // 1. Check if tokenQuery is a valid session JWT
    const decodedFromQuery = verifySessionToken(tokenStr);
    if (decodedFromQuery) {
      if (['SUPER_ADMIN', 'EVENT_ADMIN', 'STAFF'].includes(decodedFromQuery.role)) return true;
      if (decodedFromQuery.inquiryId && (
        decodedFromQuery.inquiryId.toUpperCase() === cleanInquiryId ||
        (reg?.inquiryId && decodedFromQuery.inquiryId.toUpperCase() === reg.inquiryId.toUpperCase()) ||
        (reg?.previousInquiryId && decodedFromQuery.inquiryId.toUpperCase() === reg.previousInquiryId.toUpperCase())
      )) return true;
      if (reg) {
        const cleanUserPhone = String(decodedFromQuery.phone || decodedFromQuery.identifier || '').replace(/\D/g, '').slice(-10);
        const subPhones = [
          reg.phoneNumber,
          reg.husband?.phone,
          reg.husband?.normalizedPhone,
          reg.wife?.phone,
          reg.wife?.normalizedPhone,
          reg.partner1?.phone,
          reg.partner2?.phone
        ].filter(Boolean).map(p => String(p).replace(/\D/g, '').slice(-10));
        if (cleanUserPhone && subPhones.includes(cleanUserPhone)) return true;
      }
    }

    // 2. Check cryptographic pass access token across canonical ID & aliases
    if (verifyPassAccessTokenForRegistration(tokenStr, cleanInquiryId, reg, qrPassService)) return true;
  }

  const userAgent = String(req.headers['user-agent'] || '').toLowerCase();
  if (userAgent.includes('facebookexternalhit') || userAgent.includes('meta-') || userAgent.includes('whatsapp')) {
    return true;
  }

  return false;
}

async function findRegistrationAndEvent(rawInquiryId) {
  const { findPassRegistration, resolveEventForRegistration } = await import('../passes/passLookup.service.js');
  const { cleanInquiryId, registration: reg, dbContext } = await findPassRegistration(rawInquiryId, { lean: false });
  if (!cleanInquiryId) return { cleanInquiryId: '', reg: null, event: null };
  if (!reg) return { cleanInquiryId, reg: null, event: null };
  const resolvedEvent = await resolveEventForRegistration(reg, dbContext);
  if (resolvedEvent) {
    return { cleanInquiryId: reg.inquiryId || cleanInquiryId, reg, event: resolvedEvent };
  }

  const seqMatch = /^\d+$/.test(String(reg.programId || '').trim())
    ? [{ sequenceNumber: Number(reg.programId) }]
    : [];
  const eventQuery = {
    $or: [
      { id: reg.programId },
      { slug: reg.programId },
      { date: reg.programDate },
      ...seqMatch
    ]
  };
  let event = await Event.findOne(eventQuery).lean();
  if (!event) {
    try {
      const { getOct25Database } = await import('../../db/megaEventDb.js');
      event = await getOct25Database().Event.findOne(eventQuery).lean();
    } catch {}
  }
  return { cleanInquiryId, reg, event };
}

async function sendOfficialTemplateJpeg(req, res, { cleanInquiryId, reg, event, forceAttachment }) {
  const isDownload = forceAttachment || req.query.download === '1' || req.query.download === 'true';
  const cardResult = await invitationCardService.ensureInvitationCardImage(reg, event);
  if (cardResult && cardResult.cardUrl) {
    if (!isDownload) {
      return res.redirect(302, cardResult.cardUrl);
    }
    try {
      const imgRes = await fetch(cardResult.cardUrl);
      if (imgRes.ok) {
        const buf = Buffer.from(await imgRes.arrayBuffer());
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Disposition', `attachment; filename="EDKL_Invitation_${cleanInquiryId}.jpg"`);
        return res.send(buf);
      }
    } catch (_) {}
  }

  const jpegBuffer = await invitationCardService.generateOfficialCardBuffer(reg, event);
  if (!jpegBuffer) return null;

  res.setHeader('Content-Type', 'image/jpeg');
  res.setHeader('Cache-Control', isDownload ? 'no-store' : 'public, max-age=86400, stale-while-revalidate=3600');
  res.setHeader(
    'Content-Disposition',
    `${isDownload ? 'attachment' : 'inline'}; filename="EDKL_Invitation_${cleanInquiryId}.jpg"`
  );
  return res.send(jpegBuffer);
}

export async function getInvitationCard(req, res) {
  try {
    const { inquiryId } = req.params;
    if (!inquiryId) return res.status(400).json({ error: 'Inquiry ID is required' });

    const { cleanInquiryId, reg, event } = await findRegistrationAndEvent(inquiryId);
    if (!reg) return res.status(404).json({ error: 'Invitation not found' });

    if (!isInvitationAuthorized(req, cleanInquiryId, reg)) {
      return res.status(401).json({ error: 'Authentication required to view invitation.', requiresAuth: true });
    }

    if (event?.cardTemplateUrl || event?.cardTemplate) {
      const sent = await sendOfficialTemplateJpeg(req, res, { cleanInquiryId, reg, event, forceAttachment: false });
      if (sent) return sent;
    }

    const result = await invitationCardService.ensureInvitationCard(cleanInquiryId);
    if (!result) return res.status(404).json({ error: 'Invitation not found' });

    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=3600');
    return res.send(result.buffer);
  } catch (err) {
    console.error('[Invitation Controller Error]:', err);
    return res.status(500).json({ error: 'Failed to generate invitation card' });
  }
}

export async function downloadInvitationCard(req, res) {
  try {
    const { inquiryId } = req.params;
    if (!inquiryId) return res.status(400).json({ error: 'Inquiry ID is required' });

    const { cleanInquiryId, reg, event } = await findRegistrationAndEvent(inquiryId);
    if (!reg) return res.status(404).json({ error: 'Invitation not found' });

    if (!isInvitationAuthorized(req, cleanInquiryId, reg)) {
      return res.status(401).json({ error: 'Authentication required to download invitation.', requiresAuth: true });
    }

    if (event?.cardTemplateUrl || event?.cardTemplate) {
      const sent = await sendOfficialTemplateJpeg(req, res, { cleanInquiryId, reg, event, forceAttachment: true });
      if (sent) return sent;
    }

    const result = await invitationCardService.ensureInvitationCard(cleanInquiryId);
    if (!result) return res.status(404).json({ error: 'Invitation not found' });

    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Content-Disposition', `attachment; filename="EDKL-Invitation-${cleanInquiryId}.svg"`);
    return res.send(result.buffer);
  } catch (err) {
    console.error('[Invitation Controller Error]:', err);
    return res.status(500).json({ error: 'Failed to download invitation card' });
  }
}

/**
 * Stream official 576x1024 JPEG invitation card (Compatible with Meta WhatsApp IMAGE headers & browsers)
 */
export async function getInvitationCardJpeg(req, res) {
  try {
    const { inquiryId } = req.params;
    if (!inquiryId) return res.status(400).json({ error: 'Inquiry ID is required' });

    const { cleanInquiryId, reg, event } = await findRegistrationAndEvent(inquiryId);
    if (!reg) return res.status(404).json({ error: 'Registration not found' });

    if (!isInvitationAuthorized(req, cleanInquiryId, reg)) {
      return res.status(401).json({ error: 'Authentication required to access invitation card.', requiresAuth: true });
    }

    const sent = await sendOfficialTemplateJpeg(req, res, { cleanInquiryId, reg, event, forceAttachment: false });
    if (sent) return sent;
    return res.status(500).json({ error: 'Could not generate invitation card JPEG' });
  } catch (err) {
    console.error('[getInvitationCardJpeg Error]:', err);
    return res.status(500).json({ error: 'Failed to stream invitation card JPEG' });
  }
}

