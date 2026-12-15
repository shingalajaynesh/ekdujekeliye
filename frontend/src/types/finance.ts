export interface PaymentMethodItem {
  count: number;
  amount: number;
  label: string;
  share: number;
}

export interface TicketTierItem {
  name: string;
  unitPrice: number;
  approvedCount: number;
  approvedAmount: number;
  pendingCount: number;
  pendingAmount: number;
  totalCount: number;
  totalAmount: number;
}

export interface UnmatchedCreditItem {
  bank: string;
  date: string;
  amount: number;
  utr: string;
  payer: string;
  particulars: string;
}

export interface VerifiedTransactionItem {
  eventId?: string;
  inquiryId: string;
  customerToken?: string;
  coupleName: string;
  phone: string;
  email?: string;
  tier: string;
  gate?: string;
  amount: number;
  method: string;
  methodKey: string;
  utr: string;
  paymentId?: string;
  paidAt: string;
  collectorName?: string;
}

export interface PendingTransactionItem {
  inquiryId: string;
  customerToken?: string;
  coupleName: string;
  phone: string;
  email?: string;
  tier: string;
  gate?: string;
  amount: number;
  status: string;
  createdAt: string;
}

export interface FinanceOverviewData {
  grossRevenue: number;
  totalRefunds: number;
  netRevenue: number;
  totalTransactions: number;
  averageTicketValue: number;
  pendingTransactionsCount: number;
  pendingAmount: number;
  totalRegistrations?: number;
  rejectedCount?: number;
  rejectedAmount?: number;
  overallPotentialAmount?: number;
  eventBreakdown?: Array<{
    eventId: string;
    name: string;
    date: string;
    city: string;
    price: number;
    paidRegistrations: number;
    grossRevenue: number;
    refunds: number;
    netRevenue: number;
  }>;
  methods?: {
    razorpay?: PaymentMethodItem;
    phonepe?: PaymentMethodItem;
    bank_of_baroda?: PaymentMethodItem;
    equitas?: PaymentMethodItem;
    cash?: PaymentMethodItem;
    manual_other?: PaymentMethodItem;
  };
  tiers?: TicketTierItem[];
  unmatchedStatementCredits?: UnmatchedCreditItem[];
  verifiedTransactions?: VerifiedTransactionItem[];
  pendingTransactions?: PendingTransactionItem[];
  rejectedTransactions?: Array<{
    inquiryId: string;
    coupleName: string;
    phone: string;
    tier: string;
    amount: number;
    status: string;
    createdAt?: string;
  }>;
  recentVerifiedTransactions?: VerifiedTransactionItem[];
  reconciliationRules?: string[];
  lastReconciledAt?: string;
}


