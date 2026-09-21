import { apiClient } from './apiClient';

export interface AttendeeTicket {
  inquiryId: string;
  passId: string | null;
  qrToken: string | null;
  status: string;
  attendanceStatus: 'ATTENDED' | 'AWAITING_ENTRY';
  firstScannedAt: string | null;
  coupleName: string;
  husbandName: string;
  wifeName: string;
  surname: string;
  couplePhoto: string;
  programId: string;
  programName: string;
  programDate: string;
  programDateFormatted: string;
  programTime: string;
  venue: string;
  venueAddress: string;
  zoneName: string;
  zonePrice: number;
  paymentStatus: string;
  isApprovedOrPaid: boolean;
  registeredAt: string;
  passUrl: string;
  inquiryUrl: string;
}

export interface AttendeeDashboardData {
  success: boolean;
  user: {
    name: string;
    phone: string;
    email: string;
    role: string;
  };
  summary: {
    totalRegistrations: number;
    activeTickets: number;
    pastEventsCount: number;
    attendedCount: number;
  };
  activePasses: AttendeeTicket[];
  pastEvents: AttendeeTicket[];
}

export const attendeeApi = {
  /**
   * Fetch attendee dashboard data (active passes & past events)
   */
  async getDashboard(): Promise<AttendeeDashboardData> {
    return apiClient<AttendeeDashboardData>('/api/attendee/dashboard', {
      method: 'GET',
      skipCache: true
    });
  }
};
