export interface Program {
  id: string;
  sequenceNumber?: number;
  name: string;
  slug?: string;
  city?: string;
  venue?: string;
  mapUrl?: string;
  description?: string;
  heroImage?: string;
  price?: number;
  status?: string;
  featured?: boolean;
  registrationMode?: string;
  externalRegistrationUrl?: string;
  sortOrder?: number;
  date: string;
  time: string;
  capacity: number;
  bookingsCount: number;
  activeBookings?: number;
  availableSeats?: number;
  isDateFinal?: boolean;
  isInquiryClosed?: boolean;
  isRegistrationOpen?: boolean;
  isPaymentEnabled?: boolean;
  earlyRegistrationMode?: boolean;
  paymentOpenedAt?: string | null;
  paymentOpeningNote?: string;
  isHousefull?: boolean;
  isClosed?: boolean;
  hasZones?: boolean;
  isRecordAttempt?: boolean;
  recordTitle?: string;
  isGuinnessAttempt?: boolean;
  recordAttemptLogoUrl?: string;
  isMegaEvent?: boolean;
  targetDatabase?: string;
  zones?: Array<{
    id: string;
    name: string;
    price: number;
    capacity: number;
    bookedCouples?: number;
    description?: string;
    subtitle?: string;
    badge?: string;
    gate?: string;
    amenities?: string[];
  }>;
}

export interface PublicConfig {
  brandName?: string;
  supportPhone?: string;
  supportWhatsapp?: string;
  supportEmail?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  youtubeUrl?: string;
  linktreeUrl?: string;
  manishYoutubeUrl?: string;
  manishInstagramUrl?: string;
  manishFacebookUrl?: string;
  manishLinkedinUrl?: string;
  manishTwitterUrl?: string;
  defaultPrice?: number;
}

export interface FaqItem {
  question: string;
  answer: string;
}
