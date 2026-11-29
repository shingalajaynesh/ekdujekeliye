import mongoose from 'mongoose';

const AuditLogSchema = new mongoose.Schema({
  userId: { type: String, default: 'system', index: true },
  actorUserId: { type: String, default: null, index: true },
  actorName: { type: String, default: '' },
  actorPhone: { type: String, default: '', index: true },
  actorEmail: { type: String, default: '', index: true },
  role: { type: String, default: 'ADMIN', index: true },
  category: {
    type: String,
    default: 'SYSTEM',
    index: true
  },
  eventId: { type: String, index: true },
  action: { type: String, required: true, index: true },
  entityType: { type: String, required: true, index: true },
  entityId: { type: String, required: true, index: true },
  summary: { type: String, default: '' },
  method: { type: String, default: '' },
  path: { type: String, default: '' },
  status: {
    type: String,
    enum: ['SUCCESS', 'FAILED', 'DENIED'],
    default: 'SUCCESS',
    index: true
  },
  location: { type: String, default: '' },
  requestId: { type: String, default: '' },
  durationMs: { type: Number, default: null },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  ip: { type: String },
  userAgent: { type: String }
}, {
  collection: 'audit_logs',
  timestamps: { createdAt: true, updatedAt: false },
  autoIndex: false
});

AuditLogSchema.index({ createdAt: -1 });
AuditLogSchema.index({ eventId: 1, createdAt: -1 });
AuditLogSchema.index({ actorUserId: 1, createdAt: -1 });
AuditLogSchema.index({ actorPhone: 1, createdAt: -1 });
AuditLogSchema.index({ userId: 1, createdAt: -1 });
AuditLogSchema.index({ category: 1, createdAt: -1 });
AuditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });

export const AuditLog = mongoose.models.AuditLog || mongoose.model('AuditLog', AuditLogSchema);
