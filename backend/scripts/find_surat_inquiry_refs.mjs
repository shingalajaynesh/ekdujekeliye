import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function main() {
  const conn = await mongoose.createConnection(env.PROD_MONGO_URI, { family: 4 }).asPromise();
  const db = conn.useDb('ekdujekeliye');
  const cols = await db.listCollections();

  const suratInquiryIds = [
    'EKDL-MOT-001', 'EKDL-MOT-002', 'EKDL-MOT-003', 'EKDL-MOT-004', 'EKDL-MOT-005',
    'EKDL-MOT-006', 'EKDL-MOT-007', 'EKDL-MOT-008', 'EKDL-MOT-009', 'EKDL-MOT-010',
    'EKDL-MOT-011', 'EKDL-MOT-012', 'EKDL-MOT-013', 'EKDL-MOT-014', 'EKDL-MOT-015',
    'EKDL-HIR-001', 'EKDL-HIR-002', 'EKDL-WH-001', 'EKDL-WH-002',
    'EKDL-PL-001', 'EKDL-PL-002'
  ];

  console.log('Searching for references to Surat EKDL-* inquiry IDs across all collections...');
  for (const col of cols) {
    const c = db.collection(col.name);
    const count = await c.countDocuments({
      $or: [
        { inquiryId: { $in: suratInquiryIds } },
        { registrationId: { $in: suratInquiryIds } },
        { passId: { $in: suratInquiryIds } }
      ]
    });
    if (count > 0) {
      console.log(`Found ${count} matching docs in collection: "${col.name}"`);
    }
  }

  await conn.close();
}

main().catch(console.error);
