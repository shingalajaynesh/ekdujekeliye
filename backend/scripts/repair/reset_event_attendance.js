/**
 * Operational Script: Reset Gate Scanner Attendance for a Specific Event
 *
 * Purpose:
 *   Clears test check-ins, scans, and attendance records for an event in the database,
 *   restoring all passes and registrations to a clean, unmarked state ready for the live event.
 *
 * Collections affected:
 *   - submission (resets attendance to 'unmarked', unsets attendanceAt, attendanceMethod, checkedIn, etc.)
 *   - passes (resets firstScannedAt, lastScannedAt, scanCount, unsets firstScannedBy)
 *   - scan_records (removes audit scan logs for this specific event)
 *
 * Environment:
 *   Production or Test database (resolved from PROD_MONGO_URI / MONGO_URI)
 *
 * Safety Guards:
 *   - Strictly scoped to resolved eventId and eventDate.
 *   - Uses explicit $and operators so event filters are NEVER overwritten by $or status filters.
 *   - Refuses execution unless both '--execute' and '--confirm=<eventId>' are supplied.
 *   - Defaults to safe dry-run preview.
 *   - Requires explicit non-empty target event filter.
 *   - Reports pre-mutation and post-mutation counts and verification.
 *
 * Rollback:
 *   Passes and registrations can be re-scanned at the gates or manual attendance marked via admin dashboard.
 */

import { MongoClient } from 'mongodb';

const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;

if (!uri) {
  console.error('[ERROR] No database URI provided. Set PROD_MONGO_URI or MONGO_URI.');
  process.exit(1);
}

// Parse command-line flags
const args = process.argv.slice(2);
function getArgValue(prefix) {
  const arg = args.find(a => a.startsWith(prefix));
  return arg ? arg.split('=')[1] : null;
}

const targetEventIdArg = getArgValue('--eventId');
const targetDateArg = getArgValue('--date');
const confirmArg = getArgValue('--confirm');
const isExecute = args.includes('--execute');

if (!targetEventIdArg && !targetDateArg) {
  console.error('[ERROR] Missing target event. You must specify --eventId=<id> or --date=<YYYY-MM-DD>');
  console.error('Example: node --env-file=.env scripts/repair/reset_event_attendance.js --eventId=prog-2026-09-19');
  process.exit(1);
}

function maskUri(rawUri) {
  try {
    const parsed = new URL(rawUri);
    return `${parsed.protocol}//${parsed.username ? '***:***@' : ''}${parsed.host}${parsed.pathname}`;
  } catch (_) {
    return 'mongodb://[masked]';
  }
}

