import mongoose from 'mongoose';

const TimeHistorySchema = new mongoose.Schema({
  previousDate: { type: String, default: '' },
  previousTime: { type: String, default: '' },
  newDate: { type: String, default: '' },
  newTime: { type: String, default: '' },
  reason: { type: String, default: '' },
  changedBy: { type: String, default: '' },
  changedAt: { type: Date, default: Date.now }
}, { _id: false });

const FollowUpSchema = new mongoose.Schema({
  date: { type: String, required: true },
  note: { type: String, required: true, trim: true },
  nextFollowUpDate: { type: String, default: '' },
  createdBy: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
}, { _id: true });

const PaymentInstallmentSchema = new mongoose.Schema({
  installmentType: {
    type: String,
    enum: ['ADVANCE', 'MID_PAYMENT', 'FINAL_BALANCE', 'TRAVEL'],
    default: 'ADVANCE',
    required: true
  },
  amount: { type: Number, required: true, min: 0 },
  receivedDate: { type: String, required: true },
  mode: {
    type: String,
    enum: ['BANK', 'CASH', 'ANGADIYA'],
    required: true
  },
  // BANK fields
  bankAccountId: { type: String, default: '' },
  bankLabel: { type: String, default: '' },
  bankSubMode: {
    type: String,
    enum: ['UPI', 'NEFT', 'RTGS', 'IMPS', 'CHEQUE', 'OTHER', ''],
    default: ''
  },
  referenceNo: { type: String, default: '', trim: true },
  // CASH fields
  cashReceiver: { type: String, default: '', trim: true },
  cashLocation: { type: String, default: '', trim: true },
  // ANGADIYA fields
  angadiyaFirm: { type: String, default: '', trim: true },
  angadiyaReceivedBy: { type: String, default: '', trim: true },
  angadiyaReceivedDate: { type: String, default: '', trim: true },
  angadiyaTokenNo: { type: String, default: '', trim: true },
  angadiyaFromCity: { type: String, default: '', trim: true },
  notes: { type: String, default: '', trim: true },
  recordedBy: { type: String, default: '' },
  recordedAt: { type: Date, default: Date.now }
}, { _id: true });

const MessageLogSchema = new mongoose.Schema({
  stage: { type: String, required: true },
  language: { type: String, enum: ['gu', 'en', 'hi'], default: 'gu' },
  targetPhone: { type: String, default: '' },
  sentAt: { type: Date, default: Date.now },
  sentBy: { type: String, default: '' }
}, { _id: true });

export const BOOKING_STATUSES = [
  'INQUIRY',
  'TENTATIVE',
  'CONFIRMED',
  'COMPLETED',
  'POSTPONED',
  'LOST_CANCELLED'
];

