/**
 * Shared scanner authentication & network-adaptive helpers.
 */

export function getScannerAuthHeader(): string {
  if (typeof window === 'undefined') return '';
  const token =
    localStorage.getItem('edkl_garuda_token') ||
    sessionStorage.getItem('edkl_garuda_token') ||
    sessionStorage.getItem('staffPassword') ||
    localStorage.getItem('staffPassword') ||
    sessionStorage.getItem('adminPassword') ||
    localStorage.getItem('adminPassword') ||
    localStorage.getItem('edkl_staff_token') ||
    sessionStorage.getItem('edkl_staff_token') ||
    localStorage.getItem('edkl_krishna_token') ||
    sessionStorage.getItem('edkl_krishna_token') ||
    localStorage.getItem('edkl_karna_token') ||
    sessionStorage.getItem('edkl_karna_token') ||
    localStorage.getItem('edkl_vidura_token') ||
    sessionStorage.getItem('edkl_vidura_token') ||
    '';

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
