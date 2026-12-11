import { FreeSeatZoneOption } from '@/types/freeSeats';

export interface VipLinkInfo {
  found: boolean;
  isOpen: boolean;
  status: 'ACTIVE' | 'HOUSEFULL' | 'CLOSED';
  code?: string;
  name?: string;
  category?: string;
  sponsorName?: string;
  inviterName?: string;
  inviterPhone?: string;
  allowAnyTier?: boolean;
  allowedTiers?: string[];
  availableZones?: FreeSeatZoneOption[];
  targetZoneId?: string | null;
  targetZoneName?: string;
  zonePrice?: number | null;
  zoneGate?: string;
  zoneBadge?: string;
  zoneSubtitle?: string;
  zoneAmenities?: string[];
  programId?: string;
  programName?: string;
  programDate?: string;
  programTime?: string;
  venue?: string;
  city?: string;
  maxSeats?: number;
  usedSeats?: number;
  approvedSeats?: number;
  remainingSeats?: number | null;
  message?: string;
  error?: string;
}

export interface SubmittedVipData {
  inquiryId: string;
  husbandName: string;
  wifeName: string;
  status: string;
  programName?: string;
  programDate?: string;
  programTime?: string;
  venue?: string;
  zoneName?: string;
  gate?: string;
}
