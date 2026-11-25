import mongoose from 'mongoose';

const LineItemSchema = new mongoose.Schema({
  description: { type: String, required: true, trim: true },
  qty: { type: Number, required: true, min: 0, default: 1 },
  unitLabel: { type: String, default: 'Program', trim: true },
  rate: { type: Number, required: true, min: 0 },
  amount: { type: Number, required: true, min: 0 }
}, { _id: false });

const MvInvoiceSchema = new mongoose.Schema({
  invoiceNumber: { type: String, required: true, unique: true },
  invoiceType: { type: String, enum: ['GST', 'NON_GST'], required: true },
  financialYear: { type: String, required: true },
  invoiceDate: { type: String, required: true }, // YYYY-MM-DD
  status: { type: String, enum: ['ISSUED', 'PAID', 'CANCELLED'], default: 'ISSUED' },
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'MvBooking', default: null },
  bookingCode: { type: String, default: '' },

  issuer: {
    issuerId: { type: String, default: '' },
    displayName: { type: String, required: true },
    legalName: { type: String, required: true },
    panNumber: { type: String, default: '' },
    gstin: { type: String, default: '' },
    stateName: { type: String, default: 'Gujarat' },
    stateCode: { type: String, default: '24' },
    address: { type: String, default: '' },
    email: { type: String, default: '' },
    phone: { type: String, default: '' },
    bankAccount: {
      label: { type: String, default: '' },
      accountHolderName: { type: String, default: '' },
      bankName: { type: String, default: '' },
      branchName: { type: String, default: '' },
      accountNumber: { type: String, default: '' },
      ifscCode: { type: String, default: '' },
      upiId: { type: String, default: '' }
    }
  },

  buyer: {
    name: { type: String, required: true, trim: true },
    contactPerson: { type: String, default: '', trim: true },
    phone: { type: String, default: '', trim: true },
    email: { type: String, default: '', trim: true },
    gstin: { type: String, default: '', uppercase: true, trim: true },
    panNumber: { type: String, default: '', uppercase: true, trim: true },
    address: { type: String, default: '', trim: true },
    stateName: { type: String, default: 'Gujarat', trim: true },
    stateCode: { type: String, default: '24', trim: true }
  },

  gstConfig: {
    mode: { type: String, enum: ['EXCLUSIVE', 'INCLUSIVE', 'NONE'], default: 'EXCLUSIVE' },
    taxType: { type: String, enum: ['CGST_SGST', 'IGST', 'NONE'], default: 'CGST_SGST' },
    sacCode: { type: String, default: '999691' },
    ratePercent: { type: Number, default: 18 }
  },

  lineItems: { type: [LineItemSchema], required: true },
  subtotal: { type: Number, required: true, min: 0 },
  discountAmount: { type: Number, default: 0, min: 0 },
  taxableAmount: { type: Number, required: true, min: 0 },
  cgstAmount: { type: Number, default: 0, min: 0 },
  sgstAmount: { type: Number, default: 0, min: 0 },
  igstAmount: { type: Number, default: 0, min: 0 },
  totalTax: { type: Number, default: 0, min: 0 },
  grandTotal: { type: Number, required: true, min: 0 },
  advanceAdjusted: { type: Number, default: 0, min: 0 },
  balanceDue: { type: Number, default: 0, min: 0 },

  paymentModeTicks: {
    cash: { type: Boolean, default: false },
    cheque: { type: Boolean, default: false },
    netBanking: { type: Boolean, default: false },
    angadiya: { type: Boolean, default: false }
  },

  notes: { type: String, default: '', trim: true },
  createdBy: { type: String, default: '' }
}, {
  collection: 'mv_invoices',
  timestamps: true,
  autoIndex: false
});

MvInvoiceSchema.index({ invoiceNumber: 1 }, { unique: true });
MvInvoiceSchema.index({ bookingId: 1, createdAt: -1 });
MvInvoiceSchema.index({ invoiceType: 1, invoiceDate: -1 });

export const MvInvoice = mongoose.models.MvInvoice || mongoose.model('MvInvoice', MvInvoiceSchema);
