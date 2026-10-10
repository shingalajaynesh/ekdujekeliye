export interface Team100PromoCode {
  tierId: string;
  tierName: string;
  tierPrice: number;
  code: string;
  isActive?: boolean;
}

export interface Team100Member {
  _id: string;
  name: string;
  phone: string;
  maskedPhone?: string;
  referralCode: string;
  programId: string;
  programName?: string;
  programDate?: string;
  targetCount: number;
  allocatedSeats?: number;
  remainingSeats?: number;
  isHousefull?: boolean;
  isOpen?: boolean;
  promoCodes: Team100PromoCode[];
  registeredCount: number;
  inquiriesCount: number;
  totalRevenue?: number;
  progressPercent?: number;
  rank?: number;
  status: 'ACTIVE' | 'INACTIVE';
  notes?: string;
  createdAt?: string;
  tierBreakdown?: Record<string, number>;
}

export interface Team100Stats {
  totalMembers: number;
  activeMembers: number;
  totalCouples: number;
  totalRevenue?: number;
  topPerformer?: Team100Member | null;
}

export interface Team100CoupleRegistration {
  _id: string;
  inquiryId: string;
  husbandName: string;
  wifeName: string;
  surname: string;
  phoneNumber: string;
  husbandPhone?: string;
  wifePhone?: string;
  zoneName: string;
  zonePrice: number;
  amount: number;
  status: 'pending' | 'approved' | 'rejected';
  paymentStatus: string;
  paymentProvider: string;
  team100ReferralCode: string;
  promoCode?: string;
  createdAt?: string;
}

export interface Team100MemberRegistrationsResponse {
  success: boolean;
  member: {
    _id: string;
    name: string;
    phone: string;
    referralCode: string;
    allocatedSeats: number;
  };
  summary: {
    totalCouples: number;
    confirmedCouples: number;
    pendingCouples: number;
    totalRevenue: number;
  };
  registrations: Team100CoupleRegistration[];
}

export interface PublicScoreboardResponse {
  success: boolean;
  eventName: string;
  eventDate: string;
  programId: string;
  totalMembers: number;
  totalCouples: number;
  totalGoal: number;
  leaderboard: Team100Member[];
  podium: Team100Member[];
}

export type Team100LeaderboardItem = Team100Member;
