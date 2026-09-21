import { env } from '../config/env.js';
import crypto from 'crypto';
import { verifySessionToken } from '../modules/auth/auth.service.js';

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

function verifyStaffSessionToken(token) {
  const [payload, signature, ...extra] = String(token || '').split('.');
  if (!payload || !signature || extra.length > 0) return null;
  const expected = signStaffSessionPayload(payload);
  const suppliedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (suppliedBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(suppliedBuffer, expectedBuffer)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded.exp || decoded.exp <= Math.floor(Date.now() / 1000)) return null;
    if (!['STAFF', 'EVENT_ADMIN', 'SUPER_ADMIN'].includes(decoded.role)) return null;
    return decoded;
  } catch {
    return null;
  }
}

/**
 * Authentication Middleware with RBAC & Legacy Password Support
 */
export const requireAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = (authHeader ? authHeader.replace(/^Bearer\s+/i, '').trim() : '') ||
    (req.query?.token ? String(req.query.token).trim() : '') ||
    (req.query?.auth_token ? String(req.query.auth_token).trim() : '');

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized. No authorization credentials provided.' });
  }

  // Validate Admin or Super Admin credentials
  if (token === env.ADMIN_PASSWORD || token === env.SUPER_ADMIN_PASSWORD) {
    req.user = {
      role: token === env.SUPER_ADMIN_PASSWORD ? 'SUPER_ADMIN' : 'EVENT_ADMIN',
      authenticated: true
    };
    return next();
  }

  // Validate Staff credentials or signed session token
  const staffSession = verifyStaffSessionToken(token);
  if (staffSession || (env.STAFF_PASSWORD && token === env.STAFF_PASSWORD)) {
    req.user = {
      role: staffSession?.role || 'STAFF',
      authenticated: true
    };
    return next();
  }

  return res.status(401).json({ error: 'Unauthorized: Invalid authentication credentials.' });
};

/**
 * Attaches req.user if authorization header or query token is valid, but allows unauthenticated to pass through
 */
export const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = (authHeader ? authHeader.replace(/^Bearer\s+/i, '').trim() : '') ||
    (req.query?.token ? String(req.query.token).trim() : '') ||
    (req.query?.auth_token ? String(req.query.auth_token).trim() : '');

  if (!token) return next();

  if (token === env.ADMIN_PASSWORD || token === env.SUPER_ADMIN_PASSWORD) {
    req.user = {
      role: token === env.SUPER_ADMIN_PASSWORD ? 'SUPER_ADMIN' : 'EVENT_ADMIN',
      authenticated: true
    };
  } else {
    const staffSession = verifyStaffSessionToken(token);
    if (staffSession || (env.STAFF_PASSWORD && token === env.STAFF_PASSWORD)) {
      req.user = {
        role: staffSession?.role || 'STAFF',
        authenticated: true
      };
    }
  }
  return next();
};

export const requireSuperAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = (authHeader ? authHeader.replace(/^Bearer\s+/i, '').trim() : '') ||
    (req.query?.token ? String(req.query.token).trim() : '') ||
    (req.query?.auth_token ? String(req.query.auth_token).trim() : '');

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized. No authorization credentials provided.' });
  }

  if (token === env.SUPER_ADMIN_PASSWORD) {
    req.user = {
      role: 'SUPER_ADMIN',
      authenticated: true
    };
    return next();
  }

  if (token === env.ADMIN_PASSWORD || (env.STAFF_PASSWORD && token === env.STAFF_PASSWORD)) {
    return res.status(403).json({ error: 'Forbidden: Super Administrator privileges required.' });
  }

  return res.status(401).json({ error: 'Unauthorized: Invalid authentication credentials.' });
};

/**
 * Staff-level Authentication (Accessible by Staff, Admin, or Super Admin)
 */
export const requireStaffAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = (authHeader ? authHeader.replace(/^Bearer\s+/i, '').trim() : '') ||
    (req.query?.token ? String(req.query.token).trim() : '') ||
    (req.query?.auth_token ? String(req.query.auth_token).trim() : '');

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized. Staff credentials required.' });
  }

  const staffSession = verifyStaffSessionToken(token);
  if (staffSession) {
    req.user = { role: staffSession.role, authenticated: true };
    return next();
  }

  if (token === env.ADMIN_PASSWORD || token === env.SUPER_ADMIN_PASSWORD) {
    req.user = {
      role: token === env.SUPER_ADMIN_PASSWORD ? 'SUPER_ADMIN' : 'EVENT_ADMIN',
      authenticated: true
    };
    return next();
  }

  if (env.STAFF_PASSWORD && token === env.STAFF_PASSWORD) {
    req.user = { role: 'STAFF', authenticated: true };
    return next();
  }

  return res.status(401).json({ error: 'Unauthorized: Invalid staff credentials.' });
};

export const requireArchiveWorkerAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'Unauthorized: Missing worker authorization header.' });
  }

  const token = authHeader.replace(/^Bearer\s+/i, '').trim();

  if (token && ((env.ARCHIVE_WORKER_SECRET && token === env.ARCHIVE_WORKER_SECRET) || token === env.SUPER_ADMIN_PASSWORD)) {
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

  // Strictly dedicated to BACKUP_WORKER_SECRET (or Super Admin manual trigger)
  if (token && ((env.BACKUP_WORKER_SECRET && token === env.BACKUP_WORKER_SECRET) || token === env.SUPER_ADMIN_PASSWORD)) {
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
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';
  const cookieHeader = req.headers?.cookie;
  let cookieToken = req.cookies?.edkl_session;
  if (!cookieToken && cookieHeader) {
    const match = cookieHeader.match(/(?:^|;\s*)edkl_session=([^;]*)/);
    if (match) cookieToken = decodeURIComponent(match[1]);
  }
  const token = bearerToken || cookieToken || (req.query?.token ? String(req.query.token).trim() : '');

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized: Attendee login required.' });
  }

  // Allow admin bypass for testing/support
  if (token === env.ADMIN_PASSWORD || token === env.SUPER_ADMIN_PASSWORD) {
    req.user = {
      role: token === env.SUPER_ADMIN_PASSWORD ? 'SUPER_ADMIN' : 'EVENT_ADMIN',
      identifier: 'admin',
      name: 'Administrator',
      authenticated: true
    };
    return next();
  }

  const decoded = verifySessionToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired attendee session.' });
  }

  req.user = decoded;
  return next();
};
