import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Parse env
const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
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

console.log('Connected to MongoDB. Starting full reconciliation audit for Oct 25 Mega Seminar...\n');

// 1. Fetch all submissions in octDb
const allOctSubs = await octDb.collection('submission').find({}).toArray();
const octSubInquiryIds = new Set(allOctSubs.map(s => s.inquiryId));
const octSubObjIds = new Set(allOctSubs.map(s => s._id.toString()));
console.log(`Total submissions in ekdujekeliye_oct25.submission: ${allOctSubs.length}`);

// 2. Fetch all captured payments in octDb
const allCapturedPayments = await octDb.collection('payments').find({ status: 'captured' }).toArray();
console.log(`Total captured payments in ekdujekeliye_oct25.payments: ${allCapturedPayments.length}`);

// 3. Fetch all active passes for Oct 25 in priDb
const allOctPasses = await priDb.collection('passes').find({
  $or: [
    { eventId: 'prog-25oct-mega-seminar-2026' },
    { eventId: 'couple-seminar-25-october-2026' }
  ],
  status: { $ne: 'CANCELLED' }
}).toArray();
console.log(`Total active passes in ekdujekeliye.passes for Oct 25: ${allOctPasses.length}`);

// 4. Check Program bookedInquiryIds
const octProgram = await octDb.collection('program').findOne({
  $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'couple-seminar-25-october-2026' }]
});
const allBookedInquiryIds = new Set();
(octProgram?.zones || []).forEach(z => {
  (z.bookedInquiryIds || []).forEach(id => allBookedInquiryIds.add(id));
});
console.log(`Total unique bookedInquiryIds in octDb.program zones: ${allBookedInquiryIds.size}`);

// FIND DISCREPANCIES:
// A. Payments with captured status whose inquiryId is MISSING from octDb.submission
console.log('\n========================================================================');
console.log('AUDIT A: Captured Payments with MISSING Submission in ekdujekeliye_oct25');
console.log('========================================================================');
const missingSubFromPayments = [];
for (const pmt of allCapturedPayments) {
  if (pmt.inquiryId && !octSubInquiryIds.has(pmt.inquiryId)) {
    missingSubFromPayments.push(pmt);
  }
}
console.log(`Found ${missingSubFromPayments.length} captured payments with missing submission:`);
missingSubFromPayments.forEach(p => {
  console.log(`  - InquiryId: ${p.inquiryId} | PaymentId: ${p.paymentId} | OrderId: ${p.orderId} | Amount: ₹${p.amount} | Contact: ${p.rawResponse?.contact} | Email: ${p.rawResponse?.email} | CapturedAt: ${p.capturedAt || p.createdAt}`);
});

// B. Active Passes whose inquiryId is MISSING from octDb.submission
console.log('\n========================================================================');
console.log('AUDIT B: Active Passes with MISSING Submission in ekdujekeliye_oct25');
console.log('========================================================================');
const missingSubFromPasses = [];
for (const pass of allOctPasses) {
  if (pass.inquiryId && !octSubInquiryIds.has(pass.inquiryId)) {
    missingSubFromPasses.push(pass);
  }
}
console.log(`Found ${missingSubFromPasses.length} active passes with missing submission:`);
missingSubFromPasses.forEach(pass => {
  console.log(`  - PassId: ${pass.passId} | InquiryId: ${pass.inquiryId} | RegId: ${pass.registrationId} | Status: ${pass.status} | IssuedAt: ${pass.issuedAt}`);
});

// C. Booked seats in program whose inquiryId is MISSING from octDb.submission
console.log('\n========================================================================');
console.log('AUDIT C: Program Booked Seats with MISSING Submission');
console.log('========================================================================');
const missingSubFromBooked = [];
for (const id of allBookedInquiryIds) {
  if (!octSubInquiryIds.has(id)) {
    missingSubFromBooked.push(id);
  }
}
console.log(`Found ${missingSubFromBooked.length} booked inquiryIds with missing submission:`, missingSubFromBooked);

// D. Check if any Oct 25 submissions were accidentally saved in priDb.submission
console.log('\n========================================================================');
console.log('AUDIT D: Oct 25 Submissions accidentally saved in primary DB (ekdujekeliye)');
console.log('========================================================================');
const accidentalPriSubs = await priDb.collection('submission').find({
  $or: [
    { programId: 'prog-25oct-mega-seminar-2026' },
    { programId: 'couple-seminar-25-october-2026' },
    { programDate: '2026-10-25' },
    { programDate: '25-10-2026' }
  ],
  isDeleted: { $ne: true }
}).toArray();
console.log(`Found ${accidentalPriSubs.length} submissions for Oct 25 in priDb:`);
accidentalPriSubs.forEach(s => {
  console.log(`  - InquiryId: ${s.inquiryId} | ${s.husbandName} & ${s.wifeName} | Status: ${s.status} | Payment: ${s.payment?.status} | InOctDb: ${octSubInquiryIds.has(s.inquiryId)}`);
});

// E. Check Pass.registrationId alignment: does pass.registrationId match sub._id?
console.log('\n========================================================================');
console.log('AUDIT E: Pass RegistrationId vs Submission _id Misalignment');
console.log('========================================================================');
let misalignedPasses = 0;
for (const pass of allOctPasses) {
  if (pass.registrationId && !octSubObjIds.has(pass.registrationId.toString())) {
    // Check if the inquiryId matches a submission with a DIFFERENT _id
    const matchingSub = allOctSubs.find(s => s.inquiryId === pass.inquiryId);
    if (matchingSub) {
      console.log(`  ⚠️ MISMATCH: Pass ${pass.passId} (${pass.inquiryId}) points to regId ${pass.registrationId}, but submission _id is ${matchingSub._id}`);
      misalignedPasses++;
    }
  }
}
console.log(`Total misaligned pass registration IDs: ${misalignedPasses}`);

// F. Check WhatsApp conversations for Oct 25: are there conversations with missing submission?
console.log('\n========================================================================');
console.log('AUDIT F: WhatsApp Conversations with Missing Submission');
console.log('========================================================================');
const waConvs = await priDb.collection('whatsapp_conversations').find({
  eventId: 'prog-25oct-mega-seminar-2026'
}).toArray();
const missingSubFromWa = [];
for (const conv of waConvs) {
  if (conv.inquiryId && !octSubInquiryIds.has(conv.inquiryId)) {
    missingSubFromWa.push(conv);
  }
}
console.log(`Found ${missingSubFromWa.length} WhatsApp conversations with missing submission:`);
missingSubFromWa.forEach(w => {
  console.log(`  - InquiryId: ${w.inquiryId} | Customer: ${w.customerName} | Phone: ${w.phone} | RegId: ${w.registrationId}`);
});

await conn.close();
console.log('\nAudit complete.');
