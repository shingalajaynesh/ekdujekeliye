import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sessionIdentity, validateActivity, validatePublication, validateProgress, isAvailable, responseId } from '../src/modules/activity/activity.policy.js';
import { knownAmount, pastEvent, paymentView, safeLink } from '../src/modules/attendee/attendee.policy.js';

// Isolated models and credentials only. This suite never connects to a database or provider.
Object.assign(process.env, { APP_ENV: 'test', NODE_ENV: 'test', DATABASE_ENV: 'test', MONGO_URI: 'mongodb://127.0.0.1:27017/edkl_portal_unit_test', OCT25_DB_NAME: 'edkl_portal_unit_test_dedicated',
  RAZORPAY_MODE: 'test', RAZORPAY_KEY_ID: 'rzp_test_portal_fixture', RAZORPAY_KEY_SECRET: 'fixture',
  ADMIN_PASSWORD: 'fixture-admin', SUPER_ADMIN_PASSWORD: 'fixture-super', STAFF_PASSWORD: 'fixture-staff', STAFF_SESSION_SECRET: 'fixture-session-secret-not-a-real-key', WHATSAPP_SEND_ENABLED: 'false', WHATSAPP_MODE: 'test' });
const { default: mongoose } = await import('mongoose');
mongoose.connect = () => { throw new Error('Database connections are forbidden in this suite.'); };
const { createSessionToken, findRegistrationsForUser } = await import('../src/modules/auth/auth.service.js');
const { requirePortalAttendee, requirePortalSuperAdmin } = await import('../src/modules/attendee/attendee.auth.js');
const { Registration } = await import('../src/models/Registration.js');
const { Activity } = await import('../src/models/Activity.js');
const { ActivityResponse } = await import('../src/models/ActivityResponse.js');
const { getOct25Database } = await import('../src/db/megaEventDb.js');
const { eventService } = await import('../src/modules/events/event.service.js');
const { saveProgress, listActivities, saveActivity } = await import('../src/modules/activity/activity.service.js');
const user = { role: 'ATTENDEE', identifier: '910000000001', phone: '0000000001' };
const activity = { _id: 'a'.repeat(24), id: 'a'.repeat(24), eventId: 'fixture-event', title: 'Fixture task', description: 'Do the two steps together.', type: 'TASK', steps: ['First', 'Second'], options: [], promptQuestions: [], targetAudience: 'COUPLE', publicationStatus: 'PUBLISHED', isActive: true, version: 1 };
const reg = { inquiryId: 'FIXTURE-OWNED', programId: 'fixture-event' };
const chain = data => ({ sort() { return this; }, select() { return this; }, skip() { return this; }, limit() { return this; }, lean: async () => data });
function middleware(fn, role, query = {}) {
  let status = 200, next = false;
  const token = role ? createSessionToken({ ...user, role }).token : '';
  fn({ headers: token ? { authorization: 'Bearer ' + token } : {}, query }, { status(s) { status = s; return this; }, json() {} }, () => { next = true; });
  return { status, next };
}
function setup() {
  Registration.find = () => chain([reg]);
  getOct25Database().Registration.find = () => chain([]);
  eventService.getEventBySlug = async () => ({ id: 'fixture-event' });
  Activity.findById = () => chain(activity);
  Activity.find = () => chain([activity]);
  ActivityResponse.find = () => chain([]);
  ActivityResponse.findById = () => chain(null);
}
const progress = { activityId: activity.id, inquiryId: reg.inquiryId, activityVersion: 1, revision: 0, state: 'IN_PROGRESS', responses: [], checkedSteps: [], choice: null, elapsedSeconds: 0 };

