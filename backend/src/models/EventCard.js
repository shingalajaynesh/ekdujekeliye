import mongoose from 'mongoose';

export const EventCardSchema = new mongoose.Schema({
  slug: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    index: true
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },
  subtitle: {
    type: String,
    trim: true,
    default: '',
    maxlength: 300
  },
  eventDate: {
    type: String,
    trim: true,
    default: '',
    maxlength: 100
  },
  city: {
    type: String,
    trim: true,
    default: 'Ahmedabad',
    maxlength: 80
  },
  venue: {
    type: String,
    trim: true,
    default: '',
    maxlength: 250
  },
  coachName: {
    type: String,
    trim: true,
    default: 'Manish Vaghasiya',
    maxlength: 100
  },
  frameImageUrl: {
    type: String,
    required: true,
    default: '/images/ek-dooje-ke-liye-frame-cutout.png',
    trim: true
  },
  frameWidth: {
    type: Number,
    default: 847
  },
  frameHeight: {
    type: Number,
    default: 1505
  },
  archGeometry: {
    shape: { type: String, default: 'arch' },
    centerX: { type: Number, default: 423.5 },
    centerY: { type: Number, default: 630 },
    radius: { type: Number, default: 231.5 },
    radiusX: { type: Number, default: 0 },
    radiusY: { type: Number, default: 0 },
    leftX: { type: Number, default: 192 },
    rightX: { type: Number, default: 655 },
    bottomY: { type: Number, default: 1000 },
    contentCenterY: { type: Number, default: 699 },
    width: { type: Number, default: 463 },
    height: { type: Number, default: 601.5 }
  },
  namingConfig: {
    enabled: { type: Boolean, default: false },
    label: { type: String, default: 'તમારું / કપલનું નામ (Your Couple Name)' },
    placeholder: { type: String, default: 'દા.ત. શૈલેષ & રેશ્મા (Shailesh & Reshma)' },
    x: { type: Number, default: 880 },
    y: { type: Number, default: 505 },
    fontSize: { type: Number, default: 34 },
    color: { type: String, default: '#FFFFFF' },
    align: { type: String, default: 'center' }
  },
  shareMessage: {
    type: String,
    trim: true,
    default: '',
    maxlength: 1000
  },
  badgeText: {
    type: String,
    trim: true,
    default: 'Special Event Card',
    maxlength: 60
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  isDefault: {
    type: Boolean,
    default: false
  },
  order: {
    type: Number,
    default: 0
  },
  viewsCount: {
    type: Number,
    default: 0
  },
  downloadsCount: {
    type: Number,
    default: 0
  },
  sharesCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

export const EventCard = mongoose.models.EventCard || mongoose.model('EventCard', EventCardSchema);
