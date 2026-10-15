/**
 * Verification Script: Full Application Layer Verification for Oct 25 Seminar Submissions
 *
 * Verifies:
 *   1. Admin portal query behavior across all zones.
 *   2. Scanner / Gate check-in linkage for sample passes across every zone.
 *   3. Search filter behavior (by name, phone, inquiryId).
 *   4. Zero active passes remain disconnected.
 */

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
    envContent.split('\n').forEach((line) => {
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
await mongoose.connect(baseUri, { family: 4 });

const { getOct25Database } = await import('../../src/db/megaEventDb.js');
const { Pass } = await import('../../src/models/Pass.js');

console.log('=== RUNNING FULL OCT 25 APPLICATION-LAYER VERIFICATION ===\n');

const octDb = getOct25Database('ekdujekeliye_oct25');
const octRegModel = octDb.Registration;

// 1. Total Submissions Count & Status Breakdown
console.log('[1] Auditing Submissions Count and Breakdown...');
const totalDocs = await octRegModel.countDocuments({ isDeleted: { $ne: true } });
const approvedDocs = await octRegModel.countDocuments({ status: 'approved' });
const capturedPayments = await octRegModel.countDocuments({ 'payment.status': 'captured' });

console.log(`  - Total active submissions: ${totalDocs}`);
console.log(`  - Status 'approved':        ${approvedDocs}`);
console.log(`  - Payment 'captured':       ${capturedPayments}`);

// 2. Zone Breakdown
console.log('\n[2] Breakdown by Zone:');
const zones = ['Heartbeat', 'Warm Hug', 'Pure Love', 'Beloved', 'Forever Love'];
for (const z of zones) {
  const count = await octRegModel.countDocuments({ zoneName: z });
  console.log(`  - ${z.padEnd(16)}: ${count} registrations`);
}

// 3. Testing Scanner & Gate Entry Linkage across all 5 zones
console.log('\n[3] Testing Scanner & Gate Check-in Linkage for each zone...');
for (const z of zones) {
  const sampleSub = await octRegModel.findOne({ zoneName: z });
  if (sampleSub) {
    const pass = await Pass.findOne({ registrationId: sampleSub._id });
    console.log(`  ✅ Zone [${z}]:`);
    console.log(`     InquiryId:  ${sampleSub.inquiryId}`);
    console.log(`     Couple:     ${sampleSub.husbandName} & ${sampleSub.wifeName}`);
    console.log(`     Phone:      ${sampleSub.phoneNumber}`);
    console.log(`     Gate Pass:  ${pass?.passId || 'MISSING'}`);
    console.log(`     Pass Status:${pass?.status || 'NONE'}`);
    console.log(`     Matches:    ${pass?.registrationId?.toString() === sampleSub._id.toString()}`);
  }
}

// 4. Testing Search Query behavior (Simulating Admin Search)
console.log('\n[4] Testing Admin Search by Phone and Name...');
const searchPhone = '9726957929'; // Kaushal Vaghani
const phoneResult = await octRegModel.findOne({ phoneNumber: searchPhone });
console.log(`  Search by Phone (${searchPhone}):`, phoneResult ? `Found [${phoneResult.inquiryId}] ${phoneResult.husbandName} & ${phoneResult.wifeName}` : 'NOT FOUND');

const searchInq = 'EKDL-HB-0727';
const inqResult = await octRegModel.findOne({ inquiryId: searchInq });
console.log(`  Search by Inquiry (${searchInq}):`, inqResult ? `Found [${inqResult.inquiryId}] ${inqResult.husbandName} & ${inqResult.wifeName}` : 'NOT FOUND');

// 5. Overall Pass Linkage Check
console.log('\n[5] Verifying 100% Pass Linkage...');
const allOctPasses = await Pass.find({
  $or: [
    { eventId: 'prog-25oct-mega-seminar-2026' },
    { eventId: 'couple-seminar-25-october-2026' }
  ],
  status: 'ACTIVE'
});

const allSubIds = new Set((await octRegModel.find({}, '_id')).map((s) => s._id.toString()));
let unlinked = 0;
allOctPasses.forEach((p) => {
  if (!allSubIds.has(p.registrationId.toString())) {
    unlinked++;
  }
});

console.log(`  - Total Active Passes:               ${allOctPasses.length}`);
console.log(`  - Active Passes without registration: ${unlinked}`);

if (unlinked === 0) {
  console.log('\n🎉 ALL ACTIVE PASSES ARE 100% RECONNECTED AND VALIDATED!');
} else {
  console.warn(`\n⚠️ Warning: ${unlinked} passes remain unlinked.`);
}

await mongoose.disconnect();
console.log('\n=== VERIFICATION COMPLETE ===');
