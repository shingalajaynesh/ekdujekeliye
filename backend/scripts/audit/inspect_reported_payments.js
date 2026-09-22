import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Parse env using fs
try {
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
} catch (e) {}

const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;

if (!uri) {
  console.error('No Mongo URI found.');
  process.exit(1);
}

const targets = {
  phones: ['9909095744', '8490840585', '8888100418'],
  utrs: ['663017522944', '626415460733', '662806599281'],
  razorpayIds: ['pay_TeeD2k5BZjX05Q', 'pay_TdwXNTvW1MqVIo'],
  emails: ['moradiya.akshar@gmail.com', 'samruddhiagrawal1997@gmail.com']
};

async function inspect() {
  console.log('Connecting to database...');
  const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();
  
  const dbs = ['ekdujekeliye_oct25', 'ekdujekeliye'];

  for (const dbName of dbs) {
    console.log(`\n======================================================`);
    console.log(`CHECKING DATABASE: ${dbName}`);
    console.log(`======================================================`);
    const db = conn.useDb(dbName);

    // 1. Check submissions
    console.log('\n--- Checking submissions / registrations ---');
    const submissionColl = db.collection('submission');
    const regMatches = await submissionColl.find({
      $or: [
        { phoneNumber: { $in: targets.phones } },
        { 'husband.phone': { $in: targets.phones } },
        { 'husband.normalizedPhone': { $in: targets.phones } },
        { 'wife.phone': { $in: targets.phones } },
        { 'wife.normalizedPhone': { $in: targets.phones } },
        { 'husband.email': { $in: targets.emails } },
        { 'wife.email': { $in: targets.emails } },
        { 'payment.razorpayPaymentId': { $in: targets.razorpayIds } },
        { 'payment.utr': { $in: targets.utrs } }
      ]
    }).toArray();

    console.log(`Found ${regMatches.length} matching submissions:`);
    for (const reg of regMatches) {
      console.log(JSON.stringify({
        _id: reg._id,
        inquiryId: reg.inquiryId,
        husbandName: reg.husbandName,
        wifeName: reg.wifeName,
        phoneNumber: reg.phoneNumber,
        programId: reg.programId,
        zoneName: reg.zoneName,
        zonePrice: reg.zonePrice,
        status: reg.status,
        payment: reg.payment,
        promoCode: reg.promoCode,
        createdAt: reg.createdAt,
        updatedAt: reg.updatedAt
      }, null, 2));
    }

    // 2. Check payments collection
    console.log('\n--- Checking payments collection ---');
    const paymentColl = db.collection('payments');
    const pmtMatches = await paymentColl.find({
      $or: [
        { paymentId: { $in: [...targets.razorpayIds, ...targets.utrs] } },
        { orderId: { $in: targets.razorpayIds } },
        { 'rawResponse.utr': { $in: targets.utrs } },
        { 'rawResponse.id': { $in: targets.razorpayIds } },
        { 'rawResponse.email': { $in: targets.emails } },
        { 'rawResponse.contact': { $in: targets.phones.map(p => '+91' + p).concat(targets.phones) } }
      ]
    }).toArray();

    console.log(`Found ${pmtMatches.length} matching payments:`);
    for (const pmt of pmtMatches) {
      console.log(JSON.stringify({
        _id: pmt._id,
        paymentId: pmt.paymentId,
        orderId: pmt.orderId,
        inquiryId: pmt.inquiryId,
        eventId: pmt.eventId,
        amount: pmt.amount,
        status: pmt.status,
        method: pmt.method,
        provider: pmt.provider,
        capturedAt: pmt.capturedAt,
        createdAt: pmt.createdAt,
        rawResponseSummary: {
          id: pmt.rawResponse?.id,
          email: pmt.rawResponse?.email,
          contact: pmt.rawResponse?.contact,
          utr: pmt.rawResponse?.utr || pmt.rawResponse?.acquirer_data?.rrn || pmt.rawResponse?.acquirer_data?.upi_transaction_id,
          method: pmt.rawResponse?.method
        }
      }, null, 2));
    }

    // 3. Check passes collection
    console.log('\n--- Checking passes collection ---');
    const passColl = db.collection('passes');
    if (regMatches.length > 0) {
      const inqIds = regMatches.map(r => r.inquiryId);
      const passMatches = await passColl.find({ inquiryId: { $in: inqIds } }).toArray();
      console.log(`Found ${passMatches.length} matching passes:`);
      for (const pass of passMatches) {
        console.log(JSON.stringify({
          _id: pass._id,
          inquiryId: pass.inquiryId,
          eventId: pass.eventId,
          status: pass.status,
          passUrl: pass.passUrl,
          tier: pass.tier,
          gate: pass.gate,
          seatInfo: pass.seatInfo
        }, null, 2));
      }
    }
  }

  await conn.close();
  console.log('\nDone inspecting.');
}

inspect().catch(err => {
  console.error('Error during inspect:', err);
  process.exit(1);
});
