import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

try {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const k = trimmed.slice(0, idx).trim();
        const v = trimmed.slice(idx + 1).trim();
        if (!process.env[k]) process.env[k] = v;
      }
    }
  }
} catch (e) {}

async function checkBhavnagarBatches() {
  const uri = process.env.PROD_MONGO_URI;
  await mongoose.connect(uri, { family: 4 });
  const db = mongoose.connection.db;

  const countSubmission = await db.collection('submission').countDocuments();
  const countSubmissions = await db.collection('submissions').countDocuments();
  console.log(`Counts -> submission: ${countSubmission}, submissions: ${countSubmissions}`);

  const colName = countSubmission > 0 ? 'submission' : 'submissions';
  const col = db.collection(colName);

  // Find all programs in db
  const programsInCol = await col.distinct('programId');
  console.log('Distinct programIds in', colName, ':', programsInCol);

  const bhavnagarProgIds = programsInCol.filter(p => /bhavnagar|2026-09-19/i.test(p));
  console.log('Bhavnagar candidate programIds:', bhavnagarProgIds);

  for (const pid of bhavnagarProgIds) {
    console.log(`\n=================== Program: ${pid} ===================`);
    const total = await col.countDocuments({ programId: pid });
    console.log(`Total count: ${total}`);

    // Status breakdown
    const statusCounts = await col.aggregate([
      { $match: { programId: pid } },
      { $group: { _id: { frameExportStatus: '$frameExportStatus', status: '$status', pay: '$payment.status' }, count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]).toArray();
    console.log('Status breakdown:', statusCounts);

    // Group by frameExportedAt
    const batchCounts = await col.aggregate([
      { $match: { programId: pid, frameExportStatus: 'EXPORTED' } },
      { $group: {
          _id: '$frameExportedAt',
          count: { $sum: 1 },
          firstId: { $min: '$inquiryId' },
          lastId: { $max: '$inquiryId' }
        }
      },
      { $sort: { _id: -1 } }
    ]).toArray();
    console.log('\nEXPORTED batches by frameExportedAt:');
    batchCounts.forEach(b => {
      console.log(`  Date: ${b._id} | Count: ${b.count} | Range: ${b.firstId} to ${b.lastId}`);
    });

    // Find all records exported on Sept 16 and Sept 17
    const recentExported = await col.find({
      programId: pid,
      frameExportStatus: 'EXPORTED'
    }).sort({ frameExportedAt: -1 }).toArray();

    console.log(`\nTotal exported in ${pid}: ${recentExported.length}`);
    if (recentExported.length > 0) {
      console.log('Latest 15 exported:');
      recentExported.slice(0, 15).forEach(s => {
        console.log(`    ${s.inquiryId} | ${s.husbandName} & ${s.wifeName} | ExportedAt: ${s.frameExportedAt} | Status: ${s.status} | Pay: ${s.payment?.status}`);
      });
    }

    // Let's check unprinted records
    const unprinted = await col.find({
      programId: pid,
      $or: [
        { frameExportStatus: 'NOT_EXPORTED' },
        { frameExportStatus: null },
        { frameExportStatus: { $exists: false } }
      ]
    }).sort({ inquiryId: 1 }).toArray();
    console.log(`\nTotal Unprinted in ${pid}: ${unprinted.length}`);
    if (unprinted.length > 0) {
      console.log('Sample Unprinted (first 5):');
      unprinted.slice(0, 5).forEach(s => {
        console.log(`    ${s.inquiryId} | ${s.husbandName} & ${s.wifeName} | ExportedAt: ${s.frameExportedAt} | Status: ${s.status} | Pay: ${s.payment?.status}`);
      });
    }
  }

  await mongoose.disconnect();
  process.exit(0);
}

checkBhavnagarBatches().catch(console.error);
