import type { Metadata } from 'next';
import { BioLinksPage } from '../../features/bio-link/BioLinksPage';
import { API_BASE_URL } from '../../config';
import { BioLinkPublicData } from '../../types/bioLink';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Ek Duje Ke Liye Official Links | Mr. Manish Vaghasiya',
  description: 'Official bio links and event registrations for Ek Duje Ke Liye programs led by Mr. Manish Vaghasiya.',
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: 'Ek Duje Ke Liye Official Links',
    description: 'Official bio links and event registrations for Ek Duje Ke Liye programs led by Mr. Manish Vaghasiya.',
    type: 'website',
    locale: 'gu_IN'
  }
};

async function getInitialBioLinks(): Promise<BioLinkPublicData | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/bio-links`, {
      cache: 'no-store'
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data || null;
  } catch {
    return null;
  }
}

export default async function BioRoutePage() {
  const initialData = await getInitialBioLinks();
  return <BioLinksPage initialData={initialData || undefined} />;
}
