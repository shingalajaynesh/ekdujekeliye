import { env, isSuperAdminPhone, isSuperAdminEmail } from '../config/env.js';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { verifySessionToken } from '../modules/auth/auth.service.js';
import { StaffUser } from '../models/StaffUser.js';
import { sendSecurityAlert } from '../services/securityAlert.service.js';
import { getClientIp, getClientLocation } from '../utils/geoIp.js';

const STAFF_SESSION_TTL_SECONDS = 8 * 60 * 60;

function signStaffSessionPayload(encodedPayload) {
  return crypto.createHmac('sha256', env.STAFF_SESSION_SECRET).update(encodedPayload).digest('base64url');
}

export function createStaffSessionToken(role = 'STAFF') {
  const payload = Buffer.from(JSON.stringify({
    role,
    exp: Math.floor(Date.now() / 1000) + STAFF_SESSION_TTL_SECONDS,
    nonce: crypto.randomBytes(16).toString('hex')
  })).toString('base64url');
  return `${payload}.${signStaffSessionPayload(payload)}`;
}

export function createGarudaStationToken({ stationNumber, eventId, gate, operatorName, operatorPhone }) {
  const payload = Buffer.from(JSON.stringify({
    role: 'STAFF',
    subRole: 'GARUDA_SECURITY',
    stationNumber: Number(stationNumber),
    eventId,
    gate: gate || 'Gate 1',
    operatorName: operatorName || 'Security Guard',
    operatorPhone: operatorPhone || '',
    exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60), // 24 hours valid for event
    nonce: crypto.randomBytes(16).toString('hex')
  })).toString('base64url');
  return `${payload}.${signStaffSessionPayload(payload)}`;
}


function extractToken(req) {
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';
  let cookieToken =
    req.cookies?.edkl_krishna_token ||
    req.cookies?.edkl_vidura_token ||
    req.cookies?.edkl_karna_token ||
    req.cookies?.edkl_session;
  if (!cookieToken && req.headers?.cookie) {
    const match = req.headers.cookie.match(/(?:^|;\s*)(?:edkl_krishna_token|edkl_vidura_token|edkl_karna_token|edkl_session)=([^;]*)/);
    if (match) cookieToken = decodeURIComponent(match[1]);
  }
  return bearerToken || cookieToken || (req.query?.token ? String(req.query.token).trim() : '') || (req.query?.auth_token ? String(req.query.auth_token).trim() : '');
}

function verifyStaffSessionToken(token) {
  if (!token) return null;
  // Standard signed session token check
  const decoded = verifySessionToken(token);
  if (decoded && ['STAFF', 'EVENT_ADMIN', 'SUPER_ADMIN'].includes(decoded.role)) {
    return decoded;
  }

  // Legacy staff session payload fallback
  const [payload, signature, ...extra] = String(token || '').split('.');
  if (!payload || !signature || extra.length > 0) return null;
  const expected = signStaffSessionPayload(payload);
  const suppliedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (suppliedBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(suppliedBuffer, expectedBuffer)) return null;
  try {
    const legacy = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!legacy.exp || legacy.exp <= Math.floor(Date.now() / 1000)) return null;
    if (!['STAFF', 'EVENT_ADMIN', 'SUPER_ADMIN'].includes(legacy.role)) return null;
    return legacy;
  } catch {
    return null;
  }
}

/**
 * Authentication Middleware with RBAC & Legacy Password Support
 */
export const requireAuth = async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized. No authorization credentials provided.' });
  }

  // Validate signed session token first (Staff, Event Admin, Super Admin)
  const staffSession = verifyStaffSessionToken(token);
  if (staffSession) {
    let effectiveRole = staffSession.role || 'STAFF';
    const cleanPhone = String(staffSession.phone || '').replace(/\D/g, '').slice(-10);
    const cleanEmail = String(staffSession.email || staffSession.identifier || '').trim().toLowerCase();
    const isSuper = isSuperAdminPhone(cleanPhone) || isSuperAdminEmail(cleanEmail);

    if (effectiveRole === 'SUPER_ADMIN') {
      if (!isSuper) {
        effectiveRole = 'EVENT_ADMIN';
      }
    }
    req.user = {
      ...staffSession,
      role: effectiveRole,
      authenticated: true
    };

    if ((cleanPhone || cleanEmail) && mongoose.connection.readyState === 1) {
      try {
        const query = cleanEmail ? { email: cleanEmail, status: 'ACTIVE' } : { phone: cleanPhone, status: 'ACTIVE' };
        const dbUser = await StaffUser.findOne(query).lean();
        if (dbUser) {
          req.user.features = dbUser.features || {};
          req.user.assignedEvents = dbUser.assignedEvents || [];
        }
      } catch {}
    }

    return next();
  }

  return res.status(401).json({ error: 'Unauthorized: Invalid authentication credentials.' });
};

/**
 * Attaches req.user if authorization header or query token is valid, but allows unauthenticated to pass through
 */
