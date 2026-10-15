'use client';

import { AdminApp } from '../../../features/admin/AdminApp';

export default function StaffKarnaPage() {
  return <AdminApp initialSection="registrations" isStaffPortal={true} />;
}
