'use client';

import dynamic from 'next/dynamic';

const AdminApp = dynamic(
  () => import('../../../features/admin/AdminApp').then((mod) => mod.AdminApp),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center gap-3 text-slate-800 text-xs font-bold">
        <div className="w-8 h-8 border-3 border-rose-600 border-t-transparent rounded-full animate-spin" />
        <span>Initializing Staff Gate Desk...</span>
      </div>
    )
  }
);

export default function StaffKarnaPage() {
  return <AdminApp initialSection="registrations" isStaffPortal={true} />;
}