const MvBookingSchema = new mongoose.Schema({
  bookingCode: { type: String, required: true, unique: true },
  importKey: { type: String, default: '', trim: true },
  status: { type: String, enum: BOOKING_STATUSES, default: 'INQUIRY', required: true },
  lostReason: { type: String, default: '', trim: true },
  inquirySource: { type: String, default: 'OFFICE_DESK', trim: true },
  inquiryDate: { type: String, default: '' },

  // Schedule (IST)
  eventDate: { type: String, required: true, default: 'TBD' }, // YYYY-MM-DD or TBD
  isDateFinal: { type: Boolean, default: true },
  startTime: { type: String, default: '' }, // HH:mm (24h)
  endTime: { type: String, default: '' },   // HH:mm (24h)
  timeDisplay: { type: String, default: 'Time TBA', trim: true },
  isTimeFinal: { type: Boolean, default: false },
  timeSlotBucket: {
    type: String,
    enum: ['MORNING', 'AFTERNOON', 'EVENING', 'FULL_DAY', 'TBA'],
    default: 'TBA'
  },
  timeHistory: { type: [TimeHistorySchema], default: [] },

  // Program & Location
  programType: { type: String, default: 'Other / To Confirm', trim: true },
  programTitle: { type: String, default: '', trim: true },
  city: { type: String, default: '', trim: true },
  state: { type: String, default: 'Gujarat', trim: true },
  stateCode: { type: String, default: '24', trim: true },
  venue: { type: String, default: '', trim: true },
  venueAddress: { type: String, default: '', trim: true },
  mapUrl: { type: String, default: '', trim: true },
  expectedAudience: { type: Number, default: 0 },

  // Organizer & Client
  organizerName: { type: String, default: '', trim: true },
  organizerLogoUrl: { type: String, default: '', trim: true },
  contactPerson: { type: String, default: '', trim: true },
  contactPhone: { type: String, default: '', trim: true },
  alternatePhone: { type: String, default: '', trim: true },
  contactEmail: { type: String, default: '', trim: true },
  organizerGstNumber: { type: String, default: '', uppercase: true, trim: true },
  organizerPanNumber: { type: String, default: '', uppercase: true, trim: true },
  billingAddress: { type: String, default: '', trim: true },

  // Follow-ups
  followUps: { type: [FollowUpSchema], default: [] },
  nextFollowUpDate: { type: String, default: '' },

  // Financials
  agreedRate: { type: Number, default: 0, min: 0 },
  transportationMode: {
    type: String,
    enum: ['INCLUDED', 'EXTRA_ACTUAL', 'EXTRA_FIXED'],
    default: 'INCLUDED'
  },
  transportationAmount: { type: Number, default: 0, min: 0 },
  hotelScope: {
    type: String,
    enum: ['ORGANIZER_SCOPE', 'INCLUDED', 'NA'],
    default: 'ORGANIZER_SCOPE'
  },
  discountAmount: { type: Number, default: 0, min: 0 },
  isComplimentary: { type: Boolean, default: false },
  totalPayable: { type: Number, default: 0, min: 0 },
  totalReceived: { type: Number, default: 0, min: 0 },
  pendingBalance: { type: Number, default: 0, min: 0 },
  paymentStatus: {
    type: String,
    enum: ['UNPAID', 'ADVANCE_PAID', 'PARTIAL', 'PAID', 'FREE'],
    default: 'UNPAID'
  },
  preferredBankAccountId: { type: String, default: '' },
  payments: { type: [PaymentInstallmentSchema], default: [] },

  // Production, Riders & Shooting Ops
  ops: {
    postStatus: {
      type: String,
      enum: ['NOT_READY', 'IN_PROGRESS', 'READY', 'SENT'],
      default: 'NOT_READY'
    },
    postNotes: { type: String, default: '', trim: true },
    postReadyAt: { type: Date, default: null },
    postSentAt: { type: Date, default: null },
    invitationVideoStatus: {
      type: String,
      enum: ['NOT_REQUIRED', 'PENDING_SHOOT', 'SHOOTING', 'READY', 'SENT'],
      default: 'PENDING_SHOOT'
    },
    invitationVideoUrl: { type: String, default: '', trim: true },
    invitationSentAt: { type: Date, default: null },
    soundRiderSent: { type: Boolean, default: false },
    soundRiderSentAt: { type: Date, default: null },
    ledRiderSent: { type: Boolean, default: false },
    ledRiderSentAt: { type: Date, default: null },
    shooterName: { type: String, default: '', trim: true },
    backupShooterName: { type: String, default: '', trim: true },
    shootStatus: {
      type: String,
      enum: ['PENDING', 'SCHEDULED', 'DONE'],
      default: 'PENDING'
    },
    editStatus: {
      type: String,
      enum: ['PENDING', 'IN_PROGRESS', 'DONE'],
      default: 'PENDING'
    },
    instaPostStatus: {
      type: String,
      enum: ['PENDING', 'POSTED'],
      default: 'PENDING'
    },
    mediaDeliveryLink: { type: String, default: '', trim: true },
    edklAgreementCode: { type: String, default: '', trim: true }
  },

  messageLogs: { type: [MessageLogSchema], default: [] },
  notes: { type: String, default: '', trim: true },
  importSource: { type: String, default: '' },
  isDeleted: { type: Boolean, default: false },
  deletedAt: { type: Date, default: null },
  createdBy: { type: String, default: '' },
  updatedBy: { type: String, default: '' }
}, {
  collection: 'mv_bookings',
  timestamps: true,
  autoIndex: false
});

MvBookingSchema.index({ bookingCode: 1 }, { unique: true });
MvBookingSchema.index({ isDeleted: 1, eventDate: 1, status: 1 });
MvBookingSchema.index({ isDeleted: 1, status: 1, nextFollowUpDate: 1 });
MvBookingSchema.index({ isDeleted: 1, city: 1, eventDate: 1 });
MvBookingSchema.index({ importKey: 1 }, { sparse: true });

export const MvBooking = mongoose.models.MvBooking || mongoose.model('MvBooking', MvBookingSchema);
