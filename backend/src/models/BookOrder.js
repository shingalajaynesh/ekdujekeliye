import mongoose from 'mongoose';

const BookOrderSchema = new mongoose.Schema({
  orderId: { type: String, required: true, unique: true, index: true },
  customerName: { type: String, required: true, trim: true },
  phone: { type: String, required: true, index: true },
  alternatePhone: { type: String, default: '', trim: true },
  email: { type: String, default: '', trim: true, lowercase: true },

  shippingAddress: {
    addressLine1: { type: String, required: true, trim: true },
    addressLine2: { type: String, default: '', trim: true },
    landmark: { type: String, default: '', trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, default: 'Gujarat', trim: true },
    pincode: { type: String, required: true, trim: true, index: true }
  },

  pricing: {
    quantity: { type: Number, default: 1, min: 1 },
    unitPrice: { type: Number, default: 199 },
    bookSubtotal: { type: Number, default: 199 },
    shippingFee: { type: Number, default: 50 },
    totalAmount: { type: Number, default: 249 },
    currency: { type: String, default: 'INR' }
  },

  payment: {
    provider: { type: String, default: 'razorpay' },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: { type: String, index: true },
    razorpaySignature: { type: String },
    status: {
      type: String,
      enum: ['created', 'captured', 'failed', 'refunded'],
      default: 'created',
      index: true
    },
    capturedAt: { type: Date },
    rawResponse: { type: Object, default: {} }
  },

  fulfillment: {
    status: {
      type: String,
      enum: ['pending_packing', 'packed', 'shipped', 'delivered', 'cancelled'],
      default: 'pending_packing',
      index: true
    },
    courierName: { type: String, default: '', trim: true },
    trackingNumber: { type: String, default: '', trim: true }, // AWB / Consignment number
    trackingUrl: { type: String, default: '', trim: true },
    shippedAt: { type: Date },
    deliveredAt: { type: Date },
    internalNotes: { type: String, default: '' },
    isPrinted: { type: Boolean, default: false, index: true },
    printedAt: { type: Date }
  },

  feedback: {
    rating: { type: Number, min: 1, max: 5 },
    favoriteTopic: { type: String, default: '', trim: true },
    reviewText: { type: String, default: '', trim: true },
    recommendAsGift: { type: String, default: 'yes' },
    submittedAt: { type: Date }
  },

  whatsapp: {
    paymentReminderSent: { type: Boolean, default: false },
    paymentReminderSentAt: { type: Date },
    orderConfirmationSent: { type: Boolean, default: false },
    orderConfirmationSentAt: { type: Date },
    shippingUpdateSent: { type: Boolean, default: false },
    shippingUpdateSentAt: { type: Date },
    deliveryFeedbackSent: { type: Boolean, default: false },
    deliveryFeedbackSentAt: { type: Date }
  }
}, {
  collection: 'book_orders',
  timestamps: true,
  autoIndex: false
});

BookOrderSchema.index({ createdAt: -1 });
BookOrderSchema.index({ 'fulfillment.status': 1, 'payment.status': 1 });
BookOrderSchema.index({ 'payment.status': 1, 'fulfillment.isPrinted': 1 });

export { BookOrderSchema };
export const BookOrder = mongoose.models.BookOrder || mongoose.model('BookOrder', BookOrderSchema);
