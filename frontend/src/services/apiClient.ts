import { API_BASE_URL } from '../config';

export interface RequestOptions extends RequestInit {
  authPassword?: string;
  skipCache?: boolean;
}

export class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

// In-Flight Promise Deduplication Map (Prevents duplicate parallel requests)
const inFlightRequests = new Map<string, Promise<any>>();

// Client-Side In-Memory Cache (15 Seconds TTL for idempotent GET requests)
interface CacheEntry {
  data: any;
  expiresAt: number;
}
const responseCache = new Map<string, CacheEntry>();

export function clearApiClientCache() {
  responseCache.clear();
  inFlightRequests.clear();
}

import { safeSessionStorage, safeLocalStorage } from '../utils/safeStorage';

export function resolveStoredAuthToken(): string {
  if (typeof window === 'undefined') return '';
  const pathname = window.location.pathname || '';
  const isKarnaPortal =
    pathname.startsWith('/0703/karna') ||
    pathname.startsWith('/0703/staff') ||
    pathname.startsWith('/staff') ||
    pathname.startsWith('/karna') ||
    pathname.startsWith('/0703/garuda') ||
    pathname.startsWith('/garuda');
  const isKrishnaPortal = pathname.startsWith('/1177/krishna') || pathname.startsWith('/krishna') || pathname.startsWith('/super-admin');
  const isViduraPortal = pathname.startsWith('/0703/vidura') || pathname.startsWith('/0703/admin') || pathname.startsWith('/admin') || pathname.startsWith('/vidura');

  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) {
    return safeLocalStorage.getItem('edkl_attendee_token') || '';
  }
  if (isKarnaPortal) {
    return (
      safeSessionStorage.getItem('edkl_karna_token') ||
      safeLocalStorage.getItem('edkl_karna_token') ||
      safeSessionStorage.getItem('edkl_staff_token') ||
      safeLocalStorage.getItem('edkl_staff_token') ||
      safeSessionStorage.getItem('karnaPassword') ||
      safeLocalStorage.getItem('karnaPassword') ||
      safeSessionStorage.getItem('staffPassword') ||
      safeLocalStorage.getItem('staffPassword') ||
      ''
    );
  }
  if (isKrishnaPortal) {
    return (
      safeSessionStorage.getItem('edkl_krishna_token') ||
      safeLocalStorage.getItem('edkl_krishna_token') ||
      safeSessionStorage.getItem('edkl_superadmin_token') ||
      safeLocalStorage.getItem('edkl_superadmin_token') ||
      safeSessionStorage.getItem('krishnaPassword') ||
      safeLocalStorage.getItem('krishnaPassword') ||
      safeSessionStorage.getItem('superAdminPassword') ||
      safeLocalStorage.getItem('superAdminPassword') ||
      ''
    );
  }
  if (isViduraPortal) {
    return (
      safeSessionStorage.getItem('edkl_vidura_token') ||
      safeLocalStorage.getItem('edkl_vidura_token') ||
      safeSessionStorage.getItem('edkl_admin_token') ||
      safeLocalStorage.getItem('edkl_admin_token') ||
      safeSessionStorage.getItem('viduraPassword') ||
      safeLocalStorage.getItem('viduraPassword') ||
      safeSessionStorage.getItem('adminPassword') ||
      safeLocalStorage.getItem('adminPassword') ||
      ''
    );
  }
  return (
    safeSessionStorage.getItem('edkl_krishna_token') ||
    safeLocalStorage.getItem('edkl_krishna_token') ||
    safeSessionStorage.getItem('edkl_vidura_token') ||
    safeLocalStorage.getItem('edkl_vidura_token') ||
    safeSessionStorage.getItem('edkl_karna_token') ||
    safeLocalStorage.getItem('edkl_karna_token') ||
    safeSessionStorage.getItem('edkl_superadmin_token') ||
    safeLocalStorage.getItem('edkl_superadmin_token') ||
    safeSessionStorage.getItem('edkl_admin_token') ||
    safeLocalStorage.getItem('edkl_admin_token') ||
    safeSessionStorage.getItem('edkl_staff_token') ||
    safeLocalStorage.getItem('edkl_staff_token') ||
    safeLocalStorage.getItem('edkl_attendee_token') ||
    ''
  );
}

