import { env, isSuperAdminPhone, isSuperAdminEmail } from '../config/env.js';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { verifySessionToken } from '../modules/auth/auth.service.js';
import { StaffUser } from '../models/StaffUser.js';
import { sendSecurityAlert } from '../services/securityAlert.service.js';
import { getClientIp, getClientLocation } from '../utils/geoIp.js';
import { evaluateAccessWindow, resolveEffectiveFeatures } from '../config/featureRegistry.js';
import { resolveUserAccessSnapshot, getDynamicFeatureConfig } from '../services/featureConfig.service.js';
import { recordAuditLog } from '../services/auditLog.service.js';

const STAFF_SESSION_TTL_SECONDS = 8 * 60 * 60;
const lastActiveTouchMap = new Map();
const LAST_ACTIVE_TOUCH_INTERVAL_MS = 90 * 1000;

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
    exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60),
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
  const decoded = verifySessionToken(token);
  if (decoded && ['STAFF', 'EVENT_ADMIN', 'SUPER_ADMIN'].includes(decoded.role)) {
    return decoded;
  }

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

export async function findStaffUserForSession(session) {
  if (!session || mongoose.connection.readyState !== 1) return null;
  try {
    if (session.userId && mongoose.Types.ObjectId.isValid(session.userId)) {
      const byId = await StaffUser.findById(session.userId).lean();
      if (byId) return byId;
    }
    const cleanPhone = String(session.phone || session.identifier || '').replace(/\D/g, '').slice(-10);
    if (cleanPhone && cleanPhone.length === 10) {
      const byPhone = await StaffUser.findOne({ phone: cleanPhone }).lean();
      if (byPhone) return byPhone;
    }
    const cleanEmail = String(session.email || (String(session.identifier || '').includes('@') ? session.identifier : '')).trim().toLowerCase();
    if (cleanEmail) {
      const byEmail = await StaffUser.findOne({ email: cleanEmail }).lean();
      if (byEmail) return byEmail;
    }
  } catch {
    return null;
  }
  return null;
}

function touchUserActivity(userId) {
  if (!userId || mongoose.connection.readyState !== 1) return;
  const now = Date.now();
  const prev = lastActiveTouchMap.get(userId) || 0;
  if (now - prev < LAST_ACTIVE_TOUCH_INTERVAL_MS) return;
  lastActiveTouchMap.set(userId, now);
  if (lastActiveTouchMap.size > 500) {
    const oldest = lastActiveTouchMap.keys().next().value;
    lastActiveTouchMap.delete(oldest);
  }
  StaffUser.updateOne({ _id: userId }, { $set: { lastActiveAt: new Date(now) } }).catch(() => {});
}

