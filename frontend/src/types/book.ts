export interface BookCatalog {
  title: string;
  titleEnglish: string;
  subtitle: string;
  author: string;
  authorEnglish: string;
  authorRole: string;
  isbn: string;
  publisher: string;
  language: string;
  unitPrice: number;
  shippingFee: number;
  totalPrice: number;
  currency: string;
  coverImages: {
    front: string;
    back: string;
    author: string;
    fullSpread?: string;
  };
  keyThemes: string[];
}

export interface BookShippingAddress {
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
}

export interface BookOrderPricing {
  quantity: number;
  unitPrice: number;
  bookSubtotal: number;
  shippingFee: number;
  totalAmount: number;
  currency: string;
}

export interface BookOrderPayment {
  provider: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  status: 'created' | 'captured' | 'failed' | 'refunded';
  capturedAt?: string;
  rawResponse?: Record<string, any>;
}

export interface BookOrderFulfillment {
  status: 'pending_packing' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
  courierName?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  shippedAt?: string;
  deliveredAt?: string;
  internalNotes?: string;
  isPrinted?: boolean;
  printedAt?: string;
}

export interface BookOrder {
  _id: string;
  orderId: string;
  customerName: string;
  phone: string;
  alternatePhone?: string;
  email?: string;
  shippingAddress: BookShippingAddress;
  pricing: BookOrderPricing;
  payment: BookOrderPayment;
  fulfillment: BookOrderFulfillment;
  feedback?: {
    rating: number;
    favoriteTopic?: string;
    reviewText: string;
    recommendAsGift?: string;
    submittedAt?: string;
  };
  whatsappNotifications?: {
    paymentPendingSent?: boolean;
    orderConfirmedSent?: boolean;
    dispatchedSent?: boolean;
    deliveredSent?: boolean;
  };
  whatsapp?: {
    paymentReminderSent?: boolean;
    paymentReminderSentAt?: string;
    orderConfirmationSent?: boolean;
    orderConfirmationSentAt?: string;
    shippingUpdateSent?: boolean;
    shippingUpdateSentAt?: string;
    deliveryFeedbackSent?: boolean;
    deliveryFeedbackSentAt?: string;
  };
  supersededByOrderId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BookFeedback {
  _id?: string;
  orderId?: string;
  customerName: string;
  city?: string;
  rating: number;
  favoriteTopic?: string;
  reviewText: string;
  recommendAsGift?: string;
  createdAt?: string;
}

export interface BookFeedbackSubmission {
  orderId?: string;
  customerName?: string;
  phone?: string;
  rating: number;
  favoriteTopic?: string;
  reviewText: string;
  recommendAsGift?: string;
}

export interface BookOrderTrackingView {
  orderId: string;
  firstName: string;
  customerName?: string;
  phone?: string;
  destinationAddress?: string;
  destinationCity: string;
  destinationState: string;
  pincode: string;
  quantity: number;
  totalAmount: number;
  paymentStatus: string;
  paidAt?: string;
  createdAt: string;
  hasFeedback?: boolean;
  fulfillment: {
    status: 'pending_packing' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
    courierName?: string;
    trackingNumber?: string;
    trackingUrl?: string;
    shippedAt?: string;
    deliveredAt?: string;
  };
}

