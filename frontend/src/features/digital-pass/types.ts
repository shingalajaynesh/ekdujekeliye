export interface PassData {
  passId: string;
  qrToken: string;
  inquiryId: string;
  /** Seat number given after payment (e.g. EK11-WH-001); inquiryId stays the link identity. */
  seatNumber?: string | null;
  seatSeq?: number | null;
  eventCode?: string | null;
  zoneCode?: string | null;
  /** Pass colour preset chosen in the tier editor (forever-love, pure-love …). */
  zoneTheme?: string | null;
  coupleName: string;
  couplePhoto?: string;
  photoThumbnailUrl?: string;
  status: string;
  programName: string;
  programDate: string;
  programTime: string;
  venue: string;
  venueAddress?: string;
  zoneId?: string | null;
  zoneName?: string | null;
  zonePrice?: number | null;
  zoneBadge?: string | null;
  gate?: string | null;
  amenities?: string[];
  isMegaEvent?: boolean;
  isRecordAttempt?: boolean;
  recordTitle?: string;
  isGuinnessAttempt?: boolean;
  issuedAt?: string;
  isScanned?: boolean;
  attendance?: string;
  scannedAt?: string | null;
  firstScannedAt?: string | null;
  lastScannedAt?: string | null;
  scannedGate?: string | null;
  scannedStation?: string | number | null;
  scanCount?: number;
}

export interface UpgradeOption {
  id: string;
  name: string;
  price: number;
  deltaAmount: number;
  tierCode?: string;
  gate?: string;
  badge?: string;
  description?: string;
  subtitle?: string;
  amenities?: string[];
  remainingCapacity: number;
  isSoldOut: boolean;
  entries: number;
  entriesLabel: string;
}

export interface UpgradeOptionsResponse {
  available: boolean;
  inquiryId: string;
  previousInquiryId?: string | null;
  currentTierCode?: string | null;
  expectedTierCode?: string | null;
  hasTierCodeMismatch?: boolean;
  isPaid: boolean;
  currentTier: {
    id: string | null;
    name: string;
    tierCode?: string;
    paidAmount: number;
    basePrice: number;
    gate?: string;
  };
  entries: number;
  entriesLabel: string;
  upgrades: UpgradeOption[];
}


