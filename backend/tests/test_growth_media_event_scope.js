/**
 * Tracking links, TEAM 100, organizer agreements and media admin scope — test DB only.
 * An admin limited to event A never lists, creates, edits, deletes or opens event B's
 * tracking links, TEAM 100 ambassadors, payment proofs or media; "all" means their events only.
 */
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { TrackingLink } from '../src/models/TrackingLink.js';
import { Team100Member } from '../src/models/Team100Member.js';
import { Registration } from '../src/models/Registration.js';
import {
  getAdminTrackingLinks, createTrackingLink, updateTrackingLink, deleteTrackingLink, getTrackingLinkRegistrations
} from '../src/modules/tracking/tracking.controller.js';
import {
  getTeam100Members, createTeam100Member, updateTeam100Member, deleteTeam100Member, getTeam100MemberRegistrations
} from '../src/modules/team100/team100.controller.js';
import { OrganizerAgreement } from '../src/models/OrganizerAgreement.js';
import {
  getAdminAgreements, getAdminAgreementById, createAgreement, updateAgreement, deleteAgreement
} from '../src/modules/organizer-agreement/organizerAgreement.controller.js';
import { getPrivatePaymentProof } from '../src/modules/media/media.controller.js';
import { mediaService } from '../src/modules/media/media.service.js';
import { mediaRouter } from '../src/modules/media/media.routes.js';

if (env.APP_ENV === 'production') {
  console.error('Refusing to run scope tests against production.');
  process.exit(1);
}

let passed = 0;
let failed = 0;
const check = (ok, msg) => { if (ok) { passed++; console.log(`  ✅ ${msg}`); } else { failed++; console.error(`  ❌ FAIL: ${msg}`); } };

const STAMP = Date.now();
const RUN = `GSCOPE${STAMP}`;
const EV_A = `prog-gscope-a-${STAMP}`;
const EV_B = `prog-gscope-b-${STAMP}`;
const limited = {
  role: 'EVENT_ADMIN', authenticated: true, assignedEvents: [EV_A], eventAccessMode: 'SELECTED',
  name: 'Scope Tester', permissions: ['PAYMENT_VIEW']
};
const superAdmin = { role: 'SUPER_ADMIN', authenticated: true };

