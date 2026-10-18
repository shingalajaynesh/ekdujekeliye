import fs from 'fs';
import path from 'path';

const p = 'd:/WEBSITE DEVELOPMENT/ekdujekeliye/audit-output/25-oct-2026/parsed_4_statements.json';
const data = JSON.parse(fs.readFileSync(p, 'utf-8'));

console.log('BOB parsed summary:');
console.log('  Total unique:', data.bob.unique_count);
const bobCredits = data.bob.transactions.filter(t => t.is_credit);
console.log('  Credits:', bobCredits.length);
const bobSeminarCredits = bobCredits.filter(t => [999, 1499, 1500, 2999, 3000, 3499, 3500, 4999].includes(Math.round(t.amount)));
console.log('  Seminar Tier Credits:', bobSeminarCredits.length);

console.log('\nEquitas parsed summary:');
console.log('  Total unique:', data.equitas.unique_count);
const eqCredits = data.equitas.transactions.filter(t => t.is_credit);
console.log('  Credits:', eqCredits.length);
const eqSeminarCredits = eqCredits.filter(t => [999, 1499, 1500, 2999, 3000, 3499, 3500, 4999].includes(Math.round(t.amount)));
console.log('  Seminar Tier Credits:', eqSeminarCredits.length);

console.log('\nSample BOB credit:');
console.log(bobSeminarCredits[0]);

console.log('\nSample Equitas credit:');
console.log(eqSeminarCredits[0]);
