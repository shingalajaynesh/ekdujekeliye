import { Metadata } from 'next';
import { PublicTrackingPage } from '@/features/tracking/PublicTrackingPage';

export const metadata: Metadata = {
  title: 'Campaign Partner Live Scoreboard | Ek Duje Ke Liye',
  description: 'Live couple registrations tracker for Ek Duje Ke Liye Guinness World Record Seminar 2026.',
};

export default function TrackingRoutePage() {
  return <PublicTrackingPage />;
}
