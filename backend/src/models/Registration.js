import mongoose from 'mongoose';

const RegistrationSchema = new mongoose.Schema({
  inquiryId: { type: String, required: true },
  customerToken: { type: String, index: true },
  husbandName: { type: String, required: true },
  wifeName: { type: String, required: true },
  surname: { type: String, required: true },
  phoneNumber: { type: String, required: true },
  husband: {
    name: { type: String, default: null },
    phone: { type: String, default: null },
    normalizedPhone: { type: String, default: null },
    email: { type: String, default: null },
    normalizedEmail: { type: String, default: null }
  },
  wife: {
    name: { type: String, default: null },
    phone: { type: String, default: null },
    normalizedPhone: { type: String, default: null },
    email: { type: String, default: null },
    normalizedEmail: { type: String, default: null }
  },
  anniversaryDate: { type: String, default: null },
  primaryContact: { type: String, enum: ['husband', 'wife'], default: 'husband' },
  whatsappOptIn: { type: Boolean, default: undefined },
  whatsappOptInAt: { type: Date, default: null },
  whatsappConsentSource: { type: String, default: '' },
  whatsappMarketingOptIn: { type: Boolean, default: false },
  whatsappOptOutAt: { type: Date, default: null },
  whatsappOptOutReason: { type: String, default: '' },
  programId: { type: String, required: true },
  programName: { type: String },
  programDate: { type: String },
  programTime: { type: String },
  couplePhoto: { type: String, default: '/sample_couple.png' },
  paymentScreenshot: { type: String, default: null },
  status: {
    type: String,
    enum: ['inquiry', 'pending', 'approved', 'rejected'],
    default: 'pending'
  },
  isVip: { type: Boolean, default: false },
  payment: {
    provider: { type: String, enum: ['razorpay', 'phonepe', 'legacy_upi', 'cash', 'free', 'manual_invite', 'manual', 'manual_upi', 'free_complimentary', 'tickevent', 'fastticket', 'fastigo', 'hisurat'], default: 'razorpay' },
    status: { type: String, enum: ['created', 'pending', 'captured', 'failed', 'refunded'], default: 'pending' },
    amount: { type: Number, default: 1500 },
    currency: { type: String, default: 'INR' },
    razorpayOrderId: { type: String },
    razorpayPaymentId: { type: String },
    razorpaySignature: { type: String },
    orderId: { type: String },
    paymentId: { type: String },
    utr: { type: String },
    method: { type: String },
    attempts: { type: Number, default: 0 },
    paidAt: { type: Date },
    createdAt: { type: Date, default: Date.now }
  },
  ticketingPlatform: { type: String, default: null, index: true },
  externalOrderId: { type: String, default: null, index: true },
  externalTicketId: { type: String, default: null, index: true },
  promoCode: {
    code: { type: String, default: null },
    discountAmount: { type: Number, default: 0 },
    originalAmount: { type: Number, default: null },
    appliedAt: { type: Date, default: null }
  },
  vipLinkCode: { type: String, default: null, index: true },
  vipLinkName: { type: String, default: null },
  vipCategory: { type: String, default: null },
  team100MemberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team100Member', default: null, index: true },
  team100MemberName: { type: String, default: null },
  team100ReferralCode: { type: String, default: null, index: true },
  trackingLinkId: { type: mongoose.Schema.Types.ObjectId, ref: 'TrackingLink', default: null, index: true },
  trackingLinkName: { type: String, default: null },
  trackingLinkCode: { type: String, default: null, index: true },
  freeSeatLinkId: { type: mongoose.Schema.Types.ObjectId, ref: 'FreeSeatLink', default: null, index: true },
  freeSeatLinkCode: { type: String, default: null, index: true },
  freeSeatLinkName: { type: String, default: null },
  freeSeatType: { type: String, enum: ['INFLUENCER', 'GUEST', 'VVIP', null], default: null, index: true },
  zoneId: { type: String, default: null, index: true },
  zoneName: { type: String, default: null },
  zonePrice: { type: Number, default: null },
  gate: { type: String, default: null },
  attendance: { type: mongoose.Schema.Types.Mixed, default: 'unmarked' },
  attendanceAt: { type: Date, default: null },
  attendanceMarkedAt: { type: Date, default: null },
  attendanceMethod: { type: String, default: null },
  isDeleted: { type: Boolean, default: false },
  deletedAt: { type: Date, default: null },
  rejectionReason: { type: String, default: '' },
  photoZoom: { type: Number, default: 1.0 },
  photoOffsetX: { type: Number, default: 0 },
  photoOffsetY: { type: Number, default: 0 },
  photoRotate: { type: Number, default: 0 },
  frameExportStatus: {
    type: String,
    enum: ['NOT_EXPORTED', 'EXPORTED', 'MODIFIED'],
    default: 'NOT_EXPORTED',
    index: true
  },
  frameExportedAt: { type: Date, default: null },
  frameExportBatch: { type: Number, default: 0 },
  frameAdjusted: { type: Boolean, default: false },
  frameAdjustedAt: { type: Date, default: null },
  paymentReminder: {
    count: { type: Number, default: 0 },
    lastSentAt: { type: Date, default: null },
    nextReminderAt: { type: Date, default: null }
  },
  finalization: {
    state: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'PARTIAL', 'COMPLETE', 'PENDING_PAYMENT_VERIFICATION', 'FAILED', 'CANCELLED'],
      default: 'PENDING',
      index: true
    },
    workerLease: {
      leaseId: { type: String, default: null },
      expiresAt: { type: Date, default: null }
    },
    capacityState: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETE'],
      default: 'PENDING'
    },
    capacityLease: {
      leaseId: { type: String, default: null },
      expiresAt: { type: Date, default: null }
    },
    capacityIncremented: { type: Boolean, default: false },
    ledgerState: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETE'],
      default: 'PENDING'
    },
    ledgerRecorded: { type: Boolean, default: false },
    passState: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETE'],
      default: 'PENDING'
    },
    passIssued: { type: Boolean, default: false },
    notificationState: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETE'],
      default: 'PENDING'
    },
    notificationQueued: { type: Boolean, default: false },
    remindersState: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETE'],
      default: 'PENDING'
    },
    remindersCancelled: { type: Boolean, default: false },
    lifecycleState: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETE'],
      default: 'PENDING'
    },
    lifecycleScheduled: { type: Boolean, default: false },
    attempts: { type: Number, default: 0 },
    lastError: { type: String, default: null },
    nextRetryAt: { type: Date, default: null },
    completedAt: { type: Date, default: null }
  },
  invitationCardUrl: { type: String, default: null },
  invitationHash: { type: String, default: null },
  invitationVersion: { type: Number, default: 1 },
  invitationGeneratedAt: { type: Date, default: null },
  previousInquiryId: { type: String, default: null, index: true },
  transferHistory: [{
    fromProgramId: { type: String },
    toProgramId: { type: String },
    oldInquiryId: { type: String },
    newInquiryId: { type: String },
    transferredAt: { type: Date, default: Date.now },
    reason: { type: String, default: '' }
  }],
  upgradeHistory: [{
    fromZoneId: { type: String },
    fromZoneName: { type: String },
    toZoneId: { type: String },
    toZoneName: { type: String },
    oldInquiryId: { type: String, default: null },
    newInquiryId: { type: String, default: null },
    deltaAmount: { type: Number },
    previousAmount: { type: Number },
    newAmount: { type: Number },
    paymentId: { type: String },
    orderId: { type: String },
    provider: { type: String },
    adminId: { type: String, default: null },
    adminNotes: { type: String, default: '' },
    status: { type: String, default: 'COMPLETED' }, // COMPLETED | REFUND_DUE (difference paid but target tier was full)
    upgradedAt: { type: Date, default: Date.now }
  }],
  // Seat number (e.g. EK11-WH-001) is given only once the couple is approved (paid / free seat / VIP / admin),
  // lowest free number first, never above tier capacity. inquiryId stays the permanent link identity.
  seatNumber: { type: String },
  seatSeq: { type: Number },
  seatEventId: { type: String },
  seatZoneId: { type: String },
  seatAssignedAt: { type: Date },
  seatHistory: [{
    _id: false,
    action: { type: String }, // assigned | released
    seatNumber: { type: String },
    eventId: { type: String },
    zoneId: { type: String },
    reason: { type: String, default: '' },
    at: { type: Date, default: Date.now }
  }],
  // Target-tier seat held while a paid couple completes an upgrade payment
  upgradeHold: {
    type: new mongoose.Schema({
      zoneId: { type: String },
      orderId: { type: String },
      expiresAt: { type: Date }
    }, { _id: false }),
    default: undefined
  },
  mediaProvider: {
    type: String,
    enum: ['CLOUDINARY', 'R2', 'DRIVE_ARCHIVE', 'FALLBACK'],
    default: 'CLOUDINARY'
  },
  r2Media: {
    status: {
      type: String,
      enum: ['CLOUDINARY_ACTIVE', 'R2_COPYING', 'R2_VERIFIED', 'R2_PRIMARY', 'CLOUDINARY_FALLBACK', 'CLOUDINARY_CLEANUP_READY', 'CLOUDINARY_DELETED', 'MEDIA_UPLOAD_RETRY', 'REJECTED'],
      default: 'CLOUDINARY_ACTIVE'
    },
    bucket: { type: String, default: null },
    key: { type: String, default: null },
    isPrivate: { type: Boolean, default: false },
    thumbKey: { type: String, default: null },
    normalKey: { type: String, default: null },
    largeKey: { type: String, default: null },
    thumbUrl: { type: String, default: null },
    normalUrl: { type: String, default: null },
    largeUrl: { type: String, default: null },
    cloudinaryFallbackUrl: { type: String, default: null },
    verifiedAt: { type: Date, default: null }
  },
  testRunId: { type: String, default: null, index: true },
  lastLoginAt: { type: Date, default: null },
  lastLoginIp: { type: String, default: null },
  lastLoginLocation: { type: String, default: null }
}, {
  collection: 'submission',
  timestamps: true,
  autoIndex: false
});