async function resolveAndVerifyStaffSession(req, staffSession) {
  let effectiveRole = staffSession.role || 'STAFF';
  const cleanPhone = String(staffSession.phone || '').replace(/\D/g, '').slice(-10);
  const cleanEmail = String(staffSession.email || staffSession.identifier || '').trim().toLowerCase();
  const isSuper = isSuperAdminPhone(cleanPhone) || isSuperAdminEmail(cleanEmail);

  if (effectiveRole === 'SUPER_ADMIN' && !isSuper) {
    effectiveRole = 'EVENT_ADMIN';
  }

  // Garuda dedicated station tokens bypass StaffUser collection checks
  if (staffSession.subRole === 'GARUDA_SECURITY') {
    const { globalFeatureFlags, roleFeatureTemplates } = await getDynamicFeatureConfig();
    const { effectiveFeatures } = resolveEffectiveFeatures({
      role: 'STAFF',
      userFeatures: { scanner: true, dashboard: false, registrations: false },
      globalFeatureFlags,
      roleTemplates: roleFeatureTemplates
    });
    return {
      ok: true,
      user: {
        ...staffSession,
        role: 'STAFF',
        features: effectiveFeatures,
        effectiveFeatures,
        assignedEvents: staffSession.eventId ? [staffSession.eventId] : [],
        eventAccessMode: staffSession.eventId ? 'SELECTED' : 'ALL',
        authenticated: true
      }
    };
  }

  if (mongoose.connection.readyState === 1) {
    const dbUser = await findStaffUserForSession(staffSession);

    if (staffSession.userId && !dbUser && !isSuper) {
      return {
        ok: false,
        status: 401,
        code: 'ACCOUNT_REMOVED',
        error: 'Your team account has been removed or deactivated. Contact Super Administrator.'
      };
    }

    if (dbUser) {
      const dbIsSuper = isSuperAdminPhone(dbUser.phone) || isSuperAdminEmail(dbUser.email);
      const effectiveDbRole = dbIsSuper ? 'SUPER_ADMIN' : (dbUser.role === 'SUPER_ADMIN' ? 'EVENT_ADMIN' : dbUser.role);

      // Token version revocation check
      if (!dbIsSuper && staffSession.tokenVersion && (dbUser.tokenVersion || 1) !== Number(staffSession.tokenVersion)) {
        return {
          ok: false,
          status: 401,
          code: 'SESSION_REVOKED',
          error: 'Your session was revoked by Super Administrator. Please sign in again.'
        };
      }

      // Status + Temporary Access Window enforcement
      const windowStatus = evaluateAccessWindow(dbUser);
      if (!windowStatus.allowed && !dbIsSuper) {
        void recordAuditLog({
          req,
          user: {
            userId: String(dbUser._id),
            name: dbUser.name,
            phone: dbUser.phone,
            email: dbUser.email,
            role: effectiveDbRole
          },
          category: 'ACCESS_CONTROL',
          action: windowStatus.reason || 'ACCESS_BLOCKED',
          entityType: 'StaffUser',
          entityId: String(dbUser._id),
          status: 'DENIED',
          summary: `Blocked ${dbUser.name} (${windowStatus.reason}) on ${req.method} ${req.originalUrl}`
        });
        return {
          ok: false,
          status: 403,
          code: windowStatus.reason,
          error: windowStatus.message
        };
      }

      const snapshot = await resolveUserAccessSnapshot(dbUser);
      const rawAssigned = Array.isArray(dbUser.assignedEvents) ? dbUser.assignedEvents : [];
      const eventAccessMode = dbUser.eventAccessMode || (rawAssigned.length > 0 && !rawAssigned.includes('all') ? 'SELECTED' : 'ALL');

      touchUserActivity(String(dbUser._id));

      return {
        ok: true,
        user: {
          ...staffSession,
          userId: String(dbUser._id),
          name: dbUser.name || staffSession.name,
          phone: dbUser.phone || cleanPhone,
          email: dbUser.email || cleanEmail,
          role: effectiveDbRole,
          features: snapshot.effectiveFeatures,
          effectiveFeatures: snapshot.effectiveFeatures,
          activeTempFeatures: snapshot.activeTempFeatures,
          assignedEvents: rawAssigned,
          eventAccessMode,
          accessMode: dbUser.accessMode || 'PERMANENT',
          accessStartsAt: dbUser.accessStartsAt || null,
          accessExpiresAt: dbUser.accessExpiresAt || null,
          allowedLoginMethods: dbUser.allowedLoginMethods || {},
          authenticated: true
        }
      };
    }
  }

  // Fallback for synthetic tokens without DB StaffUser record
  const { globalFeatureFlags, roleFeatureTemplates } = await getDynamicFeatureConfig();
  const { effectiveFeatures } = resolveEffectiveFeatures({
    role: effectiveRole,
    userFeatures: staffSession.features || null,
    globalFeatureFlags,
    roleTemplates: roleFeatureTemplates
  });

  const rawAssigned = Array.isArray(staffSession.assignedEvents) ? staffSession.assignedEvents : [];
  return {
    ok: true,
    user: {
      ...staffSession,
      role: effectiveRole,
      features: effectiveFeatures,
      effectiveFeatures,
      assignedEvents: rawAssigned,
      eventAccessMode: staffSession.eventAccessMode || (rawAssigned.length > 0 && !rawAssigned.includes('all') ? 'SELECTED' : 'ALL'),
      authenticated: true
    }
  };
}

/**
 * Determine whether an authenticated user has access to a given event ID or Event object.
 */
export function isEventAllowedForUser(user, eventOrId) {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN') return true;
  if (!eventOrId) return true;

  const assigned = Array.isArray(user.assignedEvents) ? user.assignedEvents : [];
  const mode = user.eventAccessMode || (assigned.length > 0 && !assigned.includes('all') ? 'SELECTED' : 'ALL');

  if (mode === 'ALL' || assigned.includes('all')) {
    return true;
  }

  if (assigned.length === 0) {
    return false;
  }

  if (typeof eventOrId === 'string') {
    if (eventOrId === 'all') return false;
    return assigned.includes(eventOrId);
  }

  const candidates = [eventOrId.id, eventOrId.slug, eventOrId.date, eventOrId._id ? String(eventOrId._id) : null].filter(Boolean);
  return candidates.some((c) => assigned.includes(c));
}

