import { MongoClient } from 'mongodb';
import fs from 'fs';

const envPath = fs.existsSync('backend/.env') ? 'backend/.env' : (fs.existsSync('.env') ? '.env' : '../backend/.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      process.env[key] = val;
    }
  }
}

function parseNames(rawName) {
  let husbandName = rawName || 'Respected Guest';
  let wifeName = 'Spouse';
  let surname = '';

  if (rawName.includes('&')) {
    const parts = rawName.split('&').map(s => s.trim());
    husbandName = parts[0] || 'Respected Guest';
    wifeName = parts[1] || 'Spouse';
  } else if (rawName.includes(' and ')) {
    const parts = rawName.split(' and ').map(s => s.trim());
    husbandName = parts[0] || 'Respected Guest';
    wifeName = parts[1] || 'Spouse';
  }

  // Extract surname
  const wParts = wifeName.split(/\s+/).filter(Boolean);
  const hParts = husbandName.split(/\s+/).filter(Boolean);
  if (wParts.length > 1) {
    surname = wParts[wParts.length - 1];
  } else if (hParts.length > 1) {
    surname = hParts[hParts.length - 1];
  }

  return { husbandName, wifeName, surname };
}

function cleanPhone(rawPhone) {
  if (!rawPhone) return '';
  const digits = String(rawPhone).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length > 10) return digits.slice(-10);
  return digits;
}

async function run() {
  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  const client = new MongoClient(uri);
  await client.connect();

  const oct25Sub = client.db('ekdujekeliye_oct25').collection('submission');
  const testOct25Sub = client.db('ekdujekeliye_test_oct25').collection('submission');
  const prodDb = client.db('ekdujekeliye');

  const guestSubs = await oct25Sub.find({
    $or: [
      { husbandName: /Respected Guest/i },
      { phoneNumber: '' },
      { phoneNumber: null }
    ]
  }).toArray();

  console.log(`Processing ${guestSubs.length} placeholder records...`);
  let updatedCount = 0;

  for (const s of guestSubs) {
    const wa = await prodDb.collection('whatsapp_messages').findOne({
      inquiryId: s.inquiryId,
      'templateParameters.customerName': { $exists: true, $ne: 'Respected Guest' }
    });

    if (wa && wa.templateParameters?.customerName) {
      const { husbandName, wifeName, surname } = parseNames(wa.templateParameters.customerName);
      const phone10 = cleanPhone(wa.recipientPhone || s.phoneNumber);
      const normalizedPhone = phone10 ? `+91${phone10}` : '';

      const updateFields = {
        husbandName,
        wifeName,
        surname,
        phoneNumber: phone10,
        husband: {
          name: husbandName,
          phone: phone10,
          normalizedPhone,
          email: `${phone10 || 'info'}@ekdujekeliye.com`,
          normalizedEmail: `${phone10 || 'info'}@ekdujekeliye.com`
        },
        wife: {
          name: wifeName,
          phone: phone10,
          normalizedPhone,
          email: `${phone10 || 'info'}@ekdujekeliye.com`,
          normalizedEmail: `${phone10 || 'info'}@ekdujekeliye.com`
        },
        updatedAt: new Date()
      };

      await oct25Sub.updateOne({ _id: s._id }, { $set: updateFields });
      await testOct25Sub.updateOne({ inquiryId: s.inquiryId }, { $set: updateFields });

      console.log(`✅ Restored ${s.inquiryId}: ${husbandName} & ${wifeName} ${surname} | Phone: ${phone10}`);
      updatedCount++;
    } else {
      console.log(`⚠️ No WhatsApp record found for ${s.inquiryId}`);
    }
  }

  console.log(`\nSuccessfully restored ${updatedCount} / ${guestSubs.length} records!`);

  // Verify EKDL-HB-0525 specifically
  const v0525 = await oct25Sub.findOne({ inquiryId: 'EKDL-HB-0525' });
  console.log('\n--- EKDL-HB-0525 Verification ---');
  console.log('Inquiry ID:', v0525.inquiryId);
  console.log('Husband:', v0525.husbandName);
  console.log('Wife:', v0525.wifeName);
  console.log('Phone:', v0525.phoneNumber);
  console.log('Status:', v0525.status);
  console.log('Payment:', v0525.payment?.provider, '₹' + v0525.payment?.amount);
  console.log('Team 100 Ambassador:', v0525.team100MemberName, '(' + v0525.team100ReferralCode + ')');

  await client.close();
}

run().catch(console.error);
