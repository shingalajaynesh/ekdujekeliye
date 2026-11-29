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

export function isSlowMobileConnection(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
  if (!conn) return false;
  if (conn.saveData) return true;
  const eff = String(conn.effectiveType || '').toLowerCase();
  return eff === 'slow-2g' || eff === '2g' || eff === '3g';
}
