import mongoose from 'mongoose';
import http from 'http';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { InfluencerVideo } from '../src/models/InfluencerVideo.js';

async function runInfluencerTests() {
  console.log('================================================================');
  console.log('EDKL — SUPER ADMIN INFLUENCER VIDEO PIPELINE TEST SUITE');
  console.log('================================================================\n');

  if (env.APP_ENV !== 'development' || env.DATABASE_NAME !== 'ekdujekeliye_test') {
    throw new Error(`[SAFETY GUARD] Cannot run test on database: ${env.DATABASE_NAME}`);
  }

  await mongoose.connect(env.MONGO_URI);

  let passed = 0;
  let failed = 0;

  function assert(condition, name) {
    if (condition) {
      console.log(`  ✓ PASS: ${name}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${name}`);
      failed++;
    }
  }

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const superAdminAuth = env.SUPER_ADMIN_PASSWORD || env.ADMIN_PASSWORD;
  const testPhone = '9998887776';
  let createdId = null;

  try {
    // Clean up any old test record with testPhone
    await InfluencerVideo.deleteMany({ phone: testPhone });

    // 1. Auth Guard Test: Unauthenticated GET must fail with 401
    const unauthRes = await fetch(`${baseUrl}/api/super-admin/influencers`);
    assert(unauthRes.status === 401, 'Unauthenticated request to /api/super-admin/influencers rejected with 401');

    // 2. Auth Guard Test: Unauthenticated POST must fail with 401
    const unauthPostRes = await fetch(`${baseUrl}/api/super-admin/influencers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test Influencer', phone: testPhone })
    });
    assert(unauthPostRes.status === 401, 'Unauthenticated POST rejected with 401');

    // 3. Create Influencer Record with Super Admin credentials
    const createRes = await fetch(`${baseUrl}/api/super-admin/influencers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminAuth}`
      },
      body: JSON.stringify({
        name: 'Aarav Shah',
        phone: testPhone,
        platform: 'Instagram',
        socialHandle: '@aarav_vlogs',
        eventId: 'prog-25oct-mega-seminar-2026',
        shootStatus: 'SCHEDULED',
        shootDate: '2026-10-10',
        editingStatus: 'PENDING',
        postStatus: 'PENDING',
        videoLink: '',
        notes: '1 Reel + 2 Stories'
      })
    });

    assert(createRes.status === 201, 'Create influencer returned 201 Created');
    const createData = await createRes.json();
    assert(createData.success === true, 'Response indicates success = true');
    assert(createData.data && createData.data._id, 'Record created with valid MongoDB _id');
    createdId = createData.data._id;
    assert(createData.data.name === 'Aarav Shah', 'Name matches created document');
    assert(createData.data.shootStatus === 'SCHEDULED', 'Shoot status initialized to SCHEDULED');

    // 4. List Influencers and Validate Stats
    const listRes = await fetch(`${baseUrl}/api/super-admin/influencers?search=Aarav`, {
      headers: { Authorization: `Bearer ${superAdminAuth}` }
    });
    assert(listRes.status === 200, 'List influencers returned 200 OK');
    const listData = await listRes.json();
    assert(listData.success === true, 'List response has success = true');
    assert(Array.isArray(listData.data) && listData.data.length >= 1, 'Search query returned matching record');
    assert(listData.stats && listData.stats.total >= 1, 'Pipeline statistics computed');
    assert(listData.stats.shootPending >= 1, 'Stats correctly count scheduled shoot as shootPending');

    // 5. Quick Status Update: Advance Shoot to COMPLETED and Editing to IN_PROGRESS
    const quickRes1 = await fetch(`${baseUrl}/api/super-admin/influencers/${createdId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminAuth}`
      },
      body: JSON.stringify({
        shootStatus: 'COMPLETED',
        editingStatus: 'IN_PROGRESS'
      })
    });
    assert(quickRes1.status === 200, 'Quick status patch returned 200 OK');
    const quickData1 = await quickRes1.json();
    assert(quickData1.data.shootStatus === 'COMPLETED', 'Shoot status updated to COMPLETED');
    assert(quickData1.data.editingStatus === 'IN_PROGRESS', 'Editing status updated to IN_PROGRESS');

    // 6. Quick Status Update: Advance to POSTED live with video link
    const sampleReelUrl = 'https://www.instagram.com/reel/C8sample123/';
    const quickRes2 = await fetch(`${baseUrl}/api/super-admin/influencers/${createdId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminAuth}`
      },
      body: JSON.stringify({
        editingStatus: 'COMPLETED',
        postStatus: 'POSTED',
        videoLink: sampleReelUrl
      })
    });
    assert(quickRes2.status === 200, 'Stage advance to POSTED returned 200 OK');
    const quickData2 = await quickRes2.json();
    assert(quickData2.data.postStatus === 'POSTED', 'Post status marked as POSTED');
    assert(quickData2.data.videoLink === sampleReelUrl, 'Video link successfully attached');
    assert(quickData2.data.postedAt !== null, 'postedAt timestamp automatically set');

    // 7. Verify Filter by Stage ('POSTED') and PostStatus ('POSTED')
    const filterRes = await fetch(`${baseUrl}/api/super-admin/influencers?stage=POSTED&postStatus=POSTED`, {
      headers: { Authorization: `Bearer ${superAdminAuth}` }
    });
    assert(filterRes.status === 200, 'Filter query returned 200 OK');
    const filterData = await filterRes.json();
    const found = filterData.data.find((item) => item._id === createdId);
    assert(Boolean(found), 'Filtered results correctly contain the POSTED influencer');

    // 8. Update Full Document
    const updateRes = await fetch(`${baseUrl}/api/super-admin/influencers/${createdId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminAuth}`
      },
      body: JSON.stringify({
        notes: 'Updated: collaboration video performed excellently with 50k views'
      })
    });
    assert(updateRes.status === 200, 'Update full document returned 200 OK');
    const updateData = await updateRes.json();
    assert(updateData.data.notes.includes('50k views'), 'Notes updated successfully');

    // 9. Delete Document
    const deleteRes = await fetch(`${baseUrl}/api/super-admin/influencers/${createdId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${superAdminAuth}` }
    });
    assert(deleteRes.status === 200, 'Delete record returned 200 OK');

    // Verify deletion
    const verifyDel = await InfluencerVideo.findById(createdId);
    assert(verifyDel === null, 'Document successfully purged from MongoDB collection');
  } finally {
    if (createdId) {
      await InfluencerVideo.findByIdAndDelete(createdId);
    }
    await InfluencerVideo.deleteMany({ phone: testPhone });
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

runInfluencerTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