RegistrationSchema.index({ inquiryId: 1 }, { unique: true });
// One couple per seat number per event tier. Created by scripts/migrate-registration-seat-indexes.mjs (autoIndex is off).
RegistrationSchema.index(
  { seatEventId: 1, seatZoneId: 1, seatSeq: 1 },
  { unique: true, name: 'uniq_event_zone_seat', partialFilterExpression: { seatSeq: { $type: 'number' } } }
);
RegistrationSchema.index({ seatNumber: 1 }, { sparse: true, name: 'seat_number_lookup' });
RegistrationSchema.index({ 'upgradeHold.expiresAt': 1 }, { sparse: true, name: 'upgrade_hold_expiry' });
RegistrationSchema.index({ createdAt: -1 });
RegistrationSchema.index({ isDeleted: 1, createdAt: -1 });
RegistrationSchema.index({ isDeleted: 1, isVip: 1, createdAt: -1 });
RegistrationSchema.index({ isDeleted: 1, isVip: 1, programId: 1, createdAt: -1 });
RegistrationSchema.index({ isDeleted: 1, isVip: 1, status: 1, createdAt: -1 });
RegistrationSchema.index({ programId: 1, createdAt: -1 });
RegistrationSchema.index({ programId: 1, status: 1, isDeleted: 1 });
RegistrationSchema.index({ programDate: 1, createdAt: -1 });
RegistrationSchema.index({ isDeleted: 1, programId: 1, createdAt: -1 });
RegistrationSchema.index({ programId: 1, isDeleted: 1, 'payment.paidAt': -1 });
RegistrationSchema.index({ isDeleted: 1, 'payment.paidAt': -1 });
RegistrationSchema.index({ isDeleted: 1, programId: 1, status: 1, createdAt: -1 });
RegistrationSchema.index({ husbandName: 1, surname: 1, isDeleted: 1 });
RegistrationSchema.index({ phoneNumber: 1, status: 1 });
RegistrationSchema.index({ phoneNumber: 1, programId: 1, status: 1 });
RegistrationSchema.index({ 'payment.razorpayOrderId': 1 });
RegistrationSchema.index({ 'payment.razorpayPaymentId': 1 });
RegistrationSchema.index({ 'payment.utr': 1 });
RegistrationSchema.index({ 'payment.paymentId': 1 });
RegistrationSchema.index({ 'husband.phone': 1 });
RegistrationSchema.index({ 'wife.phone': 1 });
RegistrationSchema.index({ 'husband.email': 1 });
RegistrationSchema.index({ 'wife.email': 1 });
RegistrationSchema.index({ email: 1 });
RegistrationSchema.index({ tokenNumber: 1 });
RegistrationSchema.index({ couplePhoto: 1 });

