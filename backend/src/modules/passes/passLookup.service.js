import { Registration } from '../../models/Registration.js';
import { Pass } from '../../models/Pass.js';
import { Event } from '../../models/Event.js';
import { getOct25Database } from '../../db/megaEventDb.js';
import { eventService } from '../events/event.service.js';
import { verifySessionToken } from '../auth/auth.service.js';

const OCT25_INQUIRY_PREFIXES = ['EKDL-', 'EK25-', 'OCT25', 'EDKL-25OCT', 'OCT-'];

export function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Normalize an incoming pass/invitation identifier parameter and rescue any
 * query parameters (like ?token=...) that messaging apps double-encoded into the path segment.
 */
export function extractInquiryAndEmbeddedToken(rawParam, req = null) {
  let decoded = String(rawParam || '');
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Preserve raw string if malformed URI sequence
  }

  // Strip invisible zero-width characters often injected when copying from WhatsApp
  decoded = decoded.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();

  let embeddedToken = '';
  let embeddedAuthToken = '';
  const splitIdx = decoded.search(/[?&]/);
  const idPart = splitIdx >= 0 ? decoded.slice(0, splitIdx) : decoded;
  const embeddedQueryPart = splitIdx >= 0 ? decoded.slice(splitIdx + 1) : '';

  if (embeddedQueryPart) {
    try {
      const qs = new URLSearchParams(embeddedQueryPart);
      embeddedToken = (qs.get('token') || '').trim();
      embeddedAuthToken = (qs.get('auth_token') || '').trim();
    } catch {
      // Ignore malformed embedded query strings
    }
  }

  // Strip trailing sentence punctuation added by messaging auto-linkers (e.g., "EKDL-001.")
  const rawTrimmed = idPart.replace(/[.,;:!?)\]]+$/, '').trim();
  const cleanInquiryId = rawTrimmed.toUpperCase();

  const queryToken = req?.query?.token ? String(req.query.token).trim() : '';
  const queryAuthToken = req?.query?.auth_token ? String(req.query.auth_token).trim() : '';

  return {
    rawInquiryId: rawTrimmed,
    cleanInquiryId,
    passToken: queryToken || embeddedToken,
    authTokenParam: queryAuthToken || embeddedAuthToken
  };
}

function extractCookiesFromHeader(cookieHeader = '') {
  const map = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return map;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key || !rawVal) continue;
    try {
      map[key] = decodeURIComponent(rawVal);
    } catch {
      map[key] = rawVal;
    }
  }
  return map;
}

/**
 * Collect all verified session credentials (Bearer header, role/attendee cookies, query auth_token)
 * in priority order so an expired or wrong-account ATTENDEE token never shadows a valid
 * portal/staff cookie or matching attendee session.
 */
export function collectValidSessionsFromRequest(req, extraAuthToken = '') {
  if (!req) return [];

  const authHeader = req.headers?.authorization;
  const bearerToken = authHeader ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';
  const headerCookies = extractCookiesFromHeader(req.headers?.cookie);
  const candidates = [
    req.cookies?.edkl_krishna_token,
    headerCookies.edkl_krishna_token,
    req.cookies?.edkl_vidura_token,
    headerCookies.edkl_vidura_token,
    req.cookies?.edkl_karna_token,
    headerCookies.edkl_karna_token,
    req.cookies?.edkl_staff_token,
    headerCookies.edkl_staff_token,
    bearerToken,
    req.cookies?.edkl_session,
    headerCookies.edkl_session,
    req.query?.auth_token ? String(req.query.auth_token).trim() : '',
    extraAuthToken ? String(extraAuthToken).trim() : ''
  ];

  const seen = new Set();
  const valid = [];
  for (const rawCandidate of candidates) {
    const candidate = String(rawCandidate || '').trim();
    if (!candidate || seen.has(candidate)) continue;
    seen.add(candidate);

    try {
      const decoded = verifySessionToken(candidate);
      if (decoded) {
        valid.push({ token: candidate, decoded });
      }
    } catch {
      // Continue to next candidate token
    }
  }

  return valid;
}

