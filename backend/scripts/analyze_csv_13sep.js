import fs from 'fs';
import path from 'path';

const newFile = 'd:/WEBSITE DEVELOPMENT/ekdujekeliye/CSV/Vadodara - Ek Duje Ke Liye-Replies-13-9-2026 16-32.csv';
const legacyFile = 'd:/WEBSITE DEVELOPMENT/ekdujekeliye/CSV/Ek Duje Ke Liye-Replies-13-9-2026 16-32.csv';
const file = fs.existsSync(newFile) ? newFile : legacyFile;
const content = fs.readFileSync(file, 'utf8');
const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
const rows = lines.slice(1);

const phones = new Map();
const paymentStatuses = {};
const checkinStatuses = {};
let invalid = 0;

rows.forEach((line, idx) => {
  const parts = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (ch === ',' && !inQuotes) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  parts.push(cur);

  const name = (parts[0] || '').replace(/^"|"$/g, '').trim();
  const rawPhone = (parts[1] || '').replace(/^"|"$/g, '').trim();
  const payStatus = (parts[10] || '').replace(/^"|"$/g, '').trim();
  const checkin = (parts[9] || '').replace(/^"|"$/g, '').trim();
  const slotDate = (parts[12] || '').replace(/^"|"$/g, '').trim();
  const venue = (parts[14] || '').replace(/^"|"$/g, '').trim();

  paymentStatuses[payStatus] = (paymentStatuses[payStatus] || 0) + 1;
  checkinStatuses[checkin] = (checkinStatuses[checkin] || 0) + 1;

  let clean = rawPhone.replace(/\D/g, '');
  if (clean.length > 10) clean = clean.slice(-10);
  if (clean.length !== 10 || /^0{10}$/.test(clean)) {
    invalid++;
  } else {
    if (!phones.has(clean)) {
      phones.set(clean, { name, rawPhone, payStatus, checkin, count: 1 });
    } else {
      phones.get(clean).count++;
    }
  }
});

let paidCount = 0;
let unpaidCount = 0;
phones.forEach(p => {
  if (p.payStatus.toLowerCase() === 'paid') paidCount++;
  else unpaidCount++;
});

console.log('Total entries in CSV:', rows.length);
console.log('Unique 10-digit phone numbers:', phones.size);
console.log('Invalid numbers:', invalid);
console.log('Unique Paid contacts:', paidCount);
console.log('Unique Non-paid/other contacts:', unpaidCount);
console.log('Payment statuses across all rows:', paymentStatuses);
console.log('Check-in status summary:', checkinStatuses);
