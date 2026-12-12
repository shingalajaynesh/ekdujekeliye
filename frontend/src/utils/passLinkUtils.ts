import { safeLocalStorage, safeSessionStorage } from './safeStorage';

export function parsePassRouteParam(rawParam?: string, windowSearch = ''): {
  inquiryId: string;
  effectiveSearch: string;
  extractedToken: string;
  extractedAuthToken: string;
} {
  let decoded = String(rawParam || '');
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Preserve raw string if malformed URI component
  }

  decoded = decoded.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();

  const splitIdx = decoded.search(/[?&]/);
  const idPart = splitIdx >= 0 ? decoded.slice(0, splitIdx) : decoded;
  const embeddedQueryPart = splitIdx >= 0 ? decoded.slice(splitIdx + 1) : '';

  const inquiryId = idPart.replace(/[.,;:!?)\]]+$/, '').trim().toUpperCase();

  const mergedParams = new URLSearchParams(
    typeof windowSearch === 'string' && windowSearch.startsWith('?')
      ? windowSearch.slice(1)
      : windowSearch || ''
  );

  let extractedToken = (mergedParams.get('token') || '').trim();
  let extractedAuthToken = (mergedParams.get('auth_token') || '').trim();

  if (embeddedQueryPart) {
    try {
      const embedded = new URLSearchParams(embeddedQueryPart);
      const embTok = (embedded.get('token') || '').trim();
      const embAuth = (embedded.get('auth_token') || '').trim();
      if (embTok && !extractedToken) {
        extractedToken = embTok;
        mergedParams.set('token', embTok);
      }
      if (embAuth && !extractedAuthToken) {
        extractedAuthToken = embAuth;
        mergedParams.set('auth_token', embAuth);
      }
    } catch {
      // Ignore malformed embedded query strings
    }
  }

  const serialized = mergedParams.toString();
  return {
    inquiryId,
    effectiveSearch: serialized ? `?${serialized}` : '',
    extractedToken,
    extractedAuthToken
  };
}

export function getPassTokenQueryString(extraSearch?: string): string {
  const source =
    typeof extraSearch === 'string'
      ? extraSearch
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  if (!source) return '';

  const sp = new URLSearchParams(source.startsWith('?') ? source.slice(1) : source);
  const kept = new URLSearchParams();
  const tok = sp.get('token');
  const authTok = sp.get('auth_token');
  if (tok) kept.set('token', tok);
  if (authTok) kept.set('auth_token', authTok);
  const qs = kept.toString();
  return qs ? `?${qs}` : '';
}

export function buildPassHref(inquiryId: string, extraSearch?: string): string {
  if (!inquiryId) return '/pass';
  return `/pass/${encodeURIComponent(inquiryId)}${getPassTokenQueryString(extraSearch)}`;
}

export function buildInvitationHref(inquiryId: string, extraSearch?: string): string {
  if (!inquiryId) return '/invitation';
  return `/invitation/${encodeURIComponent(inquiryId)}${getPassTokenQueryString(extraSearch)}`;
}

export function getStoredAccessToken(): string {
  return (
    safeLocalStorage.getItem('edkl_attendee_token') ||
    safeLocalStorage.getItem('edkl_krishna_token') ||
    safeSessionStorage.getItem('edkl_krishna_token') ||
    safeLocalStorage.getItem('edkl_vidura_token') ||
    safeSessionStorage.getItem('edkl_vidura_token') ||
    safeLocalStorage.getItem('edkl_karna_token') ||
    safeSessionStorage.getItem('edkl_karna_token') ||
    safeLocalStorage.getItem('edkl_staff_token') ||
    safeSessionStorage.getItem('edkl_staff_token') ||
    ''
  );
}

/**
 * Appends `token` and `auth_token` parameters to `/api/invitations/` URLs so direct
 * `<img>` tags and CORS fetches succeed across domains without requiring cross-site cookies.
 */
export function appendPassAuthParams(rawUrl: string, routeSearch = ''): string {
  if (!rawUrl || !rawUrl.includes('/api/invitations/')) return rawUrl;
  let resolved = rawUrl;
  const searchSource =
    routeSearch ||
    (typeof window !== 'undefined' ? window.location.search : '');
  const parsed = parsePassRouteParam(
    typeof window !== 'undefined' ? window.location.pathname.split('/').pop() : '',
    searchSource
  );
  if (parsed.extractedToken && !resolved.includes('token=')) {
    const sep = resolved.includes('?') ? '&' : '?';
    resolved = `${resolved}${sep}token=${encodeURIComponent(parsed.extractedToken)}`;
  }
  const authTok = parsed.extractedAuthToken || getStoredAccessToken();
  if (authTok && !resolved.includes('auth_token=')) {
    const sep = resolved.includes('?') ? '&' : '?';
    resolved = `${resolved}${sep}auth_token=${encodeURIComponent(authTok)}`;
  }
  return resolved;
}
