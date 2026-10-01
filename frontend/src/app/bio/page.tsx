import type { Metadata } from 'next';
import { BioLinksPage } from '../../features/bio-link/BioLinksPage';

export const metadata: Metadata = {
  title: 'Ek Duje Ke Liye Official Links | Mr. Manish Vaghasiya',
  description: 'Official bio links and event registrations for Ek Duje Ke Liye programs led by Mr. Manish Vaghasiya.',
  openGraph: {
    title: 'Ek Duje Ke Liye Official Links',
    description: 'Official bio links and event registrations for Ek Duje Ke Liye programs led by Mr. Manish Vaghasiya.',
    type: 'website',
    locale: 'gu_IN'
  }
};

export default function BioRoutePage() {
  return <BioLinksPage />;
}
