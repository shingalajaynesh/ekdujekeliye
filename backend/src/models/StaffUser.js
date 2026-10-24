import mongoose from 'mongoose';

const StaffUserSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  phone: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    index: true
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    default: ''
  },
  role: {
    type: String,
    enum: ['STAFF', 'EVENT_ADMIN', 'SUPER_ADMIN'],
    default: 'STAFF',
    index: true
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'SUSPENDED'],
    default: 'ACTIVE',
    index: true
  },
  // Array of Event IDs this user is authorized to access. Empty or ['all'] = all events
  assignedEvents: {
    type: [String],
    default: [],
    index: true
  },
  // Granular feature permissions for plug-and-play toggling
  features: {
    scanner: { type: Boolean, default: true },
    registrations: { type: Boolean, default: true },
    vip_passes: { type: Boolean, default: false },
    free_seats: { type: Boolean, default: false },
    whatsapp: { type: Boolean, default: false },
    whatsapp_inbox: { type: Boolean, default: false },
    whatsapp_broadcast: { type: Boolean, default: false },
    finance: { type: Boolean, default: false },
    feedback: { type: Boolean, default: false },
    activities: { type: Boolean, default: false },
    settings: { type: Boolean, default: false }
  },
  // Hashed 4 or 6 digit PIN for fast device unlock without OTP
  quickPinHash: {
    type: String,
    default: null
  },
  // WebAuthn Passkey Public Key Credentials (Face ID, Touch ID, Fingerprint, Windows Hello)
  passkeyCredentials: [{
    credentialId: { type: String, required: true },
    publicKey: { type: String, required: true },
    counter: { type: Number, default: 0 },
    deviceLabel: { type: String, default: '' },
    transports: { type: [String], default: [] },
    createdAt: { type: Date, default: Date.now }
  }],
  currentChallenge: {
    type: String,
    default: null
  },
  challengeExpiresAt: {
    type: Date,
    default: null
  },
  lastLoginAt: {
    type: Date,
    default: null
  },
  lastLoginIp: {
    type: String,
    default: null
  },
  lastLoginLocation: {
    type: String,
    default: null
  },
  lastUnlockedAt: {
    type: Date,
    default: null
  },
  notes: {
    type: String,
    default: '',
    maxlength: 500
  },
  createdBy: {
    type: String,
    default: 'SYSTEM'
  }
}, {
  collection: 'staff_users',
  timestamps: true,
  autoIndex: false,
  toJSON: {
    transform: (doc, ret) => {
      delete ret.quickPinHash;
      delete ret.currentChallenge;
      return ret;
    }
  },
  toObject: {
    transform: (doc, ret) => {
      delete ret.quickPinHash;
      delete ret.currentChallenge;
      return ret;
    }
  }
});

StaffUserSchema.index({ phone: 1, status: 1 });
StaffUserSchema.index({ role: 1, status: 1 });

export const StaffUser = mongoose.models.StaffUser || mongoose.model('StaffUser', StaffUserSchema);
