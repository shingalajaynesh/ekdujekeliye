import mongoose from 'mongoose';
import fs from 'fs';

// parse .env manually
const envPath = '.env';
let uri = '';
let db25octUri = '';

if (fs.existsSync(envPath)) {
  const env = fs.readFileSync(envPath, 'utf8');
  env.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const [k, ...v] = trimmed.split('=');
    const val = v.join('=').trim().replace(/^["']|["']$/g, '');
    if (k === 'MONGODB_URI' || k === 'MONGO_URI') uri = val;
    if (k === 'MONGODB_URI_25OCT') db25octUri = val;
  });
}

async function auditDb(connectionUri, label) {
  if (!connectionUri) {
    console.log(`[${label}] No URI provided.`);
    return;
  }
  console.log(`\n========================================`);
  console.log(`AUDITING DATABASE: ${label}`);
  console.log(`========================================`);

  const conn = await mongoose.createConnection(connectionUri).asPromise();
  console.log(`Connected to [${label}]: ${conn.name}`);

  const collections = await conn.db.listCollections().toArray();
  let totalFoundAcrossDb = 0;

  for (const c of collections) {
    const col = conn.db.collection(c.name);
    try {
      const query = {
        $or: [
          { name: { $regex: /guinness|ગિનીસ/i } },
          { title: { $regex: /guinness|ગિનીસ/i } },
          { headline: { $regex: /guinness|ગિનીસ/i } },
          { description: { $regex: /guinness|ગિનીસ/i } },
          { programName: { $regex: /guinness|ગિનીસ/i } },
          { shareMessage: { $regex: /guinness|ગિનીસ/i } },
          { subtitle: { $regex: /guinness|ગિનીસ/i } },
          { badgeText: { $regex: /guinness|ગિનીસ/i } },
          { isGuinnessAttempt: true },
          { recordAttemptLogoUrl: { $regex: /guinness/i } }
        ]
      };
      const count = await col.countDocuments(query);
      if (count > 0) {
        totalFoundAcrossDb += count;
        console.log(`\nCollection: "${c.name}" -> ${count} document(s) matched`);
        const sampleDocs = await col.find(query).limit(5).toArray();
        sampleDocs.forEach(d => {
          console.log(`  - Doc ID: ${d.id || d._id || d.slug || 'unknown'}`);
          if (d.name) console.log(`    name: "${d.name}"`);
          if (d.title) console.log(`    title: "${d.title}"`);
          if (d.headline) console.log(`    headline: "${d.headline}"`);
          if (d.programName) console.log(`    programName: "${d.programName}"`);
          if (d.isGuinnessAttempt !== undefined) console.log(`    isGuinnessAttempt: ${d.isGuinnessAttempt}`);
          if (d.recordAttemptLogoUrl) console.log(`    recordAttemptLogoUrl: "${d.recordAttemptLogoUrl}"`);
          if (d.shareMessage) console.log(`    shareMessage: "${d.shareMessage.substring(0, 70)}..."`);
          if (d.description) console.log(`    description: "${d.description.substring(0, 70)}..."`);
        });
      }
    } catch (err) {
      console.log(`Collection "${c.name}" skipped error: ${err.message}`);
    }
  }

  console.log(`\nTotal matched in [${label}]: ${totalFoundAcrossDb}`);

  // Specifically check programs collection for any recordAttempt fields
  for (const progColName of ['program', 'programs']) {
    try {
      const pCol = conn.db.collection(progColName);
      const allProgs = await pCol.find({}).toArray();
      if (allProgs.length > 0) {
        console.log(`\n[${label}] All Events/Programs in "${progColName}":`);
        for (const p of allProgs) {
          console.log(`  * [${p._id || p.id}] slug: "${p.slug}" | name: "${p.name}" | isGuinnessAttempt: ${p.isGuinnessAttempt} | recordLogo: "${p.recordAttemptLogoUrl || ''}" | isMega: ${p.isMegaEvent}`);
          if (p.headline) console.log(`    headline: "${p.headline}"`);
          if (p.zones && p.zones.length) {
            p.zones.forEach(z => {
              if (z.badge && (z.badge.toLowerCase().includes('guinness') || z.badge.toLowerCase().includes('record'))) {
                console.log(`    zone "${z.id}" badge: "${z.badge}"`);
              }
              if (z.description && (z.description.toLowerCase().includes('guinness') || z.description.toLowerCase().includes('record'))) {
                console.log(`    zone "${z.id}" desc: "${z.description}"`);
              }
            });
          }
        }
      }
    } catch (e) {
      // ignore
    }
  }

  // Also check submissions count and if any have guinness in programName
  for (const subColName of ['submissions', 'inquiries']) {
    try {
      const sCol = conn.db.collection(subColName);
      const totalSubs = await sCol.countDocuments();
      const guinnessSubs = await sCol.countDocuments({
        $or: [
          { programName: { $regex: /guinness|ગિનીસ/i } },
          { 'program.name': { $regex: /guinness|ગિનીસ/i } }
        ]
      });
      console.log(`[${label}] "${subColName}": total ${totalSubs}, matching guinness: ${guinnessSubs}`);
    } catch (e) {}
  }

  await conn.close();
}

async function run() {
  await auditDb(uri, 'Primary Database');
  if (db25octUri && db25octUri !== uri) {
    await auditDb(db25octUri, '25 Oct Mega Database');
  }
}

run().catch(console.error);
