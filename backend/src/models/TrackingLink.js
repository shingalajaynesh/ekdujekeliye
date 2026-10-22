import mongoose from 'mongoose';

const TrackingLinkSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  code: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
    index: true
  },
  phone: {
    type: String,
    trim: true,
    default: ''
  },
  programId: {
    type: String,
    required: true,
    default: 'prog-25oct-mega-seminar-2026',
    index: true
  },
  programName: {
    type: String,
    default: 'Ek Duje Ke Liye World Record Couple Seminar'
  },
  targetZoneId: {
    type: String,
    default: 'zone-heartbeat'
  },
  targetZoneName: {
    type: String,
    default: 'Heartbeat (હાર્ટબીટ પાસ)'
  },
  targetPrice: {
    type: Number,
    default: 999
  },
  allowedTiers: {
    type: [String],
    default: []
  },
  paymentMode: {
    type: String,
    enum: ['ONLINE_ONLY'],
    default: 'ONLINE_ONLY'
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'INACTIVE'],
    default: 'ACTIVE',
    index: true
  },
  clickCount: {
    type: Number,
    default: 0
  },
  notes: {
    type: String,
    default: '',
    trim: true
  },
  createdBy: {
    type: String,
    default: 'superadmin'
  }
}, {
  collection: 'tracking_links',
  timestamps: true
});

TrackingLinkSchema.index({ programId: 1, status: 1 });
TrackingLinkSchema.index({ code: 1, status: 1 });

export { TrackingLinkSchema };
export const TrackingLink = mongoose.models.TrackingLink || mongoose.model('TrackingLink', TrackingLinkSchema);
export default TrackingLink;
