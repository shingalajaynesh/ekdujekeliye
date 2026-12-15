/**
 * Tier editor rules (policies/zoneEdit.policy.js). Pure, no database.
 */
import { validateZoneEdits } from '../src/policies/zoneEdit.policy.js';

let passed = 0;
let failed = 0;
const check = (ok, msg) => { if (ok) { passed++; console.log(`  ✅ ${msg}`); } else { failed++; console.error(`  ❌ FAIL: ${msg}`); } };
const throws = (fn) => { try { fn(); return null; } catch (e) { return e; } };

const prev = [
  { id: 'zone-warm-hug', name: 'Warm Hug', price: 999, capacity: 300, gate: 'B' },
  { id: 'zone-pure-love', name: 'Pure Love', price: 1499, capacity: 100 }
];
const usage = new Map([
  ['zone-warm-hug', { active: 320, approved: 250, seatsIssued: 250 }],
  ['zone-pure-love', { active: 0, approved: 0, seatsIssued: 0 }]
]);
const copy = () => prev.map((z) => ({ ...z }));

console.log('\n--- Unchanged save and edits ---');
check(!throws(() => validateZoneEdits(prev, copy(), usage)), 'Saving tiers unchanged works');
const edited = validateZoneEdits(prev, copy().map((z) => (z.id === 'zone-pure-love' ? { ...z, price: 1999, theme: 'beloved', isPublic: false, hasPhotoFrame: true } : z)), usage);
const pl = edited.find((z) => z.id === 'zone-pure-love');
check(pl.price === 1999 && pl.theme === 'beloved' && pl.isPublic === false && pl.hasPhotoFrame === true, 'Price, pass colour, public flag and photo frame saved');
const wh = edited.find((z) => z.id === 'zone-warm-hug');
check(!('isPublic' in wh) && !('hasPhotoFrame' in wh) && wh.theme === '', 'Untouched tier keeps flags unset (old behaviour)');

console.log('\n--- New tier ---');
const added = validateZoneEdits(prev, [...copy(), { name: 'Forever Love (Front)', price: 2999, capacity: 50, code: 'fl' }], usage);
const fl = added[2];
check(fl.id === 'zone-forever-love' && fl.code === 'FL', `New tier id from name and code uppercased (${fl.id}, ${fl.code})`);

console.log('\n--- Rules ---');
check(throws(() => validateZoneEdits(prev, copy().map((z) => (z.id === 'zone-warm-hug' ? { ...z, capacity: 200 } : z)), usage))?.code === 'INVALID_TIER',
  'Capacity cannot drop below 250 approved couples');
check(!throws(() => validateZoneEdits(
  [{ ...prev[0], capacity: 240 }, prev[1]],
  [{ ...prev[0], capacity: 240 }, { ...prev[1] }],
  usage
)), 'Past event already over capacity can still be saved unchanged');
check(throws(() => validateZoneEdits(prev, [copy()[1]], usage))?.message.includes('cannot be removed'), 'Tier with registrations cannot be removed');
check(!throws(() => validateZoneEdits(prev, [copy()[0]], usage)), 'Empty tier can be removed');
check(throws(() => validateZoneEdits(prev, copy().map((z) => (z.id === 'zone-warm-hug' ? { ...z, code: 'WX' } : z)), usage))?.message.includes('cannot change'),
  'Seat code locked after seat numbers are issued');
check(throws(() => validateZoneEdits(prev, copy().map((z) => (z.id === 'zone-pure-love' ? { ...z, code: 'WH' } : z)), usage))?.message.includes('seat code WH'),
  'Two tiers cannot share a seat code');
check(throws(() => validateZoneEdits(prev, copy().map((z) => (z.id === 'zone-pure-love' ? { ...z, theme: 'neon' } : z)), usage)), 'Unknown pass colour rejected');
check(throws(() => validateZoneEdits(prev, copy().map((z) => (z.id === 'zone-pure-love' ? { ...z, name: ' ' } : z)), usage)), 'Tier name required');
check(throws(() => validateZoneEdits(prev, copy().map((z) => (z.id === 'zone-pure-love' ? { ...z, capacity: -1 } : z)), usage)), 'Negative capacity rejected');

console.log(`\nZone edit policy tests: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
