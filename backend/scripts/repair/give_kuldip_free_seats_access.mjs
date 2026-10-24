/**
 * Script: give_kuldip_free_seats_access.mjs
 * Purpose: Enable free_seats read-only access for Kuldip Vaghasiya (+91 8401473276)
 * Role: EVENT_ADMIN (Vidura)
 * Assigned Event: prog-25oct-mega-seminar-2026 (Surat Mega Seminar)
 *
 * Environment: Test by default; pass --prod to execute against production.
 * Rollback: Set features.free_seats: false for phone 8401473276.
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';

const isProd = process.argv.includes('--prod') || process.argv.includes('--production');

const testUri = 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye_test?retryWrites=true&w=majority';
const prodUri = 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye?retryWrites=true&w=majority';

const targetUri = isProd ? prodUri : testUri;
const envLabel = isProd ? 'PRODUCTION (ekdujekeliye)' : 'TEST (ekdujekeliye_test)';

const TARGET_PHONE = '8401473276';
const TARGET_EVENT = 'prog-25oct-mega-seminar-2026';

async function run() {
  console.log(`[TARGET ENV] ${envLabel}`);
  const conn = await mongoose.createConnection(targetUri, { family: 4 }).asPromise();
  console.log(`[CONNECTED] Database: ${conn.name}`);

  const staffCol = conn.collection('staff_users');

  const user = await staffCol.findOne({
    $or: [{ phone: TARGET_PHONE }, { phone: `91${TARGET_PHONE}` }]
  });

  if (!user) {
    console.log(`User ${TARGET_PHONE} not found in ${conn.name}. Creating new EVENT_ADMIN user...`);
    const doc = {
      name: 'kuldip vaghasiya',
      phone: TARGET_PHONE,
      email: '',
      role: 'EVENT_ADMIN',
      status: 'ACTIVE',
      assignedEvents: [TARGET_EVENT],
      features: {
        scanner: false,
        registrations: true,
        vip_passes: false,
        free_seats: true,
        whatsapp: false,
        whatsapp_inbox: false,
        whatsapp_broadcast: false,
        finance: false,
        feedback: false,
        activities: false,
        settings: false
      },
      createdAt: new Date(),
      updatedAt: new Date()
    };
    await staffCol.insertOne(doc);
    console.log('Created user:', doc);
  } else {
    console.log(`Found existing user: ${user.name} (${user.phone})`);
    console.log('Current Features:', JSON.stringify(user.features, null, 2));
    console.log('Current AssignedEvents:', JSON.stringify(user.assignedEvents));

    const updatedFeatures = {
      ...(user.features || {}),
      free_seats: true
    };

    const assigned = Array.isArray(user.assignedEvents) ? [...user.assignedEvents] : [];
    if (!assigned.includes(TARGET_EVENT)) {
      assigned.push(TARGET_EVENT);
    }

    const res = await staffCol.findOneAndUpdate(
      { _id: user._id },
      {
        $set: {
          role: 'EVENT_ADMIN',
          status: 'ACTIVE',
          assignedEvents: assigned,
          features: updatedFeatures,
          updatedAt: new Date()
        }
      },
      { returnDocument: 'after' }
    );

    console.log('Updated user successfully!');
    console.log('New Features:', JSON.stringify(res?.features || updatedFeatures, null, 2));
    console.log('New AssignedEvents:', JSON.stringify(res?.assignedEvents || assigned));
  }

  await conn.close();
  console.log('Done.');
}

run().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
