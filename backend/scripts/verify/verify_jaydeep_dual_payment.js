/**
 * Verification Script: Test Jaydeep Vekariya Team 100 Cash Quota & Razorpay Online Dual Modes
 */

import { MongoClient } from 'mongodb';
import fs from 'fs';
import path from 'path';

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

import mongoose from 'mongoose';

async function run() {
  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI is missing');

  await mongoose.connect(uri);
  console.log('Connected to Mongoose.');

  const client = new MongoClient(uri);
  await client.connect();
  console.log('Connected to MongoDB.');

  const db = client.db('ekdujekeliye');
  const teamCol = db.collection('team100_members');
  const trackingCol = db.collection('tracking_links');
  const regCol = db.collection('registrations');

  console.log('\n--- 1. Checking Jaydeep in team100_members ---');
  const member = await teamCol.findOne({ referralCode: 'JAYDEEP' });
  if (!member) {
    throw new Error('❌ Jaydeep Vekariya not found in team100_members!');
  }
  console.log(`✅ Jaydeep Vekariya found: name="${member.name}", quota=${member.allocatedSeats || member.targetCount}, status=${member.status}`);

  console.log('\n--- 2. Checking Jaydeep in tracking_links ---');
  const trackLink = await trackingCol.findOne({ code: 'JAYDEEP' });
  if (!trackLink) {
    throw new Error('❌ Jaydeep not found in tracking_links!');
  }
  console.log(`✅ Jaydeep tracking link found: name="${trackLink.name}", targetPrice=₹${trackLink.targetPrice}, status=${trackLink.status}`);

  console.log('\n--- 3. Testing Registration Service Logic in Isolation ---');
  // Dynamically import registration.service
  const { registrationService } = await import('../../src/modules/registrations/registration.service.js');

  const testPhone = '9825199001';
  const testRunId = `TEST_DUAL_${Date.now()}`;

  // Test Mode A: Cash Quota Registration
  console.log('\nTesting Mode A: Cash Quota (paymentMode: cash)...');
  const cashResult = await registrationService.createRegistration({
    programId: 'prog-25oct-mega-seminar-2026',
    phoneNumber: testPhone,
    husband: { name: 'JaydeepCashTest', phone: testPhone, email: 'cashtest@example.com' },
    wife: { name: 'TestWife', phone: '9825199002', email: 'cashtest2@example.com' },
    surname: 'VekariyaTest',
    anniversaryDate: '2020-01-01',
    contactPreference: 'husband',
    whatsappOptIn: false,
    zoneId: 'zone-heartbeat',
    ref: 'JAYDEEP',
    paymentMode: 'cash',
    testRunId
  }, { testRunId });

  console.log(`✅ Cash Quota result:`);
  console.log(`   inquiryId: ${cashResult.inquiryId}`);
  console.log(`   status: ${cashResult.status}`);
  console.log(`   isTeam100Cash: ${cashResult.isTeam100Cash}`);
  console.log(`   isAutoApproved: ${cashResult.isAutoApproved}`);
  console.log(`   isPaymentEnabled: ${cashResult.isPaymentEnabled}`);

  if (cashResult.status !== 'approved' || !cashResult.isTeam100Cash || !cashResult.isAutoApproved) {
    throw new Error('❌ Cash Quota registration did not auto-approve as expected!');
  }

  // Test Mode B: Online Razorpay Registration
  console.log('\nTesting Mode B: Online Razorpay (paymentMode: online)...');
  const onlinePhone = '9825199003';
  const onlineResult = await registrationService.createRegistration({
    programId: 'prog-25oct-mega-seminar-2026',
    phoneNumber: onlinePhone,
    husband: { name: 'JaydeepOnlineTest', phone: onlinePhone, email: 'onlinetest@example.com' },
    wife: { name: 'TestWifeOnline', phone: '9825199004', email: 'onlinetest2@example.com' },
    surname: 'VekariyaTest',
    anniversaryDate: '2020-01-01',
    contactPreference: 'husband',
    whatsappOptIn: false,
    zoneId: 'zone-heartbeat',
    ref: 'JAYDEEP',
    paymentMode: 'online',
    testRunId
  }, { testRunId });

  console.log(`✅ Online Razorpay result:`);
  console.log(`   inquiryId: ${onlineResult.inquiryId}`);
  console.log(`   status: ${onlineResult.status}`);
  console.log(`   isTeam100Cash: ${onlineResult.isTeam100Cash}`);
  console.log(`   isPaymentEnabled: ${onlineResult.isPaymentEnabled}`);

  if (onlineResult.status !== 'pending' || !onlineResult.isPaymentEnabled || onlineResult.isTeam100Cash) {
    throw new Error('❌ Online registration did not set up pending payment as expected!');
  }

  console.log('\n--- 4. Cleaning up test registrations ---');
  const delRes = await regCol.deleteMany({ testRunId });
  console.log(`🧹 Cleaned up ${delRes.deletedCount} test registrations from ekdujekeliye.registrations.`);

  // Also clean up from oct25 db if any
  try {
    const octRegCol = client.db('ekdujekeliye_oct25').collection('registrations');
    const octDel = await octRegCol.deleteMany({ testRunId });
    if (octDel.deletedCount > 0) {
      console.log(`🧹 Cleaned up ${octDel.deletedCount} test registrations from ekdujekeliye_oct25.registrations.`);
    }
  } catch (e) {}

  await client.close();
  await mongoose.disconnect();
  console.log('\n🎉 ALL VERIFICATIONS PASSED! Both Cash Quota and Razorpay Online modes work seamlessly for Jaydeep Vekariya!');
}

run().catch(err => {
  console.error('Verification failed:', err);
  process.exit(1);
});