export function findValidSessionTokenFromRequest(req, extraAuthToken = '') {
  const sessions = collectValidSessionsFromRequest(req, extraAuthToken);
  if (sessions.length === 0) return null;
  // Prefer staff/admin roles over generic attendee sessions if both exist in browser
  return (
    sessions.find((s) => ['SUPER_ADMIN', 'EVENT_ADMIN', 'STAFF'].includes(s.decoded?.role)) ||
    sessions[0]
  );
}

/**
 * Verify a cryptographic pass access token or customerToken against any valid identifier
 * linked to the registration (requested URL ID, canonical inquiryId, or previousInquiryId).
 */
export function verifyPassAccessTokenForRegistration(tokenStr, cleanInquiryId, registration, qrPassService) {
  const cleanToken = String(tokenStr || '').trim();
  if (!cleanToken) return null;

  if (qrPassService?.verifyPassAccessToken) {
    const idsToCheck = Array.from(
      new Set(
        [cleanInquiryId, registration?.inquiryId, registration?.previousInquiryId]
          .filter(Boolean)
          .map((id) => String(id).trim().toUpperCase())
      )
    );

    for (const id of idsToCheck) {
      try {
        const verified = qrPassService.verifyPassAccessToken(cleanToken, id);
        if (verified) return verified;
      } catch {
        // Check remaining alias IDs
      }
    }
  }

  if (registration?.customerToken && registration.customerToken === cleanToken) {
    return { inquiryId: registration.inquiryId || cleanInquiryId, via: 'customerToken' };
  }

  return null;
}

export function isOct25Identifier(cleanInquiryId = '') {
  const upper = String(cleanInquiryId || '').toUpperCase();
  if (!upper) return false;
  return OCT25_INQUIRY_PREFIXES.some((prefix) => upper.startsWith(prefix)) || upper.includes('25OCT');
}

function getOrderedDbContexts(isOct25) {
  const primaryCtx = { key: 'primary', Registration, Pass, Event };
  const contexts = [];
  const seenDbObjects = new Set();

  const tryPushOct25 = (customDbName = null, label = 'oct25') => {
    try {
      const db = customDbName ? getOct25Database(customDbName) : getOct25Database();
      if (!db || !db.Registration || seenDbObjects.has(db)) return;
      seenDbObjects.add(db);
      contexts.push({
        key: label,
        Registration: db.Registration,
        Pass: db.Pass || null,
        Event: db.Event || null
      });
    } catch {
      // Optional secondary connection unavailable
    }
  };

  // Respect strict test/prod separation; only inspect literal oct25 prod db in live production
  const isStrictProd =
    process.env.APP_ENV === 'production' ||
    (process.env.NODE_ENV === 'production' &&
      process.env.APP_ENV !== 'development' &&
      process.env.APP_ENV !== 'test');

  if (isOct25) {
    tryPushOct25(null, 'oct25');
    if (isStrictProd) {
      tryPushOct25('ekdujekeliye_oct25', 'oct25-prod');
    }
    contexts.push(primaryCtx);
  } else {
    contexts.push(primaryCtx);
    tryPushOct25(null, 'oct25');
    if (isStrictProd) {
      tryPushOct25('ekdujekeliye_oct25', 'oct25-prod');
    }
  }

  return contexts;
}

async function queryRegistrationInContext(ctx, { cleanInquiryId, rawInquiryId, lean }) {
  if (!ctx?.Registration) return null;

  const exactFilter = {
    $or: [
      { inquiryId: cleanInquiryId },
      { inquiryId: rawInquiryId },
      { previousInquiryId: cleanInquiryId },
      { previousInquiryId: rawInquiryId }
    ],
    isDeleted: { $ne: true }
  };

  let query = ctx.Registration.findOne(exactFilter);
  let reg = await (lean ? query.lean() : query);
  if (reg) return reg;

  const ciRegex = new RegExp(`^${escapeRegex(cleanInquiryId)}$`, 'i');
  query = ctx.Registration.findOne({
    $or: [{ inquiryId: ciRegex }, { previousInquiryId: ciRegex }],
    isDeleted: { $ne: true }
  });
  reg = await (lean ? query.lean() : query);
  if (reg) return reg;

  // Support opening passes/invitations via printed passId (e.g. EDKL-P-...)
  if (ctx.Pass) {
    const passRecord = await ctx.Pass.findOne({
      $or: [{ passId: cleanInquiryId }, { passId: ciRegex }],
      status: { $ne: 'CANCELLED' }
    }).lean();

    if (passRecord) {
      const byPassOr = [];
      if (passRecord.registrationId) byPassOr.push({ _id: passRecord.registrationId });
      if (passRecord.inquiryId) byPassOr.push({ inquiryId: passRecord.inquiryId });
      if (byPassOr.length > 0) {
        query = ctx.Registration.findOne({
          $or: byPassOr,
          isDeleted: { $ne: true }
        });
        reg = await (lean ? query.lean() : query);
        if (reg) return reg;
      }
    }
  }

  return null;
}

