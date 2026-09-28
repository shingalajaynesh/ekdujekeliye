'use client';

import { AdminApp } from '../../../features/admin/AdminApp';

export default function SaltedStaffPage() {
  return <AdminApp initialSection="registrations" isStaffPortal={true} />;
}
