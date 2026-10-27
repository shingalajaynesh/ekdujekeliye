import fs from 'fs';
import mongoose from 'mongoose';

const env = {};
fs.readFileSync('.env', 'utf-8').split('\n').forEach(l => {
  const [k, ...v] = l.trim().split('=');
  if (k && !k.startsWith('#')) env[k.trim()] = v.join('=').trim();
});

const targetList = [
  { id: 1, name: "Sagar patil" },
  { id: 2, name: "Mukesh patel" },
  { id: 3, name: "V d zalavadiya" },
  { id: 4, name: "Pradip zalavadiya" },
  { id: 5, name: "Atul patel" },
  { id: 6, name: "Ashvin sudani" },
  { id: 7, name: "Dhaval cheta" },
  { id: 8, name: "Velji cheta" },
  { id: 9, name: "Dash patel" },
  { id: 10, name: "Mahesh savani" },
  { id: 11, name: "Bhagirath goswami" },
  { id: 12, name: "Govind dholakiya" },
  { id: 13, name: "Keshubhai goti" },
  { id: 14, name: "Pratik Italiya" },
  { id: 15, name: "Jenti patel" },
  { id: 16, name: "Bharat shah" },
  { id: 17, name: "Raju moradiya" },
  { id: 18, name: "Mahendra moradiya" },
  { id: 19, name: "Dobariya jigneshbhai" },
  { id: 20, name: "Bhupatbhai sukhadiya" }
];

async function main() {
  const conn = await mongoose.createConnection(env.PROD_MONGO_URI).asPromise();
  const db = conn.useDb('ekdujekeliye_oct25');

  const vvips = await db.collection('submission').find({ inquiryId: /^EKDL-VVIP/i }).toArray();
  const allSubs = await db.collection('submission').find({}).toArray();

  console.log(`Loaded ${vvips.length} VVIPs and ${allSubs.length} total submissions.\n`);

  targetList.forEach(item => {
    console.log(`\n======================================================`);
    console.log(`[#${item.id}] Searching for: "${item.name}"`);
    console.log(`======================================================`);

    // 1. Check in VVIPs first
    const vvipMatches = vvips.filter(v => {
      const full = `${v.husbandName || ''} ${v.surname || ''} ${v.wifeName || ''}`.toLowerCase();
      const parts = item.name.toLowerCase().split(/\s+/);
      return parts.some(p => p.length >= 3 && full.includes(p));
    });
    console.log(`  -> VVIP Matches (${vvipMatches.length}):`);
    vvipMatches.forEach(m => {
      console.log(`     * [${m.inquiryId}] ${m.husbandName} ${m.surname || ''} | Phone: ${m.phoneNumber} | Wife: ${m.wifeName}`);
    });

    // 2. Check in all submissions
    const allMatches = allSubs.filter(s => {
      const full = `${s.husbandName || ''} ${s.surname || ''}`.toLowerCase();
      const parts = item.name.toLowerCase().split(/\s+/);
      return parts.length >= 2 && parts.every(p => full.includes(p));
    });
    if (allMatches.length > 0) {
      console.log(`  -> Exact Full Name Matches in ALL Submissions (${allMatches.length}):`);
      allMatches.forEach(m => {
        console.log(`     * [${m.inquiryId}] ${m.husbandName} ${m.surname || ''} | Phone: ${m.phoneNumber} | Cat: ${m.passCategory || m.freeSeatType || m.zoneName} | Status: ${m.status}`);
      });
    }
  });

  await conn.close();
}

main().catch(console.error);
