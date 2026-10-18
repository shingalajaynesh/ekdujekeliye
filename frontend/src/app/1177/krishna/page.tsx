'use client';

import dynamic from 'next/dynamic';

const SuperAdminApp = dynamic(
  () => import('../../../features/super-admin/SuperAdminApp').then((mod) => mod.SuperAdminApp),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center gap-3 text-slate-800 text-xs font-bold">
        <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin" />
        <span>Initializing Krishna Command Center...</span>
      </div>
    )
  }
);

export default function SuperAdminKrishnaPage() {
  return <SuperAdminApp />;
}