test('unauthenticated and cross-role activity access is denied', () => {
  assert.equal(middleware(requirePortalAttendee, null).status, 401);
  for (const role of ['STAFF', 'EVENT_ADMIN', 'SUPER_ADMIN']) assert.equal(middleware(requirePortalAttendee, role).status, 403);
  assert.equal(middleware(requirePortalAttendee, 'ATTENDEE').next, true);
});
test('only signed super-admin can administer; query credentials rejected', () => {
  for (const role of ['ATTENDEE', 'STAFF', 'EVENT_ADMIN']) assert.equal(middleware(requirePortalSuperAdmin, role).next, false);
  assert.equal(middleware(requirePortalSuperAdmin, 'SUPER_ADMIN').next, true);
  assert.equal(middleware(requirePortalSuperAdmin, 'SUPER_ADMIN', { token: 'anything' }).status, 400);
});
test('identity comes from session, supports email and cannot be staff identity', () => {
  assert.equal(sessionIdentity(user).phone, '0000000001');
  assert.equal(sessionIdentity({ role: 'ATTENDEE', identifier: 'EXAMPLE@example.invalid' }).email, 'example@example.invalid');
  assert.throws(() => sessionIdentity({ role: 'STAFF', phone: user.phone }));
});
test('no global event writes, extra fields, emoji, HTML or invalid bounds', () => {
  for (const input of [{ eventId: 'all' }, { ownerKey: 'forged' }, { title: 'Hello ✨' }, { description: '<script>x</script>' }, { estimatedMinutes: 0 }, { sortOrder: -1 }]) assert.throws(() => validateActivity(input));
  assert.deepEqual(validateActivity({ title: ' A useful task ', eventId: 'fixture-event', type: 'TASK' }), { title: 'A useful task', eventId: 'fixture-event', type: 'TASK' });
});
test('publication requires configured event and type content', () => {
  assert.throws(() => validatePublication({ ...activity, eventId: '' }));
  assert.throws(() => validatePublication({ ...activity, steps: [] }));
  assert.throws(() => validatePublication({ ...activity, type: 'CHOICE', options: ['Only one'] }));
  assert.doesNotThrow(() => validatePublication(activity));
});
test('availability is event scoped with exclusive end boundary', () => {
  assert.equal(isAvailable(activity, 'another-event'), false);
  assert.equal(isAvailable({ ...activity, publicationStatus: 'DRAFT' }, activity.eventId), false);
  assert.equal(isAvailable({ ...activity, availableUntil: '2030-01-01T00:00:00Z' }, activity.eventId, new Date('2030-01-01T00:00:00Z')), false);
});
test('draft does not complete and unchecked tasks cannot complete', () => {
  assert.equal(validateProgress(progress, activity).isCompleted, false);
  assert.throws(() => validateProgress({ ...progress, state: 'COMPLETED', checkedSteps: [0, 0] }, activity));
  assert.equal(validateProgress({ ...progress, state: 'COMPLETED', checkedSteps: [0, 1] }, activity).isCompleted, true);
});
test('invalid choice indexes, progress payloads and timer values rejected', () => {
  for (const p of [{ choice: 99 }, { elapsedSeconds: -1 }, { checkedSteps: [-1] }, { state: 'forged' }, { responses: ['x'.repeat(4001)] }]) assert.throws(() => validateProgress({ ...progress, ...p }, activity));
});
test('response IDs isolate both event registration and verified account', () => {
  const id = responseId(activity.id, reg.inquiryId, 'a');
  assert.equal(id, responseId(activity.id, reg.inquiryId, 'a'));
  assert.notEqual(id, responseId(activity.id, 'other', 'a'));
  assert.notEqual(id, responseId(activity.id, reg.inquiryId, 'b'));
});
test('payment zero is preserved and missing/invalid amounts are not invented', () => {
  assert.equal(knownAmount(0), 0);
  for (const value of [undefined, null, '', 'invalid', -1]) assert.equal(knownAmount(value), null);
  const t = paymentView({}, { inquiryId: 'FIXTURE', status: 'approved', zonePrice: 100 });
  assert.equal(t.isPaid, false); assert.equal(t.amount, null); assert.equal(t.receiptUrl, '');
});
test('free, manual, refunded and captured payment distinctions survive', () => {
  assert.equal(paymentView({ provider: 'free', status: 'captured', amount: 0 }, reg).isPaid, false);
  assert.equal(paymentView({ provider: 'cash', status: 'captured', amount: 0 }, reg).amount, 0);
  assert.equal(paymentView({ status: 'refunded', amount: 10 }, reg).receiptUrl, '');
  assert.ok(paymentView({ status: 'captured', amount: 10 }, reg).receiptUrl.startsWith('/dashboard?'));
});
test('IST date boundary, TBA and explicit terminal event states', () => {
  assert.equal(pastEvent({ date: '2030-01-01' }, {}, new Date('2030-01-01T18:29:59Z')), false);
  assert.equal(pastEvent({ date: '2030-01-01' }, {}, new Date('2030-01-01T18:30:00Z')), true);
  assert.equal(pastEvent({ date: 'TBD' }, {}), false);
  assert.equal(pastEvent({ status: 'cancelled', date: '2099-01-01' }, {}), true);
});
test('unsafe media URLs are rejected', () => {
  for (const value of ['javascript:alert(1)', '//evil.invalid', 'data:text/html,x']) assert.equal(safeLink(value), '');
  assert.equal(safeLink('/api/media/example'), '/api/media/example');
});
test('email lookup escapes regex metacharacters', async () => {
  let captured;
  Registration.find = query => { captured = query; return chain([]); };
  getOct25Database().Registration.find = () => chain([]);
  await findRegistrationsForUser({ email: 'name+tag@example.invalid' });
  const regex = captured.$or[0].email.$regex;
  assert.equal(regex.test('name+tag@example.invalid'), true);
  assert.equal(regex.test('nametag@exampleXinvalid'), false);
});
test('forged inquiry is rejected before activity mutation', async () => {
  setup(); let writes = 0; ActivityResponse.create = async () => { writes++; };
  await assert.rejects(saveProgress(user, { ...progress, inquiryId: 'SOMEONE-ELSE' }), e => e.status === 404);
  assert.equal(writes, 0);
});
test('listing responses is scoped by exact owner, inquiry and event', async () => {
  setup(); let query;
  ActivityResponse.find = q => { query = q; return chain([]); };
  const result = await listActivities(user, { inquiryId: reg.inquiryId, phone: 'forged' });
  assert.equal(query.ownerKey, sessionIdentity(user).ownerKey); assert.equal(query.eventId, activity.eventId); assert.equal(query.inquiryId, reg.inquiryId);
  assert.equal(result.activities.length, 1);
});
test('draft save uses deterministic identity and content snapshot', async () => {
  setup(); let doc;
  ActivityResponse.create = async value => { doc = value; return { toObject: () => value }; };
  const result = await saveProgress(user, { ...progress, phone: 'forged', partnerRole: 'WIFE' });
  assert.equal(doc.phone, user.phone); assert.equal(doc.partnerRole, 'COUPLE'); assert.equal(doc.eventId, activity.eventId);
  assert.equal(doc.activitySnapshot.title, activity.title); assert.equal(result.response.isCompleted, false); assert.equal(result.response.revision, 1);
});
test('stale content and stale progress cannot overwrite newer data', async () => {
  setup(); await assert.rejects(saveProgress(user, { ...progress, activityVersion: 0 }), e => e.status === 409);
  ActivityResponse.findById = () => chain({ ...progress, revision: 2, activitySnapshot: activity });
  await assert.rejects(saveProgress(user, progress), e => e.status === 409);
});
test('replayed completion preserves its original timestamp and avoids writes', async () => {
  setup(); const completed = { ...progress, state: 'COMPLETED', checkedSteps: [0, 1], revision: 1, completedAt: new Date('2030-01-01'), activitySnapshot: activity };
  ActivityResponse.findById = () => chain(completed);
  ActivityResponse.findOneAndUpdate = () => { throw new Error('Must not write'); };
  const result = await saveProgress(user, { ...progress, state: 'COMPLETED', checkedSteps: [0, 1] });
  assert.equal(result.response.completedAt, completed.completedAt);
});
test('archiving only changes content lifecycle; never deletes responses', async () => {
  setup(); let mutation;
  ActivityResponse.deleteMany = () => { throw new Error('Must not delete history'); };
  Activity.findOneAndUpdate = async (_filter, update) => { mutation = update; return { ...activity, ...update.$set }; };
  await saveActivity(activity.id, { publicationStatus: 'ARCHIVED', version: 1 });
  assert.equal(mutation.$set.publicationStatus, 'ARCHIVED'); assert.equal(mutation.$set.isActive, false);
});

