export interface TrackingLink {
  _id: string;
  name: string;
  code: string;
  phone?: string;
  programId: string;
  programName?: string;
  targetZoneId: string;
  targetZoneName?: string;
  targetPrice: number;
  allowedTiers?: string[];
  paymentMode: 'ONLINE_ONLY';
  status: 'ACTIVE' | 'INACTIVE';
  clickCount: number;
  registeredCount: number;
  inquiriesCount: number;
  totalRevenue: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrackingLinkStats {
  totalLinks: number;
  totalRegistrations: number;
  totalRevenue: number;
}

export interface TrackingRegistrationItem {
  inquiryId: string;
  coupleName: string;
  phone: string;
  zoneName: string;
  amount: number;
  status: string;
  paymentStatus: string;
  paymentProvider: string;
  registeredAt: string;
  couplePhoto?: string;
}

export interface PublicTrackingMaskedCouple {
  sr?: number;
  inquiryId?: string;
  coupleName: string;
  couplePhoto?: string;
  phoneNumber?: string;
  maskedPhone?: string;
  registeredAt: string;
  zoneName: string;
  paymentMode?: string;
  status?: string;
}

export interface PublicTrackingPartner {
  name: string;
  code: string;
  programId: string;
  programName: string;
  targetZoneId: string;
  targetZoneName: string;
  targetPrice: number;
  allowedTiers?: string[];
  paymentMode: 'ONLINE_ONLY' | 'CASH_QUOTA' | 'FREE_SEAT' | string;
  isCashQuota?: boolean;
  isFreeSeat?: boolean;
  freePassUrl?: string | null;
  registrationUrl?: string;
  confirmedCount: number;
  quota?: number | null;
  remainingSeats?: number | null;
  totalRevenue: number;
  clickCount: number;
  couples: PublicTrackingMaskedCouple[];
}

export interface ResolvedTrackingInfo {
  id: string;
  name: string;
  code: string;
  targetZoneId: string;
  targetZoneName: string;
  targetPrice: number;
  allowedTiers?: string[];
  paymentMode: 'ONLINE_ONLY';
  programId: string;
}
