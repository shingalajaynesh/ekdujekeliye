/**
 * Shared route guard to prevent heavy marketing/analytics scripts from consuming
 * bandwidth or blocking execution on gate scanner and internal admin portals.
 */
export function isInternalOrScannerRoute(pathname?: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/super-admin') ||
    pathname.startsWith('/staff') ||
    pathname.startsWith('/garuda') ||
    pathname.startsWith('/0703') ||
    pathname.startsWith('/1177') ||
    pathname.startsWith('/1908') ||
    pathname.startsWith('/2005') ||
    pathname.startsWith('/karna') ||
    pathname.startsWith('/vidura') ||
    pathname.startsWith('/krishna')
  );
}