RegistrationSchema.pre('validate', function() {
  if (this.finalization && this.finalization.state) {
    const rawState = String(this.finalization.state).trim().toUpperCase();
    const validStates = ['PENDING', 'PROCESSING', 'PARTIAL', 'COMPLETE', 'PENDING_PAYMENT_VERIFICATION', 'FAILED', 'CANCELLED'];
    if (validStates.includes(rawState)) {
      this.finalization.state = rawState;
    } else {
      this.finalization.state = 'PENDING';
    }
  }
  if (this.payment && this.payment.provider) {
    const rawProvider = String(this.payment.provider).trim().toLowerCase();
    const validProviders = ['razorpay', 'phonepe', 'legacy_upi', 'cash', 'free', 'manual_invite', 'manual', 'manual_upi', 'free_complimentary', 'tickevent', 'fastticket', 'fastigo', 'hisurat'];
    if (validProviders.includes(rawProvider)) {
      this.payment.provider = rawProvider;
    } else {
      this.payment.provider = 'manual';
    }
  }
  if (this.payment && this.payment.status) {
    const rawStatus = String(this.payment.status).trim().toLowerCase();
    const validStatuses = ['created', 'pending', 'captured', 'failed', 'refunded'];
    if (validStatuses.includes(rawStatus)) {
      this.payment.status = rawStatus;
    } else if (['success', 'paid', 'completed'].includes(rawStatus)) {
      this.payment.status = 'captured';
    } else {
      this.payment.status = 'pending';
    }
  }
  if (!this.surname) {
    this.surname = this.husbandName ? (this.husbandName.split(' ').pop() || 'Couple') : 'Couple';
  }
  if (this.primaryContact && !['husband', 'wife'].includes(this.primaryContact)) {
    this.primaryContact = 'husband';
  }
});

// Consent Evaluation Helpers
export function hasOperationalWhatsappConsent(registration) {
  if (!registration) return false;
  // If explicitly opted out via STOP / webhook
  if (registration.whatsappOptOutAt) return false;
  // If explicitly opted in
  if (registration.whatsappOptIn === true) return true;
  // If explicitly opted out in form
  if (registration.whatsappOptIn === false) return false;
  // Legacy historical records (undefined): allow operational messages if not opted out
  return true;
}

export function hasMarketingWhatsappConsent(registration) {
  if (!registration) return false;
  if (registration.whatsappOptOutAt) return false;
  // Marketing consent must be strictly explicit true, never inferred or defaulted
  return registration.whatsappMarketingOptIn === true;
}

export { RegistrationSchema };
export const Registration = mongoose.models.Submission || mongoose.model('Submission', RegistrationSchema);
if (!mongoose.models.Registration) {
  try {
    mongoose.model('Registration', RegistrationSchema);
  } catch (_) {}
}
export const Submission = Registration;
export default Registration;
