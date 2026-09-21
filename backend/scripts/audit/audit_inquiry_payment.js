import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Load env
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

const targetInquiryId = process.argv[2] || 'EKDL-BL-009';
const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;

async function searchAll() {
  const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
  const dbs = ['ekdujekeliye', 'ekdujekeliye_oct25', 'ekdujekeliye_test', 'ekdujekeliye_test_oct25'];
  
  let foundRecords = [];

  for (const dbName of dbs) {
    const dbConn = conn.useDb(dbName);
    const collections = await dbConn.db.listCollections().toArray();
    const collNames = collections.map(c => c.name);

    // Search in any collection that might hold submissions / registrations
    for (const cName of collNames) {
      const coll = dbConn.db.collection(cName);
      const docs = await coll.find({
        $or: [
          { inquiryId: new RegExp('^' + targetInquiryId + '$', 'i') },
          { phoneNumber: '9879892172' },
          { 'payment.razorpayOrderId': targetInquiryId },
          { orderId: targetInquiryId },
          { paymentId: targetInquiryId }
        ]
      }).toArray();

      if (docs.length > 0) {
        console.log(`\n================== FOUND IN DB: [${dbName}] -> COLLECTION: [${cName}] ==================`);
        for (const d of docs) {
          console.log(JSON.stringify(d, null, 2));
          foundRecords.push({ dbName, cName, doc: d });
        }
      }
    }
  }

  // Also search for phone number in all collections of all dbs to be 100% thorough
  console.log('\n--- Summary of Search for EKDL-BL-009 / 9879892172 ---');
  console.log(`Total matched records across all DBs: ${foundRecords.length}`);

  await conn.close();
  process.exit(0);
}

searchAll().catch(e => {
  console.error(e);
  process.exit(1);
});
