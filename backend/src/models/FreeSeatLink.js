import mongoose from 'mongoose';

const FreeSeatLinkSchema = new mongoose.Schema({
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
    lowercase: true,
    index: true
  },
  linkType: {
    type: String,
    enum: ['INFLUENCER', 'GUEST_2999', 'GUEST_CUSTOM_TIER', 'GUEST_ANY_TIER', 'VVIP_GUEST'],
    default: 'GUEST_CUSTOM_TIER',
    index: true
  },
  category: {
    type: String,
    enum: ['INFLUENCER', 'GUEST', 'VVIP'],
    default: 'GUEST',
    index: true
  },
  programId: {
    type: String,
    required: true,
    index: true
  },
  programName: {
    type: String,
    default: ''
  },
  programDate: {
    type: String,
    default: ''
  },
  targetZoneId: {
    type: String,
    required: true,
    index: true
  },
  targetZoneName: {
    type: String,
    default: ''
  },
  targetPrice: {
    type: Number,
    default: 2999
  },
  gate: {
    type: String,
    default: ''
  },
  allowAnyTier: {
    type: Boolean,
    default: false
  },
  allowedTiers: [{
    type: String
  }],
  maxSeats: {
    type: Number,
    default: 0 // 0 = unlimited capacity
  },
  usedSeats: {
    type: Number,
    default: 0 // total registered couples via this link
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'HOUSEFULL', 'CLOSED'],
    default: 'ACTIVE',
    index: true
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
  collection: 'free_seat_links',
  timestamps: true
});

FreeSeatLinkSchema.index({ programId: 1, status: 1 });
FreeSeatLinkSchema.index({ linkType: 1, status: 1 });

export { FreeSeatLinkSchema };
export const FreeSeatLink = mongoose.models.FreeSeatLink || mongoose.model('FreeSeatLink', FreeSeatLinkSchema);
export default FreeSeatLink;
