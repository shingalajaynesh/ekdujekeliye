'use client';

import { AdminApp } from '../../features/admin/AdminApp';

export default function StaffKarnaDirectPage() {
  return <AdminApp initialSection="registrations" isStaffPortal={true} />;
}
