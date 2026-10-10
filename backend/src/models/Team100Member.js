import mongoose from 'mongoose';

const Team100MemberSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  phone: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  referralCode: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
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
  targetCount: {
    type: Number,
    default: 50,
    min: 1
  },
  allocatedSeats: {
    type: Number,
    default: 50,
    min: 1
  },
  promoCodes: [{
    tierId: { type: String, required: true },
    tierName: { type: String, required: true },
    tierPrice: { type: Number, required: true },
    code: { type: String, required: true, uppercase: true },
    isActive: { type: Boolean, default: false }
  }],
  status: {
    type: String,
    enum: ['ACTIVE', 'INACTIVE'],
    default: 'ACTIVE',
    index: true
  },
  registeredCount: {
    type: Number,
    default: 0
  },
  inquiriesCount: {
    type: Number,
    default: 0
  },
  totalRevenue: {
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
    default: 'admin'
  }
}, {
  collection: 'team100_members',
  timestamps: true
});

Team100MemberSchema.index({ programId: 1, status: 1 });
Team100MemberSchema.index({ programId: 1, registeredCount: -1 });

export { Team100MemberSchema };
export const Team100Member = mongoose.models.Team100Member || mongoose.model('Team100Member', Team100MemberSchema);
export default Team100Member;
