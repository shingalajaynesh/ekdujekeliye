import mongoose from 'mongoose';

const MvAuditLogSchema = new mongoose.Schema({
  actorId: { type: String, default: '' },
  actorUsername: { type: String, default: '' },
  role: { type: String, default: '' },
  action: { type: String, required: true },
  entityType: { type: String, default: '' },
  entityId: { type: String, default: '' },
  details: { type: Object, default: {} },
  ip: { type: String, default: '' }
}, {
  collection: 'mv_audit_logs',
  timestamps: true,
  autoIndex: false
});

MvAuditLogSchema.index({ createdAt: -1 });
MvAuditLogSchema.index({ entityType: 1, entityId: 1 });

export const MvAuditLog = mongoose.models.MvAuditLog || mongoose.model('MvAuditLog', MvAuditLogSchema);
