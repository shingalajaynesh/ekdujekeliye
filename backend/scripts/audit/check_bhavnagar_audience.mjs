import { MongoClient } from 'mongodb';
import fs from 'fs';

const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;

async function run() {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db('ekdujekeliye');

  console.log('--- Connected to DB ---');
  const prog = await db.collection('program').findOne({
    $or: [{ id: 'prog-2026-09-19' }, { date: '2026-09-19' }]
  });
  console.log('Program:', { id: prog?.id, name: prog?.name, date: prog?.date, city: prog?.city });

  const statuses = await db.collection('submission').aggregate([
    { $match: { $or: [{ programId: 'prog-2026-09-19' }, { programDate: '2026-09-19' }] } },
    { $group: { _id: '$status', count: { $sum: 1 } } }
  ]).toArray();
  console.log('Status breakdown for 2026-09-19 in submission:', statuses);

  // Check unique phone numbers
  const docs = await db.collection('submission').find({
    $or: [{ programId: 'prog-2026-09-19' }, { programDate: '2026-09-19' }]
  }).toArray();

  const phoneMap = new Map();
  let invalidPhones = 0;
  let optOutCount = 0;
  const statusStats = {
    approved: 0,
    pending: 0,
    rejected: 0,
    other: 0
  };

  docs.forEach(d => {
    const raw = d.phoneNumber || '';
    const clean = String(raw).replace(/\D/g, '').slice(-10);
    if (d.whatsappOptOutAt) {
      optOutCount++;
    }
    const stat = ['approved', 'pending', 'rejected'].includes(d.status) ? d.status : 'other';
    statusStats[stat] = (statusStats[stat] || 0) + 1;

    if (!clean || clean.length !== 10 || /^0{10}$/.test(clean) || /^1{10}$/.test(clean)) {
      invalidPhones++;
    } else {
      if (!phoneMap.has(clean)) {
        const hName = (d.husbandName || '').trim();
        const wName = (d.wifeName || '').trim();
        let displayName = 'દોસ્ત';
        if (hName && wName) {
          displayName = `${hName} & ${wName}`;
        } else if (hName) {
          displayName = hName;
        } else if (wName) {
          displayName = wName;
        }
        phoneMap.set(clean, {
          name: displayName,
          husbandName: hName,
          wifeName: wName,
          phone: clean,
          status: d.status,
          inquiryId: d.inquiryId,
          optOut: !!d.whatsappOptOutAt
        });
      }
    }
  });

  console.log('Total documents in DB:', docs.length);
  console.log('Status breakdown (docs):', statusStats);
  console.log('Unique valid phone numbers:', phoneMap.size);
  console.log('Invalid phones:', invalidPhones);
  console.log('Opted out of WhatsApp:', optOutCount);

  // CSV Comparison
  const csvCandidates = ['../CSV/bhavnagar_contacts.csv', 'CSV/bhavnagar_contacts.csv'];
  const resolvedCsv = csvCandidates.find(p => fs.existsSync(p));
  let csvPhones = new Set();
  if (resolvedCsv) {
    const csvContent = fs.readFileSync(resolvedCsv, 'utf8');
    csvContent.split(/\r?\n/).forEach(line => {
      const parts = line.split(',');
      const raw = parts[2] || '';
      const clean = raw.replace(/\D/g, '').slice(-10);
      if (clean.length === 10 && !/^0{10}$/.test(clean)) {
        csvPhones.add(clean);
      }
    });
  }

  const dbPhones = new Set(phoneMap.keys());
  let overlap = 0;
  for (const p of csvPhones) {
    if (dbPhones.has(p)) overlap++;
  }
  const combined = new Set([...dbPhones, ...csvPhones]);

  const META_MKT_RATE = 0.82; // ₹0.82 base
  const META_MKT_GST = 0.9676; // ₹0.97 with 18% GST

  console.log('\n====================================================');
  console.log('BHAVNAGAR AUDIENCE & COST REPORT');
  console.log('====================================================');
  console.log(`1. Database Bhavnagar 19-Sep Inquiries/Submissions:`);
  console.log(`   - Approved : ${statusStats.approved}`);
  console.log(`   - Pending  : ${statusStats.pending}`);
  console.log(`   - Rejected : ${statusStats.rejected}`);
  console.log(`   - Total Submissions : ${docs.length}`);
  console.log(`   - Unique DB Phone Numbers : ${dbPhones.size}`);
  console.log(`   - DB Cost Estimate (Base) : ₹${(dbPhones.size * META_MKT_RATE).toFixed(2)}`);
  console.log(`   - DB Cost Estimate (18% GST): ₹${(dbPhones.size * META_MKT_GST).toFixed(2)}`);
  console.log('----------------------------------------------------');
  console.log(`2. CSV File (bhavnagar_contacts.csv):`);
  console.log(`   - Unique CSV Contacts: ${csvPhones.size}`);
  console.log(`   - Overlap with DB: ${overlap}`);
  console.log(`   - New Contacts in CSV only: ${csvPhones.size - overlap}`);
  console.log('----------------------------------------------------');
  console.log(`3. Combined Total (DB + CSV deduplicated):`);
  console.log(`   - Total Unique Contacts: ${combined.size}`);
  console.log(`   - Total Cost Estimate (Base): ₹${(combined.size * META_MKT_RATE).toFixed(2)}`);
  console.log(`   - Total Cost Estimate (18% GST): ₹${(combined.size * META_MKT_GST).toFixed(2)}`);
  console.log('====================================================\n');

  await client.close();
}

run().catch(console.error);