/**
 * Authentication Middleware with Real-time RBAC, Temporary Access Window, and Revocation Support
 */
export const requireAuth = async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized. No authorization credentials provided.' });
  }

  const staffSession = verifyStaffSessionToken(token);
  if (!staffSession) {
    return res.status(401).json({ error: 'Unauthorized: Invalid authentication credentials.' });
  }

  const resolved = await resolveAndVerifyStaffSession(req, staffSession);
  if (!resolved.ok) {
    return res.status(resolved.status).json({ error: resolved.error, code: resolved.code });
  }

  req.user = resolved.user;
  return next();
};

/**
 * Attaches req.user if authorization header or query token is valid, but allows unauthenticated to pass through
 */
export const optionalAuth = async (req, res, next) => {
  const token = extractToken(req);

  if (!token) return next();

  const staffSession = verifyStaffSessionToken(token);
  if (staffSession) {
    const resolved = await resolveAndVerifyStaffSession(req, staffSession);
    if (resolved.ok) {
      req.user = resolved.user;
    } else {
      req.authError = resolved;
    }
  }
  return next();
};

export const requireSuperAuth = async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized. No authorization credentials provided.' });
  }

  const staffSession = verifyStaffSessionToken(token);
  if (staffSession && staffSession.role === 'SUPER_ADMIN') {
    const cleanPhone = String(staffSession.phone || '').replace(/\D/g, '').slice(-10);
    const cleanEmail = String(staffSession.email || staffSession.identifier || '').trim().toLowerCase();
    if (isSuperAdminPhone(cleanPhone) || isSuperAdminEmail(cleanEmail)) {
      const resolved = await resolveAndVerifyStaffSession(req, staffSession);
      if (resolved.ok && resolved.user?.role === 'SUPER_ADMIN') {
        req.user = resolved.user;
        return next();
      }
      if (!resolved.ok) {
        return res.status(resolved.status).json({ error: resolved.error, code: resolved.code });
      }
    }
  }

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
 * Staff-level Authentication (Accessible by active Staff, Admin, or Super Admin)
 */
export const requireStaffAuth = async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized. Staff credentials required.' });
  }

  const staffSession = verifyStaffSessionToken(token);
  if (!staffSession) {
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired staff credentials.' });
  }

  const resolved = await resolveAndVerifyStaffSession(req, staffSession);
  if (!resolved.ok) {
    return res.status(resolved.status).json({ error: resolved.error, code: resolved.code });
  }

  req.user = resolved.user;
  return next();
};

/**
 * Granular Feature Permission Guard (Dynamic Plug & Play Feature Switch Check)
 */
export const requireFeature = (featureName) => async (req, res, next) => {
  if (!req.user || !req.user.authenticated) {
    return requireAuth(req, res, () => requireFeature(featureName)(req, res, next));
  }

  if (req.user.role === 'SUPER_ADMIN') return next();
  const cleanPhone = String(req.user.phone || req.user.identifier || '').replace(/\D/g, '').slice(-10);
  const cleanEmail = String(req.user.email || '').trim().toLowerCase();
  if (isSuperAdminPhone(cleanPhone) || isSuperAdminEmail(cleanEmail)) return next();

  const effective = req.user.effectiveFeatures || req.user.features || {};
  if (effective[featureName] !== true) {
    void recordAuditLog({
      req,
      category: 'ACCESS_CONTROL',
      action: 'FEATURE_ACCESS_DENIED',
      entityType: 'FeatureToggle',
      entityId: featureName,
      status: 'DENIED',
      summary: `Blocked access to disabled feature "${featureName}" for ${req.user.name || req.user.phone || req.user.role}`,
      metadata: { featureName, path: req.originalUrl, method: req.method }
    });
    return res.status(403).json({
      error: `Access Denied: The "${featureName}" feature is turned off for your account or disabled globally.`,
      code: 'FEATURE_DISABLED',
      feature: featureName
    });
  }

  return next();
};

