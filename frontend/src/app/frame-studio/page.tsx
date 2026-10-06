import type { Metadata } from 'next';
import { FrameStudioPage } from '@/features/frame-studio/FrameStudioPage';

export const metadata: Metadata = {
  title: 'ફોટો ફ્રેમ સ્ટુડિયો | Photo Frame Studio - Ek Duje Ke Liye',
  description:
    'બલ્ક ફોટો ફ્રેમિંગ, પોઝિશનિંગ અને હાઇ-રિઝોલ્યુશન એક્સપોર્ટ સ્ટુડિયો • Client-side bulk photo framing and export tool for Ek Duje Ke Liye.',
  openGraph: {
    title: 'Photo Frame Studio - Ek Duje Ke Liye',
    description: 'Bulk Photo Framing & High-Resolution Export Engine (100% Client-Side)'
  }
};

export default function FrameStudioRoutePage() {
  return <FrameStudioPage />;
}
