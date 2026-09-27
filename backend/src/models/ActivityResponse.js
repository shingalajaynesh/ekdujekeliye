import mongoose from 'mongoose';

const ActivityResponseSchema = new mongoose.Schema({
  activityId: { type: mongoose.Schema.Types.ObjectId, ref: 'Activity', required: true, index: true },
  phone: { type: String, default: '', index: true },
  ownerKey: { type: String, index: true },
  eventId: { type: String, index: true },
  activityVersion: { type: Number },
  activitySnapshot: { type: mongoose.Schema.Types.Mixed },
  revision: { type: Number, default: 0 },
  state: { type: String, enum: ['IN_PROGRESS', 'PAUSED', 'SKIPPED', 'COMPLETED'], default: 'IN_PROGRESS' },
  checkedSteps: { type: [Number], default: [] },
  choice: { type: Number, default: null },
  planDate: { type: String, default: '' },
  elapsedSeconds: { type: Number, default: 0 },
  inquiryId: { type: String, default: '', index: true },
  partnerRole: {
    type: String,
    enum: ['COUPLE', 'HUSBAND', 'WIFE'],
    required: true
  },
  partnerName: { type: String, default: '' },
  responses: { type: [String], default: [] },
  isCompleted: { type: Boolean, default: false },
  completedAt: { type: Date, default: null }
}, {
  collection: 'activity_responses',
  timestamps: true,
  autoIndex: false
});

// The deterministic _id makes creation idempotent even before secondary indexes are built.
ActivityResponseSchema.index({ activityId: 1, inquiryId: 1, ownerKey: 1 }, {
  unique: true, partialFilterExpression: { ownerKey: { $type: 'string' } }
});

export const ActivityResponse = mongoose.models.ActivityResponse || mongoose.model('ActivityResponse', ActivityResponseSchema);