/**
 * Single authoritative lookup for Registration across primary & Oct25 databases,
 * supporting inquiryId, previousInquiryId, case-insensitive IDs, and passId (EDKL-P-...).
 */
export async function findPassRegistration(rawParam, { lean = false, req = null } = {}) {
  const extracted = extractInquiryAndEmbeddedToken(rawParam, req);
  const { cleanInquiryId, rawInquiryId } = extracted;

  if (!cleanInquiryId) {
    return { ...extracted, registration: null, dbContext: null };
  }

  const contexts = getOrderedDbContexts(isOct25Identifier(cleanInquiryId));
  for (const ctx of contexts) {
    const registration = await queryRegistrationInContext(ctx, {
      cleanInquiryId,
      rawInquiryId,
      lean
    });
    if (registration) {
      return {
        ...extracted,
        registration,
        dbContext: ctx
      };
    }
  }

  return {
    ...extracted,
    registration: null,
    dbContext: null
  };
}

/**
 * Single authoritative Event resolution helper for passes and invitations,
 * including template fields (cardTemplate / cardTemplateUrl) across primary and Oct25 DBs.
 */
export async function resolveEventForRegistration(registration, preferredDbContext = null) {
  if (!registration) return null;

  let event = null;
  if (registration.programId) {
    try {
      event = await eventService.getEventBySlug(registration.programId);
    } catch {
      event = null;
    }
  }

  const needsMoreInfo = !event || (!event.cardTemplate && !event.cardTemplateUrl);
  if (!needsMoreInfo) return event;

  const isOct25 =
    registration.programId === 'prog-25oct-mega-seminar-2026' ||
    isOct25Identifier(registration.inquiryId);

  const searchConditions = [];
  if (registration.programId) {
    searchConditions.push({ id: registration.programId }, { slug: registration.programId });
    const baseProgramId = String(registration.programId).replace(/-\d{5,}$/, '');
    if (baseProgramId !== registration.programId) {
      searchConditions.push({ slug: { $regex: new RegExp(`^${escapeRegex(baseProgramId)}`, 'i') } });
    }
  }
  if (event?.id) searchConditions.push({ id: event.id });
  if (event?.slug) searchConditions.push({ slug: event.slug });

  const idPrefixMatch = String(registration.inquiryId || '').match(/^EK(\d+)-/i);
  if (idPrefixMatch) {
    searchConditions.push({ sequenceNumber: parseInt(idPrefixMatch[1], 10) });
  }

  const orderedContexts = [];
  if (preferredDbContext?.Event) orderedContexts.push(preferredDbContext);
  for (const ctx of getOrderedDbContexts(isOct25)) {
    if (ctx.Event && !orderedContexts.includes(ctx)) {
      orderedContexts.push(ctx);
    }
  }

  let matchedEvent = null;
  if (searchConditions.length > 0) {
    for (const ctx of orderedContexts) {
      try {
        matchedEvent = await ctx.Event.findOne({ $or: searchConditions }).lean();
        if (matchedEvent) break;
      } catch {
        // Continue
      }
    }
  }

  if (!matchedEvent && registration.programDate && !['TBD', 'TBA'].includes(String(registration.programDate).toUpperCase())) {
    for (const ctx of orderedContexts) {
      try {
        matchedEvent = await ctx.Event.findOne({ date: registration.programDate }).lean();
        if (matchedEvent) break;
      } catch {
        // Continue
      }
    }
  }

  if (!matchedEvent) return event;
  return event ? { ...event, ...matchedEvent } : matchedEvent;
}