test('calendar dates reject impossible days and amounts reject coercion', () => {
  assert.throws(() => validateProgress({ ...progress, planDate: '2030-02-30' }, activity));
  for (const value of [true, false, [], {}, '  ']) assert.equal(knownAmount(value), null);
  assert.equal(paymentView({ createdAt: 'invalid-date' }, reg).timestamp, null);
  assert.equal(safeLink('/\\external.invalid'), '');
  assert.throws(() => validateActivity(null));
});
test('history binds legacy rows to both verified phone and owned inquiry', async () => {
  setup(); let query;
  const { participationHistory } = await import('../src/modules/activity/activity.service.js');
  ActivityResponse.find = q => { query = q; return chain([{ _id: 'legacy', activityId: activity.id, responses: ['Owned note'], isCompleted: true }]); };
  const result = await participationHistory(user, { inquiryId: reg.inquiryId });
  assert.deepEqual(query.inquiryId.$in, [reg.inquiryId]);
  assert.deepEqual(query.$or[1].ownerKey, { $exists: false });
  assert.deepEqual(query.$or[1].phone.$in, [user.phone, '91' + user.phone, '+91' + user.phone]);
  assert.equal(result.data[0].legacy, true);
  assert.equal(result.data[0].title, activity.title);
  assert.equal(result.data[0].state, 'COMPLETED');
  assert.equal(result.data[0].phone, undefined);
  await assert.rejects(participationHistory(user, { inquiryId: 'FOREIGN' }), e => e.status === 404);
});
test('archived history retains saved content and paginates without leaking identity', async () => {
  setup(); const { participationHistory } = await import('../src/modules/activity/activity.service.js');
  ActivityResponse.find = () => chain(Array.from({ length: 31 }, (_, i) => ({ _id: String(i), ownerKey: sessionIdentity(user).ownerKey, activitySnapshot: { title: 'Original edition' }, state: 'COMPLETED', responses: [] })));
  const result = await participationHistory(user, { inquiryId: reg.inquiryId });
  assert.equal(result.data.length, 30); assert.equal(result.hasMore, true);
  assert.equal(result.data[0].title, 'Original edition'); assert.equal(result.data[0].ownerKey, undefined);
});
test('portal settings preserve essential access and repair invalid stored navigation', async () => {
  const { portalSettings, sections } = await import('../src/modules/attendee/attendee.policy.js');
  const { updatePortalSettings } = await import('../src/modules/attendee/attendee-settings.controller.js');
  const defaults = portalSettings({ sectionOrder: Array(8).fill('home'), hiddenSections: ['passes', 'activities'] });
  assert.deepEqual(defaults.sectionOrder, sections); assert.deepEqual(defaults.hiddenSections, ['activities']);
  let status; const res = { status(s) { status = s; return this; }, json() {} };
  await updatePortalSettings({ body: { ...defaults, hiddenSections: ['payments'] } }, res);
  assert.equal(status, 400);
  await updatePortalSettings({ body: { ...defaults, homeTitle: '<b>Title</b>' } }, res);
  assert.equal(status, 400);
});