/**
 * Allow access if user has ANY of the specified dynamic feature flags enabled.
 */
export const requireAnyFeature = (featureNames = []) => async (req, res, next) => {
  if (!req.user || !req.user.authenticated) {
    return requireAuth(req, res, () => requireAnyFeature(featureNames)(req, res, next));
  }
  if (req.user.role === 'SUPER_ADMIN') return next();
  const cleanPhone = String(req.user.phone || req.user.identifier || '').replace(/\D/g, '').slice(-10);
  const cleanEmail = String(req.user.email || '').trim().toLowerCase();
  if (isSuperAdminPhone(cleanPhone) || isSuperAdminEmail(cleanEmail)) return next();

  const effective = req.user.effectiveFeatures || req.user.features || {};
  const allowed = featureNames.some((name) => effective[name] === true);
  if (!allowed) {
    void recordAuditLog({
      req,
      category: 'ACCESS_CONTROL',
      action: 'FEATURE_ACCESS_DENIED',
      entityType: 'FeatureToggle',
      entityId: featureNames.join(','),
      status: 'DENIED',
      summary: `Blocked access requiring [${featureNames.join(', ')}] for ${req.user.name || req.user.phone || req.user.role}`,
      metadata: { requiredFeatures: featureNames, path: req.originalUrl, method: req.method }
    });
    return res.status(403).json({
      error: `Access Denied: You do not have permission for this operation (${featureNames.join(' / ')}).`,
      code: 'FEATURE_DISABLED'
    });
  }
  return next();
};

/**
 * Finance Access Authorization Guard
 * Allows Super Admin or Event Admin / Staff users with effectiveFeatures.finance === true
 */
export const requireFinanceAccess = async (req, res, next) => {
  return requireAuth(req, res, () => requireFeature('finance')(req, res, next));
};

/**
 * Event-level Boundary Authorization Guard
 */
export const requireAssignedEvent = (req, res, next) => {
  if (!req.user || !req.user.authenticated) {
    return requireAuth(req, res, () => requireAssignedEvent(req, res, next));
  }
  if (req.user.role === 'SUPER_ADMIN') return next();

  const eventId = req.params?.id || req.params?.eventId || req.query?.eventId || req.query?.programId || req.body?.eventId || req.body?.programId;
  if (!eventId) return next();

  if (!isEventAllowedForUser(req.user, String(eventId))) {
    void recordAuditLog({
      req,
      category: 'ACCESS_CONTROL',
      action: 'EVENT_ACCESS_DENIED',
      entityType: 'Event',
      entityId: String(eventId),
      eventId: String(eventId),
      status: 'DENIED',
      summary: `Blocked access to unassigned event "${eventId}" for ${req.user.name || req.user.phone}`
    });
    return res.status(403).json({
      error: 'Access Denied: You are not assigned to this event.',
      code: 'EVENT_NOT_ASSIGNED'
    });
  }
  return next();
};

/**
 * requireAssignedEvent, plus: an account limited to some events must name one of them.
 * No event (or "all") means every event, which only all-events accounts may read or act on.
 * Use on routes that touch couples' data or send messages for an event.
 */
export const requireEventScope = (req, res, next) => requireAssignedEvent(req, res, () => {
  if (req.user.role === 'SUPER_ADMIN') return next();
  const eventId = req.params?.eventId || req.query?.eventId || req.query?.programId || req.body?.eventId || req.body?.programId;
  // An id no event has is only "allowed" for accounts with access to every event.
  if ((!eventId || eventId === 'all') && !isEventAllowedForUser(req.user, '__every_event__')) {
    return res.status(403).json({
      error: 'Access Denied: choose one of your events first.',
      code: 'EVENT_REQUIRED'
    });
  }
  return next();
});

/** For actions that always span every event (e.g. all-couples campaigns): all-events accounts only. */
export const requireAllEventsAccess = (req, res, next) => {
  if (!req.user || !req.user.authenticated) {
    return requireAuth(req, res, () => requireAllEventsAccess(req, res, next));
  }
  if (req.user.role === 'SUPER_ADMIN' || isEventAllowedForUser(req.user, '__every_event__')) return next();
  return res.status(403).json({
    error: 'Access Denied: this covers every event, and your account is limited to some events.',
    code: 'ALL_EVENTS_REQUIRED'
  });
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
