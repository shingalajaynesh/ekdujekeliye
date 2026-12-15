import mongoose from 'mongoose';

const EventSchema = new mongoose.Schema({
  id: { type: String, required: true },
  sequenceNumber: { type: Number, default: 1 },
  name: { type: String, required: true },
  shortName: { type: String, default: '' },
  slug: { type: String },
  city: { type: String, default: '' },
  venue: { type: String, default: '' },
  venueAddress: { type: String, default: '' },
  mapUrl: { type: String, default: '' },
  description: { type: String, default: '' },
  headline: { type: String, default: '' },
  subheadline: { type: String, default: '' },
  highlights: { type: [String], default: [] },
  instructions: { type: String, default: '' },
  heroImage: { type: String, default: '' },
  posterImage: { type: String, default: '' },
  price: { type: Number, default: 1500 },
  currency: { type: String, default: 'INR' },
  contactPhone: { type: String, default: '' },
  contactWhatsapp: { type: String, default: '' },
  contactEmail: { type: String, default: '' },
  speakerName: { type: String, default: '' },
  speakerTitle: { type: String, default: '' },
  speakerImage: { type: String, default: '' },
  speakerBio: { type: String, default: '' },
  ctaLabel: { type: String, default: '' },
  passTitle: { type: String, default: '' },
  passInstructions: { type: String, default: '' },
  seoTitle: { type: String, default: '' },
  seoDescription: { type: String, default: '' },
  status: {
    type: String,
    enum: ['upcoming', 'few_seats', 'housefull', 'registration_closed', 'completed', 'archived', 'date_tba', 'cancelled'],
    default: 'upcoming'
  },
  featured: { type: Boolean, default: false },
  registrationMode: { type: String, enum: ['internal', 'external'], default: 'internal' },
  externalRegistrationUrl: { type: String, default: '' },
  sortOrder: { type: Number, default: 0 },
  date: { type: String, required: true },
  time: { type: String, default: '8:30 PM' },
  capacity: { type: Number, required: true },
  bookingsCount: { type: Number, default: 0 },
  isDateFinal: { type: Boolean, default: true },
  cardTemplate: { type: String, default: null },
  cardTemplateUrl: { type: String, default: '' },
  photoShape: { type: String, enum: ['heart', 'circle', 'rectangle'], default: 'heart' },
  heartX: { type: Number, default: 157 },
  heartY: { type: Number, default: 91 },
  heartWidth: { type: Number, default: 260 },
  heartHeight: { type: Number, default: 312 },
  photoZoom: { type: Number, default: 0.55 },
  photoOffsetY: { type: Number, default: 0 },
  idBoxX: { type: Number, default: null },
  idBoxY: { type: Number, default: null },
  idBoxWidth: { type: Number, default: null },
  idBoxHeight: { type: Number, default: null },
  idBoxColor: { type: String, default: '' },
  photoLink: { type: String, default: '' },
  isInquiryClosed: { type: Boolean, default: false },
  isRegistrationOpen: { type: Boolean, default: true },
  isPaymentEnabled: { type: Boolean, default: true },
  communicationsEnabled: { type: Boolean, default: true },
  earlyRegistrationMode: { type: Boolean, default: false },
  personalizedInvitationEnabled: { type: Boolean, default: true },
  paymentOpenedAt: { type: Date, default: null },
  paymentOpeningNote: { type: String, default: '' },
  archiveStatus: {
    type: String,
    enum: ['NOT_REQUIRED', 'WAITING', 'QUEUED', 'ARCHIVING', 'PAUSED', 'VERIFYING', 'COMPLETED', 'ARCHIVED', 'PARTIAL', 'FAILED'],
    default: 'NOT_REQUIRED'
  },
  archiveAfterDays: { type: Number, default: 7 },
  archiveScheduledAt: { type: Date, default: null },
  archiveRequestedAt: { type: Date, default: null },
  archiveStartedAt: { type: Date, default: null },
  archiveCompletedAt: { type: Date, default: null },
  archiveRequestedBy: { type: String, default: null },
  archiveStats: {
    totalAssets: { type: Number, default: 0 },
    queuedAssets: { type: Number, default: 0 },
    copyingAssets: { type: Number, default: 0 },
    archivedAssets: { type: Number, default: 0 },
    failedAssets: { type: Number, default: 0 },
    totalBytes: { type: Number, default: 0 },
    lastWorkerAt: { type: Date, default: null }
  },
  hasZones: { type: Boolean, default: false },
  isRecordAttempt: { type: Boolean, default: false },
  recordTitle: { type: String, default: 'World Record Attempt' },
  isGuinnessAttempt: { type: Boolean, default: false }, // Backward-compatible legacy alias
  recordAttemptLogoUrl: { type: String, default: '' },
  isMegaEvent: { type: Boolean, default: false },
  visibleToPublic: { type: Boolean, default: true },
  visibleToStaff: { type: Boolean, default: false },
  visibleToAdmin: { type: Boolean, default: true },
  paymentAccount: { type: String, default: 'primary' },
  targetDatabase: { type: String, default: 'primary' },
  bookedInquiryIds: { type: [String], default: [] },
  zones: [{
    id: { type: String, required: true },
    name: { type: String, required: true },
    // Short seat-number code shown on passes (WH, PL …). Empty = derived from the tier name.
    code: { type: String, default: '' },
    price: { type: Number, required: true },
    capacity: { type: Number, required: true },
    bookedCouples: { type: Number, default: 0 },
    bookedInquiryIds: { type: [String], default: [] },
    isHousefull: { type: Boolean, default: false },
    status: { type: String, default: '' },
    description: { type: String, default: '' },
    subtitle: { type: String, default: '' },
    badge: { type: String, default: '' },
    gate: { type: String, default: '' },
    amenities: { type: [String], default: [] },
    // Pass colour preset (forever-love, pure-love, warm-hug …). Empty = derived from the tier name.
    theme: { type: String, default: '' },
    // Unset = shown on the public form; false = invite/admin only (e.g. VVIP guests).
    isPublic: { type: Boolean },
    // Unset = derived from the tier name; true/false = set by admin for photo-frame export.
    hasPhotoFrame: { type: Boolean }
  }],
  lastScannerResetAt: { type: Date, default: null },
  testRunId: { type: String, default: null, index: true }
}, {
  collection: 'program',
  timestamps: true,
  autoIndex: false
});

EventSchema.index({ id: 1 }, { unique: true });
EventSchema.index({ slug: 1 }, { unique: true, sparse: true });
EventSchema.index({ date: 1 });
EventSchema.index({ status: 1, date: 1 });

export { EventSchema };
export const Event = mongoose.models.Program || mongoose.model('Program', EventSchema);
export const EventModel = Event;
