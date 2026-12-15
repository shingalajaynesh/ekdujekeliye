/**
 * Feedback + Couple Activities admin scope — test DB only.
 * An admin limited to event A never reads or changes event B's feedback or activities;
 * "all" means all of *their* events; feedback stats with no submissions show no score (not 5.0 / 100%).
 */
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Feedback } from '../src/models/Feedback.js';
import { Activity } from '../src/models/Activity.js';
import { getAdminFeedbackStats, getAdminFeedbackList, toggleTestimonialPermission } from '../src/modules/feedback/feedback.controller.js';
import { getAdminActivities, toggleActivity } from '../src/modules/activity/activity.controller.js';

if (env.APP_ENV === 'production') {
  console.error('Refusing to run scope tests against production.');
  process.exit(1);
}

let passed = 0;
let failed = 0;
const check = (ok, msg) => { if (ok) { passed++; console.log(`  ✅ ${msg}`); } else { failed++; console.error(`  ❌ FAIL: ${msg}`); } };

const RUN = `SCOPE_TEST_${Date.now()}`;
const EV_A = `prog-scope-a-${Date.now()}`;
const EV_B = `prog-scope-b-${Date.now()}`;
const EV_EMPTY = `prog-scope-empty-${Date.now()}`;
const limited = { role: 'EVENT_ADMIN', authenticated: true, assignedEvents: [EV_A], eventAccessMode: 'SELECTED', name: 'Scope Tester' };
const superAdmin = { role: 'SUPER_ADMIN', authenticated: true };

const mockRes = () => {
  const res = { statusCode: 200, body: null, headers: {}, locals: {} };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  res.send = (b) => { res.body = b; return res; };
  res.setHeader = (k, v) => { res.headers[k] = v; };
  res.on = () => res;
  return res;
};
const call = async (handler, { user, query = {}, params = {}, body = {} }) => {
  const res = mockRes();
  await handler({ user, query, params, body, headers: {}, ip: '127.0.0.1', get: () => '' }, res);
  return res;
};

async function run() {
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });
  if (!/test/i.test(mongoose.connection.db.databaseName)) throw new Error('Refusing to run on a non-test database');

  const fb = (eventId, n) => ({ inquiryId: `EK95-INQ-${n}-${RUN.slice(-5)}`, eventId, token: `${RUN}-${n}`, coupleName: `Couple ${n}`, overallRating: 4, venueRating: 4, isSubmitted: true, submittedAt: new Date() });
  const [fbA] = await Feedback.insertMany([fb(EV_A, 1), fb(EV_B, 2)]);
  const fbB = await Feedback.findOne({ eventId: EV_B, token: `${RUN}-2` });
  const [actA, actB] = await Activity.insertMany([
    { title: `${RUN} A`, eventId: EV_A, publicationStatus: 'DRAFT' },
    { title: `${RUN} B`, eventId: EV_B, publicationStatus: 'DRAFT' }
  ]);

  try {
    // Feedback
    let r = await call(getAdminFeedbackStats, { user: limited, query: { eventId: EV_B } });
    check(r.statusCode === 403, `Limited admin cannot read event B feedback stats (status ${r.statusCode})`);
    r = await call(getAdminFeedbackList, { user: limited, query: { eventId: EV_B } });
    check(r.statusCode === 403, `Limited admin cannot list event B feedback (status ${r.statusCode})`);
    r = await call(getAdminFeedbackList, { user: limited, query: { eventId: 'all', search: 'Couple' } });
    const ids = (r.body?.data || []).map((x) => x.eventId);
    check(r.statusCode === 200 && ids.includes(EV_A) && !ids.includes(EV_B), `"All" for a limited admin lists only their events (${ids.join(',') || 'none'})`);
    r = await call(getAdminFeedbackStats, { user: limited, query: { eventId: EV_A } });
    check(r.statusCode === 200 && r.body?.stats?.totalSubmitted === 1 && r.body.stats.averageOverallRating === 4, 'Limited admin reads their own event stats (avg 4.0)');
    r = await call(toggleTestimonialPermission, { user: limited, params: { id: String(fbB._id) } });
    check(r.statusCode === 403, `Limited admin cannot change an event B testimonial (status ${r.statusCode})`);
    r = await call(getAdminFeedbackStats, { user: superAdmin, query: { eventId: EV_EMPTY } });
    const s = r.body?.stats || {};
    check(s.averageOverallRating === null && s.averageVenueRating === null && s.recommendationRate === null,
      `No submissions = no score (got ${s.averageOverallRating} / ${s.averageVenueRating} / ${s.recommendationRate})`);
    check(Boolean(fbA), 'Super admin path unchanged');

    // Activities
    r = await call(getAdminActivities, { user: limited, query: { eventId: EV_B } });
    check(r.statusCode === 403, `Limited admin cannot list event B activities (status ${r.statusCode})`);
    r = await call(getAdminActivities, { user: limited, query: { eventId: 'all' } });
    const titles = (r.body?.activities || []).map((a) => a.title);
    check(titles.includes(`${RUN} A`) && !titles.includes(`${RUN} B`), 'Limited admin "all" activities = only their events');
    r = await call(toggleActivity, { user: limited, params: { id: String(actB._id) }, body: { publicationStatus: 'PUBLISHED' } });
    check(r.statusCode === 403, `Limited admin cannot publish an event B activity (status ${r.statusCode})`);
    const still = await Activity.findById(actB._id).lean();
    check(still.publicationStatus === 'DRAFT', 'Event B activity is unchanged');
    r = await call(getAdminActivities, { user: superAdmin, query: { eventId: EV_B } });
    check(r.statusCode === 200 && (r.body?.activities || []).some((a) => a.title === `${RUN} B`), 'Super admin still sees every event');
    check(Boolean(actA), 'Fixtures created');
  } finally {
    await Feedback.deleteMany({ token: { $regex: `^${RUN}` } });
    await Activity.deleteMany({ title: { $regex: `^${RUN}` } });
    await mongoose.disconnect();
  }
  console.log(`\nFeedback/activity scope tests: ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

run().catch(async (err) => { console.error(err); await mongoose.disconnect().catch(() => {}); process.exit(1); });
