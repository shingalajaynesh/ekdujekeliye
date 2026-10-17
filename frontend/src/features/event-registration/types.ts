export interface ProgramDetail {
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
  date: string;
  time: string;
  capacity: number;
  bookingsCount: number;
  activeBookings?: number;
  availableSeats?: number;
  isDateFinal?: boolean;
  cardTemplate?: string;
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

export type PaymentStatus =
  | 'idle'
  | 'created'
  | 'verifying'
  | 'success'
  | 'pending'
  | 'failed'
  | 'early_received';

export interface RegistrationFormState {
  husbandName: string;
  husbandMobile: string;
  husbandEmail: string;
  wifeName: string;
  wifeMobile: string;
  wifeEmail: string;
  surname: string;
  phoneNumber: string;
  anniversaryDate: string;
  primaryContact: 'husband' | 'wife';
  whatsappOptIn: boolean;
  couplePhoto: File | null;
  couplePhotoPreview: string | null;
  zoneId?: string;
}
