import mongoose from 'mongoose';

const PromoCodeSchema = new mongoose.Schema({
  code: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
    index: true
  },
  description: {
    type: String,
    default: ''
  },
  discountType: {
    type: String,
    enum: ['FLAT', 'PERCENTAGE', 'flat', 'percentage', 'fixed', 'FIXED'],
    set: (v) => {
      const s = String(v || '').toUpperCase();
      if (s === 'FIXED' || s === 'FLAT') return 'FLAT';
      if (s === 'PERCENTAGE') return 'PERCENTAGE';
      return v;
    },
    default: 'FLAT'
  },
  discountValue: {
    type: Number,
    required: true,
    min: 0
  },
  maxDiscount: {
    type: Number,
    default: null
  },
  minOrderAmount: {
    type: Number,
    default: 0
  },
  applicableEvents: [{
    type: String
  }],
  applicableZones: [{
    type: String
  }],
  usageLimit: {
    type: Number,
    default: null
  },
  usedCount: {
    type: Number,
    default: 0
  },
  validFrom: {
    type: Date,
    default: Date.now
  },
  validUntil: {
    type: Date,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true
  }
}, {
  collection: 'promo_codes',
  timestamps: true,
  autoIndex: false
});

PromoCodeSchema.index({ code: 1, isActive: 1 });

export { PromoCodeSchema };
export const PromoCode = mongoose.models.PromoCode || mongoose.model('PromoCode', PromoCodeSchema);
