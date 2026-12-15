/**
 * WhatsApp admin event scope — no database needed.
 * An admin limited to event A cannot read or message event B's couples, must name an event,
 * and cannot launch all-couples campaigns; all-events admins and the super admin are unaffected.
 */
import { requireEventScope, requireAllEventsAccess } from '../src/middleware/auth.js';
import { whatsappRouter } from '../src/modules/whatsapp/whatsapp.routes.js';

let passed = 0;
let failed = 0;
const check = (ok, msg) => { if (ok) { passed++; console.log(`  ✅ ${msg}`); } else { failed++; console.error(`  ❌ FAIL: ${msg}`); } };

const limited = { role: 'EVENT_ADMIN', authenticated: true, assignedEvents: ['prog-a'], eventAccessMode: 'SELECTED', name: 'Limited' };
const allEvents = { role: 'EVENT_ADMIN', authenticated: true, assignedEvents: ['all'], eventAccessMode: 'ALL', name: 'All events' };
const superAdmin = { role: 'SUPER_ADMIN', authenticated: true };

const run = (guard, user, { params = {}, query = {}, body = {} } = {}) => {
  let status = 200;
  let code = null;
  let passedThrough = false;
  const res = { status: (s) => { status = s; return res; }, json: (b) => { code = b?.code; return res; }, on: () => res, setHeader: () => {}, locals: {} };
  guard({ user, params, query, body, headers: {}, ip: '127.0.0.1', get: () => '' }, res, () => { passedThrough = true; });
  return { status, code, passedThrough };
};

let r = run(requireEventScope, limited, { params: { eventId: 'prog-b' } });
check(!r.passedThrough && r.status === 403, 'Limited admin cannot open event B (dashboard / post-event / retry)');
r = run(requireEventScope, limited, { body: { eventId: 'prog-b', audience: 'all' } });
check(!r.passedThrough && r.status === 403, 'Limited admin cannot broadcast to event B');
r = run(requireEventScope, limited, { body: { eventId: 'prog-a' } });
check(r.passedThrough, 'Limited admin can broadcast to their own event');
r = run(requireEventScope, limited, {});
check(!r.passedThrough && r.code === 'EVENT_REQUIRED', 'Limited admin must name an event (no "every event" logs or retries)');
r = run(requireEventScope, limited, { query: { eventId: 'all' } });
check(!r.passedThrough && r.status === 403, 'Limited admin cannot ask for "all" events');
r = run(requireEventScope, allEvents, {});
check(r.passedThrough, 'All-events admin still sees every event');
r = run(requireEventScope, superAdmin, { params: { eventId: 'prog-b' } });
check(r.passedThrough, 'Super admin unaffected');

r = run(requireAllEventsAccess, limited, { body: { eventId: 'prog-a' } });
check(!r.passedThrough && r.code === 'ALL_EVENTS_REQUIRED', 'Limited admin cannot launch an all-couples campaign, even naming their event');
r = run(requireAllEventsAccess, allEvents, {});
check(r.passedThrough, 'All-events admin can launch campaigns');

// Route wiring: each event-touching route carries the right guard.
const guardsOn = (method, path) => {
  const layer = whatsappRouter.stack.find((l) => l.route?.path === path && l.route.methods[method]);
  return (layer?.route.stack || []).map((s) => s.handle.name || s.name);
};
const scoped = [
  ['get', '/analytics/deep'], ['get', '/logs'], ['get', '/dashboard/events/:eventId'], ['get', '/dashboard/events/:eventId/registrations'],
  ['post', '/broadcasts/preview'], ['post', '/broadcasts'], ['get', '/events/:eventId/post-event-status'],
  ['post', '/events/:eventId/post-event-send'], ['post', '/events/:eventId/gallery-ready'],
  ['post', '/events/:eventId/retry-failed'], ['post', '/retry-failed']
];
const missing = scoped.filter(([m, p]) => !guardsOn(m, p).includes('requireEventScope')).map(([m, p]) => `${m.toUpperCase()} ${p}`);
check(missing.length === 0, `Event guard on all ${scoped.length} event routes${missing.length ? ` (missing: ${missing.join(', ')})` : ''}`);
const campaigns = [['get', '/campaigns/overview'], ['get', '/campaigns/logs'], ['post', '/campaigns/launch']];
check(campaigns.every(([m, p]) => guardsOn(m, p).includes('requireAllEventsAccess')), 'All-events guard on the 3 campaign routes');

console.log(`\nWhatsApp event scope tests: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
