export type MvRole = 'OWNER' | 'BOOKING_OPS' | 'ACCOUNTS' | 'MEDIA_DESIGN';

export interface MvUser {
  id: string;
  username: string;
  fullName: string;
  phone: string;
  email: string;
  role: MvRole;
  isActive?: boolean;
  lastLoginAt?: string | null;
}

export type BookingStatus =
  | 'INQUIRY'
  | 'TENTATIVE'
  | 'CONFIRMED'
  | 'COMPLETED'
  | 'POSTPONED'
  | 'LOST_CANCELLED';

export type PaymentMode = 'BANK' | 'CASH' | 'ANGADIYA';
export type InstallmentType = 'ADVANCE' | 'MID_PAYMENT' | 'FINAL_BALANCE' | 'TRAVEL';

export interface PaymentInstallment {
  _id: string;
  installmentType: InstallmentType;
  amount: number;
  receivedDate: string;
  mode: PaymentMode;
  bankAccountId?: string;
  bankLabel?: string;
  bankSubMode?: string;
  referenceNo?: string;
  cashReceiver?: string;
  cashLocation?: string;
  angadiyaFirm?: string;
  angadiyaReceivedBy?: string;
  angadiyaReceivedDate?: string;
  angadiyaTokenNo?: string;
  angadiyaFromCity?: string;
  notes?: string;
  recordedBy?: string;
  recordedAt?: string;
}

export interface BookingOps {
  postStatus: 'NOT_READY' | 'IN_PROGRESS' | 'READY' | 'SENT';
  postNotes?: string;
  postReadyAt?: string | null;
  postSentAt?: string | null;
  invitationVideoStatus: 'NOT_REQUIRED' | 'PENDING_SHOOT' | 'SHOOTING' | 'READY' | 'SENT';
  invitationVideoUrl?: string;
  invitationSentAt?: string | null;
  soundRiderSent: boolean;
  soundRiderSentAt?: string | null;
  ledRiderSent: boolean;
  ledRiderSentAt?: string | null;
  shooterName?: string;
  backupShooterName?: string;
  shootStatus: 'PENDING' | 'SCHEDULED' | 'DONE';
  editStatus: 'PENDING' | 'IN_PROGRESS' | 'DONE';
  instaPostStatus: 'PENDING' | 'POSTED';
  mediaDeliveryLink?: string;
  edklAgreementCode?: string;
}

export interface MvBooking {
  _id: string;
  bookingCode: string;
  status: BookingStatus;
  lostReason?: string;
  inquirySource?: string;
  inquiryDate?: string;
  eventDate: string;
  isDateFinal: boolean;
  startTime?: string;
  endTime?: string;
  timeDisplay: string;
  isTimeFinal: boolean;
  timeSlotBucket: 'MORNING' | 'AFTERNOON' | 'EVENING' | 'FULL_DAY' | 'TBA';
  timeHistory?: Array<{
    previousDate: string;
    previousTime: string;
    newDate: string;
    newTime: string;
    reason: string;
    changedBy: string;
    changedAt: string;
  }>;
  programType: string;
  programTitle?: string;
  city?: string;
  state?: string;
  stateCode?: string;
  venue?: string;
  venueAddress?: string;
  mapUrl?: string;
  expectedAudience?: number;
  organizerName?: string;
  organizerLogoUrl?: string;
  contactPerson?: string;
  contactPhone?: string;
  alternatePhone?: string;
  contactEmail?: string;
  organizerGstNumber?: string;
  organizerPanNumber?: string;
  billingAddress?: string;
  followUps?: Array<{
    _id: string;
    date: string;
    note: string;
    nextFollowUpDate?: string;
    createdBy?: string;
  }>;
  nextFollowUpDate?: string;
  agreedRate?: number;
  transportationMode?: 'INCLUDED' | 'EXTRA_ACTUAL' | 'EXTRA_FIXED';
  transportationAmount?: number;
  hotelScope?: 'ORGANIZER_SCOPE' | 'INCLUDED' | 'NA';
  discountAmount?: number;
  isComplimentary?: boolean;
  totalPayable?: number;
  totalReceived?: number;
  pendingBalance?: number;
  paymentStatus?: 'UNPAID' | 'ADVANCE_PAID' | 'PARTIAL' | 'PAID' | 'FREE';
  preferredBankAccountId?: string;
  payments?: PaymentInstallment[];
  ops: BookingOps;
  messageLogs?: Array<{
    _id: string;
    stage: string;
    language: 'gu' | 'en' | 'hi';
    targetPhone: string;
    sentAt: string;
    sentBy: string;
  }>;
  notes?: string;
  conflictSummary?: {
    hasHardOverlap: boolean;
    hasCityWarning: boolean;
    conflicts: Array<{
      bookingId: string;
      bookingCode: string;
      programTitle: string;
      city: string;
      timeDisplay: string;
      status: string;
      type: 'TIME_OVERLAP' | 'CITY_TRAVEL_WARNING' | 'SAME_DAY_SLOT';
    }>;
  };
}

