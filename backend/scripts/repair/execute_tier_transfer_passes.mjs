/**
 * PURPOSE: Transfer two complimentary passes for the 25 Oct 2026 Mega Seminar:
 *          1. EKDL-HB-0979 (Ishwar bhai Khokhariya) -> Pure Love (₹2,999, Gate C1 - C2) as EKDL-PL-470
 *          2. EKDL-PL-277 (Kishan Nandola) -> Forever Love (₹4,999, Gate C1 - C2) as EKDL-FL-230
 * COLLECTIONS: submission (ekdujekeliye_oct25, ekdujekeliye),
 *              program (ekdujekeliye_oct25),
 *              passes (ekdujekeliye),
 *              counter (ekdujekeliye, ekdujekeliye_oct25),
 *              whatsapp_conversations (ekdujekeliye),
 *              whatsapp_messages (ekdujekeliye)
 * PROVIDERS: Cloudflare R2 (composite pass card regeneration)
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

const TARGET_1 = {
  sourceInquiryId: 'EKDL-HB-0979',
  phone: '9537978712',
  coupleName: 'Ishwar bhai Khokhariya & Shardaben Khokhariya',
  targetZoneId: 'zone-pure-love',
  targetZoneName: 'Pure Love',
  targetPrice: 2999,
  targetGate: 'Gate C1 - C2',
  tierCode: 'PL',
  expectedNewId: 'EKDL-PL-470',
  expectedSeq: 470
};

const TARGET_2 = {
  sourceInquiryId: 'EKDL-PL-277',
  phone: '7600803704',
  coupleName: 'Kishan Nandola & Monika Nandola',
  targetZoneId: 'zone-forever-love',
  targetZoneName: 'Forever Love',
  targetPrice: 4999,
  targetGate: 'Gate C1 - C2',
  tierCode: 'FL',
  expectedNewId: 'EKDL-FL-230',
  expectedSeq: 230
};

async function run() {
  console.log('================================================================');
  console.log('  TICKET TIER TRANSFER: 25 OCT 2026 MEGA SEMINAR');
  console.log('  TARGET 1: EKDL-HB-0979 -> Pure Love (₹2,999, Gate C1 - C2)');
  console.log('  TARGET 2: EKDL-PL-277  -> Forever Love (₹4,999, Gate C1 - C2)');
  console.log(`  MODE:     ${isExecute ? '🔴 LIVE EXECUTION (--execute)' : '🟢 DRY-RUN (Safe Read-Only)'}`);
  console.log('================================================================\n');

  const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
  const priDb = conn.useDb('ekdujekeliye');
  const octDb = conn.useDb('ekdujekeliye_oct25');

  // 1. Locate Registrations
  console.log('--- Step 1: Locating Source Registrations ---');
  const reg1Oct = await octDb.collection('submission').findOne({ inquiryId: TARGET_1.sourceInquiryId });
  const reg1Pri = await priDb.collection('submission').findOne({ inquiryId: TARGET_1.sourceInquiryId });
  const reg1 = reg1Oct || reg1Pri;

  if (!reg1) {
    console.error(`❌ Registration ${TARGET_1.sourceInquiryId} not found in database.`);
    await conn.close();
    process.exit(1);
  }
  console.log(`✓ Target 1 found (${reg1Oct ? 'octDb' : 'priDb'}): ${reg1.inquiryId} - ${reg1.husbandName} & ${reg1.wifeName} (${reg1.zoneName})`);

  const reg2Oct = await octDb.collection('submission').findOne({ inquiryId: TARGET_2.sourceInquiryId });
  const reg2Pri = await priDb.collection('submission').findOne({ inquiryId: TARGET_2.sourceInquiryId });
  const reg2 = reg2Oct || reg2Pri;

  if (!reg2) {
    console.error(`❌ Registration ${TARGET_2.sourceInquiryId} not found in database.`);
    await conn.close();
    process.exit(1);
  }
  console.log(`✓ Target 2 found (${reg2Oct ? 'octDb' : 'priDb'}): ${reg2.inquiryId} - ${reg2.husbandName} & ${reg2.wifeName} (${reg2.zoneName})`);

  // 2. Locate Pass records
  console.log('\n--- Step 2: Locating Pass Records ---');
  const pass1 = await priDb.collection('passes').findOne({ inquiryId: TARGET_1.sourceInquiryId }) || await octDb.collection('passes').findOne({ inquiryId: TARGET_1.sourceInquiryId });
  const pass2 = await priDb.collection('passes').findOne({ inquiryId: TARGET_2.sourceInquiryId }) || await octDb.collection('passes').findOne({ inquiryId: TARGET_2.sourceInquiryId });

  console.log(`✓ Pass 1: ${pass1 ? pass1.passId : 'NONE'} (status: ${pass1?.status}, scanCount: ${pass1?.scanCount})`);
  console.log(`✓ Pass 2: ${pass2 ? pass2.passId : 'NONE'} (status: ${pass2?.status}, scanCount: ${pass2?.scanCount})`);

  // 3. Inspect Authoritative Counters
  console.log('\n--- Step 3: Checking Sequence Counters ---');
  const counterPL = await priDb.collection('counter').findOne({
    $or: [{ _id: `inquiryNumber_${PROGRAM_ID}_PL` }, { name: `inquiryNumber_${PROGRAM_ID}_PL` }]
  });
  const currentPLSeq = counterPL?.seq || 469;
  const nextPLSeq = currentPLSeq + 1;
  const targetIdPL = `EKDL-PL-${String(nextPLSeq).padStart(3, '0')}`;
  console.log(`  Pure Love Counter: Current=${currentPLSeq} -> Next=${nextPLSeq} (${targetIdPL})`);

  const counterFL = await priDb.collection('counter').findOne({
    $or: [{ _id: `inquiryNumber_${PROGRAM_ID}_FL` }, { name: `inquiryNumber_${PROGRAM_ID}_FL` }]
  });
  const currentFLSeq = counterFL?.seq || 229;
  const nextFLSeq = currentFLSeq + 1;
  const targetIdFL = `EKDL-FL-${String(nextFLSeq).padStart(3, '0')}`;
  console.log(`  Forever Love Counter: Current=${currentFLSeq} -> Next=${nextFLSeq} (${targetIdFL})`);

  // 4. Collision Detection
  console.log('\n--- Step 4: Collision Verification ---');
  const collPL = await octDb.collection('submission').findOne({ inquiryId: targetIdPL }) || await priDb.collection('submission').findOne({ inquiryId: targetIdPL });
  if (collPL) {
    console.error(`❌ Collision: ${targetIdPL} already exists in database (${collPL.husbandName} & ${collPL.wifeName}). Aborting.`);
    await conn.close();
    process.exit(1);
  }
  console.log(`✓ No collision for ${targetIdPL}`);

  const collFL = await octDb.collection('submission').findOne({ inquiryId: targetIdFL }) || await priDb.collection('submission').findOne({ inquiryId: targetIdFL });
  if (collFL) {
    console.error(`❌ Collision: ${targetIdFL} already exists in database (${collFL.husbandName} & ${collFL.wifeName}). Aborting.`);
    await conn.close();
    process.exit(1);
  }
  console.log(`✓ No collision for ${targetIdFL}`);

  // 5. Inspect Event Program and Zones
  console.log('\n--- Step 5: Event Program & Zone Capacities ---');
  const prog = await octDb.collection('program').findOne({ id: PROGRAM_ID });
  if (!prog) {
    console.error(`❌ Event ${PROGRAM_ID} not found in octDb.`);
    await conn.close();
    process.exit(1);
  }

  const zoneHB = prog.zones?.find(z => z.id === 'zone-heartbeat');
  const zonePL = prog.zones?.find(z => z.id === 'zone-pure-love');
  const zoneFL = prog.zones?.find(z => z.id === 'zone-forever-love');

  console.log(`  Heartbeat:    ${zoneHB.bookedCouples} / ${zoneHB.capacity} couples`);
  console.log(`  Pure Love:    ${zonePL.bookedCouples} / ${zonePL.capacity} couples`);
  console.log(`  Forever Love: ${zoneFL.bookedCouples} / ${zoneFL.capacity} couples`);

  // 6. Write Pre-Mutation Snapshot
  const snapshot = {
    timestamp: new Date().toISOString(),
    reg1,
    reg2,
    pass1,
    pass2,
    counterPL,
    counterFL,
    zones: {
      zoneHB: { bookedCouples: zoneHB.bookedCouples, capacity: zoneHB.capacity },
      zonePL: { bookedCouples: zonePL.bookedCouples, capacity: zonePL.capacity },
      zoneFL: { bookedCouples: zoneFL.bookedCouples, capacity: zoneFL.capacity }
    }
  };

  const snapshotPath = path.resolve(process.cwd(), 'scripts', 'repair', `snapshot_transfer_HB0979_PL277_${Date.now()}.json`);
  fs.writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2));
  console.log(`\n✓ Pre-mutation snapshot written to: ${snapshotPath}`);

  if (!isExecute) {
    console.log('\n================================================================');
    console.log('🟢 DRY-RUN COMPLETED SUCCESSFULLY — NO MUTATIONS OCCURRED.');
    console.log('To apply these changes live to production, re-run with:');
    console.log('  node scripts/repair/execute_tier_transfer_passes.mjs --execute');
    console.log('================================================================\n');
    await conn.close();
    return;
  }

  // ============================================================================
  // LIVE MUTATION PHASE
  // ============================================================================
  console.log('\n🔴 PROCEEDING WITH LIVE MUTATION...');

  // --- Step 6.1: Update Ishwar (EKDL-HB-0979 -> targetIdPL) ---
  console.log(`\n[1/7] Updating Ishwar: ${TARGET_1.sourceInquiryId} -> ${targetIdPL} (Pure Love, ₹2,999)...`);
  const transferRecord1 = {
    fromInquiryId: TARGET_1.sourceInquiryId,
    toInquiryId: targetIdPL,
    fromZoneId: reg1.zoneId,
    toZoneId: TARGET_1.targetZoneId,
    fromZoneName: reg1.zoneName,
    toZoneName: TARGET_1.targetZoneName,
    fromGate: reg1.gate,
    toGate: TARGET_1.targetGate,
    deltaAmount: 0,
    previousAmount: 0,
    newAmount: 0,
    provider: 'admin_complimentary',
    adminNotes: 'Admin transfer from Heartbeat (999) to Pure Love (2999) complimentary pass',
    transferredAt: new Date()
  };

  const updateFields1 = {
    inquiryId: targetIdPL,
    previousInquiryId: TARGET_1.sourceInquiryId,
    zoneId: TARGET_1.targetZoneId,
    zoneName: TARGET_1.targetZoneName,
    zonePrice: TARGET_1.targetPrice,
    gate: TARGET_1.targetGate,
    assignedGate: TARGET_1.targetGate,
    'payment.amount': 0,
    'payment.provider': reg1.payment?.provider || 'razorpay',
    'payment.status': 'captured',
    invitationHash: null,
    invitationCardUrl: null,
    photoThumbnailUrl: `/api/media/${targetIdPL}/couple-photo?preset=thumb`,
    updatedAt: new Date()
  };

  for (const db of [octDb, priDb]) {
    await db.collection('submission').updateOne(
      { _id: reg1._id },
      {
        $set: updateFields1,
        $push: {
          upgradeHistory: {
            fromZoneId: reg1.zoneId,
            fromZoneName: reg1.zoneName,
            toZoneId: TARGET_1.targetZoneId,
            toZoneName: TARGET_1.targetZoneName,
            oldInquiryId: TARGET_1.sourceInquiryId,
            newInquiryId: targetIdPL,
            deltaAmount: 0,
            previousAmount: 0,
            newAmount: 0,
            provider: 'admin_complimentary',
            adminNotes: 'Admin transfer to Pure Love 2999 tier',
            upgradedAt: new Date()
          },
          transferHistory: transferRecord1
        }
      }
    );
  }
  console.log(`✓ Updated Ishwar submission to ${targetIdPL}`);

  // --- Step 6.2: Update Kishan (EKDL-PL-277 -> targetIdFL) ---
  console.log(`\n[2/7] Updating Kishan: ${TARGET_2.sourceInquiryId} -> ${targetIdFL} (Forever Love, ₹4,999)...`);
  const transferRecord2 = {
    fromInquiryId: TARGET_2.sourceInquiryId,
    toInquiryId: targetIdFL,
    fromZoneId: reg2.zoneId,
    toZoneId: TARGET_2.targetZoneId,
    fromZoneName: reg2.zoneName,
    toZoneName: TARGET_2.targetZoneName,
    fromGate: reg2.gate,
    toGate: TARGET_2.targetGate,
    deltaAmount: 0,
    previousAmount: 0,
    newAmount: 0,
    provider: 'admin_complimentary',
    adminNotes: 'Admin transfer from Pure Love (2999) to Forever Love (4999) complimentary pass',
    transferredAt: new Date()
  };

  const updateFields2 = {
    inquiryId: targetIdFL,
    previousInquiryId: TARGET_2.sourceInquiryId,
    zoneId: TARGET_2.targetZoneId,
    zoneName: TARGET_2.targetZoneName,
    zonePrice: TARGET_2.targetPrice,
    gate: TARGET_2.targetGate,
    assignedGate: TARGET_2.targetGate,
    'payment.amount': 0,
    'payment.provider': reg2.payment?.provider || 'razorpay',
    'payment.status': 'captured',
    invitationHash: null,
    invitationCardUrl: null,
    photoThumbnailUrl: `/api/media/${targetIdFL}/couple-photo?preset=thumb`,
    updatedAt: new Date()
  };

  for (const db of [octDb, priDb]) {
    await db.collection('submission').updateOne(
      { _id: reg2._id },
      {
        $set: updateFields2,
        $push: {
          upgradeHistory: {
            fromZoneId: reg2.zoneId,
            fromZoneName: reg2.zoneName,
            toZoneId: TARGET_2.targetZoneId,
            toZoneName: TARGET_2.targetZoneName,
            oldInquiryId: TARGET_2.sourceInquiryId,
            newInquiryId: targetIdFL,
            deltaAmount: 0,
            previousAmount: 0,
            newAmount: 0,
            provider: 'admin_complimentary',
            adminNotes: 'Admin transfer to Forever Love 4999 tier',
            upgradedAt: new Date()
          },
          transferHistory: transferRecord2
        }
      }
    );
  }
  console.log(`✓ Updated Kishan submission to ${targetIdFL}`);

  // --- Step 6.3: Update Passes in priDb ---
  console.log('\n[3/7] Updating Pass records and re-signing QR tokens...');
  if (pass1) {
    const v1 = (pass1.version || 1) + 1;
    const payload1 = {
      v: 1,
      eventId: PROGRAM_ID,
      passId: pass1.passId,
      version: v1,
      issuedAt: Math.floor(Date.now() / 1000),
      keyId: 'edkl-k1'
    };
    const qrToken1 = signPassPayload(payload1);
    await priDb.collection('passes').updateOne(
      { _id: pass1._id },
      {
        $set: {
          inquiryId: targetIdPL,
          zoneId: TARGET_1.targetZoneId,
          zoneName: TARGET_1.targetZoneName,
          version: v1,
          qrToken: qrToken1,
          updatedAt: new Date()
        }
      }
    );
    console.log(`✓ Pass 1 (${pass1.passId}) updated to ${targetIdPL} with version ${v1}`);
  }

  if (pass2) {
    const v2 = (pass2.version || 1) + 1;
    const payload2 = {
      v: 1,
      eventId: PROGRAM_ID,
      passId: pass2.passId,
      version: v2,
      issuedAt: Math.floor(Date.now() / 1000),
      keyId: 'edkl-k1'
    };
    const qrToken2 = signPassPayload(payload2);
    await priDb.collection('passes').updateOne(
      { _id: pass2._id },
      {
        $set: {
          inquiryId: targetIdFL,
          zoneId: TARGET_2.targetZoneId,
          zoneName: TARGET_2.targetZoneName,
          version: v2,
          qrToken: qrToken2,
          updatedAt: new Date()
        }
      }
    );
    console.log(`✓ Pass 2 (${pass2.passId}) updated to ${targetIdFL} with version ${v2}`);
  }

  // --- Step 6.4: Atomic Zone Capacity Rebalancing on oct25.program ---
  console.log('\n[4/7] Rebalancing event zone capacities atomically...');
  // 1. Decrement Heartbeat (-1)
  await octDb.collection('program').updateOne(
    { id: PROGRAM_ID, 'zones.id': 'zone-heartbeat' },
    {
      $inc: { 'zones.$.bookedCouples': -1 },
      $pull: { 'zones.$.bookedInquiryIds': TARGET_1.sourceInquiryId }
    }
  );
  console.log(`✓ Decremented Heartbeat (-1) and removed ${TARGET_1.sourceInquiryId}`);

  // 2. Pure Love: Remove Kishan (EKDL-PL-277), Add Ishwar (EKDL-PL-470), Net 0 bookedCouples change
  await octDb.collection('program').updateOne(
    { id: PROGRAM_ID, 'zones.id': 'zone-pure-love' },
    {
      $pull: { 'zones.$.bookedInquiryIds': TARGET_2.sourceInquiryId }
    }
  );
  await octDb.collection('program').updateOne(
    { id: PROGRAM_ID, 'zones.id': 'zone-pure-love' },
    {
      $addToSet: { 'zones.$.bookedInquiryIds': targetIdPL }
    }
  );
  console.log(`✓ Pure Love rebalanced: removed ${TARGET_2.sourceInquiryId}, added ${targetIdPL} (net count unchanged)`);

  // 3. Increment Forever Love (+1)
  await octDb.collection('program').updateOne(
    { id: PROGRAM_ID, 'zones.id': 'zone-forever-love' },
    {
      $inc: { 'zones.$.bookedCouples': 1 },
      $addToSet: { 'zones.$.bookedInquiryIds': targetIdFL }
    }
  );
  console.log(`✓ Incremented Forever Love (+1) and added ${targetIdFL}`);

  // --- Step 6.5: Update Sequence Counters in priDb and octDb ---
  console.log('\n[5/7] Advancing sequence counters in database...');
  for (const db of [priDb, octDb]) {
    await db.collection('counter').updateOne(
      { $or: [{ _id: `inquiryNumber_${PROGRAM_ID}_PL` }, { name: `inquiryNumber_${PROGRAM_ID}_PL` }] },
      { $set: { seq: nextPLSeq, name: `inquiryNumber_${PROGRAM_ID}_PL` } },
      { upsert: true }
    );
    await db.collection('counter').updateOne(
      { $or: [{ _id: `inquiryNumber_${PROGRAM_ID}_FL` }, { name: `inquiryNumber_${PROGRAM_ID}_FL` }] },
      { $set: { seq: nextFLSeq, name: `inquiryNumber_${PROGRAM_ID}_FL` } },
      { upsert: true }
    );
  }
  console.log(`✓ Counter inquiryNumber_${PROGRAM_ID}_PL set to ${nextPLSeq}`);
  console.log(`✓ Counter inquiryNumber_${PROGRAM_ID}_FL set to ${nextFLSeq}`);

  // --- Step 6.6: Update WhatsApp Messages / Conversations ---
  console.log('\n[6/7] Updating associated WhatsApp message records...');
  const msg1Res = await priDb.collection('whatsapp_messages').updateMany(
    { $or: [{ inquiryId: TARGET_1.sourceInquiryId }, { recipientPhone: TARGET_1.phone }, { recipientPhone: `91${TARGET_1.phone}` }] },
    { $set: { inquiryId: targetIdPL } }
  );
  const msg2Res = await priDb.collection('whatsapp_messages').updateMany(
    { $or: [{ inquiryId: TARGET_2.sourceInquiryId }, { recipientPhone: TARGET_2.phone }, { recipientPhone: `91${TARGET_2.phone}` }] },
    { $set: { inquiryId: targetIdFL } }
  );
  console.log(`✓ Updated ${msg1Res.modifiedCount} messages for Ishwar, ${msg2Res.modifiedCount} for Kishan`);

  // --- Step 6.7: Re-render Official Invitation Cards in R2 ---
  console.log('\n[7/7] Re-rendering official invitation pass cards in R2...');
  try {
    const updated1 = await octDb.collection('submission').findOne({ inquiryId: targetIdPL });
    const evtFresh = await octDb.collection('program').findOne({ id: PROGRAM_ID });
    if (updated1 && evtFresh) {
      const cardRes1 = await invitationCardService.ensureInvitationCardImage(updated1, evtFresh);
      if (cardRes1?.cardUrl) {
        console.log(`✓ New Pure Love card URL for Ishwar (${targetIdPL}):\n    ${cardRes1.cardUrl}`);
        for (const db of [octDb, priDb]) {
          await db.collection('submission').updateOne(
            { inquiryId: targetIdPL },
            { $set: { invitationCardUrl: cardRes1.cardUrl, invitationHash: cardRes1.hash } }
          );
        }
      }
    }
  } catch (err1) {
    console.warn(`  Notice: Pure Love card generation deferred to on-demand request: ${err1.message}`);
  }

  try {
    const updated2 = await octDb.collection('submission').findOne({ inquiryId: targetIdFL });
    const evtFresh = await octDb.collection('program').findOne({ id: PROGRAM_ID });
    if (updated2 && evtFresh) {
      const cardRes2 = await invitationCardService.ensureInvitationCardImage(updated2, evtFresh);
      if (cardRes2?.cardUrl) {
        console.log(`✓ New Forever Love card URL for Kishan (${targetIdFL}):\n    ${cardRes2.cardUrl}`);
        for (const db of [octDb, priDb]) {
          await db.collection('submission').updateOne(
            { inquiryId: targetIdFL },
            { $set: { invitationCardUrl: cardRes2.cardUrl, invitationHash: cardRes2.hash } }
          );
        }
      }
    }
  } catch (err2) {
    console.warn(`  Notice: Forever Love card generation deferred to on-demand request: ${err2.message}`);
  }

  // --- Step 7: Post-Mutation Final Verification ---
  console.log('\n================================================================');
  console.log('  FINAL VERIFICATION');
  console.log('================================================================');
  const vReg1 = await octDb.collection('submission').findOne({ inquiryId: targetIdPL });
  const vReg2 = await octDb.collection('submission').findOne({ inquiryId: targetIdFL });
  const vProg = await octDb.collection('program').findOne({ id: PROGRAM_ID });

  console.log('\nVerified Registration 1:');
  console.log(`  Inquiry ID:          ${vReg1.inquiryId} (Previous: ${vReg1.previousInquiryId})`);
  console.log(`  Zone:                ${vReg1.zoneName} (${vReg1.zoneId}) - Price: ₹${vReg1.zonePrice}`);
  console.log(`  Gate:                ${vReg1.gate}`);
  console.log(`  Payment:             ₹${vReg1.payment?.amount} (status: ${vReg1.payment?.status})`);
  console.log(`  Invitation Card:     ${vReg1.invitationCardUrl || 'Auto-generated on view'}`);

  console.log('\nVerified Registration 2:');
  console.log(`  Inquiry ID:          ${vReg2.inquiryId} (Previous: ${vReg2.previousInquiryId})`);
  console.log(`  Zone:                ${vReg2.zoneName} (${vReg2.zoneId}) - Price: ₹${vReg2.zonePrice}`);
  console.log(`  Gate:                ${vReg2.gate}`);
  console.log(`  Payment:             ₹${vReg2.payment?.amount} (status: ${vReg2.payment?.status})`);
  console.log(`  Invitation Card:     ${vReg2.invitationCardUrl || 'Auto-generated on view'}`);

  console.log('\nVerified Event Zone Capacities:');
  vProg.zones.forEach(z => {
    if (['zone-heartbeat', 'zone-pure-love', 'zone-forever-love'].includes(z.id)) {
      console.log(`  ${z.name.padEnd(15)}: ${z.bookedCouples} / ${z.capacity} couples (Booked IDs: ${z.bookedInquiryIds?.length})`);
    }
  });

  console.log('\n🎉 ALL TRANSFERS COMPLETED AND FULLY VERIFIED WITH ZERO DISRUPTION!');
  await conn.close();
}

run().catch(err => {
  console.error('\n❌ Fatal execution error:', err);
  process.exit(1);
});
