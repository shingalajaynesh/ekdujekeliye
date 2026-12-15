import { notFound, redirect } from 'next/navigation';
import { DIRECT_API_BASE_URL } from '../../config';

// Short links (ekdujekeliye.in/<code>) are read from the database, so a link made in
// Free-Seat Links or Tracking Links works at once. Real pages always win: Next.js matches
// a named folder before this dynamic one.
export const dynamic = 'force-dynamic';

const SHORT_CODE = /^[a-z0-9_-]{2,40}$/i;

async function lookupShortLink(code: string): Promise<string | null> {
  try {
    const res = await fetch(`${DIRECT_API_BASE_URL}/api/public/tracking/short/${encodeURIComponent(code)}`, {
      cache: 'no-store'
    });
    if (!res.ok) return null;
    const data: { found?: boolean; destination?: string } = await res.json();
    // Only same-site paths, never an outside address.
    return data.found && typeof data.destination === 'string' && data.destination.startsWith('/') && !data.destination.startsWith('//')
      ? data.destination
      : null;
  } catch {
    return null;
  }
}

export default async function ShortLinkPage({ params }: { params: Promise<{ shortCode: string }> }) {
  const { shortCode } = await params;
  if (!SHORT_CODE.test(shortCode)) notFound();

  const destination = await lookupShortLink(shortCode);
  if (!destination) notFound();
  redirect(destination);
}
