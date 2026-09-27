import type { Metadata } from 'next';
import { AttendeePortalApp } from '@/features/attendee-portal/AttendeePortalApp';

export const metadata: Metadata = {
  title: 'My Passes & Seminars | Ek Duje Ke Liye',
  description: 'Access your official Ek Duje Ke Liye couple admission passes, gate QR codes, and seminar attendance archives.'
};

export default function AttendeeDashboardPage() {
  return <AttendeePortalApp />;
}
