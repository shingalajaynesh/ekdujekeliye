#!/usr/bin/env node
/**
 * Safe idempotent index builder for StaffUser (staff_users) and AuditLog (audit_logs).
 * Because autoIndex is false in production, run this script to apply new indexes.
 */
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { StaffUser } from '../src/models/StaffUser.js';
import { AuditLog } from '../src/models/AuditLog.js';

async function syncIndexes() {
  console.log(`Connecting to database '${env.DATABASE_NAME}' (${env.DATABASE_ENV})...`);
  await mongoose.connect(env.MONGO_URI);

  console.log('Syncing StaffUser indexes...');
  const staffSync = await StaffUser.syncIndexes();
  console.log('StaffUser index sync result:', staffSync);

  console.log('Syncing AuditLog indexes...');
  const auditSync = await AuditLog.syncIndexes();
  console.log('AuditLog index sync result:', auditSync);

  await mongoose.disconnect();
  console.log('Index synchronization completed successfully.');
}

syncIndexes().catch((err) => {
  console.error('Index sync failed:', err);
  process.exit(1);
});