const mockRes = () => {
  const res = { statusCode: 200, body: null, headers: {}, locals: {} };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  res.send = (b) => { res.body = b; return res; };
  res.redirect = (c, u) => { res.statusCode = c; res.body = u; return res; };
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

  const [linkA, linkB] = await TrackingLink.insertMany([
    { name: `${RUN} A`, code: `${RUN}A`, programId: EV_A },
    { name: `${RUN} B`, code: `${RUN}B`, programId: EV_B }
  ]);
  const [memA, memB] = await Team100Member.insertMany([
    { name: `${RUN} A`, phone: '9000000001', referralCode: `${RUN}TA`, programId: EV_A },
    { name: `${RUN} B`, phone: '9000000002', referralCode: `${RUN}TB`, programId: EV_B }
  ]);
  const agr = (tag, eventId) => ({ agreementCode: `${RUN}${tag}`, eventId, programName: `${RUN} ${tag}`, organizerName: 'Org', eventDate: '2027-01-01', eventVenue: 'Hall', eventCity: 'City' });
  const [agA, agB, agNone] = await OrganizerAgreement.insertMany([agr('AA', EV_A), agr('AB', EV_B), agr('AN', null)]);
  // Bare couple record in event B (raw insert: only the fields these checks read).
  const inqB = `EK95-INQ-${RUN}`;
  await Registration.collection.insertOne({ inquiryId: inqB, programId: EV_B, isDeleted: false });

  try {
    // Tracking links
    let r = await call(getAdminTrackingLinks, { user: limited, query: { programId: EV_B } });
    check(r.statusCode === 403, 'Tracking: limited admin cannot list event B links');
    r = await call(getAdminTrackingLinks, { user: limited, query: { programId: 'all' } });
    const codes = (r.body?.links || []).map((l) => l.code);
    check(r.statusCode === 200 && codes.includes(`${RUN}A`) && !codes.includes(`${RUN}B`), 'Tracking: "all" = only their events');
    r = await call(createTrackingLink, { user: limited, body: { name: `${RUN} new`, code: `${RUN}N`, programId: EV_B } });
    check(r.statusCode === 403 && !(await TrackingLink.exists({ code: `${RUN}N` })), 'Tracking: cannot create a link for event B');
    r = await call(updateTrackingLink, { user: limited, params: { id: String(linkB._id) }, body: { name: 'hijacked' } });
    check(r.statusCode === 403 && (await TrackingLink.findById(linkB._id).lean()).name === `${RUN} B`, 'Tracking: cannot edit event B link');
    r = await call(deleteTrackingLink, { user: limited, params: { id: String(linkB._id) } });
    check(r.statusCode === 403 && Boolean(await TrackingLink.exists({ _id: linkB._id })), 'Tracking: cannot delete event B link');
    r = await call(getTrackingLinkRegistrations, { user: limited, params: { id: String(linkB._id) } });
    check(r.statusCode === 403, 'Tracking: cannot list event B link couples');
    r = await call(getTrackingLinkRegistrations, { user: limited, params: { id: String(linkA._id) } });
    check(r.statusCode === 200, 'Tracking: own event link couples still open');
    r = await call(getAdminTrackingLinks, { user: superAdmin, query: { programId: EV_B } });
    check(r.statusCode === 200 && (r.body?.links || []).some((l) => l.code === `${RUN}B`), 'Tracking: super admin unaffected');

    // TEAM 100
    r = await call(getTeam100Members, { user: limited, query: { programId: EV_B } });
    check(r.statusCode === 403, 'TEAM 100: limited admin cannot list event B ambassadors');
    r = await call(getTeam100Members, { user: limited, query: { programId: 'all' } });
    const names = JSON.stringify(r.body || {});
    check(r.statusCode === 200 && names.includes(`${RUN} A`) && !names.includes(`${RUN} B`), 'TEAM 100: "all" = only their events');
    r = await call(createTeam100Member, { user: limited, body: { name: `${RUN} new`, phone: '9000000003', programId: EV_B } });
    check(r.statusCode === 403 && !(await Team100Member.exists({ name: `${RUN} new` })), 'TEAM 100: cannot add an ambassador to event B');
    r = await call(updateTeam100Member, { user: limited, params: { id: String(memB._id) }, body: { name: 'hijacked' } });
    check(r.statusCode === 403 && (await Team100Member.findById(memB._id).lean()).name === `${RUN} B`, 'TEAM 100: cannot edit event B ambassador');
    r = await call(deleteTeam100Member, { user: limited, params: { id: String(memB._id) } });
    check(r.statusCode === 403 && Boolean(await Team100Member.exists({ _id: memB._id })), 'TEAM 100: cannot delete event B ambassador');
    r = await call(getTeam100MemberRegistrations, { user: limited, params: { id: String(memB._id) } });
    check(r.statusCode === 403, 'TEAM 100: cannot list event B ambassador couples');
    check(Boolean(memA), 'TEAM 100 fixtures created');

    // Organizer agreements
    r = await call(getAdminAgreements, { user: limited, query: {} });
    const agCodes = JSON.stringify(r.body || {});
    check(r.statusCode === 200 && agCodes.includes(`${RUN}AA`) && !agCodes.includes(`${RUN}AB`) && !agCodes.includes(`${RUN}AN`),
      'Agreements: list = their events only (not event B, not unassigned)');
    r = await call(getAdminAgreementById, { user: limited, params: { id: String(agB._id) } });
    check(r.statusCode === 403, 'Agreements: cannot open event B agreement (fees, payments)');
    r = await call(getAdminAgreementById, { user: limited, params: { id: String(agNone._id) } });
    check(r.statusCode === 403, 'Agreements: cannot open an agreement with no event');
    r = await call(createAgreement, { user: limited, body: { ...agr('NEW', EV_B), agreementCode: undefined } });
    check(r.statusCode === 403 && !(await OrganizerAgreement.exists({ programName: `${RUN} NEW` })), 'Agreements: cannot create for event B');
    r = await call(updateAgreement, { user: limited, params: { id: String(agA._id) }, body: { eventId: EV_B } });
    check(r.statusCode === 403 && (await OrganizerAgreement.findById(agA._id).lean()).eventId === EV_A, 'Agreements: cannot move own agreement to event B');
    r = await call(deleteAgreement, { user: limited, params: { id: String(agB._id) } });
    check(r.statusCode === 403 && Boolean(await OrganizerAgreement.exists({ _id: agB._id })), 'Agreements: cannot delete event B agreement');
    r = await call(getAdminAgreementById, { user: superAdmin, params: { id: String(agNone._id) } });
    check(r.statusCode === 200, 'Agreements: super admin unaffected');

    // Media
    r = await call(getPrivatePaymentProof, { user: limited, params: { registrationId: inqB } });
    check(r.statusCode === 403, 'Media: payment-view admin cannot open event B payment proof');
    let denied = false;
    try { await mediaService.generateMediaViewToken(inqB, limited); } catch (e) { denied = e?.status === 403; }
    check(denied, 'Media: view token for event B refused (check now actually runs)');
    const guardsOn = (method, path) => {
      const layer = mediaRouter.stack.find((l) => l.route?.path === path && l.route.methods[method]);
      return (layer?.route.stack || []).map((s) => s.handle.name || s.name);
    };
    check(guardsOn('get', '/vault/photos').includes('requireEventScope'), 'Media vault photos: event guard');
    check(['/vault/overview', '/vault/migrate-one/:inquiryId', '/vault/migrate-batch'].every((p) =>
      guardsOn(p === '/vault/overview' ? 'get' : 'post', p).includes('requireAllEventsAccess')), 'Media vault overview + migrations: all-events guard');
  } finally {
    await TrackingLink.deleteMany({ code: { $regex: `^${RUN}` } });
    await Team100Member.deleteMany({ name: { $regex: `^${RUN}` } });
    await OrganizerAgreement.deleteMany({ programName: { $regex: `^${RUN}` } });
    await Registration.collection.deleteOne({ inquiryId: inqB });
    await mongoose.disconnect();
  }
  console.log(`\nGrowth/media scope tests: ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

run().catch(async (err) => { console.error(err); await mongoose.disconnect().catch(() => {}); process.exit(1); });
