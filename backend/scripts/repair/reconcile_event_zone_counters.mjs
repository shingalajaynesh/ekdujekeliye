/**
 * PURPOSE:
 * Safely reconcile cached booking counters (`bookingsCount`, `isHousefull`, `status`,
 * `zones[].bookedCouples`, `zones[].bookedInquiryIds`, `zones[].isHousefull`, `zones[].status`)
 * for a single event program from authoritative live `submission` records
 * (`status: 'approved', isDeleted: { $ne: true }`), without altering `date`, `capacity`, or visibility.
 * Also verifies and reconciles associated non-closed FreeSeatLink `usedSeats`/`status` for that event.
 *
 * COLLECTIONS / PROVIDERS:
 * - MongoDB primary (or Oct 25 if applicable): program, submission, free_seat_links
 *
 * USAGE:
 *   Dry-run on Test DB (default):
 *     node scripts/repair/reconcile_event_zone_counters.mjs --event=<programId>
 *   Dry-run on Production DB:
 *     node scripts/repair/reconcile_event_zone_counters.mjs --event=<programId> --prod
 *   Apply on Production DB:
 *     node scripts/repair/reconcile_event_zone_counters.mjs --event=<programId> --prod --apply --allow-production
 *   Verify only:
 *     node scripts/repair/reconcile_event_zone_counters.mjs --event=<programId> --prod --verify
 *
 * ROLLBACK:
 * - Restore affected program & free_seat_links documents from:
 *   `backend/scripts/repair/backups/reconcile_event_zone_<eventId>_<db>_<ts>.json`
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

function readEnvMap(envFilePath) {
  if (!fs.existsSync(envFilePath)) return {};
  const txt = fs.readFileSync(envFilePath, 'utf8');
  const map = {};
  for (const line of txt.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    const k = trimmed.slice(0, idx).trim();
    const v = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    map[k] = v;
  }
  return map;
}

function maskUri(uri) {
  return String(uri || '').replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@');
}

function parseArgValue(argv, prefix) {
  const found = argv.find((a) => a.startsWith(`${prefix}=`));
  return found ? found.slice(prefix.length + 1).trim() : '';
}

function cleanZoneDisplayName(name = '') {
  return String(name || '').replace(/\s*\([^)]*\)/g, '').trim() || String(name || '');
}

async function computeReconciliationPlan(db, eventId) {
  const progCol = db.collection('program');
  const subCol = db.collection('submission');
  const fslCol = db.collection('free_seat_links');

  const event = await progCol.findOne({ $or: [{ id: eventId }, { slug: eventId }] });
  if (!event) {
    throw new Error(`Event not found for filter "${eventId}". Refusing broad or empty target.`);
  }

  const progIds = Array.from(new Set([event.id, event.slug, event.date].filter(Boolean)));
  const approvedDocs = await subCol.find(
    {
      isDeleted: { $ne: true },
      status: 'approved',
      $or: [
        { programId: { $in: progIds } },
        ...(event.date && event.date !== 'TBD' && event.date !== 'TBA' ? [{ programDate: event.date }] : [])
      ]
    },
    { projection: { inquiryId: 1, zoneId: 1, zoneName: 1 } }
  ).toArray();

  const liveTotalApproved = approvedDocs.length;
  const eventCap = Number(event.capacity || 0);
  const eventIsHousefull = eventCap > 0 && liveTotalApproved >= eventCap;

  let nextStatus = event.status || 'upcoming';
  if (eventIsHousefull && !['completed', 'archived', 'registration_closed'].includes(nextStatus)) {
    nextStatus = 'housefull';
  } else if (!eventIsHousefull && nextStatus === 'housefull') {
    nextStatus = (eventCap > 0 && (liveTotalApproved / eventCap >= 0.85)) ? 'few_seats' : 'upcoming';
  }

  const nextZones = (event.zones || []).map((z) => {
    const zIdLower = String(z.id || '').trim().toLowerCase();
    const zClean = cleanZoneDisplayName(z.name).toLowerCase();
    const matchedIds = [];

    for (const doc of approvedDocs) {
      const sId = String(doc.zoneId || '').trim().toLowerCase();
      const sName = cleanZoneDisplayName(doc.zoneName || '').toLowerCase();
      const byId = Boolean(zIdLower && sId && sId === zIdLower);
      const byName = Boolean(!sId && zClean && sName && sName === zClean) || Boolean(zClean && sName && sName === zClean);
      if (byId || byName) {
        if (doc.inquiryId) matchedIds.push(doc.inquiryId);
      }
    }

    const cap = Number(z.capacity || 0);
    const bookedCouples = matchedIds.length;
    const isHousefull = cap > 0 && bookedCouples >= cap;
    return {
      ...z,
      bookedCouples,
      bookedInquiryIds: Array.from(new Set(matchedIds)),
      isHousefull,
      status: isHousefull ? 'housefull' : ''
    };
  });

  const links = await fslCol.find({ programId: { $in: progIds } }).toArray();
  const linkPlans = [];
  for (const link of links) {
    const liveUsed = await subCol.countDocuments({
      $or: [{ freeSeatLinkCode: link.code }, { freeSeatLinkId: link._id }],
      isDeleted: { $ne: true },
      status: { $ne: 'rejected' }
    });
    let targetStatus = link.status;
    if (link.status !== 'CLOSED') {
      if (link.maxSeats > 0 && liveUsed >= link.maxSeats) {
        targetStatus = 'HOUSEFULL';
      } else if (link.status === 'HOUSEFULL') {
        targetStatus = 'ACTIVE';
      }
    }
    if (Number(link.usedSeats || 0) !== liveUsed || link.status !== targetStatus) {
      linkPlans.push({
        _id: link._id,
        code: link.code,
        maxSeats: Number(link.maxSeats || 0),
        before: { usedSeats: Number(link.usedSeats || 0), status: link.status },
        after: { usedSeats: liveUsed, status: targetStatus }
      });
    }
  }

  return {
    event,
    before: {
      bookingsCount: Number(event.bookingsCount || 0),
      status: event.status,
      isHousefull: Boolean(event.isHousefull),
      zones: (event.zones || []).map((z) => ({
        id: z.id,
        capacity: Number(z.capacity || 0),
        bookedCouples: Number(z.bookedCouples || 0),
        idsCount: Array.isArray(z.bookedInquiryIds) ? z.bookedInquiryIds.length : 0,
        isHousefull: Boolean(z.isHousefull),
        status: z.status || ''
      }))
    },
    after: {
      bookingsCount: liveTotalApproved,
      status: nextStatus,
      isHousefull: eventIsHousefull,
      zones: nextZones.map((z) => ({
        id: z.id,
        capacity: Number(z.capacity || 0),
        bookedCouples: z.bookedCouples,
        idsCount: z.bookedInquiryIds.length,
        isHousefull: z.isHousefull,
        status: z.status
      }))
    },
    nextZones,
    linkPlans
  };
}

function hasProgramDrift(plan) {
  if (
    plan.before.bookingsCount !== plan.after.bookingsCount ||
    plan.before.status !== plan.after.status ||
    plan.before.isHousefull !== plan.after.isHousefull
  ) {
    return true;
  }
  return plan.before.zones.some((bz, idx) => {
    const az = plan.after.zones[idx];
    return !az ||
      bz.bookedCouples !== az.bookedCouples ||
      bz.idsCount !== az.idsCount ||
      bz.isHousefull !== az.isHousefull ||
      bz.status !== az.status;
  });
}

async function main() {
  const argv = process.argv.slice(2);
  const args = new Set(argv);
  const eventId = parseArgValue(argv, '--event');
  const isProd = args.has('--prod');
  const isApply = args.has('--apply');
  const isVerify = args.has('--verify');
  const allowProd = args.has('--allow-production');

  if (!eventId) {
    throw new Error('Explicit --event=<programId> flag is required. Refusing empty filter.');
  }
  if (isProd && isApply && !allowProd) {
    throw new Error('Safety stop: --allow-production is required alongside --prod --apply.');
  }

  const backendDir = path.resolve(process.cwd());
  const testEnv = readEnvMap(path.join(backendDir, '.env'));
  const prodEnv = readEnvMap(path.join(backendDir, '.env.production'));

  const targetUri = isProd
    ? (prodEnv.MONGO_URI || testEnv.PROD_MONGO_URI || '')
    : (testEnv.MONGO_URI || '');
  if (!targetUri) {
    throw new Error(`Resolved MongoDB URI is empty for ${isProd ? 'PRODUCTION' : 'TEST'}.`);
  }

  const expectedDb = isProd ? 'ekdujekeliye' : 'ekdujekeliye_test';
  const modeLabel = isVerify ? 'VERIFY' : (isApply ? 'APPLY' : 'DRY-RUN');
  console.log(`[Environment] target=${isProd ? 'PRODUCTION' : 'TEST'} mode=${modeLabel} event=${eventId} uri=${maskUri(targetUri)}`);

  const conn = await mongoose.createConnection(targetUri).asPromise();
  if (conn.name !== expectedDb) {
    await conn.close();
    throw new Error(`Safety fail-closed: expected DB "${expectedDb}", got "${conn.name}".`);
  }

  try {
    const db = conn.db;
    const plan = await computeReconciliationPlan(db, eventId);
    const progDrift = hasProgramDrift(plan);

    console.log('\n[BEFORE]:', JSON.stringify(plan.before, null, 2));
    console.log('\n[AFTER (TARGET)]:', JSON.stringify(plan.after, null, 2));
    console.log('\n[LINK DRIFT]:', JSON.stringify(plan.linkPlans, null, 2));

    if (isVerify) {
      if (progDrift || plan.linkPlans.length > 0) {
        throw new Error('Verification failed: counter drift detected.');
      }
      console.log('\n[VERIFY PASS] All event, zone, and free-seat counters match live records.');
      return;
    }

    if (!isApply) {
      console.log('\n[Dry-Run Complete — No Changes Written]');
      return;
    }

    if (!progDrift && plan.linkPlans.length === 0) {
      console.log('\n[Idempotent Skip] No drift detected; already reconciled.');
      return;
    }

    const backupDir = path.join(backendDir, 'scripts', 'repair', 'backups');
    fs.mkdirSync(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(backupDir, `reconcile_event_zone_${plan.event.id}_${conn.name}_${stamp}.json`);
    const affectedLinks = plan.linkPlans.length > 0
      ? await db.collection('free_seat_links').find({ _id: { $in: plan.linkPlans.map((l) => l._id) } }).toArray()
      : [];
    fs.writeFileSync(backupPath, JSON.stringify({ event: plan.event, links: affectedLinks }, null, 2));
    console.log(`\n[Backup Saved] ${backupPath}`);

    if (progDrift) {
      await db.collection('program').updateOne(
        { _id: plan.event._id },
        {
          $set: {
            bookingsCount: plan.after.bookingsCount,
            status: plan.after.status,
            isHousefull: plan.after.isHousefull,
            zones: plan.nextZones,
            updatedAt: new Date()
          }
        }
      );
    }

    for (const lp of plan.linkPlans) {
      await db.collection('free_seat_links').updateOne(
        { _id: lp._id },
        { $set: { usedSeats: lp.after.usedSeats, status: lp.after.status, updatedAt: new Date() } }
      );
    }

    const verifyPlan = await computeReconciliationPlan(db, eventId);
    console.log('\n[VERIFIED POST-APPLY STATE]:', JSON.stringify(verifyPlan.after, null, 2));
    if (hasProgramDrift(verifyPlan) || verifyPlan.linkPlans.length > 0) {
      throw new Error('Post-apply verification detected remaining drift.');
    }
    console.log('[APPLY COMPLETE] Event and zone counters reconciled cleanly.');
  } finally {
    await conn.close();
  }
}

main().catch((err) => {
  console.error('[FATAL]', err.message || err);
  process.exit(1);
});
