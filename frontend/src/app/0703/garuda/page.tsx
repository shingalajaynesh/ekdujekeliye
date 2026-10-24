'use client';

import dynamic from 'next/dynamic';

const GarudaScannerApp = dynamic(
  () => import('../../../features/scanner-garuda/GarudaScannerApp').then((mod) => mod.GarudaScannerApp),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center gap-3 text-stone-800 text-xs font-bold font-sans">
        <div className="w-8 h-8 border-3 border-rose-600 border-t-transparent rounded-full animate-spin" />
        <span>Initializing Garuda Security Terminal...</span>
      </div>
    )
  }
);

export default function Garuda0703Page() {
  return <GarudaScannerApp />;
}
