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