test('dashboard joins owned registrations, both ledgers and real attendance only', async () => {
  setup();
  const { getAttendeeDashboard } = await import('../src/modules/attendee/attendee.controller.js');
  const { Pass } = await import('../src/models/Pass.js');
  const { Payment } = await import('../src/models/Payment.js');
  const { Setting } = await import('../src/models/Setting.js');
  const { mediaService } = await import('../src/modules/media/media.service.js');
  Registration.find = () => chain([{ ...reg, status: 'approved', previousInquiryId: 'FIXTURE-PREVIOUS', payment: { status: 'captured', amount: 0 }, husbandName: 'Fixture', wifeName: 'Couple' }]);
  eventService.getEventBySlug = async id => ({ id, name: id === reg.programId ? 'Current event' : 'Previous event', status: 'completed', date: '2020-01-01' });
  let passQuery, ledgerQuery;
  Pass.findOne = q => { passQuery = q; return chain({ status: 'ACTIVE' }); };
  Payment.find = q => { ledgerQuery = q; return chain([{ paymentId: 'payment-primary', inquiryId: reg.inquiryId, eventId: reg.programId, amount: 0, status: 'captured', currency: 'INR' }]); };
  getOct25Database().Payment.find = () => chain([{ paymentId: 'payment-dedicated', inquiryId: 'FIXTURE-PREVIOUS', eventId: 'previous-event', amount: 30, status: 'refunded', currency: 'INR' }]);
  Setting.findOne = () => chain(null);
  mediaService.resolveRegistrationMedia = async () => ({ normalUrl: '/sample_couple.png' });
  let data, cacheControl;
  await getAttendeeDashboard({ user, query: { phone: 'FORGED' } }, { set(_name, value) { cacheControl = value; }, json(value) { data = value; }, status(s) { throw new Error('Unexpected status ' + s); } });
  assert.deepEqual(ledgerQuery.inquiryId.$in, [reg.inquiryId, 'FIXTURE-PREVIOUS']);
  assert.ok(passQuery.eventId.$in.includes(reg.programId));
  assert.equal(data.transactions.length, 2);
  assert.equal(data.transactions[0].amount, 0);
  assert.equal(data.transactions[1].programName, 'Previous event');
  assert.equal(data.pastEvents[0].attendanceStatus, 'NOT_RECORDED');
  assert.equal(data.pastEvents[0].couplePhoto, '');
  assert.equal(cacheControl, 'private, no-store');
});
