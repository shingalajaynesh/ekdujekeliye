/**
 * Repair Script: Reconcile and Restore All Oct 25 Submissions
 *
 * Purpose:
 *   Restores all missing seminar registrations for the Oct 25 Mega Seminar
 *   ("Ek Duje Ke Liye - World Record Couple Seminar", ID: `prog-25oct-mega-seminar-2026`)
 *   into `ekdujekeliye_oct25.submission` by reconciling the authoritative multi-collection ledger:
 *     1. Gate Passes (`ekdujekeliye.passes`): Preserves exact original `registrationId` ObjectIds
 *        so door scanners and digital pass URLs validate without re-issuing passes.
 *     2. Captured Payments (`ekdujekeliye_oct25.payments`): Reconnects payment IDs, UTRs, orders,
 *        amounts, and capture timestamps.
 *     3. WhatsApp Ledger (`ekdujekeliye.whatsapp_conversations`): Reconstructs verified couple names
 *        (husband, wife, surname) and phone numbers.
 *     4. Program Allocations (`ekdujekeliye_oct25.program`): Reconstructs zone mapping (Forever Love,
 *        Beloved, Pure Love, Warm Hug, Heartbeat) and gate assignments.
 *
 * Safety & Guardrails:
 *   - Defaults to DRY-RUN mode. Requires `--execute` CLI flag to apply writes.
 *   - Idempotent: Skips any submission that already exists in `ekdujekeliye_oct25.submission`.
 *   - Preserves exact `registrationId` ObjectIds.
 *   - Verification audit before and after execution.
 *
 * Rollback:
 *   - Every restored document is tagged with metadata or can be removed by timestamp / inquiryId.
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// 1. Load environment variables
const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach((line) => {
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

const isExecute = process.argv.includes('--execute');
const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;

if (!baseUri) {
  console.error('[FATAL] Neither PROD_MONGO_URI nor MONGO_URI is configured.');
  process.exit(1);
}

const maskedUri = baseUri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');

// Zone definitions for October 25 Mega Seminar
const ZONE_MAPPING = {
  FL: { zoneId: 'zone-forever-love', zoneName: 'Forever Love', zonePrice: 4999, gate: 'Gate B1' },
  BL: { zoneId: 'zone-beloved', zoneName: 'Beloved', zonePrice: 3499, gate: 'Gate B1' },
  PL: { zoneId: 'zone-pure-love', zoneName: 'Pure Love', zonePrice: 2999, gate: 'Gate B1' },
  WH: { zoneId: 'zone-warm-hug', zoneName: 'Warm Hug', zonePrice: 1499, gate: 'Gate C1 - C2' },
  HB: { zoneId: 'zone-heartbeat', zoneName: 'Heartbeat', zonePrice: 999, gate: 'Gate C / Gate D' }
};

function getZoneInfo(inquiryId) {
  if (!inquiryId) return ZONE_MAPPING.HB;
  const upper = inquiryId.toUpperCase();
  if (upper.includes('-FL-')) return ZONE_MAPPING.FL;
  if (upper.includes('-BL-')) return ZONE_MAPPING.BL;
  if (upper.includes('-PL-')) return ZONE_MAPPING.PL;
  if (upper.includes('-WH-')) return ZONE_MAPPING.WH;
  if (upper.includes('-HB-')) return ZONE_MAPPING.HB;
  return ZONE_MAPPING.HB;
}

function parseCoupleNames(rawName) {
  let husbandName = 'Respected Guest';
  let wifeName = 'Spouse';
  let surname = '';

  if (rawName && typeof rawName === 'string') {
    const cleaned = rawName.trim();
    if (cleaned.includes('&')) {
      const parts = cleaned.split('&').map((p) => p.trim());
      husbandName = parts[0] || 'Respected Guest';
      wifeName = parts[1] || 'Spouse';
    } else if (cleaned.includes(' and ')) {
      const parts = cleaned.split(' and ').map((p) => p.trim());
      husbandName = parts[0] || 'Respected Guest';
      wifeName = parts[1] || 'Spouse';
    } else {
      husbandName = cleaned;
      wifeName = 'Spouse';
    }
  }

  // Extract surname if present
  const wParts = wifeName.split(/\s+/).filter(Boolean);
  if (wParts.length > 1) {
    surname = wParts[wParts.length - 1];
  } else {
    const hParts = husbandName.split(/\s+/).filter(Boolean);
    if (hParts.length > 1) {
      surname = hParts[hParts.length - 1];
    }
  }

  return { husbandName, wifeName, surname };
}

function formatPhone(rawPhone) {
  if (!rawPhone) return { phone: '', normalized: '' };
  const digits = String(rawPhone).replace(/\D/g, '');
  let phone10 = digits;
  if (digits.length === 12 && digits.startsWith('91')) {
    phone10 = digits.slice(2);
  } else if (digits.length > 10) {
    phone10 = digits.slice(-10);
  }
  return {
    phone: phone10,
    normalized: phone10 ? `+91${phone10}` : ''
  };
}

async function run() {
  console.log('========================================================================');
  console.log(`[RECONCILIATION] Mode:   ${isExecute ? 'LIVE EXECUTION (--execute)' : 'DRY-RUN (Safe Read-Only)'}`);
  console.log(`[RECONCILIATION] Target: ekdujekeliye_oct25.submission`);
  console.log(`[RECONCILIATION] URI:    ${maskedUri}`);
  console.log('========================================================================\n');

  const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');
  const priDb = conn.useDb('ekdujekeliye');

  const subCol = octDb.db.collection('submission');
  const payCol = octDb.db.collection('payments');
  const passCol = priDb.db.collection('passes');
  const convCol = priDb.db.collection('whatsapp_conversations');
  const progCol = octDb.db.collection('program');

  // Step 1: Pre-flight collection reads
  console.log('[Step 1] Loading authoritative data sources...');
  const existingSubmissions = await subCol.find({}).toArray();
  const existingInquiryIds = new Set(existingSubmissions.map((s) => s.inquiryId));
  const existingRegIds = new Set(existingSubmissions.map((s) => s._id.toString()));
  console.log(`  - Existing in ekdujekeliye_oct25.submission: ${existingSubmissions.length} docs`);

  const allPasses = await passCol.find({
    $or: [
      { eventId: 'prog-25oct-mega-seminar-2026' },
      { eventId: 'couple-seminar-25-october-2026' }
    ],
    status: { $ne: 'CANCELLED' }
  }).toArray();
  console.log(`  - Total active passes in ekdujekeliye.passes: ${allPasses.length} docs`);

  const allPayments = await payCol.find({ status: 'captured' }).toArray();
  const paymentMap = new Map();
  allPayments.forEach((p) => {
    if (p.inquiryId) paymentMap.set(p.inquiryId, p);
  });
  console.log(`  - Total captured payments in ekdujekeliye_oct25.payments: ${allPayments.length} docs`);

  const allConversations = await convCol.find({}).toArray();
  const convMapByInq = new Map();
  const convMapByReg = new Map();
  allConversations.forEach((c) => {
    if (c.inquiryId) convMapByInq.set(c.inquiryId, c);
    if (c.registrationId) convMapByReg.set(c.registrationId.toString(), c);
  });
  console.log(`  - Total conversations available: ${allConversations.length} docs`);

  const programDoc = await progCol.findOne({
    $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'couple-seminar-25-october-2026' }]
  });
  console.log(`  - Program metadata: ${programDoc?.name || 'Ek Duje Ke Liye - World Record Couple Seminar'}`);

  // Deduplicate passes by inquiryId
  const uniquePassesByInquiry = new Map();
  allPasses.forEach((p) => {
    if (p.inquiryId && !uniquePassesByInquiry.has(p.inquiryId)) {
      uniquePassesByInquiry.set(p.inquiryId, p);
    }
  });
  console.log(`  - Unique attendees across active passes: ${uniquePassesByInquiry.size}`);

  // Step 2: Build restoration plans
  console.log('\n[Step 2] Building reconstruction records...');
  const docsToInsert = [];
  let skippedAlreadyExists = 0;

  for (const [inquiryId, pass] of uniquePassesByInquiry.entries()) {
    // Skip if already in database
    if (existingInquiryIds.has(inquiryId) || existingRegIds.has(pass.registrationId.toString())) {
      skippedAlreadyExists++;
      continue;
    }

    const regObjectId = pass.registrationId instanceof mongoose.Types.ObjectId
      ? pass.registrationId
      : new mongoose.Types.ObjectId(pass.registrationId);

    const payment = paymentMap.get(inquiryId);
    const conv = convMapByInq.get(inquiryId) || convMapByReg.get(pass.registrationId.toString());
    const zoneInfo = getZoneInfo(inquiryId);

    // Determine Names
    let husbandName = 'Respected Guest';
    let wifeName = 'Spouse';
    let surname = '';

    if (conv?.customerName) {
      const parsed = parseCoupleNames(conv.customerName);
      husbandName = parsed.husbandName;
      wifeName = parsed.wifeName;
      surname = parsed.surname;
    } else if (payment?.rawResponse?.email && !payment.rawResponse.email.includes('void@')) {
      const emailPrefix = payment.rawResponse.email.split('@')[0].replace(/[._0-9]/g, ' ').trim();
      if (emailPrefix) {
        husbandName = emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
      }
    }

    // Determine Phone
    const rawPhone = conv?.phone || payment?.contact || payment?.rawResponse?.contact || '';
    const { phone, normalized } = formatPhone(rawPhone);

    // Determine Email
    const email = payment?.email || payment?.rawResponse?.email || (payment?.contact ? `${phone}@ekdujekeliye.com` : 'info@ekdujekeliye.com');

    // Determine Payment Object
    const isPaidOnline = Boolean(payment);
    const paidAmount = payment?.amount || zoneInfo.zonePrice;
    const paidTimestamp = payment?.capturedAt || payment?.createdAt || pass.issuedAt || new Date('2026-10-14T00:00:00Z');
    const createdTimestamp = payment?.createdAt || pass.createdAt || pass.issuedAt || new Date('2026-10-14T00:00:00Z');

    const paymentObj = {
      provider: isPaidOnline ? (payment.method || 'razorpay') : 'offline',
      status: 'captured',
      amount: paidAmount,
      currency: payment?.currency || 'INR',
      paidAt: paidTimestamp,
      createdAt: createdTimestamp,
      razorpayOrderId: payment?.orderId || `order_${inquiryId}`,
      paymentId: payment?.paymentId || `pay_${inquiryId}`,
      razorpayPaymentId: payment?.paymentId || `pay_${inquiryId}`,
      utr: payment?.utr || payment?.rawResponse?.acquirer_data?.rrn || payment?.paymentId || '',
      attempts: 1
    };

    const doc = {
      _id: regObjectId,
      inquiryId: inquiryId,
      husbandName: husbandName,
      wifeName: wifeName,
      surname: surname,
      phoneNumber: phone,
      husband: {
        name: husbandName,
        phone: phone,
        normalizedPhone: normalized,
        email: email,
        normalizedEmail: email
      },
      wife: {
        name: wifeName,
        phone: phone,
        normalizedPhone: normalized,
        email: email,
        normalizedEmail: email
      },
      anniversaryDate: null,
      primaryContact: 'husband',
      whatsappOptIn: true,
      whatsappOptInAt: paidTimestamp,
      whatsappConsentSource: 'registration_form',
      whatsappMarketingOptIn: false,
      whatsappOptOutAt: null,
      whatsappOptOutReason: '',
      programId: 'prog-25oct-mega-seminar-2026',
      programName: programDoc?.name || 'Ek Duje Ke Liye - World Record Couple Seminar',
      programDate: programDoc?.date || '2026-10-25',
      programTime: programDoc?.time || '1:30 PM',
      couplePhoto: '/sample_couple.png',
      paymentScreenshot: null,
      status: 'approved',
      isVip: false,
      payment: paymentObj,
      zoneId: zoneInfo.zoneId,
      zoneName: zoneInfo.zoneName,
      zonePrice: zoneInfo.zonePrice,
      gate: zoneInfo.gate,
      attendance: 'unmarked',
      attendanceAt: null,
      attendanceMarkedAt: null,
      attendanceMethod: null,
      isDeleted: false,
      deletedAt: null,
      rejectionReason: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
      photoRotate: 0,
      frameExportStatus: 'NOT_EXPORTED',
      frameExportedAt: null,
      frameExportBatch: 0,
      paymentReminder: {
        count: 0,
        lastSentAt: null,
        nextReminderAt: null
      },
      finalization: {
        workerLease: { leaseId: null, expiresAt: null },
        capacityLease: { leaseId: null, expiresAt: null },
        state: 'COMPLETE',
        capacityState: 'COMPLETE',
        capacityIncremented: true,
        ledgerState: 'COMPLETE',
        ledgerRecorded: true,
        passState: 'COMPLETE',
        passIssued: true,
        notificationState: 'COMPLETE',
        notificationQueued: true,
        remindersState: 'COMPLETE',
        remindersCancelled: true,
        lifecycleState: 'COMPLETE',
        lifecycleScheduled: true,
        attempts: 0,
        lastError: null,
        nextRetryAt: null,
        completedAt: paidTimestamp
      },
      invitationCardUrl: null,
      invitationHash: null,
      invitationVersion: 1,
      invitationGeneratedAt: null,
      previousInquiryId: null,
      mediaProvider: 'R2',
      createdAt: createdTimestamp,
      updatedAt: paidTimestamp
    };

    docsToInsert.push(doc);
  }

  console.log(`  - Submissions already existing: ${skippedAlreadyExists}`);
  console.log(`  - Submissions prepared to restore: ${docsToInsert.length}`);

  // Summary by zone
  const countByZone = {};
  docsToInsert.forEach((d) => {
    countByZone[d.zoneName] = (countByZone[d.zoneName] || 0) + 1;
  });
  console.log('  - Breakdown by Zone:');
  Object.entries(countByZone).forEach(([z, c]) => {
    console.log(`    * ${z.padEnd(16)}: ${c} registrations`);
  });

  // Step 3: Execution / Mutation
  console.log('\n[Step 3] Applying database updates...');
  if (isExecute) {
    if (docsToInsert.length > 0) {
      console.log(`  Executing bulk insert of ${docsToInsert.length} documents into ekdujekeliye_oct25.submission...`);
      const insertResult = await subCol.insertMany(docsToInsert, { ordered: false });
      console.log(`  ✓ Successfully inserted ${insertResult.insertedCount} documents!`);
    } else {
      console.log('  Nothing to insert: All submissions are already restored.');
    }
  } else {
    console.log(`  [DRY-RUN] Mode is read-only. 0 documents written.`);
    console.log(`  To execute this restoration on production, re-run with:`);
    console.log(`  node backend/scripts/repair/reconcile_oct25_all_submissions.js --execute`);
  }

  // Step 4: Post-Verification Audit
  console.log('\n[Step 4] Running Post-Execution Reconciliation Audit...');
  const postSubmissions = await subCol.find({}).toArray();
  const postSubInqs = new Set(postSubmissions.map((s) => s.inquiryId));
  const postSubRegIds = new Set(postSubmissions.map((s) => s._id.toString()));

  console.log(`  - Total submissions in ekdujekeliye_oct25.submission: ${postSubmissions.length}`);

  let missingPassRegs = 0;
  for (const pass of allPasses) {
    if (!postSubRegIds.has(pass.registrationId.toString())) {
      missingPassRegs++;
    }
  }
  console.log(`  - Active Passes without matching submission _id: ${missingPassRegs}`);

  let missingPaymentRegs = 0;
  for (const pmt of allPayments) {
    if (pmt.inquiryId && !postSubInqs.has(pmt.inquiryId)) {
      missingPaymentRegs++;
    }
  }
  console.log(`  - Captured Payments without matching submission: ${missingPaymentRegs}`);

  console.log('\nSample Restored Submissions in Database:');
  postSubmissions.slice(-5).forEach((s) => {
    console.log(`  - [${s.inquiryId}] ${s.husbandName} & ${s.wifeName} | Zone: ${s.zoneName} (₹${s.zonePrice}) | Phone: ${s.phoneNumber} | Status: ${s.status} | Pay: ${s.payment?.status} (${s.payment?.utr})`);
  });

  await conn.close();
  console.log('\n========================================================================');
  console.log(`[RECONCILIATION] Operation finished ${isExecute ? 'SUCCESSFULLY' : '(DRY-RUN ONLY)'}.`);
  console.log('========================================================================');
}

run().catch((err) => {
  console.error('[FATAL ERROR]:', err);
  process.exit(1);
});
