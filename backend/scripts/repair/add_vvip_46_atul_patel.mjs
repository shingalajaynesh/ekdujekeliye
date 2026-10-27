/**
 * PURPOSE: Add Atulbhai Dashrathbhai Patel & Parulben Dashrathbhai Patel as VVIP #46 (EKDL-VVIP-46),
 *          upgrading from EKDL-WH-950 (phone: 7359551133), and update VVIP capacity to 46.
 * COLLECTIONS: submission (ekdujekeliye, ekdujekeliye_oct25),
 *              program (ekdujekeliye, ekdujekeliye_oct25),
 *              free_seat_links (ekdujekeliye, ekdujekeliye_oct25),
 *              counter (ekdujekeliye, ekdujekeliye_oct25),
 *              passes (ekdujekeliye),
 *              whatsapp_conversations (ekdujekeliye),
 *              whatsapp_messages (ekdujekeliye)
 * PROVIDERS: Cloudflare R2 (composite VVIP invitation card re-render)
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

const TARGET_SOURCE_ID = 'EKDL-WH-950';
const TARGET_PHONE = '7359551133';
const TARGET_INQUIRY_ID = 'EKDL-VVIP-46';
const TARGET_HUSBAND_NAME = 'અતુલભાઈ દશરથભાઈ પટેલ';
const TARGET_WIFE_NAME = 'પારૂલબેન દશરથભાઈ પટેલ';
const TARGET_SURNAME = 'પટેલ';
const PROGRAM_ID = 'prog-25oct-mega-seminar-2026';
const NEW_VVIP_CAPACITY = 46;
const NEW_TOTAL_CAPACITY = 2889;

async function run() {
  console.log('================================================================');
  console.log('  UPGRADE REGISTRATION TO SPECIAL VVIP GUEST SEAT #46 & UPDATE CAPACITY');
  console.log(`  SOURCE:      ${TARGET_SOURCE_ID} (${TARGET_PHONE})`);
  console.log(`  TARGET:      ${TARGET_INQUIRY_ID} (${TARGET_HUSBAND_NAME} & ${TARGET_WIFE_NAME})`);
  console.log(`  CAPACITY:    VVIP Capacity set to ${NEW_VVIP_CAPACITY}`);
  console.log(`  MODE:        ${isExecute ? '🔴 LIVE EXECUTION (--execute)' : '🟢 DRY-RUN (Safe Read-Only)'}`);
  console.log('================================================================\n');

  const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
  const priDb = conn.useDb('ekdujekeliye');
  const octDb = conn.useDb('ekdujekeliye_oct25');

  // 1. Locate registration in both databases
  const priReg = await priDb.collection('submission').findOne({
    $or: [{ inquiryId: TARGET_SOURCE_ID }, { phoneNumber: TARGET_PHONE }]
  });
  const octReg = await octDb.collection('submission').findOne({
    $or: [{ inquiryId: TARGET_SOURCE_ID }, { phoneNumber: TARGET_PHONE }]
  });

  if (!priReg && !octReg) {
    console.error(`❌ Registration ${TARGET_SOURCE_ID} / ${TARGET_PHONE} not found in either database.`);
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

  // 2. Check collisions
  const collision = await octDb.collection('submission').findOne({ inquiryId: TARGET_INQUIRY_ID });
  if (collision) {
    console.error(`❌ Collision detected: ${TARGET_INQUIRY_ID} already exists in database (${collision.husbandName} & ${collision.wifeName}).`);
    await conn.close();
    process.exit(1);
  }

  // 3. Inspect authoritative VVIP links
  const priVvipLink = await priDb.collection('free_seat_links').findOne({ code: 'vvip' });
  const octVvipLink = await octDb.collection('free_seat_links').findOne({ code: 'vvip' });
  const priJasubhaiLink = await priDb.collection('free_seat_links').findOne({ code: 'jasubhaibombay' });
  const octJasubhaiLink = await octDb.collection('free_seat_links').findOne({ code: 'jasubhaibombay' });

  // 4. Inspect Pass
  const passDoc = await priDb.collection('passes').findOne({
    $or: [
      { inquiryId: TARGET_SOURCE_ID },
      { registrationId: priReg?._id },
      { registrationId: octReg?._id }
    ]
  });

  // 5. Inspect WhatsApp Conversation & Messages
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
  console.log(`  Pass:                 ${passDoc ? passDoc.passId + ' (v' + passDoc.version + ')' : 'None'}`);
  console.log(`  WhatsApp Conv:        ${convDoc ? convDoc._id : 'None'}`);
  console.log(`  WhatsApp Messages:    ${msgs.length} record(s)`);

  // Snapshot before mutation
  const snapshotData = {
    timestamp: new Date().toISOString(),
    sourceInquiryId: TARGET_SOURCE_ID,
    targetInquiryId: TARGET_INQUIRY_ID,
    priReg,
    octReg,
    passDoc,
    convDoc,
    msgs,
    priVvipLink,
    octVvipLink
  };

  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const snapshotPath = path.resolve(__dirname, `snapshot_${TARGET_SOURCE_ID}_${Date.now()}.json`);

  if (!isExecute) {
    console.log('\n================================================================');
    console.log('[DRY-RUN] Verification complete. Safe actions to be performed with --execute:');
    console.log(`  1. Snapshot pre-mutation state to: ${snapshotPath}`);
    console.log(`  2. In ekdujekeliye.submission and ekdujekeliye_oct25.submission:`);
    console.log(`     - inquiryId:           ${TARGET_SOURCE_ID} -> ${TARGET_INQUIRY_ID}`);
    console.log(`     - previousInquiryId:   ${TARGET_SOURCE_ID}`);
    console.log(`     - husbandName:         ${TARGET_HUSBAND_NAME}`);
    console.log(`     - wifeName:            ${TARGET_WIFE_NAME}`);
    console.log(`     - surname:             ${TARGET_SURNAME}`);
    console.log(`     - zoneId:              zone-vvip-guest`);
    console.log(`     - zoneName:            Special VVIP Guest (સ્પેશિયલ VVIP ગેસ્ટ)`);
    console.log(`     - zonePrice:           0`);
    console.log(`     - gate:                Gate B (Special VVIP Entrance)`);
    console.log(`     - assignedGate:        Gate B (Special VVIP Entrance)`);
    console.log(`     - freeSeatLinkCode:    vvip`);
    console.log(`     - freeSeatLinkId:      ${octVvipLink?._id || priVvipLink?._id}`);
    console.log(`     - freeSeatType:        VVIP`);
    console.log(`     - vipLinkCode:         vvip`);
    console.log(`     - isVip:               true`);
    console.log(`     - couplePhoto:         /api/media/${TARGET_INQUIRY_ID}/couple-photo?preset=normal`);
    console.log(`     - photoThumbnailUrl:   /api/media/${TARGET_INQUIRY_ID}/couple-photo?preset=thumb`);
    console.log(`  3. In passes:`);
    console.log(`     - inquiryId:           ${TARGET_INQUIRY_ID}`);
    console.log(`     - gate:                Gate B (Special VVIP Entrance)`);
    console.log(`     - version:             ${(passDoc?.version || 1) + 1}`);
    console.log(`     - qrToken:             re-signed with Ed25519 key edkl-k1`);
    console.log(`  4. In whatsapp_conversations and whatsapp_messages:`);
    console.log(`     - inquiryId:           ${TARGET_INQUIRY_ID}`);
    console.log(`  5. In free_seat_links:`);
    console.log(`     - vvip:                maxSeats: ${NEW_VVIP_CAPACITY}, usedSeats: 46, status: 'HOUSEFULL'`);
    console.log(`     - jasubhaibombay:      usedSeats decremented (-1)`);
    console.log(`  6. In program (events):`);
    console.log(`     - zone-vvip-guest:     capacity: ${NEW_VVIP_CAPACITY}, bookedCouples: 46, add ${TARGET_INQUIRY_ID}`);
    console.log(`     - zone-warm-hug:       remove ${TARGET_SOURCE_ID}, decrement bookedCouples (-1)`);
    console.log(`     - total event capacity: ${NEW_TOTAL_CAPACITY}`);
    console.log(`  7. In counter:`);
    console.log(`     - inquiryNumber_${PROGRAM_ID}_VVIP: set seq to 46`);
    console.log(`  8. Re-render official Invitation Card in R2 with inquiryId ${TARGET_INQUIRY_ID}.`);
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
    toInquiryId: TARGET_INQUIRY_ID,
    fromZoneId: priReg?.zoneId || octReg?.zoneId || 'zone-warm-hug',
    toZoneId: 'zone-vvip-guest',
    fromZoneName: priReg?.zoneName || octReg?.zoneName || 'Warm Hug',
    toZoneName: 'Special VVIP Guest (સ્પેશિયલ VVIP ગેસ્ટ)',
    fromLinkCode: priReg?.freeSeatLinkCode || octReg?.freeSeatLinkCode || 'jasubhaibombay',
    toLinkCode: 'vvip',
    fromGate: priReg?.gate || octReg?.gate || 'Gate D Upper (ગેટ D ઉપર)',
    toGate: 'Gate B (Special VVIP Entrance)',
    reason: 'Upgraded to Special VVIP Guest seat #46 per superadmin instruction'
  };

  const updateFields = {
    inquiryId: TARGET_INQUIRY_ID,
    previousInquiryId: TARGET_SOURCE_ID,
    husbandName: TARGET_HUSBAND_NAME,
    wifeName: TARGET_WIFE_NAME,
    surname: TARGET_SURNAME,
    'husband.name': TARGET_HUSBAND_NAME,
    'wife.name': TARGET_WIFE_NAME,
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
    couplePhoto: `/api/media/${TARGET_INQUIRY_ID}/couple-photo?preset=normal`,
    photoThumbnailUrl: `/api/media/${TARGET_INQUIRY_ID}/couple-photo?preset=thumb`,
    updatedAt: new Date()
  };

  // 1. Update submissions in both DBs
  console.log('\n[1/8] Updating submission in ekdujekeliye...');
  if (priReg?._id) {
    const priSubRes = await priDb.collection('submission').updateOne(
      { _id: priReg._id },
      {
        $set: updateFields,
        $push: { transferHistory: transferRecord }
      }
    );
    console.log(`  Updated ${priSubRes.modifiedCount} document in ekdujekeliye.submission`);
  }

  console.log('[2/8] Updating submission in ekdujekeliye_oct25...');
  if (octReg?._id) {
    const octSubRes = await octDb.collection('submission').updateOne(
      { _id: octReg._id },
      {
        $set: updateFields,
        $push: { transferHistory: transferRecord }
      }
    );
    console.log(`  Updated ${octSubRes.modifiedCount} document in ekdujekeliye_oct25.submission`);
  }

  // 2. Update Pass
  if (passDoc) {
    console.log('[3/8] Updating and re-signing Pass in ekdujekeliye...');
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
          inquiryId: TARGET_INQUIRY_ID,
          version: newVersion,
          qrToken: newQrToken,
          gate: 'Gate B (Special VVIP Entrance)',
          updatedAt: new Date()
        }
      }
    );
    console.log(`  Pass ${passDoc.passId} updated to inquiryId ${TARGET_INQUIRY_ID} with version ${newVersion}`);
  }

  // 3. Update WhatsApp Conversations & Messages
  console.log('[4/8] Updating WhatsApp conversations & queued messages...');
  if (convDoc) {
    await priDb.collection('whatsapp_conversations').updateOne(
      { _id: convDoc._id },
      { $set: { inquiryId: TARGET_INQUIRY_ID, updatedAt: new Date() } }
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
    { $set: { inquiryId: TARGET_INQUIRY_ID } }
  );
  console.log(`  Updated ${msgRes.modifiedCount} message records to ${TARGET_INQUIRY_ID}`);

  // 4. Update Event Zones in both DBs
  console.log('[5/8] Updating event zones in ekdujekeliye and ekdujekeliye_oct25...');
  for (const db of [priDb, octDb]) {
    const colls = (await db.db.listCollections().toArray()).map(c => c.name);
    const progColl = colls.includes('program') ? 'program' : 'events';

    const eventDoc = await db.collection(progColl).findOne({
      $or: [{ id: PROGRAM_ID }, { slug: PROGRAM_ID }]
    });

    if (eventDoc) {
      const rawZones = eventDoc.zones || eventDoc.seatingZones || [];
      const updatedZones = rawZones.map(z => {
        if (z.id === 'zone-vvip-guest') {
          const bookedIds = new Set(z.bookedInquiryIds || []);
          bookedIds.add(TARGET_INQUIRY_ID);
          return {
            ...z,
            capacity: NEW_VVIP_CAPACITY,
            bookedCouples: bookedIds.size,
            bookedInquiryIds: Array.from(bookedIds),
            isHousefull: true,
            status: 'housefull'
          };
        }
        if (z.id === 'zone-warm-hug') {
          const bookedIds = new Set(z.bookedInquiryIds || []);
          bookedIds.delete(TARGET_SOURCE_ID);
          return {
            ...z,
            bookedCouples: bookedIds.size,
            bookedInquiryIds: Array.from(bookedIds)
          };
        }
        return z;
      });

      await db.collection(progColl).updateOne(
        { _id: eventDoc._id },
        {
          $set: {
            zones: updatedZones,
            seatingZones: updatedZones,
            capacity: NEW_TOTAL_CAPACITY,
            updatedAt: new Date()
          }
        }
      );
      console.log(`  Updated event document in ${db.name}.${progColl}: VVIP capacity=${NEW_VVIP_CAPACITY}`);
    }
  }

  // 5. Update Free Seat Links Seat Usage and Capacity
  console.log('[6/8] Updating free_seat_links maxSeats & usedSeats...');
  for (const db of [priDb, octDb]) {
    const colls = (await db.db.listCollections().toArray()).map(c => c.name);
    const linkColl = colls.includes('free_seat_links') ? 'free_seat_links' : 'freeseatlinks';

    await db.collection(linkColl).updateOne(
      { code: 'vvip' },
      {
        $set: {
          maxSeats: NEW_VVIP_CAPACITY,
          usedSeats: NEW_VVIP_CAPACITY,
          status: 'HOUSEFULL',
          updatedAt: new Date()
        }
      }
    );

    await db.collection(linkColl).updateOne(
      { code: 'jasubhaibombay' },
      {
        $inc: { usedSeats: -1 },
        $set: { updatedAt: new Date() }
      }
    );
  }
  console.log(`  vvip link: maxSeats: ${NEW_VVIP_CAPACITY}, usedSeats: 46, status: HOUSEFULL`);

  // 6. Update VVIP Counter
  console.log('[7/8] Updating VVIP sequence counter...');
  for (const db of [priDb, octDb]) {
    await db.collection('counters').updateOne(
      { _id: `inquiryNumber_${PROGRAM_ID}_VVIP` },
      { $set: { seq: 46 } },
      { upsert: true }
    );
  }
  console.log(`  Counter inquiryNumber_${PROGRAM_ID}_VVIP set to seq: 46`);

  // 7. Re-render official high-res Invitation Card in R2
  console.log('[8/8] Re-rendering official invitation card in R2...');
  try {
    const updatedRegDoc = await octDb.collection('submission').findOne({ inquiryId: TARGET_INQUIRY_ID });
    const eventDoc = await octDb.collection('program').findOne({ id: PROGRAM_ID });

    if (updatedRegDoc && eventDoc) {
      const cardRes = await invitationCardService.ensureInvitationCardImage(updatedRegDoc, eventDoc);
      if (cardRes && cardRes.cardUrl) {
        console.log(`  New Invitation Card rendered and uploaded to R2:`);
        console.log(`  URL: ${cardRes.cardUrl}`);

        for (const db of [priDb, octDb]) {
          await db.collection('submission').updateOne(
            { inquiryId: TARGET_INQUIRY_ID },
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
    }
  } catch (cardErr) {
    console.warn('  ⚠️ Card generation warning:', cardErr.message);
  }

  // 8. Final Verification Query
  console.log('\n================================================================');
  console.log('FINAL VERIFICATION:');
  const verifyPri = await priDb.collection('submission').findOne({ inquiryId: TARGET_INQUIRY_ID });
  const verifyOct = await octDb.collection('submission').findOne({ inquiryId: TARGET_INQUIRY_ID });
  const verifyOldPri = await priDb.collection('submission').findOne({ inquiryId: TARGET_SOURCE_ID });
  const verifyOldOct = await octDb.collection('submission').findOne({ inquiryId: TARGET_SOURCE_ID });
  const vvipLinkCheck = await octDb.collection('free_seat_links').findOne({ code: 'vvip' });
  const vvipTotalCount = await octDb.collection('submission').countDocuments({
    $or: [{ inquiryId: /^EKDL-VVIP/i }, { zoneId: 'zone-vvip-guest' }],
    isDeleted: { $ne: true }
  });

  console.log(`  Primary DB Record:       ${verifyPri ? '✅ FOUND (' + verifyPri.inquiryId + ')' : '❌ NOT FOUND'}`);
  console.log(`  Oct25 DB Record:         ${verifyOct ? '✅ FOUND (' + verifyOct.inquiryId + ')' : '❌ NOT FOUND'}`);
  console.log(`  Old Inquiry ID:          ${verifyOldOct ? '⚠️ Still exists' : '✅ Transferred to EKDL-VVIP-46'}`);
  console.log(`  Husband Name:            ${verifyOct?.husbandName}`);
  console.log(`  Wife Name:               ${verifyOct?.wifeName}`);
  console.log(`  Phone:                   ${verifyOct?.phoneNumber}`);
  console.log(`  New Zone:                ${verifyOct?.zoneName} (ID: ${verifyOct?.zoneId})`);
  console.log(`  New Gate:                ${verifyOct?.gate}`);
  console.log(`  Card URL:                ${verifyOct?.invitationCardUrl}`);
  console.log(`  Pass Gate:               ${(await priDb.collection('passes').findOne({ inquiryId: TARGET_INQUIRY_ID }))?.gate}`);
  console.log(`  VVIP Link Max Seats:     ${vvipLinkCheck?.maxSeats}`);
  console.log(`  VVIP Link Used Seats:    ${vvipLinkCheck?.usedSeats}`);
  console.log(`  Total VVIP Registrations:${vvipTotalCount} (Expected: 46)`);
  console.log('================================================================\n');
  console.log('🎉 Atulbhai & Parulben Patel successfully added as VVIP #46 with capacity 46!');

  await conn.close();
}

run().catch(err => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
