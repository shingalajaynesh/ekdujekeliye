import mongoose from 'mongoose';

const ScannerStationSchema = new mongoose.Schema({
  eventId: {
    type: String,
    required: true,
    index: true
  },
  stationNumber: {
    type: Number,
    required: true,
    min: 1
  },
  name: {
    type: String,
    required: true,
    trim: true,
    default: 'Gate Scanner'
  },
  gate: {
    type: String,
    required: true,
    trim: true,
    default: 'Gate 1'
  },
  allowedTiers: {
    type: [String],
    default: [] // Empty array or ['ALL'] means universal / accepts any tier
  },
  quota: {
    type: Number,
    default: 0 // 0 means unlimited
  },
  admittedCount: {
    type: Number,
    default: 0
  },
  duplicateCount: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'PAUSED'],
    default: 'ACTIVE'
  },
  lastActiveAt: {
    type: Date,
    default: null
  },
  lastScannedPassId: {
    type: String,
    default: null
  },
  operatorName: {
    type: String,
    default: 'Security Guard'
  },
  operatorPhone: {
    type: String,
    trim: true,
    default: ''
  },
  deviceId: {
    type: String,
    trim: true,
    default: ''
  },
  pin: {
    type: String,
    trim: true,
    default: () => Math.floor(1000 + Math.random() * 9000).toString()
  },
  pinUpdatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  collection: 'scanner_stations',
  timestamps: true,
  autoIndex: false
});

ScannerStationSchema.index({ eventId: 1, stationNumber: 1 }, { unique: true });
ScannerStationSchema.index({ eventId: 1, gate: 1 });
ScannerStationSchema.index({ eventId: 1, operatorPhone: 1 });
ScannerStationSchema.index({ eventId: 1, lastActiveAt: -1 });

export const ScannerStation = mongoose.models.ScannerStation || mongoose.model('ScannerStation', ScannerStationSchema);
