import mongoose from 'mongoose';

export const InfluencerVideoSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120
  },
  phone: {
    type: String,
    required: true,
    trim: true,
    maxlength: 25,
    index: true
  },
  platform: {
    type: String,
    enum: ['Instagram', 'YouTube', 'Facebook', 'Twitter', 'Other'],
    default: 'Instagram',
    trim: true
  },
  socialHandle: {
    type: String,
    trim: true,
    default: ''
  },
  eventId: {
    type: String,
    default: null,
    index: true
  },
  eventName: {
    type: String,
    trim: true,
    default: ''
  },
  shootStatus: {
    type: String,
    enum: ['PENDING', 'SCHEDULED', 'COMPLETED'],
    default: 'PENDING',
    index: true
  },
  shootDate: {
    type: Date,
    default: null
  },
  editingStatus: {
    type: String,
    enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED'],
    default: 'PENDING',
    index: true
  },
  postStatus: {
    type: String,
    enum: ['PENDING', 'POSTED'],
    default: 'PENDING',
    index: true
  },
  videoLink: {
    type: String,
    trim: true,
    default: ''
  },
  postedAt: {
    type: Date,
    default: null
  },
  notes: {
    type: String,
    trim: true,
    default: '',
    maxlength: 2000
  }
}, {
  collection: 'influencer_videos',
  timestamps: true,
  autoIndex: false
});

// Compound indexes for high-performance sorting and filtering
InfluencerVideoSchema.index({ eventId: 1, createdAt: -1 });
InfluencerVideoSchema.index({ postStatus: 1, createdAt: -1 });
InfluencerVideoSchema.index({ shootStatus: 1, editingStatus: 1, postStatus: 1 });

export const InfluencerVideo = mongoose.models.InfluencerVideo || mongoose.model('InfluencerVideo', InfluencerVideoSchema);
