import { Metadata } from 'next';
import { PublicScoreboardPage } from '../../../features/team100/PublicScoreboardPage';

export const metadata: Metadata = {
  title: 'Team 100 Live Scoreboard | Ek Duje Ke Liye',
  description: 'Live race & ambassador championship scoreboard for Ek Duje Ke Liye Mega Seminar 2026.',
};

export default function Page() {
  return <PublicScoreboardPage />;
}
