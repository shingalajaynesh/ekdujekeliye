import fs from 'fs';

const report = JSON.parse(fs.readFileSync('backend/scripts/audit/oct25_photo_matches.json', 'utf8'));
const matches = report.matches;

console.log(`Analyzing ${matches.length} matches...`);

let hasPrivateThumb = 0;
let hasPrivateNormal = 0;
let hasPrivateLarge = 0;
let onlyPublic = 0;
let multipleCouples = 0;

for (const m of matches) {
  const pKeys = m.privateKeys || [];
  const normal = pKeys.find(k => k.endsWith('normal.webp'));
  const thumb = pKeys.find(k => k.endsWith('thumb.webp'));
  const large = pKeys.find(k => k.endsWith('large.webp'));

  if (normal) hasPrivateNormal++;
  if (thumb) hasPrivateThumb++;
  if (large) hasPrivateLarge++;

  if (pKeys.length === 0 && (m.publicKeys?.length > 0 || m.publicProdKeys?.length > 0)) {
    onlyPublic++;
  }

  // Check if multiple hashes/folders exist for the same inquiry
  const folders = new Set(pKeys.map(k => k.split('/')[5])); // hash folder
  if (folders.size > 1) {
    multipleCouples++;
  }
}

console.log(`Summary of 1,068 matches:`);
console.log(`  Has private normal.webp: ${hasPrivateNormal}`);
console.log(`  Has private thumb.webp:  ${hasPrivateThumb}`);
console.log(`  Has private large.webp:  ${hasPrivateLarge}`);
console.log(`  Only public R2:          ${onlyPublic}`);
console.log(`  Multiple folders:        ${multipleCouples}`);

// Sample of any that don't have all 3
const incomplete = matches.filter(m => {
  const pKeys = m.privateKeys || [];
  return !pKeys.find(k => k.endsWith('normal.webp'));
});
console.log(`Incomplete (missing normal.webp): ${incomplete.length}`);
if (incomplete.length > 0) {
  console.log('Sample incomplete:', JSON.stringify(incomplete.slice(0, 5), null, 2));
}
