import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

// Load env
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

const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
if (!uri) {
  console.log('No Mongo URI found');
  process.exit(1);
}

const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();

const dbs = ['ekdujekeliye', 'ekdujekeliye_oct25'];

for (const dbName of dbs) {
  console.log('\n==================================================');
  console.log(`DATABASE: ${dbName}`);
  console.log('==================================================');
  const db = conn.useDb(dbName);
  const cols = await db.db.listCollections().toArray();
  console.log('Collections:', cols.map(c => c.name).join(', '));

  // Check programs / events
  const progCol = db.collection('program');
  const progs = await progCol.find({}).toArray();
  console.log(`\nPrograms (${progs.length}):`);
  for (const p of progs) {
    const zonesList = (p.zones || []).map(z => `${z.name} (Rs.${z.price}, booked:${z.bookedCouples}/${z.capacity})`).join('; ');
    console.log(`- ID: ${p.id || p._id} | Slug: ${p.slug} | Name: ${p.name} | Date: ${p.date} | Price: ${p.price} | hasZones: ${p.hasZones} | Zones: [${zonesList}]`);
  }

  // Check submissions / registrations contact shapes
  const subCol = db.collection('submission');
  const subCount = await subCol.countDocuments({});
  console.log(`\nSubmissions total count: ${subCount}`);

  const samples = await subCol.find({}).project({
    inquiryId: 1,
    phoneNumber: 1,
    'husband.phone': 1,
    'husband.email': 1,
    'wife.phone': 1,
    'wife.email': 1,
    'partner1.phone': 1,
    'partner1.email': 1,
    'partner2.phone': 1,
    'partner2.email': 1,
    email: 1,
    zoneName: 1,
    zonePrice: 1,
    gate: 1,
    status: 1,
    payment: 1,
    isVip: 1,
    createdAt: 1
  }).toArray();

  let has2Phones2Emails = 0;
  let has2Phones1Email = 0;
  let has2Phones0Email = 0;
  let has1Phone1Email = 0;
  let has1Phone0Email = 0;
  let otherShapes = 0;

  const sampleVariations = {
    twoPhonesTwoEmails: [],
    twoPhonesOneEmail: [],
    twoPhonesZeroEmails: [],
    onePhoneOneEmail: [],
    onePhoneZeroEmails: []
  };

  for (const s of samples) {
    const hPhone = s.husband?.phone || s.partner1?.phone;
    const wPhone = s.wife?.phone || s.partner2?.phone;
    const mainPhone = s.phoneNumber;
    
    const distinctPhones = new Set([hPhone, wPhone, mainPhone].filter(Boolean));
    
    const hEmail = s.husband?.email || s.partner1?.email;
    const wEmail = s.wife?.email || s.partner2?.email;
    const mainEmail = s.email;
    const distinctEmails = new Set([hEmail, wEmail, mainEmail].filter(Boolean));

    const phoneCount = distinctPhones.size;
    const emailCount = distinctEmails.size;

    const summaryObj = {
      inquiryId: s.inquiryId,
      status: s.status,
      phones: Array.from(distinctPhones).map(p => p.slice(0, 3) + '****' + p.slice(-2)),
      emails: Array.from(distinctEmails).map(e => e.split('@')[0].slice(0, 2) + '***@' + (e.split('@')[1] || '')),
      zone: s.zoneName,
      price: s.zonePrice || s.payment?.amount
    };

    if (phoneCount >= 2 && emailCount >= 2) {
      has2Phones2Emails++;
      if (sampleVariations.twoPhonesTwoEmails.length < 2) sampleVariations.twoPhonesTwoEmails.push(summaryObj);
    } else if (phoneCount >= 2 && emailCount === 1) {
      has2Phones1Email++;
      if (sampleVariations.twoPhonesOneEmail.length < 2) sampleVariations.twoPhonesOneEmail.push(summaryObj);
    } else if (phoneCount >= 2 && emailCount === 0) {
      has2Phones0Email++;
      if (sampleVariations.twoPhonesZeroEmails.length < 2) sampleVariations.twoPhonesZeroEmails.push(summaryObj);
    } else if (phoneCount === 1 && emailCount >= 1) {
      has1Phone1Email++;
      if (sampleVariations.onePhoneOneEmail.length < 2) sampleVariations.onePhoneOneEmail.push(summaryObj);
    } else if (phoneCount === 1 && emailCount === 0) {
      has1Phone0Email++;
      if (sampleVariations.onePhoneZeroEmails.length < 2) sampleVariations.onePhoneZeroEmails.push(summaryObj);
    } else {
      otherShapes++;
    }
  }

  console.log('\nContact Variations Breakdown:');
  console.log(`- 2 distinct phones, 2 emails: ${has2Phones2Emails}`);
  console.log(`- 2 distinct phones, 1 email: ${has2Phones1Email}`);
  console.log(`- 2 distinct phones, 0 emails: ${has2Phones0Email}`);
  console.log(`- 1 distinct phone, 1+ emails: ${has1Phone1Email}`);
  console.log(`- 1 distinct phone, 0 emails: ${has1Phone0Email}`);
  console.log(`- Other shapes: ${otherShapes}`);

  console.log('\nSample Shape Examples (Masked):');
  console.log('2 Phones, 2 Emails:', JSON.stringify(sampleVariations.twoPhonesTwoEmails, null, 2));
  console.log('2 Phones, 1 Email:', JSON.stringify(sampleVariations.twoPhonesOneEmail, null, 2));
  console.log('2 Phones, 0 Emails:', JSON.stringify(sampleVariations.twoPhonesZeroEmails, null, 2));
  console.log('1 Phone, 1 Email:', JSON.stringify(sampleVariations.onePhoneOneEmail, null, 2));
  console.log('1 Phone, 0 Emails:', JSON.stringify(sampleVariations.onePhoneZeroEmails, null, 2));

  // Check passes
  const passCol = db.collection('passes');
  const passCount = await passCol.countDocuments({});
  console.log(`\nPasses count in ${dbName}: ${passCount}`);

  // Check scan records
  const scanCol = db.collection('scan_records');
  const scanCount = await scanCol.countDocuments({});
  console.log(`Scan records count in ${dbName}: ${scanCount}`);

  // Check settings
  const setCol = db.collection('setting');
  const setDoc = await setCol.findOne({});
  if (setDoc) {
    console.log(`Setting keys: upiId=${setDoc.upiId}, upiIds=${JSON.stringify(setDoc.upiIds)}, brandName=${setDoc.brandName}, supportPhone=${setDoc.supportPhone}`);
  }
}

await conn.close();
console.log('\nAudit complete.');
