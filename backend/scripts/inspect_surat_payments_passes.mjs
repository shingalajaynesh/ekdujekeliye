import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function main() {
  const conn = await mongoose.createConnection(env.PROD_MONGO_URI, { family: 4 }).asPromise();
  const db = conn.useDb('ekdujekeliye');
  const suratInquiryIds = [
    'EKDL-MOT-001', 'EKDL-MOT-002', 'EKDL-MOT-003', 'EKDL-MOT-004', 'EKDL-MOT-005',
    'EKDL-MOT-006', 'EKDL-MOT-007', 'EKDL-MOT-008', 'EKDL-MOT-009', 'EKDL-MOT-010',
    'EKDL-MOT-011', 'EKDL-MOT-012', 'EKDL-MOT-013', 'EKDL-MOT-014', 'EKDL-MOT-015',
    'EKDL-HIR-001', 'EKDL-HIR-002', 'EKDL-WH-001', 'EKDL-WH-002',
    'EKDL-PL-001', 'EKDL-PL-002'
  ];

  const payDocs = await db.collection('payments').find({
    inquiryId: { $in: suratInquiryIds }
  }).toArray();
  console.log(`Matching payments found: ${payDocs.length}`);
  for (const p of payDocs) {
    console.log(`  - Payment ID: ${p._id}, inquiryId: ${p.inquiryId}, amount: ${p.amount}, status: ${p.status}`);
  }

  const passDocs = await db.collection('passes').find({
    inquiryId: { $in: suratInquiryIds }
  }).toArray();
  console.log(`Matching passes found: ${passDocs.length}`);
  for (const p of passDocs) {
    console.log(`  - Pass ID: ${p._id}, passId: ${p.passId}, inquiryId: ${p.inquiryId}, regId: ${p.registrationId}`);
  }

  await conn.close();
}

main().catch(console.error);
