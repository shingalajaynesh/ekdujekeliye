/**
 * Shared scanner authentication & network-adaptive helpers.
 */

function findJwtByKeys(keys: string[]): string {
  for (const key of keys) {
    const val = localStorage.getItem(key) || sessionStorage.getItem(key);
    if (val && val.includes('.')) return val;
  }
  return '';
}

export function getScannerAuthHeader(preferGaruda = false): string {
  if (typeof window === 'undefined') return '';
  const path = window.location.pathname || '';

  let token = '';
  if (preferGaruda || path.includes('/garuda')) {
    token =
      findJwtByKeys(['edkl_garuda_token']) ||
      localStorage.getItem('edkl_garuda_token') ||
      sessionStorage.getItem('edkl_garuda_token') ||
      '';
  } else if (path.includes('/1177/krishna')) {
    token = findJwtByKeys(['edkl_krishna_token', 'edkl_superadmin_token']);
  } else if (path.includes('/0703/karna') || path.includes('/staff')) {
    token = findJwtByKeys(['edkl_karna_token', 'edkl_staff_token']);
  } else if (path.includes('/0703/vidura') || path.includes('/admin')) {
    token = findJwtByKeys(['edkl_vidura_token', 'edkl_admin_token']);
  } else {
    token = findJwtByKeys([
      'edkl_krishna_token',
      'edkl_vidura_token',
      'edkl_karna_token',
      'edkl_garuda_token',
      'edkl_superadmin_token',
      'edkl_admin_token',
      'edkl_staff_token'
    ]);
  }

  if (!token) return '';
  return token.startsWith('Bearer ') ? token : `Bearer ${token}`;
}

let slowNetworkUntilMs = 0;
let consecutiveSlowSamples = 0;

/**
 * Empirically track network RTT/failures so iOS Safari (which lacks navigator.connection)
 * can still switch to low-bandwidth polling and instant offline-first gate mode cleanly.
 */
export function recordNetworkLatency(durationMs: number, failed = false): void {
  const now = Date.now();
  if (failed || durationMs >= 1300) {
    consecutiveSlowSamples += 1;
    if (failed || consecutiveSlowSamples >= 2 || durationMs >= 2000) {
      slowNetworkUntilMs = now + 45 * 1000;
    }
  } else if (durationMs > 0 && durationMs <= 650) {
    consecutiveSlowSamples = 0;
    slowNetworkUntilMs = 0;
  }
}

export function clearNetworkDegraded(): void {
  consecutiveSlowSamples = 0;
  slowNetworkUntilMs = 0;
}

export interface GarudaTokenPayload {
  role?: string;
  subRole?: string;
  stationNumber?: number;
  eventId?: string;
  gate?: string;
  operatorName?: string;
  operatorPhone?: string;
  exp?: number;
}

function decodeBase64UrlJson<T = Record<string, unknown>>(segment: string): T | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLen);
    const json =
      typeof atob === 'function'
        ? decodeURIComponent(
            Array.from(atob(padded))
              .map((ch) => `%${ch.charCodeAt(0).toString(16).padStart(2, '0')}`)
              .join('')
          )
        : Buffer.from(padded, 'base64').toString('utf8');
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

export function parseGarudaToken(rawToken?: string | null): GarudaTokenPayload | null {
  if (!rawToken) return null;
  const clean = String(rawToken).replace(/^Bearer\s+/i, '').trim();
  if (!clean) return null;
  const parts = clean.split('.');
  // Garuda/staff tokens use 2 segments (payload.sig); standard JWT uses 3 (header.payload.sig)
  const payloadSegment = parts.length === 2 ? parts[0] : parts.length === 3 ? parts[1] : '';
  if (!payloadSegment) return null;
  return decodeBase64UrlJson<GarudaTokenPayload>(payloadSegment);
}

export function normalizeLast10Phone(phone?: string | null): string {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export function isGarudaTokenValidForContext(
  rawToken?: string | null,
  options?: {
    expectedEventIds?: Array<string | undefined | null>;
    expectedPhone?: string | null;
    expectedStationNumber?: number | null;
    allowExpiredOffline?: boolean;
  }
): {
  valid: boolean;
  reason?: 'missing' | 'malformed' | 'expired' | 'event_mismatch' | 'phone_mismatch' | 'station_mismatch';
  payload?: GarudaTokenPayload;
} {
  if (!rawToken || !String(rawToken).trim()) {
    return { valid: false, reason: 'missing' };
  }
  const payload = parseGarudaToken(rawToken);
  if (!payload || typeof payload !== 'object') {
    return { valid: false, reason: 'malformed' };
  }

  const expectedEventList = (options?.expectedEventIds || [])
    .map((v) => String(v || '').trim())
    .filter(Boolean);
  if (expectedEventList.length > 0 && payload.eventId) {
    if (!expectedEventList.includes(String(payload.eventId).trim())) {
      return { valid: false, reason: 'event_mismatch', payload };
    }
  }

  const expectedPhone = normalizeLast10Phone(options?.expectedPhone);
  const tokenPhone = normalizeLast10Phone(payload.operatorPhone);
  if (expectedPhone.length === 10 && tokenPhone.length === 10 && expectedPhone !== tokenPhone) {
    return { valid: false, reason: 'phone_mismatch', payload };
  }

  if (
    options?.expectedStationNumber &&
    payload.stationNumber &&
    Number(options.expectedStationNumber) !== Number(payload.stationNumber)
  ) {
    return { valid: false, reason: 'station_mismatch', payload };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const isExpired = !payload.exp || Number(payload.exp) <= nowSec;
  if (isExpired) {
    const offlineGrace =
      Boolean(options?.allowExpiredOffline) &&
      typeof navigator !== 'undefined' &&
      navigator.onLine === false &&
      Boolean(payload.exp);
    if (!offlineGrace) {
      return { valid: false, reason: 'expired', payload };
    }
  }

  return { valid: true, payload };
}

export function clearGarudaSessionState(eventId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem('edkl_garuda_token');
    sessionStorage.removeItem('edkl_garuda_token');
    localStorage.removeItem('edkl_garuda_station');
    localStorage.removeItem('edkl_garuda_session_event');
    if (eventId) {
      localStorage.removeItem(`edkl_garuda_station_data_${eventId}`);
    }
  } catch {
    // Ignore storage access errors in restricted webviews
  }
}

export function isScannerAuthFailure(status: number, data?: { code?: string; error?: string } | null): boolean {
  if (status === 401) return true;
  if (status === 403) {
    const code = String(data?.code || '').toUpperCase();
    if (['EVENT_NOT_ASSIGNED', 'FEATURE_DISABLED', 'ACCOUNT_REMOVED', 'SESSION_REVOKED'].includes(code)) {
      return true;
    }
    const errText = String(data?.error || '').toLowerCase();
    if (errText.includes('paused') || errText.includes('not assigned') || errText.includes('denied')) {
      return true;
    }
  }
  return false;
}

export function isNetworkDegraded(): boolean {
  return Date.now() < slowNetworkUntilMs;
}

export function isSlowMobileConnection(): boolean {
  if (isNetworkDegraded()) return true;
  if (typeof navigator === 'undefined') return false;
  const conn = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
  if (!conn) return false;
  if (conn.saveData) return true;
  const eff = String(conn.effectiveType || '').toLowerCase();
  return eff === 'slow-2g' || eff === '2g' || eff === '3g';
}
