import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Read .env if not loaded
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

async function checkBhavnagar() {
  const isProd = process.argv.includes('--prod');
  const uri = isProd ? process.env.PROD_MONGO_URI : process.env.MONGO_URI;
  if (!uri) {
    console.error('No URI found');
    process.exit(1);
  }

  const maskedUri = uri.replace(/:\/\/.*@/, '://***:***@');
  console.log(`[Audit] Target Environment: ${isProd ? 'PRODUCTION' : 'TEST'}`);
  console.log(`[Audit] Connecting to: ${maskedUri}`);

  await mongoose.connect(uri, { family: 4 });
  const db = mongoose.connection.db;

  const cols = await db.listCollections().toArray();
  const colNames = cols.map(c => c.name);
  console.log('Collections in DB:', colNames);

  // Look for programs / events
  let eventDocs = [];
  if (colNames.includes('events')) {
    const evs = await db.collection('events').find({}).toArray();
    console.log(`Found ${evs.length} in 'events' collection:`);
    evs.forEach(e => console.log(`  - ID: "${e.id}" | Name: "${e.name}" | Date: "${e.date}" | Status: "${e.status}"`));
    eventDocs.push(...evs);
  }
  if (colNames.includes('programs')) {
    const prs = await db.collection('programs').find({}).toArray();
    console.log(`Found ${prs.length} in 'programs' collection:`);
    prs.forEach(p => console.log(`  - ID: "${p.id}" | Name: "${p.name}" | Date: "${p.date}" | Status: "${p.status}"`));
    eventDocs.push(...prs);
  }
  if (colNames.includes('program')) {
    const prs = await db.collection('program').find({}).toArray();
    console.log(`Found ${prs.length} in 'program' collection:`);
    prs.forEach(p => console.log(`  - ID: "${p.id}" | Name: "${p.name}" | Date: "${p.date}" | Status: "${p.status}"`));
    eventDocs.push(...prs);
  }

  // Determine submission collection
  let subColName = 'submissions';
  if (colNames.includes('submission')) subColName = 'submission';
  else if (colNames.includes('registrations')) subColName = 'registrations';
  else if (colNames.includes('submissions')) subColName = 'submissions';

  console.log(`\nUsing collection for registrations/submissions: "${subColName}"`);

  // Find Bhavnagar events
  const bhavnagarEvents = eventDocs.filter(e => 
    (e.name && /bhavnagar/i.test(e.name)) ||
    (e.id && /bhavnagar/i.test(e.id)) ||
    (e.id && e.id === 'prog-2026-09-19') ||
    (e.date && /2026-09-19/.test(e.date))
  );

  console.log('\nMatched Bhavnagar Events:', bhavnagarEvents.map(e => ({ id: e.id, name: e.name, date: e.date })));

  const progIds = Array.from(new Set([
    ...bhavnagarEvents.map(e => e.id),
    'prog-2026-09-19',
    'bhavnagar-seminar',
    'prog-bhavnagar-2026'
  ]));

  const filter = {
    $or: [
      { programId: { $in: progIds } },
      { programName: /bhavnagar/i }
    ]
  };

  const totalRegs = await db.collection(subColName).countDocuments(filter);
  console.log(`\nTotal registrations matching Bhavnagar: ${totalRegs}`);

  // Breakdown by frameExportStatus & payment status
  const breakdown = await db.collection(subColName).aggregate([
    { $match: filter },
    {
      $group: {
        _id: {
          programId: '$programId',
          frameExportStatus: '$frameExportStatus',
          status: '$status',
          payStatus: '$payment.status'
        },
        count: { $sum: 1 }
      }
    },
    { $sort: { count: -1 } }
  ]).toArray();

  console.log('\nBreakdown for Bhavnagar:');
  console.log(JSON.stringify(breakdown, null, 2));

  // Find exported records
  const exported = await db.collection(subColName).find({
    ...filter,
    frameExportStatus: 'EXPORTED'
  }).sort({ frameExportedAt: -1 }).toArray();

  console.log(`\nTotal currently EXPORTED records for Bhavnagar: ${exported.length}`);
  if (exported.length > 0) {
    console.log(`Exported records details (${exported.length}):`);
    exported.forEach((s, idx) => {
      console.log(`[${idx + 1}] ID: ${s.inquiryId} | Name: ${s.husbandName} & ${s.wifeName} | Status: ${s.status} | Pay: ${s.payment?.status} | ExportedAt: ${s.frameExportedAt} | Photo: ${s.couplePhoto ? s.couplePhoto.substring(0, 50) : 'none'}`);
    });
  }

  // Also check all registrations across the collection that were exported today (Sept 17, 2026)
  const todayExported = await db.collection(subColName).find({
    frameExportStatus: 'EXPORTED',
    frameExportedAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
  }).sort({ frameExportedAt: -1 }).toArray();

  console.log(`\nTotal records marked EXPORTED in last 24h across entire DB: ${todayExported.length}`);
  if (todayExported.length > 0 && todayExported.length !== exported.length) {
    todayExported.forEach((s, idx) => {
      console.log(`[${idx + 1}] Prog: ${s.programId} | ID: ${s.inquiryId} | Name: ${s.husbandName} & ${s.wifeName} | ExportedAt: ${s.frameExportedAt}`);
    });
  }

  await mongoose.disconnect();
  process.exit(0);
}

checkBhavnagar().catch(err => {
  console.error('Audit failed:', err);
  process.exit(1);
});
