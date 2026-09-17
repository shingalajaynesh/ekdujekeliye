export interface PaymentStatusResponse {
  inquiryId: string;
  registrationStatus: string;
  paymentStatus: string;
  paymentProvider: string;
  amount: number;
  price?: number;
  paidAt: string | null;
  passAvailable: boolean;
  coupleName?: string;
  husbandName?: string;
  wifeName?: string;
  surname?: string;
  phoneNumber?: string;
  programName: string;
  programDate: string;
  programTime?: string;
  venue?: string;
  venueAddress?: string;
  programId?: string;
  programSlug?: string;
  isMegaEvent?: boolean;
  eventPaymentProvider?: 'razorpay' | 'phonepe';
  zoneName?: string;
  gate?: string;
  promoCode?: {
    code: string;
    discountType: string;
    discountValue: number;
    discountAmount: number;
  } | null;
  isPaymentEnabled?: boolean;
  earlyRegistrationMode?: boolean;
  isHousefull?: boolean;
  isClosed?: boolean;
  isCompleted?: boolean;
  nextUpcomingEvent?: {
    id?: string;
    slug?: string;
    name?: string;
    date?: string;
    time?: string;
    city?: string;
    venue?: string;
    price?: number;
  } | null;
}
