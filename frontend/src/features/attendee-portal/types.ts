import { AttendeeTicket, AttendeeTransaction, AttendeeDashboardData } from '@/services/attendeeApi';

export type { AttendeeTicket, AttendeeTransaction, AttendeeDashboardData };

export type AttendeeUser = AttendeeDashboardData['user'];
export type AttendeeSummary = AttendeeDashboardData['summary'];

export type DashboardSection =
  | 'home'
  | 'more'
  | 'passes'
  | 'activities'
  | 'payments'
  | 'memories'
  | 'history'
  | 'profile'
  | 'support';

export interface DashboardNavTab {
  id: DashboardSection;
  label: string;
  badge?: number | null;
  description: string;
}
