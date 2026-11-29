import mongoose from 'mongoose';
import { AuditLog } from '../models/AuditLog.js';
import { getClientIp, getClientLocationSync } from '../utils/geoIp.js';

const SENSITIVE_KEY_REGEX = /(password|secret|token|otp|hash|signature|credential|publicKey|privateKey|authorization|cookie|screenshot|quickPin|currentChallenge)/i;

/**
 * Recursively sanitize metadata before storing in audit_logs so secrets,
 * tokens, passwords, OTPs, and large base64 buffers are never persisted.
 */
export function sanitizeAuditMetadata(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (depth > 4) return '[Truncated]';

  if (typeof value === 'string') {
    if (value.startsWith('data:image/')) return '[Image Data Redacted]';
    return value.length > 800 ? `${value.slice(0, 800)}…` : value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (value instanceof Date) return value.toISOString();

  if (Array.isArray(value)) {
    const capped = value.slice(0, 50).map((item) => sanitizeAuditMetadata(item, depth + 1));
    if (value.length > 50) {
      capped.push(`... (+${value.length - 50} more)`);
    }
    return capped;
  }

  if (typeof value === 'object') {
    const out = {};
    let count = 0;
    for (const [k, v] of Object.entries(value)) {
      if (count >= 40) {
        out._truncatedKeys = true;
        break;
      }
      if (SENSITIVE_KEY_REGEX.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeAuditMetadata(v, depth + 1);
      }
      count++;
    }
    return out;
  }

  return String(value);
}

/**
 * Resolve uniform actor snapshot from an Express request or explicit user object.
 */
export function extractAuditActor(req = null, explicitUser = null) {
  const user = explicitUser || req?.user || {};
  const cleanPhone = String(user.phone || '').replace(/\D/g, '').slice(-10);
  const cleanEmail = String(user.email || '').trim().toLowerCase();
  const actorUserId = user.userId ? String(user.userId) : (user.id ? String(user.id) : null);
  const fallbackUserId = actorUserId || cleanPhone || cleanEmail || String(user.identifier || 'system');

  return {
    userId: fallbackUserId,
    actorUserId,
    actorName: String(user.name || '').trim() || (user.role === 'SUPER_ADMIN' ? 'Super Administrator' : ''),
    actorPhone: cleanPhone,
    actorEmail: cleanEmail,
    role: String(user.role || 'SYSTEM')
  };
}

/**
 * Record an immutable micro-activity audit entry asynchronously without blocking or throwing.
 */
export async function recordAuditLog({
  req = null,
  res = null,
  user = null,
  category = 'SYSTEM',
  action,
  entityType = 'SYSTEM',
  entityId = 'system',
  eventId = null,
  summary = '',
  method = '',
  path = '',
  status = 'SUCCESS',
  durationMs = null,
  metadata = {}
}) {
  try {
    if (res && res.locals) {
      res.locals.auditRecorded = true;
    }

    if (mongoose.connection.readyState !== 1) return null;

    const actor = extractAuditActor(req, user);
    const ip = req ? getClientIp(req) : '';
    const locObj = req ? getClientLocationSync(req) : null;
    const location = locObj?.formatted ? locObj.formatted : '';
    const userAgent = req ? String(req.headers?.['user-agent'] || '').slice(0, 300) : '';
    const requestId = req?.requestId || req?.headers?.['x-request-id'] || '';

    const resolvedEventId = eventId && eventId !== 'all'
      ? String(eventId).trim()
      : (req?.params?.eventId || req?.query?.eventId || req?.query?.programId || req?.body?.eventId || req?.body?.programId || null);

    const doc = await AuditLog.create({
      userId: actor.userId,
      actorUserId: actor.actorUserId,
      actorName: actor.actorName,
      actorPhone: actor.actorPhone,
      actorEmail: actor.actorEmail,
      role: actor.role,
      category: String(category || 'SYSTEM').toUpperCase(),
      ...(resolvedEventId && resolvedEventId !== 'all' ? { eventId: String(resolvedEventId).trim() } : {}),
      action: String(action || 'UNKNOWN_ACTION').toUpperCase(),
      entityType: String(entityType || 'SYSTEM'),
      entityId: String(entityId || 'system').slice(0, 180),
      summary: String(summary || '').slice(0, 400),
      method: method || req?.method || '',
      path: path || (req?.originalUrl ? String(req.originalUrl).split('?')[0].slice(0, 220) : ''),
      status: ['SUCCESS', 'FAILED', 'DENIED'].includes(status) ? status : 'SUCCESS',
      location,
      requestId: String(requestId || ''),
      durationMs: typeof durationMs === 'number' && Number.isFinite(durationMs) ? Math.round(durationMs) : null,
      metadata: sanitizeAuditMetadata(metadata || {}),
      ip: ip || undefined,
      userAgent: userAgent || undefined
    });

    return doc;
  } catch (err) {
    console.warn('[AuditLog] Failed to record micro-activity:', err.message);
    return null;
  }
}
