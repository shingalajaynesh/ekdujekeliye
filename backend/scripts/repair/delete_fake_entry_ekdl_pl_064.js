/**
 * Purge Fake Entry EKDL-PL-064 from Production
 * 
 * Target: EKDL-PL-064 (Habzznan & Patel Narnd, 9090909090, vavadiyakrish600@gmail.com)
 * Reason: Accidental admin approval of a test/fake entry.
 * 
 * Invariants:
 * - Only touches EKDL-PL-064, fails closed if mismatched.
 * - Restores Pure Love zone capacity (47 -> 46) and event bookingsCount (501 -> 500).
 * - Erases fake payment MANUAL_APPROVE_EKDL-PL-064 so financial reports reflect genuine revenue only.
 * - Erases pass EDKL-P-63594E305051EB and queued WhatsApp messages.
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

const isExecute = process.argv.includes('--execute');

const envPath = path.resolve('.env');
let uri = '';
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf-8');
  for (const line of content.split('\n')) {
    if (line.startsWith('PROD_MONGO_URI=')) {
      uri = line.slice('PROD_MONGO_URI='.length).trim();
      break;
    }
  }
}

if (!uri) {
  console.error('PROD_MONGO_URI not found in backend/.env');
  process.exit(1);
}

async function run() {
  console.log(`=== PURGE SCRIPT FOR EKDL-PL-064 (MODE: ${isExecute ? 'EXECUTE' : 'DRY-RUN'}) ===\n`);
  const conn = await mongoose.connect(uri);
  const octDb = conn.connection.useDb('ekdujekeliye_oct25');
  const primDb = conn.connection.useDb('ekdujekeliye');

  // 1. Verify exact target
  const sub = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-PL-064' });
  if (!sub) {
    console.log('Target submission EKDL-PL-064 not found in ekdujekeliye_oct25.submission.');
  } else {
    console.log('Found target submission:', {
      inquiryId: sub.inquiryId,
      husbandName: sub.husbandName,
      wifeName: sub.wifeName,
      phoneNumber: sub.phoneNumber,
      email: sub.husband?.email,
      zoneId: sub.zoneId,
      status: sub.status,
      amount: sub.payment?.amount
    });

    if (sub.phoneNumber !== '9090909090') {
      throw new Error(`Safety Guard: Expected phone 9090909090 but got ${sub.phoneNumber}. Aborting!`);
    }
  }

  // 2. Payments
  const payments = await octDb.collection('payments').find({ inquiryId: 'EKDL-PL-064' }).toArray();
  console.log(`Found ${payments.length} payment record(s) in ekdujekeliye_oct25:`, payments.map(p => ({
    id: p._id,
    paymentId: p.paymentId,
    amount: p.amount,
    status: p.status
  })));

  // 3. Passes
  const primPasses = await primDb.collection('passes').find({ inquiryId: 'EKDL-PL-064' }).toArray();
  console.log(`Found ${primPasses.length} pass record(s) in ekdujekeliye:`, primPasses.map(p => ({
    id: p._id,
    passId: p.passId
  })));

  // 4. WhatsApp Messages & Conversations
  const waMsgs = await primDb.collection('whatsapp_messages').find({ inquiryId: 'EKDL-PL-064' }).toArray();
  console.log(`Found ${waMsgs.length} WhatsApp message record(s) in ekdujekeliye:`, waMsgs.map(m => ({
    id: m._id,
    templateName: m.templateName,
    status: m.status
  })));

  const waConvs = await primDb.collection('whatsapp_conversations').find({ phone: '919090909090' }).toArray();
  console.log(`Found ${waConvs.length} WhatsApp conversation record(s) for 919090909090:`, waConvs.map(c => ({
    id: c._id,
    phone: c.phone,
    name: c.customerName
  })));

  // 5. Program Capacity
  const octProg = await octDb.collection('program').findOne({
    $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'couple-seminar-25-october-2026' }]
  });
  const pureLoveZone = octProg?.zones?.find(z => z.id === 'zone-pure-love');
  console.log('Current program capacity:', {
    bookingsCount: octProg?.bookingsCount,
    zone: pureLoveZone?.name,
    bookedCouples: pureLoveZone?.bookedCouples,
    hasInquiryId: pureLoveZone?.bookedInquiryIds?.includes('EKDL-PL-064')
  });

  if (!isExecute) {
    console.log('\n[DRY RUN COMPLETE] No changes made. Run with --execute to perform purge.');
    await conn.disconnect();
    return;
  }

  console.log('\n[EXECUTING PURGE]...');

  // 1. Delete submission
  if (sub) {
    const res = await octDb.collection('submission').deleteOne({ inquiryId: 'EKDL-PL-064', phoneNumber: '9090909090' });
    console.log(`- Deleted submission: ${res.deletedCount}`);
  }

  // 2. Delete payments
  if (payments.length > 0) {
    const res = await octDb.collection('payments').deleteMany({ inquiryId: 'EKDL-PL-064' });
    console.log(`- Deleted payments: ${res.deletedCount}`);
  }

  // 3. Delete passes
  if (primPasses.length > 0) {
    const res = await primDb.collection('passes').deleteMany({ inquiryId: 'EKDL-PL-064' });
    console.log(`- Deleted passes: ${res.deletedCount}`);
  }

  // 4. Delete WhatsApp messages & conversation
  if (waMsgs.length > 0) {
    const res = await primDb.collection('whatsapp_messages').deleteMany({ inquiryId: 'EKDL-PL-064' });
    console.log(`- Deleted whatsapp_messages: ${res.deletedCount}`);
  }
  if (waConvs.length > 0) {
    const res = await primDb.collection('whatsapp_conversations').deleteMany({ phone: '919090909090' });
    console.log(`- Deleted whatsapp_conversations: ${res.deletedCount}`);
  }

  // 5. Adjust program capacity
  if (octProg && pureLoveZone?.bookedInquiryIds?.includes('EKDL-PL-064')) {
    const res = await octDb.collection('program').updateOne(
      {
        _id: octProg._id,
        'zones.id': 'zone-pure-love'
      },
      {
        $inc: { bookingsCount: -1, 'zones.$.bookedCouples': -1 },
        $pull: { 'zones.$.bookedInquiryIds': 'EKDL-PL-064' }
      }
    );
    console.log(`- Adjusted program capacity: matched=${res.matchedCount}, modified=${res.modifiedCount}`);
  }

  // Verification post-purge
  console.log('\n[POST-PURGE VERIFICATION]');
  const checkSub = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-PL-064' });
  const checkPmt = await octDb.collection('payments').find({ inquiryId: 'EKDL-PL-064' }).toArray();
  const checkPass = await primDb.collection('passes').find({ inquiryId: 'EKDL-PL-064' }).toArray();
  const updatedProg = await octDb.collection('program').findOne({ _id: octProg._id });
  const updatedPureLove = updatedProg?.zones?.find(z => z.id === 'zone-pure-love');

  console.log('Submission exists:', !!checkSub);
  console.log('Payments remaining:', checkPmt.length);
  console.log('Passes remaining:', checkPass.length);
  console.log('Updated program capacity:', {
    bookingsCount: updatedProg?.bookingsCount,
    zone: updatedPureLove?.name,
    bookedCouples: updatedPureLove?.bookedCouples,
    hasInquiryId: updatedPureLove?.bookedInquiryIds?.includes('EKDL-PL-064')
  });

  await conn.disconnect();
  console.log('\nPurge completed successfully.');
}

run().catch((err) => {
  console.error('Purge error:', err);
  process.exit(1);
});
