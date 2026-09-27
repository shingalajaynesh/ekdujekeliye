import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach((line) => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

const mongoUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();

async function searchAll(term) {
  console.log(`\n=== SEARCHING FOR: "${term}" ===`);
  const dbs = ['ekdujekeliye_oct25', 'ekdujekeliye'];
  const regex = new RegExp(term, 'i');
  for (const dbName of dbs) {
    const db = conn.useDb(dbName);
    const cols = await db.db.listCollections().toArray();
    for (const c of cols) {
      const col = db.collection(c.name);
      const docs = await col.find({
        $or: [
          { phoneNumber: regex },
          { phone: regex },
          { 'husband.phone': regex },
          { 'wife.phone': regex },
          { 'contact.phone': regex },
          { utr: regex },
          { 'payment.utr': regex },
          { 'payment.paymentId': regex },
          { paymentId: regex },
          { husbandName: regex },
          { wifeName: regex },
          { surname: regex },
          { name: regex },
          { inquiryId: regex }
        ]
      }).toArray();
      if (docs.length > 0) {
        console.log(`Found in ${dbName}.${c.name}: ${docs.length} docs`);
        docs.forEach(d => {
          console.log('  ->', JSON.stringify({
            _id: d._id,
            inquiryId: d.inquiryId,
            name: (d.husbandName || d.wifeName) ? `${d.husbandName} & ${d.wifeName} ${d.surname}` : (d.name || d.payer_name),
            phone: d.phoneNumber || d.phone || d.husband?.phone || d.wife?.phone,
            status: d.status,
            utr: d.utr || d.payment?.utr,
            paymentId: d.paymentId || d.payment?.paymentId,
            amount: d.payment?.amount || d.amount || d.zonePrice,
            payment: d.payment
          }, null, 2));
        });
      }
    }
  }
}

await searchAll('8200381801');
await searchAll('82003 81801');
await searchAll('626507971971');
await searchAll('megh');
await searchAll('vishwas');
await searchAll('vishwad');

// Also search in statement files
console.log('\n=== SEARCHING IN STATEMENTS JSON ===');
const stmtPath = 'C:/Users/jayne/.gemini/antigravity-ide/brain/58d4ac0c-fe72-4e1b-8520-71be6430cf86/scratch/statements.json';
if (fs.existsSync(stmtPath)) {
  const stmts = JSON.parse(fs.readFileSync(stmtPath, 'utf-8'));
  const allTx = stmts.transactions || [];
  for (const t of allTx) {
    const raw = JSON.stringify(t);
    if (raw.includes('626507971971') || raw.includes('8200381801') || raw.toLowerCase().includes('megh') || raw.toLowerCase().includes('vishwad') || raw.toLowerCase().includes('vishwas')) {
      console.log('Found in statements.json:', t);
    }
  }
}

const eqPath = 'C:/Users/jayne/.gemini/antigravity-ide/brain/58d4ac0c-fe72-4e1b-8520-71be6430cf86/scratch/equitas_parsed.json';
if (fs.existsSync(eqPath)) {
  const eq = JSON.parse(fs.readFileSync(eqPath, 'utf-8'));
  for (const t of eq) {
    const raw = JSON.stringify(t);
    if (raw.includes('626507971971') || raw.includes('8200381801') || raw.toLowerCase().includes('megh') || raw.toLowerCase().includes('vishwad') || raw.toLowerCase().includes('vishwas')) {
      console.log('Found in equitas_parsed.json:', t);
    }
  }
}

await conn.close();
