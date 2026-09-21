'use client';

import { AdminApp } from '../../features/admin/AdminApp';

export default function StaffPage() {
  return <AdminApp initialSection="registrations" isStaffPortal={true} />;
}