export const optionalAuth = (req, res, next) => {
  const token = extractToken(req);

  if (!token) return next();

  const staffSession = verifyStaffSessionToken(token);
  if (staffSession) {
    let effectiveRole = staffSession?.role || 'STAFF';
    const cleanPhone = String(staffSession?.phone || '').replace(/\D/g, '').slice(-10);
    const cleanEmail = String(staffSession?.email || staffSession?.identifier || '').trim().toLowerCase();
    const isSuper = isSuperAdminPhone(cleanPhone) || isSuperAdminEmail(cleanEmail);

    if (effectiveRole === 'SUPER_ADMIN' && !isSuper) {
      effectiveRole = 'EVENT_ADMIN';
    }
    req.user = {
      ...staffSession,
      role: effectiveRole,
      authenticated: true
    };
  }
  return next();
};

export const requireSuperAuth = (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized. No authorization credentials provided.' });
  }

  const staffSession = verifyStaffSessionToken(token);
  if (staffSession && staffSession.role === 'SUPER_ADMIN') {
    const cleanPhone = String(staffSession.phone || '').replace(/\D/g, '').slice(-10);
    const cleanEmail = String(staffSession.email || staffSession.identifier || '').trim().toLowerCase();
    if (isSuperAdminPhone(cleanPhone) || isSuperAdminEmail(cleanEmail)) {
      req.user = {
        ...staffSession,
        role: 'SUPER_ADMIN',
        authenticated: true
      };
      return next();
    }
  }

  // High Warning Alert: Non-super-admin trying to access Super Admin endpoint
  const actorPhone = String(staffSession?.phone || staffSession?.identifier || '').replace(/\D/g, '').slice(-10);
  const clientIp = getClientIp(req);
  getClientLocation(req).then((clientLocation) => {
    sendSecurityAlert({
      type: 'SUPER_ADMIN_PRIVILEGE_ESCALATION_ATTEMPT',
      severity: 'CRITICAL',
      actorPhone,
      actorName: staffSession?.name || 'Unauthorized Actor',
      actorRole: staffSession?.role || 'UNAUTHORIZED',
      ip: clientIp,
      location: clientLocation,
      userAgent: req.headers['user-agent'],
      targetUrl: req.originalUrl,
      details: `Blocked attempt to invoke Super Admin endpoint: ${req.method} ${req.originalUrl} from ${clientLocation.formatted}. Access Denied.`
    }).catch(() => {});
  }).catch(() => {});

  return res.status(403).json({ error: 'Forbidden: Super Administrator privileges are strictly reserved for +91 8320594829.' });
};

/**
 * Staff-level Authentication (Accessible by Staff, Admin, or Super Admin)
 */
export const requireStaffAuth = (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized. Staff credentials required.' });
  }

  const staffSession = verifyStaffSessionToken(token);
  if (staffSession) {
    req.user = {
      ...staffSession,
      role: staffSession.role,
      authenticated: true
    };
    return next();
  }

  return res.status(401).json({ error: 'Unauthorized: Invalid or expired staff credentials.' });
};

/**
 * Granular Feature Permission Guard (Plug & Play Feature Switch Check)
 */
export const requireFeature = (featureName) => async (req, res, next) => {
  if (!req.user || !req.user.authenticated) {
    return requireAuth(req, res, () => requireFeature(featureName)(req, res, next));
  }
  if (req.user.role === 'SUPER_ADMIN') return next();

  const cleanPhone = String(req.user.phone || req.user.identifier || '').replace(/\D/g, '').slice(-10);
  if (isSuperAdminPhone(cleanPhone)) return next();

  let userFeatures = null;
  if (cleanPhone && mongoose.connection.readyState === 1) {
    try {
      const dbUser = await StaffUser.findOne({ phone: cleanPhone, status: 'ACTIVE' }).lean();
      if (dbUser) {
        req.user.features = dbUser.features || {};
        req.user.assignedEvents = dbUser.assignedEvents || [];
        userFeatures = dbUser.features || {};
      }
    } catch {}
  } else if (req.user.features) {
    userFeatures = req.user.features;
  }

  // Master EVENT_ADMIN credentials fallback
  if (!userFeatures && req.user.role === 'EVENT_ADMIN') {
    userFeatures = {
      scanner: true,
      registrations: true,
      vip_passes: true,
      free_seats: true,
      whatsapp: true,
      whatsapp_inbox: true,
      feedback: true,
      settings: true
    };
  }

  // Base desk: registrations allowed unless explicitly false
  if (featureName === 'registrations') {
    if (userFeatures && userFeatures.registrations === false) {
      return res.status(403).json({
        error: 'Access Denied: The registration desk is turned off for your account.'
      });
    }
    return next();
  }

  // Gate scanner: allowed unless explicitly false
  if (featureName === 'scanner') {
    if (userFeatures && userFeatures.scanner === false) {
      return res.status(403).json({
        error: 'Access Denied: The gate scanner is turned off for your account.'
      });
    }
    return next();
  }

  // ALL OTHER features (finance, whatsapp_broadcast, feedback, activities, settings, whatsapp_inbox, whatsapp, vip_passes)
  // strictly REQUIRE explicit true on that particular phone number's switchboard toggle!
  if (!userFeatures || userFeatures[featureName] !== true) {
    return res.status(403).json({
      error: `Access Denied: The "${featureName}" feature is not enabled for your account number. Only authorized phone numbers have access.`
    });
  }

  return next();
};

