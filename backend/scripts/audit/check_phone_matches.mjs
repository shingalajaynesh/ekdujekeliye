import fs from 'fs';

const report = JSON.parse(fs.readFileSync('backend/scripts/audit/oct25_photo_matches.json', 'utf8'));
const stillMissingIds = new Set(report.stillMissing);
const missingSubs = JSON.parse(fs.readFileSync('backend/scripts/audit/oct25_missing_subs.json', 'utf8'));

const subMap = new Map();
for (const sub of missingSubs) {
  if (stillMissingIds.has(sub.inquiryId)) {
    subMap.set(sub.inquiryId, sub);
  }
}

// Load R2 keys
const privateObjects = JSON.parse(fs.readFileSync('backend/scripts/audit/r2_private_reg_objects.json', 'utf8'));
const publicCouplePhotos = fs.existsSync('backend/scripts/audit/r2_public_inventory.json')
  ? JSON.parse(fs.readFileSync('backend/scripts/audit/r2_public_inventory.json', 'utf8'))
  : [];

// Check phone numbers
const phoneToSub = new Map();
for (const [inq, sub] of subMap) {
  const phone = (sub.phoneNumber || '').replace(/\D/g, '').slice(-10);
  if (phone) phoneToSub.set(phone, inq);
}

console.log(`Checking ${phoneToSub.size} phones against R2 keys...`);
let phoneMatches = 0;
for (const obj of privateObjects) {
  for (const [phone, inq] of phoneToSub) {
    if (obj.key.includes(phone)) {
      console.log(`Matched phone ${phone} for ${inq}: ${obj.key}`);
      phoneMatches++;
    }
  }
}

for (const obj of publicCouplePhotos) {
  for (const [phone, inq] of phoneToSub) {
    if (obj.key.includes(phone)) {
      console.log(`Matched phone in public ${phone} for ${inq}: ${obj.key}`);
      phoneMatches++;
    }
  }
}

console.log(`Total phone matches found: ${phoneMatches}`);
