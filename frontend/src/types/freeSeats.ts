export type FreeSeatLinkType = 'INFLUENCER' | 'GUEST_2999' | 'GUEST_CUSTOM_TIER' | 'GUEST_ANY_TIER' | 'VVIP_GUEST';
export type FreeSeatCategory = 'INFLUENCER' | 'GUEST' | 'VVIP';
export type FreeSeatStatus = 'ACTIVE' | 'HOUSEFULL' | 'CLOSED';

export interface FreeSeatZoneOption {
  id: string;
  name: string;
  price: number;
  gate?: string;
  capacity?: number;
  bookedCouples?: number;
  remainingSeats?: number | null;
  isSoldOut?: boolean;
}

export interface FreeSeatLinkItem {
  _id: string;
  name: string;
  code: string;
  linkType: FreeSeatLinkType;
  category: FreeSeatCategory;
  programId: string;
  programName?: string;
  programDate?: string;
  targetZoneId: string;
  targetZoneName: string;
  targetPrice: number;
  gate?: string;
  allowAnyTier?: boolean;
  allowedTiers?: string[];
  maxSeats: number;
  usedSeats: number;
  remainingSeats: number | null;
  status: FreeSeatStatus;
  effectiveStatus?: FreeSeatStatus;
  notes?: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FreeSeatZoneBreakdownItem {
  key: string;
  zoneId: string | null;
  label: string;
  price: number | null;
  linkCount: number;
  claimedSeats: number;
}

export interface FreeSeatStats {
  totalLinks: number;
  anyTierLinks?: number;
  customTierLinks?: number;
  vvipGuestLinks?: number;
  influencer2999Links?: number;
  guest2999Links?: number;
  guestCustomLinks?: number;
  totalClaimedSeats: number;
  zoneBreakdown?: FreeSeatZoneBreakdownItem[];
}

export interface FreeSeatRegistrationItem {
  inquiryId: string;
  coupleName: string;
  phone: string;
  zoneName: string;
  gate: string;
  amount: number;
  status: string;
  couplePhoto?: string;
  paymentStatus: string;
  registeredAt: string;
}

export interface FreeSeatResolvedLink {
  found: boolean;
  isOpen: boolean;
  status: FreeSeatStatus;
  code: string;
  name: string;
  linkType: FreeSeatLinkType;
  category: FreeSeatCategory;
  programId: string;
  programName: string;
  programDate: string;
  programTime: string;
  venue: string;
  city: string;
  targetZoneId: string;
  targetZoneName: string;
  targetPrice: number;
  gate: string;
  allowAnyTier?: boolean;
  availableZones?: FreeSeatZoneOption[];
  maxSeats: number;
  usedSeats: number;
  remainingSeats: number | null;
  message?: string;
  error?: string;
}
