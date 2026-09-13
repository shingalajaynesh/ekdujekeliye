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
  issuedAt?: string;
}