export interface BankAccount {
  id: string;
  label: string;
  accountHolderName: string;
  bankName: string;
  branchName: string;
  accountNumber: string;
  ifscCode: string;
  upiId: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface BillingIssuer {
  id: string;
  displayName: string;
  legalName: string;
  panNumber: string;
  gstin: string;
  stateName: string;
  stateCode: string;
  address: string;
  email: string;
  phone: string;
  sacCode: string;
  defaultBankAccountId: string;
  isGstEligible: boolean;
  isDefaultGst: boolean;
  isDefaultNonGst: boolean;
  isActive: boolean;
}

export interface MvSettings {
  portalTitle?: string;
  speakerName?: string;
  brandName?: string;
  officeInquiryPhone?: string;
  officeInquiryLabel?: string;
  technicalCoordinatorName?: string;
  technicalCoordinatorPhone?: string;
  photoDriveFolderUrl?: string;
  brandEmail?: string;
  brandWebsite?: string;
  programTypes?: Array<{ code: string; name: string; defaultDurationMinutes: number; defaultColor: string; isActive: boolean }>;
  bankAccounts?: BankAccount[];
  billingIssuers?: BillingIssuer[];
  angadiyaPartners?: Array<{ id: string; firmName: string; defaultBranch: string; notes: string; isActive: boolean }>;
  shooters?: Array<{ id: string; name: string; phone: string; specialty: string; isActive: boolean }>;
  cashReceivers?: string[];
  invoiceConfig?: {
    gstPrefix: string;
    nonGstPrefix: string;
    defaultGstMode: 'EXCLUSIVE' | 'INCLUSIVE';
    defaultSacCode: string;
    gstRatePercent: number;
    terms: string[];
  };
  greetingConfig?: {
    defaultLanguage: 'gu' | 'en' | 'hi' | 'bilingual';
    signatoryName: string;
    signatoryTitle: string;
    footerText: string;
  };
}

export interface MvInvoice {
  _id: string;
  invoiceNumber: string;
  invoiceType: 'GST' | 'NON_GST';
  financialYear: string;
  invoiceDate: string;
  status: 'ISSUED' | 'PAID' | 'CANCELLED';
  bookingId?: string | null;
  bookingCode?: string;
  issuer: {
    issuerId: string;
    displayName: string;
    legalName: string;
    panNumber: string;
    gstin: string;
    stateName: string;
    stateCode: string;
    bankAccount: Partial<BankAccount>;
  };
  buyer: {
    name: string;
    contactPerson: string;
    phone: string;
    email: string;
    gstin: string;
    panNumber: string;
    address: string;
    stateName: string;
    stateCode: string;
  };
  gstConfig: {
    mode: 'EXCLUSIVE' | 'INCLUSIVE' | 'NONE';
    taxType: 'CGST_SGST' | 'IGST' | 'NONE';
    sacCode: string;
    ratePercent: number;
  };
  lineItems: Array<{ description: string; qty: number; unitLabel: string; rate: number; amount: number }>;
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  grandTotal: number;
  advanceAdjusted: number;
  balanceDue: number;
  paymentModeTicks: { cash: boolean; cheque: boolean; netBanking: boolean; angadiya: boolean };
  notes?: string;
  createdAt?: string;
}

export interface FinanceSummary {
  totalBookings: number;
  confirmedCount: number;
  totalPayable: number;
  totalReceived: number;
  totalPending: number;
  byMode: {
    BANK: { count: number; amount: number };
    CASH: { count: number; amount: number };
    ANGADIYA: { count: number; amount: number };
  };
  byBankAccount: Array<{ label: string; count: number; amount: number }>;
  byCashReceiver: Array<{ receiver: string; count: number; amount: number }>;
  byAngadiyaReceiver: Array<{ receiver: string; firm: string; count: number; amount: number }>;
  recentTransactions: Array<{
    id: string;
    bookingId: string;
    bookingCode: string;
    eventDate: string;
    city: string;
    organizerName: string;
    installmentType: string;
    mode: PaymentMode;
    amount: number;
    receivedDate: string;
    detail: string;
  }>;
}
