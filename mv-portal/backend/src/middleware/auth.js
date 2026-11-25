import { getEnv } from '../config/env.js';
import { verifySessionToken } from '../utils/crypto.js';
import { MvUser } from '../models/MvUser.js';

export const MV_SESSION_COOKIE = 'mv_session';

export function parseCookieHeader(cookieHeader = '') {
  const result = {};
  if (!cookieHeader) return result;
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) result[k] = decodeURIComponent(v);
  }
  return result;
}

export function extractMvToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  return cookies[MV_SESSION_COOKIE] || '';
}

export async function requireMvAuth(req, res, next) {
  try {
    const env = getEnv();
    const token = extractMvToken(req);
    if (!token) {
      return res.status(401).json({ success: false, error: 'Authentication required.', code: 'AUTH_REQUIRED' });
    }

    const decoded = verifySessionToken(token, env.MV_SESSION_SECRET);
    if (!decoded) {
      return res.status(401).json({ success: false, error: 'Session expired or invalid.', code: 'SESSION_INVALID' });
    }

    const user = await MvUser.findById(decoded.uid)
      .select('username fullName phone email role isActive tokenVersion')
      .lean();

    if (!user || !user.isActive || Number(user.tokenVersion || 1) !== Number(decoded.tv || 1)) {
      return res.status(401).json({ success: false, error: 'Account inactive or session revoked.', code: 'SESSION_REVOKED' });
    }

    req.mvUser = {
      id: String(user._id),
      username: user.username,
      fullName: user.fullName,
      phone: user.phone || '',
      email: user.email || '',
      role: user.role
    };
    return next();
  } catch (err) {
    return res.status(401).json({ success: false, error: 'Authentication failed.', code: 'AUTH_ERROR' });
  }
}

export function requireMvRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.mvUser) {
      return res.status(401).json({ success: false, error: 'Authentication required.', code: 'AUTH_REQUIRED' });
    }
    if (!allowedRoles.includes(req.mvUser.role)) {
      return res.status(403).json({
        success: false,
        error: 'You do not have permission for this action.',
        code: 'FORBIDDEN_ROLE'
      });
    }
    return next();
  };
}
