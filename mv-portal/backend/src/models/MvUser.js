import mongoose from 'mongoose';

export const MV_ROLES = ['OWNER', 'BOOKING_OPS', 'ACCOUNTS', 'MEDIA_DESIGN'];

const MvUserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, lowercase: true, trim: true },
  fullName: { type: String, required: true, trim: true },
  phone: { type: String, default: '', trim: true },
  email: { type: String, default: '', lowercase: true, trim: true },
  role: { type: String, enum: MV_ROLES, default: 'BOOKING_OPS', required: true },
  passwordHash: { type: String, required: true },
  passwordSalt: { type: String, required: true },
  pinHash: { type: String, default: '' },
  pinSalt: { type: String, default: '' },
  isActive: { type: Boolean, default: true },
  tokenVersion: { type: Number, default: 1 },
  lastLoginAt: { type: Date, default: null },
  lastLoginIp: { type: String, default: '' }
}, {
  collection: 'mv_users',
  timestamps: true,
  autoIndex: false
});

MvUserSchema.index({ username: 1 }, { unique: true });
MvUserSchema.index({ role: 1, isActive: 1 });

export const MvUser = mongoose.models.MvUser || mongoose.model('MvUser', MvUserSchema);