/**
 * Finance Access Authorization Guard
 * Allows Super Admin or Event Admin users with features.finance === true
 */
export const requireFinanceAccess = async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized. Finance credentials required.' });
  }

  const staffSession = verifyStaffSessionToken(token);
  if (staffSession) {
    let effectiveRole = staffSession.role;
    const cleanPhone = String(staffSession.phone || staffSession.identifier || '').replace(/\D/g, '').slice(-10);

    if (effectiveRole === 'SUPER_ADMIN') {
      if (isSuperAdminPhone(cleanPhone)) {
        req.user = {
          ...staffSession,
          role: 'SUPER_ADMIN',
          authenticated: true
        };
        return next();
      }
      effectiveRole = 'EVENT_ADMIN';
    }

    req.user = {
      ...staffSession,
      role: effectiveRole,
      authenticated: true
    };

    if (req.user.role === 'SUPER_ADMIN') {
      return next();
    }

    // Strictly check if this particular phone number has features.finance === true in MongoDB!
    let hasFinance = false;
    if (cleanPhone && mongoose.connection.readyState === 1) {
      try {
        const dbUser = await StaffUser.findOne({ phone: cleanPhone, status: 'ACTIVE' }).lean();
        if (dbUser) {
          req.user.features = dbUser.features || {};
          req.user.assignedEvents = dbUser.assignedEvents || [];
          hasFinance = dbUser.features?.finance === true;
        }
      } catch (err) {
        console.error('[requireFinanceAccess DB check error]:', err);
      }
    }

    if (hasFinance) {
      return next();
    }

    return res.status(403).json({ error: 'Forbidden: The finance feature is not enabled for your account number. Only authorized phone numbers have access.' });
  }

  return res.status(403).json({ error: 'Forbidden: General admin accounts do not have access to finance. Only authorized phone numbers have access.' });
};

/**
 * Event-level Boundary Authorization Guard
 */
export const requireAssignedEvent = (req, res, next) => {
  if (!req.user || !req.user.authenticated) {
    return requireAuth(req, res, () => requireAssignedEvent(req, res, next));
  }
  if (req.user.role === 'SUPER_ADMIN') return next();

  const eventId = req.params?.id || req.params?.eventId || req.query?.eventId || req.body?.eventId || req.body?.programId;
  if (!eventId) return next();

  const assigned = req.user.assignedEvents;
  if (Array.isArray(assigned) && assigned.length > 0 && !assigned.includes('all')) {
    if (!assigned.includes(eventId)) {
      return res.status(403).json({ error: 'Access Denied: You are not assigned to this event.' });
    }
  }
  return next();
};

export const requireArchiveWorkerAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'Unauthorized: Missing worker authorization header.' });
  }

  const token = authHeader.replace(/^Bearer\s+/i, '').trim();

  const isSuperAdminToken = verifySessionToken(token)?.role === 'SUPER_ADMIN';

  if (token && ((env.ARCHIVE_WORKER_SECRET && token === env.ARCHIVE_WORKER_SECRET) || isSuperAdminToken)) {
    req.worker = { type: 'ARCHIVE_WORKER', authenticated: true };
    return next();
  }

  return res.status(403).json({ error: 'Forbidden: Invalid archive worker credentials.' });
};

export const requireBackupWorkerAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'Unauthorized: Missing backup worker authorization header.' });
  }

  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  const isSuperAdminToken = verifySessionToken(token)?.role === 'SUPER_ADMIN';

  // Strictly dedicated to BACKUP_WORKER_SECRET (or Super Admin manual trigger)
  if (token && ((env.BACKUP_WORKER_SECRET && token === env.BACKUP_WORKER_SECRET) || isSuperAdminToken)) {
    req.worker = { type: 'BACKUP_WORKER', authenticated: true };
    return next();
  }

  return res.status(403).json({ error: 'Forbidden: Invalid backup worker credentials.' });
};

export const requireCronAuth = (req, res, next) => {
  const secret = req.headers['x-cron-secret'] || req.query.secret;
  if (!env.CRON_SECRET) {
    return res.status(503).json({ error: 'Cron secret is not configured.' });
  }
  if (secret === env.CRON_SECRET) {
    return next();
  }
  return res.status(403).json({ error: 'Forbidden: Invalid cron secret.' });
};

/**
 * Attendee Authentication Middleware
 * Supports Bearer token, edkl_session Cookie, or token query param
 */
export const requireAttendeeAuth = (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized: Attendee login required.' });
  }

  const decoded = verifySessionToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired attendee session.' });
  }

  req.user = decoded;
  return next();
};
