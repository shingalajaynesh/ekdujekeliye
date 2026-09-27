import { apiClient } from './apiClient';

export interface CouplePortalSettings { homeTitle: string; homeIntro: string; sectionOrder: string[]; hiddenSections: string[] }

export interface AttendeeTicket {
  inquiryId: string;
  passId: string | null;
  qrToken: string | null;
  status: string;
  attendanceStatus: 'ATTENDED' | 'AWAITING_ENTRY' | 'NOT_RECORDED';
  eventStatus?: string;
  isPast?: boolean;
  programDateISO?: string;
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
  zonePrice: number | null;
  paymentStatus: string;
  isApprovedOrPaid: boolean;
  registeredAt: string;
  passUrl: string;
  inquiryUrl: string;
  anniversaryDate?: string;
  city?: string;
  gate?: string;
  mapsUrl?: string;
  galleryUrl?: string;
  feedbackUrl?: string;
  eventPhotoLink?: string | null;
  hasEventPhotoLink?: boolean;
  photoUploadStatus?: string;
  photoUploadUrl?: string;
  orderId?: string | null;
  paymentId?: string | null;
  paymentMethod?: string;
  utr?: string | null;
  paidAt?: string | null;
  amountPaid?: number | null;
}

export interface AttendeeTransaction {
  id: string;
  currency: string;
  source: string;
  provider: string;
  inquiryId: string;
  programId: string;
  programName: string;
  city: string;
  zoneName: string;
  amount: number | null;
  status: string;
  isPaid: boolean;
  orderId?: string | null;
  paymentId?: string | null;
  paymentMethod?: string;
  utr?: string | null;
  dateFormatted: string;
  timestamp: string | null;
  receiptUrl: string;
  passUrl: string;
}

export interface AttendeeDashboardData {
  success: boolean;
  portal: CouplePortalSettings;
  page: number;
  hasMore: boolean;
  transactionsTruncated: boolean;
  support: { brandName: string; phone: string; whatsapp: string; email: string };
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
    totalSpend?: number;
    totalTransactions?: number;
  };
  activePasses: AttendeeTicket[];
  pastEvents: AttendeeTicket[];
  transactions?: AttendeeTransaction[];
}

export const attendeeApi = {
  /**
   * Fetch attendee dashboard data (active passes & past events)
   */
  async getDashboard(page = 1): Promise<AttendeeDashboardData> {
    return apiClient<AttendeeDashboardData>(`/api/attendee/dashboard?page=${page}`, {
      method: 'GET',
      skipCache: true
    });
  }
};
