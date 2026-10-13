import { apiClient } from '../apiClient';

export interface OrganizerAgreement {
  _id: string;
  agreementCode: string;
  eventId?: string | null;
  programName: string;
  organizerName: string;
  organizerRepresentative?: string;
  organizerPhone?: string;
  organizerEmail?: string;
  eventDate: string;
  eventTime: string;
  eventVenue: string;
  eventCity: string;
  manishVaghasiyaFee: number;
  transportationCharges: number;
  transportationNotes: string;
  kitChargesPerCouple: number;
  confirmedCouples: number;
  totalKitCharges: number;
  advancePayment: number;
  remainingPayment: number;
  hotelRoomsCount: number;
  hotelBookingDuration: string;
  teamMembersCount: number;
  soundRiderEnabled: boolean;
  ledRiderEnabled: boolean;
  mandatoryAcClause: boolean;
  specialTerms?: string;
  status: 'DRAFT' | 'SENT' | 'VIEWED' | 'AGREED' | 'CANCELLED';
  viewCount: number;
  lastViewedAt?: string | null;
  agreedAt?: string | null;
  agreedLanguage?: 'gu' | 'hi' | 'en';
  agreedSignatoryName?: string;
  agreedSignatoryDesignation?: string;
  agreedSignatoryPhone?: string;
  agreedSignatorySignature?: string;
  agreedIpAddress?: string;
  agreedUserAgent?: string;
  technicalCoordinatorName?: string;
  technicalCoordinatorPhone?: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AgreementStats {
  total: number;
  agreed: number;
  pending: number;
  draft: number;
  totalAgreedFee: number;
}

export interface GetAgreementsResponse {
  success: boolean;
  agreements: OrganizerAgreement[];
  stats: AgreementStats;
}

export interface AgreeToPolicyPayload {
  signatoryName: string;
  signatoryDesignation: string;
  signatoryPhone?: string;
  signature: string;
  language: 'gu' | 'hi' | 'en';
}

export interface CreateAgreementPayload {
  agreementCode?: string;
  eventId?: string | null;
  programName: string;
  organizerName: string;
  organizerRepresentative?: string;
  organizerPhone?: string;
  organizerEmail?: string;
  eventDate: string;
  eventTime?: string;
  eventVenue: string;
  eventCity: string;
  manishVaghasiyaFee: number;
  transportationCharges?: number;
  transportationNotes?: string;
  kitChargesPerCouple?: number;
  confirmedCouples?: number;
  totalKitCharges?: number;
  advancePayment?: number;
  remainingPayment?: number;
  hotelRoomsCount?: number;
  hotelBookingDuration?: string;
  teamMembersCount?: number;
  soundRiderEnabled?: boolean;
  ledRiderEnabled?: boolean;
  mandatoryAcClause?: boolean;
  specialTerms?: string;
  status?: 'DRAFT' | 'SENT';
}

export const organizerAgreementApi = {
  // Public Methods
  async getPublicAgreement(code: string): Promise<{ success: boolean; agreement: OrganizerAgreement }> {
    return apiClient<{ success: boolean; agreement: OrganizerAgreement }>(
      `/api/organizer-agreements/${encodeURIComponent(code)}`,
      { skipCache: true }
    );
  },

  async agreeToPolicy(code: string, payload: AgreeToPolicyPayload): Promise<{ success: boolean; message: string; agreement: OrganizerAgreement; alreadyAgreed?: boolean }> {
    return apiClient<{ success: boolean; message: string; agreement: OrganizerAgreement; alreadyAgreed?: boolean }>(
      `/api/organizer-agreements/${encodeURIComponent(code)}/agree`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        skipCache: true
      }
    );
  },

  // Admin Methods
  async getAdminAgreements(params?: { search?: string; status?: string; eventId?: string }): Promise<GetAgreementsResponse> {
    const query = new URLSearchParams();
    if (params?.search) query.append('search', params.search);
    if (params?.status && params.status !== 'ALL') query.append('status', params.status);
    if (params?.eventId) query.append('eventId', params.eventId);
    const queryString = query.toString() ? `?${query.toString()}` : '';

    return apiClient<GetAgreementsResponse>(
      `/api/admin/organizer-agreements${queryString}`,
      { skipCache: true }
    );
  },

  async getAdminAgreementById(id: string): Promise<{ success: boolean; agreement: OrganizerAgreement }> {
    return apiClient<{ success: boolean; agreement: OrganizerAgreement }>(
      `/api/admin/organizer-agreements/${id}`,
      { skipCache: true }
    );
  },

  async createAgreement(payload: CreateAgreementPayload): Promise<{ success: boolean; message: string; agreement: OrganizerAgreement }> {
    return apiClient<{ success: boolean; message: string; agreement: OrganizerAgreement }>(
      '/api/admin/organizer-agreements',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        skipCache: true
      }
    );
  },

  async updateAgreement(id: string, payload: Partial<CreateAgreementPayload>): Promise<{ success: boolean; message: string; agreement: OrganizerAgreement }> {
    return apiClient<{ success: boolean; message: string; agreement: OrganizerAgreement }>(
      `/api/admin/organizer-agreements/${id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        skipCache: true
      }
    );
  },

  async deleteAgreement(id: string): Promise<{ success: boolean; message: string }> {
    return apiClient<{ success: boolean; message: string }>(
      `/api/admin/organizer-agreements/${id}`,
      {
        method: 'DELETE',
        skipCache: true
      }
    );
  }
};