export async function apiClient<T = any>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { authPassword, headers, skipCache = false, ...customConfig } = options;
  const method = (customConfig.method || 'GET').toUpperCase();

  const activeAuth = authPassword || resolveStoredAuthToken();

  const reqHeaders: Record<string, string> = {
    ...(headers as Record<string, string> || {})
  };

  if (customConfig.body && typeof customConfig.body === 'string' && !reqHeaders['Content-Type']) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  if (activeAuth) {
    reqHeaders['Authorization'] = activeAuth.startsWith('Bearer ') ? activeAuth : `Bearer ${activeAuth}`;
  }

  let cleanEndpoint = endpoint;
  if (!cleanEndpoint.startsWith('http://') && !cleanEndpoint.startsWith('https://')) {
    if (!cleanEndpoint.startsWith('/')) cleanEndpoint = `/${cleanEndpoint}`;
    if (!cleanEndpoint.startsWith('/api/') && cleanEndpoint !== '/api') {
      cleanEndpoint = `/api${cleanEndpoint}`;
    }
  }

  const url = cleanEndpoint.startsWith('http://') || cleanEndpoint.startsWith('https://')
    ? cleanEndpoint
    : `${API_BASE_URL}${cleanEndpoint}`;

  // If mutation, invalidate client cache immediately
  if (method !== 'GET') {
    responseCache.clear();
  }

  // Real-time operational endpoints use a short 2s deduplication TTL to prevent render waterfalls while staying real-time
  const isRealTimeEndpoint =
    cleanEndpoint.includes('/submissions') ||
    cleanEndpoint.includes('/events/summary') ||
    cleanEndpoint.includes('/admin/dashboard') ||
    cleanEndpoint.includes('/staff/') ||
    cleanEndpoint.includes('/auth/verify') ||
    cleanEndpoint.includes('/visibility');

  const cacheTtlMs = isRealTimeEndpoint ? 2 * 1000 : 15 * 1000;
  const shouldCache = method === 'GET' && !skipCache;

  // Cache key based on URL, method, and auth
  const cacheKey = `${method}:${url}:${reqHeaders['Authorization'] || 'public'}`;

  // Check cache for GET requests
  if (shouldCache) {
    const cached = responseCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data as T;
    }
  }

  // Universal in-flight request deduplication for all GET requests (skip when caller passes AbortSignal):
  // If an identical GET request is already pending, reuse its Promise to prevent network waterfalls
  if (method === 'GET' && !customConfig.signal && inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey) as Promise<T>;
  }

  const fetchPromise = (async () => {
    try {
      const executeFetch = async () => {
        const res = await fetch(url, {
          headers: reqHeaders,
          ...customConfig
        });

        if (!res.ok) {
          let errorData: any = {};
          let parsedJson = false;
          try {
            errorData = await res.json();
            parsedJson = true;
          } catch (_) {
            errorData = { error: res.statusText || 'Internal Server Error' };
          }
          const message = errorData.error || errorData.message || `Request failed with status ${res.status}`;
          const apiErr = new ApiError(message, res.status, errorData);
          (apiErr as any).isProxyReset = !parsedJson && res.status >= 500;
          throw apiErr;
        }
        return res;
      };

      let response: Response;
      try {
        response = await executeFetch();
      } catch (firstErr: any) {
        const canRetryTransientGet =
          method === 'GET' &&
          !customConfig.signal?.aborted &&
          firstErr?.name !== 'AbortError' &&
          ((firstErr instanceof ApiError && ((firstErr as any).isProxyReset || firstErr.status >= 502)) ||
            !(firstErr instanceof ApiError));

        if (!canRetryTransientGet) {
          throw firstErr;
        }
        await new Promise((r) => setTimeout(r, 250));
        response = await executeFetch();
      }

      if (response.status === 204) {
        return {} as T;
      }

      const data = await response.json();

      // Store in memory cache for GET
      if (shouldCache) {
        responseCache.set(cacheKey, {
          data,
          expiresAt: Date.now() + cacheTtlMs
        });
      }

      return data as T;
    } catch (err: any) {
      const isExpectedAuthCheck = url.includes('/api/auth/verify') && (err?.status === 401 || err?.statusCode === 401);
      if (process.env.NODE_ENV === 'development' && err?.name !== 'AbortError' && !isExpectedAuthCheck) {
        console.warn(`[apiClient] ${method} ${url} failed:`, err.message || err);
      }
      throw err;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  if (method === 'GET') {
    inFlightRequests.set(cacheKey, fetchPromise);
  }

  return fetchPromise;
}
