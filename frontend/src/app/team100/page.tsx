import { Metadata } from 'next';
import { PublicScoreboardPage } from '../../features/team100/PublicScoreboardPage';

export const metadata: Metadata = {
  title: 'Team 100 Live Race | Ek Duje Ke Liye',
  description: 'Team 100 ambassador championship and live race for Ek Duje Ke Liye Mega Seminar 2026.',
};

export default function Page() {
  return <PublicScoreboardPage />;
}
