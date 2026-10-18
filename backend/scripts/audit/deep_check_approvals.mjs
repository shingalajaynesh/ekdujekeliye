import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Load .env
const candidatePaths = [path.resolve('.env'), path.resolve('backend', '.env')];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

// 1. Inspect the 12 upgrades
const upgradedSubs = await octDb.collection('submission').find({
  status: 'approved',
  upgradeHistory: { $exists: true, $ne: [] }
}).toArray();

console.log('=== UPGRADE HISTORY INSPECTION (Total:', upgradedSubs.length, ') ===');
upgradedSubs.forEach(s => {
  console.log(`\nInquiry: ${s.inquiryId} | Couple: ${s.husbandName} & ${s.wifeName} | Phone: ${s.phoneNumber}`);
  console.log(`Current Zone: ${s.zoneName} (${s.zonePrice}) | Payment Amount: ${s.payment?.amount} | Provider: ${s.payment?.provider}`);
  s.upgradeHistory.forEach((u, i) => {
    console.log(`  Upgrade #${i + 1}: ${u.fromZoneName} -> ${u.toZoneName}`);
    console.log(`    prevAmount: ${u.previousAmount}, newAmount: ${u.newAmount}, deltaAmount: ${u.deltaAmount}`);
    console.log(`    paymentId: ${u.paymentId}, orderId: ${u.orderId}, provider: ${u.provider}`);
    console.log(`    adminId: ${u.adminId}, adminNotes: ${u.adminNotes}, upgradedAt: ${u.upgradedAt}`);
  });
});

// 2. Inspect offline, cash, card, and manual payments
const nonStandardPayments = await octDb.collection('submission').find({
  status: 'approved',
  'payment.provider': { $in: ['offline', 'cash', 'card', 'manual', 'super_admin_manual', 'manual_invite', 'free', 'manual_upi'] }
}).toArray();

console.log('\n=== NON-STANDARD PAYMENT PROVIDERS (Total:', nonStandardPayments.length, ') ===');
nonStandardPayments.forEach(s => {
  console.log(`Inquiry: ${s.inquiryId} | Provider: ${s.payment?.provider} | Status: ${s.status} | Zone: ${s.zoneName} (${s.zonePrice}) | Paid: ${s.payment?.amount} | UTR: ${s.payment?.utr || s.payment?.paymentId} | Team100: ${s.team100MemberName || s.team100ReferralCode || 'None'} | Couple: ${s.husbandName} & ${s.wifeName} | Phone: ${s.phoneNumber}`);
});

// 3. Inspect audit logs for approvals
const approvalLogs = await octDb.collection('audit_logs').find({
  action: { $in: ['APPROVE_SUBMISSION', 'MANUAL_APPROVE', 'ADMIN_APPROVE', 'APPROVE'] }
}).toArray();
console.log('\n=== AUDIT LOGS IN OCT25 DB ===');
console.log('Total approval audit logs in octDb:', approvalLogs.length);
if (approvalLogs.length > 0) {
  approvalLogs.slice(0, 10).forEach(l => {
    console.log(`Action: ${l.action} | User: ${l.userId} (${l.role}) | Entity: ${l.entityId} | Meta:`, JSON.stringify(l.metadata));
  });
}

// Also check primary db audit logs
const priApprovalLogs = await priDb.collection('audit_logs').find({
  $or: [
    { eventId: 'prog-25oct-mega-seminar-2026' },
    { action: { $regex: /approve/i } }
  ]
}).sort({ createdAt: -1 }).limit(20).toArray();
console.log('\nTotal recent approval audit logs in priDb:', priApprovalLogs.length);
priApprovalLogs.forEach(l => {
  console.log(`Action: ${l.action} | User: ${l.userId} (${l.role}) | Event: ${l.eventId} | Entity: ${l.entityId} | Meta:`, JSON.stringify(l.metadata));
});

await conn.close();
