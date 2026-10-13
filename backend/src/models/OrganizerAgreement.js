import mongoose from 'mongoose';

const OrganizerAgreementSchema = new mongoose.Schema({
  agreementCode: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    index: true
  },
  eventId: {
    type: String,
    default: null,
    index: true
  },
  programName: {
    type: String,
    required: true,
    trim: true,
    default: 'Ek Duje Ke Liye'
  },
  organizerName: {
    type: String,
    required: true,
    trim: true
  },
  organizerRepresentative: {
    type: String,
    default: '',
    trim: true
  },
  organizerPhone: {
    type: String,
    default: '',
    trim: true
  },
  organizerEmail: {
    type: String,
    default: '',
    trim: true
  },
  eventDate: {
    type: String,
    required: true,
    trim: true
  },
  eventTime: {
    type: String,
    default: '8:30 PM',
    trim: true
  },
  eventVenue: {
    type: String,
    required: true,
    trim: true
  },
  eventCity: {
    type: String,
    required: true,
    trim: true
  },
  manishVaghasiyaFee: {
    type: Number,
    default: 0
  },
  transportationCharges: {
    type: Number,
    default: 0
  },
  transportationNotes: {
    type: String,
    default: 'Organizer Responsibility / As Agreed'
  },
  kitChargesPerCouple: {
    type: Number,
    default: 0
  },
  confirmedCouples: {
    type: Number,
    default: 0
  },
  totalKitCharges: {
    type: Number,
    default: 0
  },
  advancePayment: {
    type: Number,
    default: 0
  },
  remainingPayment: {
    type: Number,
    default: 0
  },
  hotelRoomsCount: {
    type: Number,
    default: 2
  },
  hotelBookingDuration: {
    type: String,
    default: '1 Full Day (24 Hours) Compulsory'
  },
  teamMembersCount: {
    type: Number,
    default: 5
  },
  soundRiderEnabled: {
    type: Boolean,
    default: true
  },
  ledRiderEnabled: {
    type: Boolean,
    default: true
  },
  mandatoryAcClause: {
    type: Boolean,
    default: true
  },
  specialTerms: {
    type: String,
    default: ''
  },
  status: {
    type: String,
    enum: ['DRAFT', 'SENT', 'VIEWED', 'AGREED', 'CANCELLED'],
    default: 'SENT',
    index: true
  },
  viewCount: {
    type: Number,
    default: 0
  },
  lastViewedAt: {
    type: Date,
    default: null
  },
  agreedAt: {
    type: Date,
    default: null
  },
  agreedLanguage: {
    type: String,
    enum: ['gu', 'hi', 'en'],
    default: 'gu'
  },
  agreedSignatoryName: {
    type: String,
    default: ''
  },
  agreedSignatoryDesignation: {
    type: String,
    default: ''
  },
  agreedSignatoryPhone: {
    type: String,
    default: ''
  },
  agreedSignatorySignature: {
    type: String,
    default: ''
  },
  agreedIpAddress: {
    type: String,
    default: ''
  },
  agreedUserAgent: {
    type: String,
    default: ''
  },
  technicalCoordinatorName: {
    type: String,
    default: 'Jaynesh Shingala'
  },
  technicalCoordinatorPhone: {
    type: String,
    default: '8320594829'
  },
  createdBy: {
    type: String,
    default: 'superadmin'
  }
}, {
  collection: 'organizer_agreements',
  timestamps: true
});

OrganizerAgreementSchema.index({ eventCity: 1, status: 1 });
OrganizerAgreementSchema.index({ createdAt: -1 });

export const OrganizerAgreement = mongoose.models.OrganizerAgreement || mongoose.model('OrganizerAgreement', OrganizerAgreementSchema);
export default OrganizerAgreement;
