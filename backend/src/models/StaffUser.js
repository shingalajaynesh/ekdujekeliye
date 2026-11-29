import mongoose from 'mongoose';
import { DEFAULT_LOGIN_METHODS } from '../config/featureRegistry.js';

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
  // Explicit event access scope: 'ALL' grants all events, 'SELECTED' strictly scopes to assignedEvents
  eventAccessMode: {
    type: String,
    enum: ['ALL', 'SELECTED'],
    default: 'ALL'
  },
  // Array of Event IDs this user is authorized to access. ['all'] = all events
  assignedEvents: {
    type: [String],
    default: [],
    index: true
  },
  // Dynamic plug-and-play feature & action switchboard map (Mixed allows zero-downtime dynamic flags)
  features: {
    type: mongoose.Schema.Types.Mixed,
    default: () => ({
      dashboard: true,
      scanner: true,
      registrations: true,
      vip_passes: false,
      free_seats: false,
      whatsapp: false,
      whatsapp_inbox: false,
      whatsapp_broadcast: false,
      finance: false,
      feedback: false,
      activities: false,
      settings: false
    })
  },
  // Temporary per-feature expiration timestamps (ISO / Date) keyed by featureKey
  featureExpiries: {
    type: mongoose.Schema.Types.Mixed,
    default: () => ({})
  },
  // Account-level temporary access timing window
  accessMode: {
    type: String,
    enum: ['PERMANENT', 'TEMPORARY'],
    default: 'PERMANENT',
    index: true
  },
  accessStartsAt: {
    type: Date,
    default: null
  },
  accessExpiresAt: {
    type: Date,
    default: null,
    index: true
  },
  accessExpiryNote: {
    type: String,
    default: '',
    maxlength: 300
  },
  // Per-user allowed login channel controls
  allowedLoginMethods: {
    whatsappOtp: { type: Boolean, default: DEFAULT_LOGIN_METHODS.whatsappOtp },
    emailOtp: { type: Boolean, default: DEFAULT_LOGIN_METHODS.emailOtp },
    googleOAuth: { type: Boolean, default: DEFAULT_LOGIN_METHODS.googleOAuth },
    emailPassword: { type: Boolean, default: DEFAULT_LOGIN_METHODS.emailPassword },
    quickPin: { type: Boolean, default: DEFAULT_LOGIN_METHODS.quickPin },
    passkey: { type: Boolean, default: DEFAULT_LOGIN_METHODS.passkey }
  },
  // Increment to immediately revoke all active JWT sessions & cookies for this user
  tokenVersion: {
    type: Number,
    default: 1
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
  lastActiveAt: {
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
  },
  updatedBy: {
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
StaffUserSchema.index({ email: 1, status: 1 });
StaffUserSchema.index({ role: 1, status: 1 });
StaffUserSchema.index({ accessMode: 1, accessExpiresAt: 1 });

export const StaffUser = mongoose.models.StaffUser || mongoose.model('StaffUser', StaffUserSchema);
