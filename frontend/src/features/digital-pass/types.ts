export interface PassData {
  passId: string;
  qrToken: string;
  inquiryId: string;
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
  isGuinnessAttempt?: boolean;
  issuedAt?: string;
}
