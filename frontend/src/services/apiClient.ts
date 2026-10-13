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

export async function apiClient<T = any>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { authPassword, headers, skipCache = false, ...customConfig } = options;
  const method = (customConfig.method || 'GET').toUpperCase();

  let activeAuth = authPassword || '';
  if (!activeAuth && typeof window !== 'undefined') {
    const pathname = window.location.pathname || '';
    const isStaffPortal = pathname.startsWith('/staff') || pathname.startsWith('/1908/staff');
    const isSuperAdminPortal = pathname.startsWith('/super-admin') || pathname.startsWith('/1908/super-admin');
    const isAdminPortal = pathname.startsWith('/admin') || pathname.startsWith('/1908/admin') || pathname.startsWith('/1908');

    if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) {
      activeAuth = safeLocalStorage.getItem('edkl_attendee_token') || '';
    } else if (isStaffPortal) {
      activeAuth =
        safeSessionStorage.getItem('edkl_staff_token') ||
        safeLocalStorage.getItem('edkl_staff_token') ||
        safeSessionStorage.getItem('staffPassword') ||
        safeLocalStorage.getItem('staffPassword') ||
        safeSessionStorage.getItem('adminPassword') ||
        '';
    } else if (isSuperAdminPortal) {
      activeAuth =
        safeSessionStorage.getItem('superAdminPassword') ||
        safeLocalStorage.getItem('superAdminPassword') ||
        safeSessionStorage.getItem('edkl_staff_token') ||
        safeLocalStorage.getItem('edkl_staff_token') ||
        safeSessionStorage.getItem('adminPassword') ||
        safeLocalStorage.getItem('adminPassword') ||
        '';
    } else if (isAdminPortal) {
      activeAuth =
        safeSessionStorage.getItem('edkl_staff_token') ||
        safeLocalStorage.getItem('edkl_staff_token') ||
        safeSessionStorage.getItem('adminPassword') ||
        safeLocalStorage.getItem('adminPassword') ||
        safeSessionStorage.getItem('superAdminPassword') ||
        safeLocalStorage.getItem('superAdminPassword') ||
        '';
    } else {
      activeAuth =
        safeSessionStorage.getItem('superAdminPassword') ||
        safeLocalStorage.getItem('superAdminPassword') ||
        safeSessionStorage.getItem('adminPassword') ||
        safeLocalStorage.getItem('adminPassword') ||
        safeSessionStorage.getItem('staffPassword') ||
        safeSessionStorage.getItem('edkl_staff_token') ||
        safeLocalStorage.getItem('edkl_attendee_token') ||
        '';
    }
  }

  const reqHeaders: Record<string, string> = {
    ...(headers as Record<string, string> || {})
  };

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

  // Universal in-flight request deduplication for all GET requests:
  // If an identical GET request is already pending, reuse its Promise to prevent network waterfalls
  if (method === 'GET' && inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey) as Promise<T>;
  }

  const fetchPromise = (async () => {
    try {
      const response = await fetch(url, {
        headers: reqHeaders,
        ...customConfig
      });

      if (!response.ok) {
        let errorData: any = {};
        try {
          errorData = await response.json();
        } catch (_) {
          errorData = { error: response.statusText };
        }
        const message = errorData.error || errorData.message || `Request failed with status ${response.status}`;
        throw new ApiError(message, response.status, errorData);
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