async function main() {
  const client = new MongoClient(uri);
  await client.connect();

  const dbTarget = uri.split('/').pop().split('?')[0] || 'ekdujekeliye';
  const dbName = (dbTarget && dbTarget.length > 0 && !dbTarget.includes('@')) ? dbTarget : 'ekdujekeliye';
  const db = client.db(dbName);

  console.log('====================================================');
  console.log('OPERATIONAL SCRIPT: RESET SCANNER ATTENDANCE');
  console.log(`Database Target: ${dbName} (${maskUri(uri)})`);
  console.log(`Mode: ${isExecute ? '*** LIVE EXECUTION ***' : 'DRY RUN (preview only)'}`);
  console.log(`Target Event ID Flag: ${targetEventIdArg || 'N/A'}`);
  console.log(`Target Date Flag: ${targetDateArg || 'N/A'}`);
  console.log('====================================================\n');

  // 1. Locate Event
  const eventLookupFilter = [];
  if (targetEventIdArg) {
    eventLookupFilter.push({ id: targetEventIdArg });
    eventLookupFilter.push({ slug: targetEventIdArg });
  }
  if (targetDateArg) {
    eventLookupFilter.push({ date: targetDateArg });
  }

  const event = await db.collection('program').findOne({ $or: eventLookupFilter }) ||
                await db.collection('events').findOne({ $or: eventLookupFilter });

  if (!event) {
    console.error(`[ERROR] Event not found matching: ${JSON.stringify(eventLookupFilter)}`);
    await client.close();
    process.exit(1);
  }

  const canonicalEventId = event.id;
  const canonicalEventDate = event.date;

  console.log(`Matched Event: "${event.name}"`);
  console.log(`  - Event ID: ${canonicalEventId}`);
  console.log(`  - Event Date: ${canonicalEventDate}`);
  console.log(`  - Venue: ${event.venue || 'N/A'}`);
  console.log(`  - City: ${event.city || 'N/A'}\n`);

  // Target queries strictly scoped with $in
  const validEventIds = Array.from(new Set([
    canonicalEventId,
    event.slug,
    targetEventIdArg
  ].filter(Boolean)));

  const submissionEventScope = {
    $or: [
      { programId: { $in: validEventIds } },
      ...(canonicalEventDate ? [{ programDate: canonicalEventDate }] : [])
    ]
  };

  const submissionFilter = {
    $and: [
      submissionEventScope,
      { isDeleted: { $ne: true } }
    ]
  };

  const passFilter = {
    eventId: { $in: validEventIds }
  };

  const scanRecordFilter = {
    eventId: { $in: validEventIds }
  };

  // 2. Pre-mutation Cohort Analysis
  const totalSubmissions = await db.collection('submission').countDocuments(submissionFilter);
  const presentFilter = {
    $and: [
      submissionFilter,
      {
        $or: [
          { attendance: 'present' },
          { attendance: 'PRESENT' },
          { attendance: true },
          { attendanceAt: { $exists: true, $ne: null } },
          { checkedIn: true }
        ]
      }
    ]
  };
  const presentSubmissions = await db.collection('submission').find(presentFilter).toArray();

  const totalPasses = await db.collection('passes').countDocuments(passFilter);
  const scannedPassFilter = {
    $and: [
      passFilter,
      {
        $or: [
          { firstScannedAt: { $ne: null } },
          { scanCount: { $gt: 0 } }
        ]
      }
    ]
  };
  const scannedPasses = await db.collection('passes').find(scannedPassFilter).toArray();

  const totalScanRecords = await db.collection('scan_records').countDocuments(scanRecordFilter);
  const scanRecordsSample = await db.collection('scan_records').find(scanRecordFilter).toArray();

  console.log('[PRE-MUTATION COHORT AUDIT]');
  console.log(`- Submissions: ${totalSubmissions} active registrations`);
  console.log(`  * Marked Present: ${presentSubmissions.length}`);
  presentSubmissions.forEach(r => {
    console.log(`    - [${r.inquiryId}] ${r.husbandName} & ${r.wifeName} ${r.surname} | Method: ${r.attendanceMethod || 'QR'} | Time: ${r.attendanceAt}`);
  });

  console.log(`- Passes: ${totalPasses} total issued passes for this event`);
  console.log(`  * Currently Scanned / Used: ${scannedPasses.length}`);
  scannedPasses.forEach(p => {
    console.log(`    - [${p.passId}] (${p.inquiryId}) | First Scanned: ${p.firstScannedAt} | Scan Count: ${p.scanCount}`);
  });

  console.log(`- Scan Records: ${totalScanRecords} total log entries for this event`);
  scanRecordsSample.forEach(s => {
    console.log(`    - [${s.scanId}] Pass: ${s.passId || 'N/A'} | Inquiry: ${s.inquiryId || 'N/A'} | Result: ${s.result} | Time: ${s.receivedAtServer || s.scannedAtDevice}`);
  });

  // Guard against accidental execution
  if (!isExecute) {
    console.log('\n----------------------------------------------------');
    console.log('DRY RUN COMPLETE. No data was modified.');
    console.log('To execute this reset, re-run with:');
    console.log(`  node --env-file=.env scripts/repair/reset_event_attendance.js --eventId=${canonicalEventId} --execute --confirm=${canonicalEventId}`);
    console.log('----------------------------------------------------');
    await client.close();
    process.exit(0);
  }

  if (confirmArg !== canonicalEventId) {
    console.error(`\n[SAFETY ABORT] Execution requested but --confirm does not match canonical event ID "${canonicalEventId}".`);
    console.error(`Provide --confirm=${canonicalEventId} to proceed.`);
    await client.close();
    process.exit(1);
  }

  // 3. EXECUTE MUTATION
  console.log('\nExecuting attendance reset on database...');

  // A. Reset Submissions
  const regUpdateRes = await db.collection('submission').updateMany(
    submissionFilter,
    {
      $set: { attendance: 'unmarked' },
      $unset: {
        attendanceAt: '',
        attendanceMethod: '',
        checkedIn: '',
        checkedInAt: '',
        admittedAt: '',
        scannedBy: '',
        gateNumber: ''
      }
    }
  );
  console.log(`✓ Submissions updated: ${regUpdateRes.modifiedCount} modified (out of ${regUpdateRes.matchedCount} matched)`);

  // B. Reset Passes
  const passUpdateRes = await db.collection('passes').updateMany(
    passFilter,
    {
      $set: {
        firstScannedAt: null,
        lastScannedAt: null,
        scanCount: 0
      },
      $unset: {
        firstScannedBy: ''
      }
    }
  );
  console.log(`✓ Passes reset: ${passUpdateRes.modifiedCount} modified (out of ${passUpdateRes.matchedCount} matched)`);

  // C. Delete ScanRecords
  const scanDeleteRes = await db.collection('scan_records').deleteMany(scanRecordFilter);
  console.log(`✓ Scan records deleted: ${scanDeleteRes.deletedCount}`);

  // 4. POST-MUTATION VERIFICATION
  const postPresentSubmissions = await db.collection('submission').countDocuments(presentFilter);
  const postScannedPasses = await db.collection('passes').countDocuments(scannedPassFilter);
  const postScanRecords = await db.collection('scan_records').countDocuments(scanRecordFilter);

  console.log('\n====================================================');
  console.log('POST-RESET VERIFICATION REPORT:');
  console.log(`- Submissions marked present: ${postPresentSubmissions} (Expected: 0)`);
  console.log(`- Scanned passes: ${postScannedPasses} (Expected: 0)`);
  console.log(`- Scan records: ${postScanRecords} (Expected: 0)`);
  console.log('====================================================');

  if (postPresentSubmissions === 0 && postScannedPasses === 0 && postScanRecords === 0) {
    console.log(`\n🎉 SUCCESS: All attendance and test scan records for "${event.name}" (${canonicalEventDate}) have been completely reset!`);
    console.log('The gates and QR scanners are clean and ready for tonight’s attendees.');
  } else {
    console.warn('\n⚠️ WARNING: Residual records detected. Manual database inspection required.');
  }

  await client.close();
}

main().catch(err => {
  console.error('[FATAL ERROR]:', err);
  process.exit(1);
});
