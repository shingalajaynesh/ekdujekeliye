import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Parse .env.production
const envProdPath = path.resolve(process.cwd(), '.env.production');
const envContent = fs.readFileSync(envProdPath, 'utf-8');
const envProd = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    const key = trimmed.substring(0, idx).trim();
    let val = trimmed.substring(idx + 1).trim();
    if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
    envProd[key] = val;
  }
});

const baseUri = envProd.MONGO_URI;
const oct25Uri = baseUri.replace('/ekdujekeliye?', '/ekdujekeliye_oct25?');

async function run() {
  console.log('Connecting to production ekdujekeliye_oct25...');
  const conn = await mongoose.createConnection(oct25Uri).asPromise();

  // 1. Find and backup test inquiry EKDL-TEST-8320
  const testSub = await conn.db.collection('submission').findOne({
    $or: [
      { inquiryId: 'EKDL-TEST-8320' },
      { _id: new mongoose.Types.ObjectId('6adf5638819b60fe58c41f2e') }
    ]
  });

  if (testSub) {
    console.log('Found test submission:', testSub.inquiryId, testSub._id);
    const backupDir = path.resolve(process.cwd(), 'scripts/migrate/backups');
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }
    const backupFile = path.join(backupDir, `backup_test_inquiry_8320_${Date.now()}.json`);
    fs.writeFileSync(backupFile, JSON.stringify(testSub, null, 2), 'utf-8');
    console.log(`[Backup Saved] Backup written to ${backupFile}`);

    // Verify backup file exists and non-empty
    const stats = fs.statSync(backupFile);
    if (stats.size === 0) {
      throw new Error('Backup failed: backup file is empty!');
    }

    // Delete test submission
    const delRes = await conn.db.collection('submission').deleteOne({ _id: testSub._id });
    console.log(`[Deleted] Test submission deleted from ekdujekeliye_oct25.submission: ${delRes.deletedCount}`);
  } else {
    console.log('Test submission EKDL-TEST-8320 not found or already deleted.');
  }

  // 2. Transition program prog-25oct-mega-seminar-2026 to completed in ekdujekeliye_oct25
  const progRes = await conn.db.collection('program').updateMany(
    {
      $or: [
        { id: 'prog-25oct-mega-seminar-2026' },
        { slug: 'prog-25oct-mega-seminar-2026' },
        { slug: 'couple-seminar-25-october-2026' }
      ]
    },
    {
      $set: {
        status: 'completed',
        isRegistrationOpen: false,
        isInquiryClosed: true,
        isPaymentEnabled: false,
        updatedAt: new Date()
      }
    }
  );
  console.log(`[Updated Program] Updated ${progRes.modifiedCount} program documents in ekdujekeliye_oct25.program to status: 'completed'`);

  // Also check events collection if exists
  const evtRes = await conn.db.collection('events').updateMany(
    {
      $or: [
        { id: 'prog-25oct-mega-seminar-2026' },
        { slug: 'prog-25oct-mega-seminar-2026' },
        { slug: 'couple-seminar-25-october-2026' }
      ]
    },
    {
      $set: {
        status: 'completed',
        isRegistrationOpen: false,
        isInquiryClosed: true,
        isPaymentEnabled: false,
        updatedAt: new Date()
      }
    }
  );
  if (evtRes.matchedCount > 0) {
    console.log(`[Updated Events] Updated ${evtRes.modifiedCount} documents in ekdujekeliye_oct25.events`);
  }

  // 3. Close free seat links for 25 Oct Mega Seminar
  const freeSeatRes = await conn.db.collection('free_seat_links').updateMany(
    {
      $or: [
        { programId: 'prog-25oct-mega-seminar-2026' },
        { programId: 'couple-seminar-25-october-2026' }
      ],
      status: { $ne: 'CLOSED' }
    },
    {
      $set: {
        status: 'CLOSED',
        updatedAt: new Date()
      }
    }
  );
  console.log(`[Updated Free Seat Links] Marked ${freeSeatRes.modifiedCount} free seat links as CLOSED in ekdujekeliye_oct25`);

  // 4. Inactivate tracking links for 25 Oct Mega Seminar
  const trackRes = await conn.db.collection('tracking_links').updateMany(
    {
      $or: [
        { programId: 'prog-25oct-mega-seminar-2026' },
        { programId: 'couple-seminar-25-october-2026' },
        { targetEventId: 'prog-25oct-mega-seminar-2026' }
      ],
      status: { $ne: 'INACTIVE' }
    },
    {
      $set: {
        status: 'INACTIVE',
        updatedAt: new Date()
      }
    }
  );
  console.log(`[Updated Tracking Links] Marked ${trackRes.modifiedCount} tracking links as INACTIVE in ekdujekeliye_oct25`);

  await conn.close();

  // 5. Also check primary production db ekdujekeliye in case duplicate program exists
  console.log('Connecting to primary production ekdujekeliye...');
  const mainConn = await mongoose.createConnection(baseUri).asPromise();
  const mainProgRes = await mainConn.db.collection('program').updateMany(
    {
      $or: [
        { id: 'prog-25oct-mega-seminar-2026' },
        { slug: 'prog-25oct-mega-seminar-2026' },
        { slug: 'couple-seminar-25-october-2026' }
      ]
    },
    {
      $set: {
        status: 'completed',
        isRegistrationOpen: false,
        isInquiryClosed: true,
        isPaymentEnabled: false,
        updatedAt: new Date()
      }
    }
  );
  if (mainProgRes.matchedCount > 0) {
    console.log(`[Updated Primary Program] Updated ${mainProgRes.modifiedCount} in primary ekdujekeliye.program`);
  }

  const mainEvtRes = await mainConn.db.collection('events').updateMany(
    {
      $or: [
        { id: 'prog-25oct-mega-seminar-2026' },
        { slug: 'prog-25oct-mega-seminar-2026' },
        { slug: 'couple-seminar-25-october-2026' }
      ]
    },
    {
      $set: {
        status: 'completed',
        isRegistrationOpen: false,
        isInquiryClosed: true,
        isPaymentEnabled: false,
        updatedAt: new Date()
      }
    }
  );
  if (mainEvtRes.matchedCount > 0) {
    console.log(`[Updated Primary Events] Updated ${mainEvtRes.modifiedCount} in primary ekdujekeliye.events`);
  }

  await mainConn.close();
  console.log('\nMigration completed successfully.');
}

run().catch(err => {
  console.error('[Migration Error]', err);
  process.exit(1);
});

