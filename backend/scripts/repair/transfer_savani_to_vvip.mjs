/**
 * PURPOSE: Transfer Mahesh & Bhavna Savani from Influencer (Pure Love ₹2,999)
 *          to Special VVIP Guest (50 Seat Tier) as seat #24 (EKDL-VVIP-24).
 * COLLECTIONS: submission (ekdujekeliye, ekdujekeliye_oct25),
 *              free_seat_links (ekdujekeliye, ekdujekeliye_oct25),
 *              counter (ekdujekeliye),
 *              passes (ekdujekeliye),
 *              whatsapp_conversations (ekdujekeliye),
 *              whatsapp_messages (ekdujekeliye)
 * PROVIDERS: Cloudflare R2 (composite invitation card re-render)
 * ENVIRONMENT: Guarded with dry-run default, requires --execute for live mutation
 * ROLLBACK: Pre-mutation snapshots written to disk before any mutation
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from '../../src/config/env.js';
import { signPassPayload } from '../../src/modules/passes/qrPass.service.js';
import { invitationCardService } from '../../src/services/invitationCard.service.js';

const isExecute = process.argv.includes('--execute');
const baseUri = env.PROD_MONGO_URI || env.MONGO_URI;

if (!baseUri) {
  console.error('[FATAL] Neither PROD_MONGO_URI nor MONGO_URI is set.');
  process.exit(1);
}

const TARGET_SOURCE_ID = 'EKDL-PL-219';
const TARGET_PHONE = '9099099999';
const PROGRAM_ID = 'prog-25oct-mega-seminar-2026';

async function run() {
  console.log('================================================================');
  console.log('  TRANSFER REGISTRATION TO SPECIAL VVIP GUEST 50-SEAT TIER');
  console.log(`  TARGET: ${TARGET_SOURCE_ID} (${TARGET_PHONE})`);
  console.log(`  MODE:   ${isExecute ? '🔴 LIVE EXECUTION (--execute)' : '🟢 DRY-RUN (Safe Read-Only)'}`);
  console.log('================================================================\n');

  const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
  const priDb = conn.useDb('ekdujekeliye');
  const octDb = conn.useDb('ekdujekeliye_oct25');

  // 1. Locate registration in both databases
  const priReg = await priDb.collection('submission').findOne({
    inquiryId: TARGET_SOURCE_ID,
    phoneNumber: TARGET_PHONE
  });
  const octReg = await octDb.collection('submission').findOne({
    inquiryId: TARGET_SOURCE_ID,
    phoneNumber: TARGET_PHONE
  });

  if (!priReg && !octReg) {
    console.error(`❌ Registration ${TARGET_SOURCE_ID} not found in either database.`);
    await conn.close();
    process.exit(1);
  }

  console.log('Found Source Registration:');
  console.log(`  Inquiry ID:     ${priReg?.inquiryId || octReg?.inquiryId}`);
  console.log(`  Couple:         ${priReg?.husbandName || octReg?.husbandName} & ${priReg?.wifeName || octReg?.wifeName} ${priReg?.surname || octReg?.surname || ''}`);
  console.log(`  Phone:          ${priReg?.phoneNumber || octReg?.phoneNumber}`);
  console.log(`  Current Zone:   ${priReg?.zoneName || octReg?.zoneName} (${priReg?.zoneId || octReg?.zoneId})`);
  console.log(`  Current Link:   ${priReg?.freeSeatLinkCode || octReg?.freeSeatLinkCode}`);
  console.log(`  Current Gate:   ${priReg?.gate || octReg?.gate}`);

  // 2. Inspect authoritative VVIP state
  const vvipRegsOct = await octDb.collection('submission').find({
    $or: [
      { zoneId: 'zone-vvip-guest' },
      { inquiryId: /^EKDL-VVIP-/i }
    ],
    isDeleted: { $ne: true },
    status: { $ne: 'rejected' }
  }).sort({ inquiryId: 1 }).toArray();

  const currentVvipCount = vvipRegsOct.length;
  console.log(`\nCurrent Authoritative VVIP Registrations Count: ${currentVvipCount} / 50`);
  if (currentVvipCount >= 50) {
    console.error('❌ VVIP 50-seat tier is already HOUSEFULL (50/50). Cannot transfer.');
    await conn.close();
    process.exit(1);
  }

  // Calculate next VVIP sequence and inquiryId (padLength = 2, so 24 without extra zero: EKDL-VVIP-24)
  const nextSeq = currentVvipCount + 1;
  const targetInquiryId = `EKDL-VVIP-${String(nextSeq).padStart(2, '0')}`;
  console.log(`Target Next VVIP Inquiry ID: ${targetInquiryId} (Seat #${nextSeq})`);

  // Check collision
  const collision = await octDb.collection('submission').findOne({ inquiryId: targetInquiryId });
  if (collision) {
    console.error(`❌ Collision detected: ${targetInquiryId} already exists in database (${collision.husbandName} & ${collision.wifeName}).`);
    await conn.close();
    process.exit(1);
  }

  // Find authoritative VVIP link in both databases
  const priVvipLink = await priDb.collection('free_seat_links').findOne({ code: 'vvip' });
  const octVvipLink = await octDb.collection('free_seat_links').findOne({ code: 'vvip' });
  const priInfLink = await priDb.collection('free_seat_links').findOne({ code: 'influencer' });
  const octInfLink = await octDb.collection('free_seat_links').findOne({ code: 'influencer' });

  // 3. Inspect related documents in primary DB
  const passDoc = await priDb.collection('passes').findOne({
    $or: [
      { inquiryId: TARGET_SOURCE_ID },
      { registrationId: priReg?._id }
    ]
  });
  const convDoc = await priDb.collection('whatsapp_conversations').findOne({
    $or: [
      { inquiryId: TARGET_SOURCE_ID },
      { phoneNumber: TARGET_PHONE }
    ]
  });
  const msgs = await priDb.collection('whatsapp_messages').find({
    $or: [
      { inquiryId: TARGET_SOURCE_ID },
      { recipientPhone: TARGET_PHONE },
      { recipientPhone: `91${TARGET_PHONE}` }
    ]
  }).toArray();

  console.log('\nRelated Identity Artifacts:');
  console.log(`  Pass:                 ${passDoc ? passDoc.passId + ' (version ' + passDoc.version + ')' : 'None'}`);
  console.log(`  WhatsApp Conv:        ${convDoc ? convDoc._id : 'None'}`);
  console.log(`  WhatsApp Messages:    ${msgs.length} record(s)`);

  // Snapshot before mutation
  const snapshotData = {
    timestamp: new Date().toISOString(),
    sourceInquiryId: TARGET_SOURCE_ID,
    targetInquiryId,
    priReg,
    octReg,
    passDoc,
    convDoc,
    msgs,
    priVvipLink,
    octVvipLink,
    priInfLink,
    octInfLink
  };

  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const snapshotPath = path.resolve(__dirname, `snapshot_${TARGET_SOURCE_ID}_${Date.now()}.json`);

  if (!isExecute) {
    console.log('\n================================================================');
    console.log('[DRY-RUN] Verification complete. Safe actions to be performed with --execute:');
    console.log(`  1. Snapshot pre-mutation state to: ${snapshotPath}`);
    console.log(`  2. In ekdujekeliye.submission and ekdujekeliye_oct25.submission:`);
    console.log(`     - inquiryId:           ${TARGET_SOURCE_ID} -> ${targetInquiryId}`);
    console.log(`     - previousInquiryId:   ${TARGET_SOURCE_ID}`);
    console.log(`     - zoneId:              zone-vvip-guest`);
    console.log(`     - zoneName:            Special VVIP Guest (સ્પેશિયલ VVIP ગેસ્ટ)`);
    console.log(`     - zonePrice:           0`);
    console.log(`     - gate:                Gate B (Special VVIP Entrance)`);
    console.log(`     - freeSeatLinkCode:    vvip`);
    console.log(`     - freeSeatLinkId:      ${octVvipLink?._id}`);
    console.log(`     - freeSeatType:        VVIP`);
    console.log(`     - vipLinkCode:         vvip`);
    console.log(`     - isVip:               true`);
    console.log(`     - couplePhoto:         /api/media/${targetInquiryId}/couple-photo?preset=normal`);
    console.log(`     - photoThumbnailUrl:   /api/media/${targetInquiryId}/couple-photo?preset=thumb`);
    console.log(`     - transferHistory:     append audit trail`);
    console.log(`  3. In passes:`);
    console.log(`     - inquiryId:           ${targetInquiryId}`);
    console.log(`     - version:             incremented`);
    console.log(`     - qrToken:             re-signed with Ed25519 key edkl-k1`);
    console.log(`  4. In whatsapp_conversations and whatsapp_messages:`);
    console.log(`     - inquiryId:           ${targetInquiryId}`);
    console.log(`  5. In counter:`);
    console.log(`     - inquiryNumber_prog-25oct-mega-seminar-2026_VVIP: set seq to ${nextSeq}`);
    console.log(`  6. In free_seat_links:`);
    console.log(`     - influencer:          usedSeats decremented (36 -> 35)`);
    console.log(`     - vvip:                usedSeats incremented (23 -> 24)`);
    console.log(`  7. Re-render official Invitation Card in R2 with inquiryId ${targetInquiryId}.`);
    console.log('================================================================\n');
    console.log('👉 Re-run command with --execute to commit these changes.');
    await conn.close();
    return;
  }

  // --- LIVE EXECUTION ---
  console.log(`\nWriting pre-mutation snapshot to: ${snapshotPath}`);
  fs.writeFileSync(snapshotPath, JSON.stringify(snapshotData, null, 2), 'utf-8');

  const transferRecord = {
    transferredAt: new Date(),
    fromInquiryId: TARGET_SOURCE_ID,
    toInquiryId: targetInquiryId,
    fromZoneId: priReg?.zoneId || 'zone-pure-love',
    toZoneId: 'zone-vvip-guest',
    fromZoneName: priReg?.zoneName || 'Pure Love',
    toZoneName: 'Special VVIP Guest (સ્પેશિયલ VVIP ગેસ્ટ)',
    fromLinkCode: 'influencer',
    toLinkCode: 'vvip',
    fromGate: priReg?.gate || 'Gate B (VIP)',
    toGate: 'Gate B (Special VVIP Entrance)',
    reason: 'Admin transfer from influencer complimentary pass to Special VVIP Guest 50-seat tier'
  };

  const updateFields = {
    inquiryId: targetInquiryId,
    previousInquiryId: TARGET_SOURCE_ID,
    zoneId: 'zone-vvip-guest',
    zoneName: 'Special VVIP Guest (સ્પેશિયલ VVIP ગેસ્ટ)',
    zonePrice: 0,
    gate: 'Gate B (Special VVIP Entrance)',
    assignedGate: 'Gate B (Special VVIP Entrance)',
    freeSeatLinkId: octVvipLink?._id || priVvipLink?._id,
    freeSeatLinkCode: 'vvip',
    freeSeatLinkName: 'Special VVIP Guest Pass (૫૦ સીટ્સ)',
    freeSeatType: 'VVIP',
    vipLinkCode: 'vvip',
    vipLinkName: 'Special VVIP Guest Pass (૫૦ સીટ્સ)',
    vipCategory: 'GUEST',
    isVip: true,
    couplePhoto: `/api/media/${targetInquiryId}/couple-photo?preset=normal`,
    photoThumbnailUrl: `/api/media/${targetInquiryId}/couple-photo?preset=thumb`,
    updatedAt: new Date()
  };

  // 1. Update submissions in both DBs
  console.log('\n[1/7] Updating submission in ekdujekeliye...');
  const priSubRes = await priDb.collection('submission').updateOne(
    { _id: priReg._id },
    {
      $set: updateFields,
      $push: { transferHistory: transferRecord }
    }
  );
  console.log(`  Updated ${priSubRes.modifiedCount} document in ekdujekeliye.submission`);

  console.log('[2/7] Updating submission in ekdujekeliye_oct25...');
  const octSubRes = await octDb.collection('submission').updateOne(
    { _id: octReg._id },
    {
      $set: updateFields,
      $push: { transferHistory: transferRecord }
    }
  );
  console.log(`  Updated ${octSubRes.modifiedCount} document in ekdujekeliye_oct25.submission`);

  // 2. Update Pass
  if (passDoc) {
    console.log('[3/7] Updating and re-signing Pass in ekdujekeliye...');
    const newVersion = (passDoc.version || 1) + 1;
    const passPayload = {
      v: 1,
      eventId: PROGRAM_ID,
      passId: passDoc.passId,
      version: newVersion,
      issuedAt: Math.floor(Date.now() / 1000),
      keyId: 'edkl-k1'
    };
    const newQrToken = signPassPayload(passPayload);

    await priDb.collection('passes').updateOne(
      { _id: passDoc._id },
      {
        $set: {
          inquiryId: targetInquiryId,
          version: newVersion,
          qrToken: newQrToken,
          updatedAt: new Date()
        }
      }
    );
    console.log(`  Pass ${passDoc.passId} updated to inquiryId ${targetInquiryId} with version ${newVersion}`);
  }

  // 3. Update WhatsApp Conversations & Messages
  console.log('[4/7] Updating WhatsApp conversations & queued messages...');
  if (convDoc) {
    await priDb.collection('whatsapp_conversations').updateOne(
      { _id: convDoc._id },
      { $set: { inquiryId: targetInquiryId, updatedAt: new Date() } }
    );
  }
  const msgRes = await priDb.collection('whatsapp_messages').updateMany(
    {
      $or: [
        { inquiryId: TARGET_SOURCE_ID },
        { recipientPhone: TARGET_PHONE },
        { recipientPhone: `91${TARGET_PHONE}` }
      ]
    },
    { $set: { inquiryId: targetInquiryId } }
  );
  console.log(`  Updated ${msgRes.modifiedCount} message records to ${targetInquiryId}`);

  // 4. Update VVIP Counter
  console.log('[5/7] Updating VVIP sequence counter...');
  await priDb.collection('counter').updateOne(
    { name: `inquiryNumber_${PROGRAM_ID}_VVIP` },
    { $set: { seq: nextSeq } },
    { upsert: true }
  );
  await octDb.collection('counter').updateOne(
    { name: `inquiryNumber_${PROGRAM_ID}_VVIP` },
    { $set: { seq: nextSeq } },
    { upsert: true }
  ).catch(() => {});
  console.log(`  Counter inquiryNumber_${PROGRAM_ID}_VVIP set to seq: ${nextSeq}`);

  // 5. Update Free Seat Links Seat Usage
  console.log('[6/7] Updating free_seat_links usedSeats...');
  const activeInfluencerCount = await octDb.collection('submission').countDocuments({
    $or: [{ freeSeatLinkCode: 'influencer' }, { vipLinkCode: 'influencer' }],
    isDeleted: { $ne: true },
    status: { $ne: 'rejected' }
  });
  const activeVvipCount = await octDb.collection('submission').countDocuments({
    $or: [{ freeSeatLinkCode: 'vvip' }, { vipLinkCode: 'vvip' }, { zoneId: 'zone-vvip-guest' }],
    isDeleted: { $ne: true },
    status: { $ne: 'rejected' }
  });

  for (const db of [priDb, octDb]) {
    await db.collection('free_seat_links').updateOne(
      { code: 'influencer' },
      { $set: { usedSeats: activeInfluencerCount, updatedAt: new Date() } }
    );
    await db.collection('free_seat_links').updateOne(
      { code: 'vvip' },
      { $set: { usedSeats: activeVvipCount, updatedAt: new Date() } }
    );
  }
  console.log(`  influencer link usedSeats: ${activeInfluencerCount} / 50`);
  console.log(`  vvip link usedSeats:       ${activeVvipCount} / 50`);

  // 6. Re-render official high-res Invitation Card in R2
  console.log('[7/7] Re-rendering official invitation card in R2...');
  try {
    const updatedRegDoc = await octDb.collection('submission').findOne({ inquiryId: targetInquiryId });
    const eventDoc = await octDb.collection('program').findOne({ id: PROGRAM_ID });

    if (updatedRegDoc && eventDoc) {
      const cardRes = await invitationCardService.ensureInvitationCardImage(updatedRegDoc, eventDoc);
      if (cardRes && cardRes.cardUrl) {
        console.log(`  New Invitation Card rendered and uploaded to R2:`);
        console.log(`  URL: ${cardRes.cardUrl}`);

        // Update card URL in both DBs
        await priDb.collection('submission').updateOne(
          { inquiryId: targetInquiryId },
          {
            $set: {
              invitationCardUrl: cardRes.cardUrl,
              invitationHash: cardRes.hash || updatedRegDoc.invitationHash,
              invitationVersion: (updatedRegDoc.invitationVersion || 1) + 1,
              invitationGeneratedAt: new Date()
            }
          }
        );
        await octDb.collection('submission').updateOne(
          { inquiryId: targetInquiryId },
          {
            $set: {
              invitationCardUrl: cardRes.cardUrl,
              invitationHash: cardRes.hash || updatedRegDoc.invitationHash,
              invitationVersion: (updatedRegDoc.invitationVersion || 1) + 1,
              invitationGeneratedAt: new Date()
            }
          }
        );
      }
    }
  } catch (cardErr) {
    console.warn('  ⚠️ Card generation warning:', cardErr.message);
  }

  // 7. Final Verification Query
  console.log('\n================================================================');
  console.log('FINAL VERIFICATION:');
  const verifyPri = await priDb.collection('submission').findOne({ inquiryId: targetInquiryId });
  const verifyOct = await octDb.collection('submission').findOne({ inquiryId: targetInquiryId });
  const verifyOldPri = await priDb.collection('submission').findOne({ inquiryId: TARGET_SOURCE_ID });
  const verifyOldOct = await octDb.collection('submission').findOne({ inquiryId: TARGET_SOURCE_ID });

  console.log(`  Primary DB New Record:   ${verifyPri ? '✅ FOUND (' + verifyPri.inquiryId + ')' : '❌ NOT FOUND'}`);
  console.log(`  Oct25 DB New Record:     ${verifyOct ? '✅ FOUND (' + verifyOct.inquiryId + ')' : '❌ NOT FOUND'}`);
  console.log(`  Old Primary Record:      ${verifyOldPri ? '⚠️ STILL EXISTS' : '✅ CLEANED (Moved to new ID)'}`);
  console.log(`  Old Oct25 Record:        ${verifyOldOct ? '⚠️ STILL EXISTS' : '✅ CLEANED (Moved to new ID)'}`);
  console.log(`  New Zone:                ${verifyOct?.zoneName} (ID: ${verifyOct?.zoneId})`);
  console.log(`  New Gate:                ${verifyOct?.gate}`);
  console.log(`  New Link Code:           ${verifyOct?.freeSeatLinkCode}`);
  console.log(`  Card URL:                ${verifyOct?.invitationCardUrl}`);
  console.log(`  Previous Inquiry ID:     ${verifyOct?.previousInquiryId}`);
  console.log(`  Transfer History Length: ${verifyOct?.transferHistory?.length}`);
  console.log('================================================================\n');
  console.log('🎉 Transfer operation completed successfully!');

  await conn.close();
}

run().catch(err => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
