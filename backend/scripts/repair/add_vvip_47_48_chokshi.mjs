/**
 * PURPOSE: Add 2 New Special VVIP Guest Couples:
 *          1. EKDL-VVIP-47: Deep D Chokshi & Paridhi Deep Chokshi (7046008303)
 *          2. EKDL-VVIP-48: Deepak Chokshi & Sheetal Chokshi (7046008301)
 *          Update VVIP capacity to 48 and total grand capacity to 2,891.
 * COLLECTIONS: submission (ekdujekeliye, ekdujekeliye_oct25),
 *              program (ekdujekeliye, ekdujekeliye_oct25),
 *              free_seat_links (ekdujekeliye, ekdujekeliye_oct25),
 *              counter (ekdujekeliye, ekdujekeliye_oct25),
 *              passes (ekdujekeliye)
 * PROVIDERS: Cloudflare R2 (composite VVIP invitation cards), Ed25519 QR signing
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
import crypto from 'crypto';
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

const PROGRAM_ID = 'prog-25oct-mega-seminar-2026';
const NEW_VVIP_CAPACITY = 48;
const NEW_TOTAL_CAPACITY = 2891;

const NEW_VVIP_COUPLES = [
  {
    inquiryId: 'EKDL-VVIP-47',
    husbandName: 'Deep D Chokshi',
    wifeName: 'Paridhi Deep Chokshi',
    surname: 'Chokshi',
    phoneNumber: '7046008303'
  },
  {
    inquiryId: 'EKDL-VVIP-48',
    husbandName: 'Deepak Chokshi',
    wifeName: 'Sheetal Chokshi',
    surname: 'Chokshi',
    phoneNumber: '7046008301'
  }
];

async function run() {
  console.log('================================================================');
  console.log('  ADD NEW SPECIAL VVIP GUEST COUPLES & UPDATE CAPACITY TO 48');
  console.log(`  TARGET CAPACITY: VVIP Capacity set to ${NEW_VVIP_CAPACITY}`);
  console.log(`  MODE:            ${isExecute ? '🔴 LIVE EXECUTION (--execute)' : '🟢 DRY-RUN (Safe Read-Only)'}`);
  console.log('================================================================\n');

  const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
  const priDb = conn.useDb('ekdujekeliye');
  const octDb = conn.useDb('ekdujekeliye_oct25');

  // 1. Verify VVIP link exists
  const octVvipLink = await octDb.collection('free_seat_links').findOne({ code: 'vvip' });
  const priVvipLink = await priDb.collection('free_seat_links').findOne({ code: 'vvip' });
  if (!octVvipLink) {
    console.error('❌ VVIP link not found in free_seat_links.');
    await conn.close();
    process.exit(1);
  }

  // 2. Verify collision for each couple
  for (const c of NEW_VVIP_COUPLES) {
    const existingInq = await octDb.collection('submission').findOne({ inquiryId: c.inquiryId });
    if (existingInq) {
      console.error(`❌ Collision: InquiryId ${c.inquiryId} already exists: ${existingInq.husbandName} & ${existingInq.wifeName}`);
      await conn.close();
      process.exit(1);
    }
    const existingPhone = await octDb.collection('submission').findOne({
      $or: [
        { phoneNumber: c.phoneNumber },
        { phoneNumber: `91${c.phoneNumber}` },
        { phoneNumber: `+91${c.phoneNumber}` }
      ],
      isDeleted: { $ne: true }
    });
    if (existingPhone) {
      console.error(`❌ Collision: Phone ${c.phoneNumber} already registered under ${existingPhone.inquiryId}: ${existingPhone.husbandName}`);
      await conn.close();
      process.exit(1);
    }
    console.log(`✅ Verified ${c.inquiryId} (${c.husbandName} & ${c.wifeName}, ${c.phoneNumber}) - No collision.`);
  }

  // 3. Snapshot pre-mutation state
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const snapshotPath = path.resolve(__dirname, `snapshot_vvip_47_48_${Date.now()}.json`);

  const currentProgram = await octDb.collection('program').findOne({ id: PROGRAM_ID });
  const currentLink = octVvipLink;

  const snapshotData = {
    timestamp: new Date().toISOString(),
    action: 'add_vvip_47_48_chokshi',
    newVvipCapacity: NEW_VVIP_CAPACITY,
    currentLink,
    currentVvipZone: (currentProgram?.zones || []).find(z => z.id === 'zone-vvip-guest'),
    couplesToAdd: NEW_VVIP_COUPLES
  };

  if (!isExecute) {
    console.log('\n================================================================');
    console.log('[DRY-RUN] Verification complete. Safe actions to be performed with --execute:');
    console.log(`  1. Write snapshot to: ${snapshotPath}`);
    console.log(`  2. Insert ${NEW_VVIP_COUPLES.length} new VVIP registrations into ekdujekeliye.submission & ekdujekeliye_oct25.submission:`);
    NEW_VVIP_COUPLES.forEach(c => {
      console.log(`     - [${c.inquiryId}] ${c.husbandName} & ${c.wifeName} | Phone: ${c.phoneNumber} | Gate B (Special VVIP Entrance)`);
    });
    console.log(`  3. Generate cryptographic QR passes in ekdujekeliye.passes for both couples with Gate B.`);
    console.log(`  4. Update program seating zones in both DBs:`);
    console.log(`     - zone-vvip-guest capacity -> ${NEW_VVIP_CAPACITY}, bookedCouples -> ${NEW_VVIP_CAPACITY}`);
    console.log(`     - bookedInquiryIds -> add EKDL-VVIP-47, EKDL-VVIP-48`);
    console.log(`     - total event capacity -> ${NEW_TOTAL_CAPACITY}`);
    console.log(`  5. Update free_seat_links for 'vvip' in both DBs:`);
    console.log(`     - maxSeats -> ${NEW_VVIP_CAPACITY}, usedSeats -> ${NEW_VVIP_CAPACITY}, status -> HOUSEFULL`);
    console.log(`  6. Update counters inquiryNumber_${PROGRAM_ID}_VVIP -> seq: ${NEW_VVIP_CAPACITY}`);
    console.log(`  7. Render official luxury VVIP invitation cards in Cloudflare R2.`);
    console.log('================================================================\n');
    console.log('👉 Re-run command with --execute to commit these changes.');
    await conn.close();
    return;
  }

  // --- LIVE EXECUTION ---
  console.log(`\nWriting pre-mutation snapshot to: ${snapshotPath}`);
  fs.writeFileSync(snapshotPath, JSON.stringify(snapshotData, null, 2), 'utf-8');

  // Step 1: Create Submissions
  console.log('\n[1/6] Creating submission documents in ekdujekeliye & ekdujekeliye_oct25...');
  for (const c of NEW_VVIP_COUPLES) {
    const newDoc = {
      inquiryId: c.inquiryId,
      customerToken: crypto.randomBytes(16).toString('hex'),
      husbandName: c.husbandName,
      wifeName: c.wifeName,
      surname: c.surname,
      phoneNumber: c.phoneNumber,
      husband: {
        name: c.husbandName,
        phone: c.phoneNumber,
        email: null,
        normalizedPhone: null,
        normalizedEmail: null
      },
      wife: {
        name: c.wifeName,
        phone: null,
        email: null,
        normalizedPhone: null,
        normalizedEmail: null
      },
      anniversaryDate: null,
      primaryContact: 'husband',
      whatsappOptIn: true,
      whatsappOptInAt: new Date(),
      whatsappConsentSource: 'free_seat_form',
      whatsappMarketingOptIn: false,
      whatsappOptOutAt: null,
      whatsappOptOutReason: '',
      programId: PROGRAM_ID,
      programName: 'Ek Duje Ke Liye - World Record Couple Seminar',
      programDate: '2026-10-25',
      programTime: '1:30 PM',
      couplePhoto: 'https://www.ekdujekeliye.in/sample_couple.png',
      paymentScreenshot: null,
      status: 'approved',
      isVip: true,
      payment: {
        provider: 'razorpay',
        status: 'captured',
        amount: 0,
        currency: 'INR',
        paidAt: new Date(),
        attempts: 0,
        createdAt: new Date()
      },
      ticketingPlatform: null,
      externalOrderId: null,
      externalTicketId: null,
      promoCode: {
        code: null,
        discountAmount: 0,
        originalAmount: null,
        appliedAt: null
      },
      vipLinkCode: 'vvip',
      vipLinkName: 'Special VVIP Guest Pass (૫૦ સીટ્સ)',
      vipCategory: 'GUEST',
      team100MemberId: null,
      team100MemberName: null,
      team100ReferralCode: null,
      trackingLinkId: null,
      trackingLinkName: null,
      trackingLinkCode: null,
      freeSeatLinkId: octVvipLink._id,
      freeSeatLinkCode: 'vvip',
      freeSeatLinkName: 'Special VVIP Guest Pass (૫૦ સીટ્સ)',
      freeSeatType: 'VVIP',
      zoneId: 'zone-vvip-guest',
      zoneName: 'Special VVIP Guest (સ્પેશિયલ VVIP ગેસ્ટ)',
      zonePrice: 0,
      gate: 'Gate B (Special VVIP Entrance)',
      assignedGate: 'Gate B (Special VVIP Entrance)',
      attendance: 'unmarked',
      attendanceMarkedAt: null,
      isDeleted: false,
      deletedAt: null,
      rejectionReason: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
      photoRotate: 0,
      frameExportStatus: 'NOT_EXPORTED',
      frameExportedAt: null,
      frameExportBatch: 0,
      paymentReminder: {
        count: 0,
        lastSentAt: null,
        nextReminderAt: null
      },
      finalization: {
        state: 'COMPLETE',
        capacityState: 'COMPLETE',
        capacityIncremented: true,
        ledgerState: 'COMPLETE',
        ledgerRecorded: true,
        passState: 'COMPLETE',
        passIssued: true,
        notificationState: 'COMPLETE',
        notificationQueued: true,
        remindersState: 'COMPLETE',
        remindersCancelled: true,
        lifecycleState: 'COMPLETE',
        lifecycleScheduled: true,
        attempts: 0,
        lastError: null,
        nextRetryAt: null,
        completedAt: new Date()
      },
      previousInquiryId: null,
      mediaProvider: 'R2',
      createdAt: new Date(),
      updatedAt: new Date(),
      __v: 0
    };

    await priDb.collection('submission').insertOne({ ...newDoc });
    await octDb.collection('submission').insertOne({ ...newDoc });
    console.log(`  Inserted [${c.inquiryId}] ${c.husbandName} & ${c.wifeName} into both DB submissions.`);
  }

  // Step 2: Create QR Passes
  console.log('\n[2/6] Generating passes in ekdujekeliye.passes...');
  for (const c of NEW_VVIP_COUPLES) {
    const regDoc = await priDb.collection('submission').findOne({ inquiryId: c.inquiryId });
    const passId = `EDKL-P-${crypto.randomBytes(7).toString('hex').toUpperCase()}`;
    const nowSeconds = Math.floor(Date.now() / 1000);
    const passPayload = {
      v: 1,
      eventId: PROGRAM_ID,
      passId,
      version: 1,
      issuedAt: nowSeconds,
      keyId: 'edkl-k1'
    };
    const qrToken = signPassPayload(passPayload);

    await priDb.collection('passes').insertOne({
      passId,
      eventId: PROGRAM_ID,
      registrationId: regDoc._id,
      inquiryId: c.inquiryId,
      version: 1,
      qrVersion: 1,
      status: 'ACTIVE',
      qrToken,
      keyId: 'edkl-k1',
      firstScannedAt: null,
      lastScannedAt: null,
      scanCount: 0,
      issuedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      __v: 0,
      gate: 'Gate B (Special VVIP Entrance)'
    });
    console.log(`  Pass ${passId} created for [${c.inquiryId}].`);
  }

  // Step 3: Update Program Zones
  console.log('\n[3/6] Updating event seating zones to capacity 48 in both DBs...');
  for (const db of [priDb, octDb]) {
    const colls = (await db.db.listCollections().toArray()).map(c => c.name);
    const progColl = colls.includes('program') ? 'program' : 'events';

    const event = await db.collection(progColl).findOne({
      $or: [{ id: PROGRAM_ID }, { slug: PROGRAM_ID }]
    });

    if (event) {
      const rawZones = event.zones || event.seatingZones || [];
      const updatedZones = rawZones.map(z => {
        if (z.id === 'zone-vvip-guest') {
          const bookedSet = new Set(z.bookedInquiryIds || []);
          NEW_VVIP_COUPLES.forEach(c => bookedSet.add(c.inquiryId));
          const sorted = Array.from(bookedSet).sort((a,b) => {
            const numA = parseInt(a.replace(/\D/g, '') || '0', 10);
            const numB = parseInt(b.replace(/\D/g, '') || '0', 10);
            return numA - numB;
          });
          return {
            ...z,
            capacity: NEW_VVIP_CAPACITY,
            bookedCouples: sorted.length,
            bookedInquiryIds: sorted,
            isHousefull: true,
            status: 'housefull'
          };
        }
        return z;
      });

      await db.collection(progColl).updateOne(
        { _id: event._id },
        {
          $set: {
            zones: updatedZones,
            seatingZones: updatedZones,
            capacity: NEW_TOTAL_CAPACITY,
            updatedAt: new Date()
          }
        }
      );
      console.log(`  Updated event ${db.name}.${progColl}: VVIP capacity: ${NEW_VVIP_CAPACITY}, booked: ${NEW_VVIP_CAPACITY}`);
    }
  }

  // Step 4: Update FreeSeatLinks
  console.log('\n[4/6] Updating free_seat_links for /free-pass?code=vvip...');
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
  }
  console.log(`  free_seat_links vvip: maxSeats: ${NEW_VVIP_CAPACITY}, usedSeats: ${NEW_VVIP_CAPACITY}`);

  // Step 5: Update VVIP Counter
  console.log('\n[5/6] Updating VVIP counter sequence to 48...');
  for (const db of [priDb, octDb]) {
    await db.collection('counters').updateOne(
      { _id: `inquiryNumber_${PROGRAM_ID}_VVIP` },
      { $set: { seq: NEW_VVIP_CAPACITY } },
      { upsert: true }
    );
  }
  console.log(`  Counter set to seq: ${NEW_VVIP_CAPACITY}`);

  // Step 6: Render High-Resolution Luxury Invitation Cards in Cloudflare R2
  console.log('\n[6/6] Generating luxury VVIP invitation cards in Cloudflare R2...');
  for (const c of NEW_VVIP_COUPLES) {
    try {
      const cardRes = await invitationCardService.ensureInvitationCardImage(c.inquiryId);
      if (cardRes && cardRes.cardUrl) {
        console.log(`  [${c.inquiryId}] Invitation Card URL: ${cardRes.cardUrl}`);
        for (const db of [priDb, octDb]) {
          await db.collection('submission').updateOne(
            { inquiryId: c.inquiryId },
            {
              $set: {
                invitationCardUrl: cardRes.cardUrl,
                invitationHash: cardRes.hash,
                invitationVersion: cardRes.version || 1,
                invitationGeneratedAt: new Date()
              }
            }
          );
        }
      }
    } catch (cardErr) {
      console.warn(`  ⚠️ Card generation warning for ${c.inquiryId}:`, cardErr.message);
    }
  }

  // Final Verification
  console.log('\n================================================================');
  console.log('FINAL VERIFICATION:');
  for (const c of NEW_VVIP_COUPLES) {
    const verifyOct = await octDb.collection('submission').findOne({ inquiryId: c.inquiryId });
    const verifyPri = await priDb.collection('submission').findOne({ inquiryId: c.inquiryId });
    const pass = await priDb.collection('passes').findOne({ inquiryId: c.inquiryId });
    console.log(`  ${c.inquiryId}:`);
    console.log(`    Oct25 Sub:  ${verifyOct ? '✅' : '❌'} | Pri Sub: ${verifyPri ? '✅' : '❌'}`);
    console.log(`    Couple:     ${verifyOct?.husbandName} & ${verifyOct?.wifeName} (${verifyOct?.phoneNumber})`);
    console.log(`    Zone:       ${verifyOct?.zoneName} | Gate: ${verifyOct?.gate}`);
    console.log(`    Card URL:   ${verifyOct?.invitationCardUrl}`);
    console.log(`    Pass ID:    ${pass?.passId} (Gate: ${pass?.gate})`);
  }

  const vvipTotalCount = await octDb.collection('submission').countDocuments({
    $or: [{ inquiryId: /^EKDL-VVIP/i }, { zoneId: 'zone-vvip-guest' }],
    isDeleted: { $ne: true }
  });
  const vvipLink = await octDb.collection('free_seat_links').findOne({ code: 'vvip' });
  console.log(`\n  Total VVIP Registrations in DB: ${vvipTotalCount} (Expected: 48)`);
  console.log(`  VVIP Link Max Seats:            ${vvipLink?.maxSeats} (Used: ${vvipLink?.usedSeats})`);
  console.log('================================================================\n');
  console.log('🎉 Both couples successfully added as VVIP #47 and #48 with capacity 48!');

  await conn.close();
}

run().catch(err => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
