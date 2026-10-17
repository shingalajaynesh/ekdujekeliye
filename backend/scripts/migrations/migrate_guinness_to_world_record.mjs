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

async function migrateDb(connectionUri, label) {
  if (!connectionUri) {
    console.log(`[${label}] No URI found, skipping.`);
    return;
  }
  console.log(`\n========================================`);
  console.log(`RUNNING MIGRATION ON: ${label}`);
  console.log(`========================================`);

  const conn = await mongoose.createConnection(connectionUri).asPromise();
  console.log(`Connected to [${label}]: ${conn.name}`);

  // 1. Migrate event_cards & eventcards
  for (const colName of ['event_cards', 'eventcards']) {
    try {
      const col = conn.db.collection(colName);
      const docs = await col.find({
        $or: [
          { title: { $regex: /guinness/i } },
          { shareMessage: { $regex: /ગિનીસ/ } }
        ]
      }).toArray();

      for (const doc of docs) {
        let newTitle = doc.title;
        let newShareMsg = doc.shareMessage;

        if (newTitle) {
          newTitle = newTitle.replace(/Guinness World Record/gi, 'World Record');
        }
        if (newShareMsg) {
          newShareMsg = newShareMsg.replace(/ગિનીસ વર્લ્ડ રેકોર્ડ/g, 'વિશ્વ રેકોર્ડ');
        }

        await col.updateOne(
          { _id: doc._id },
          {
            $set: {
              title: newTitle,
              shareMessage: newShareMsg,
              updatedAt: new Date()
            }
          }
        );
        console.log(`  [${colName}] Updated doc ${doc._id}:`);
        console.log(`    new title: "${newTitle}"`);
      }
    } catch (e) {
      console.log(`  [${colName}] Note: ${e.message}`);
    }
  }

  // 2. Migrate tracking_links
  try {
    const tlCol = conn.db.collection('tracking_links');
    const tlDocs = await tlCol.find({
      programName: { $regex: /guinness/i }
    }).toArray();

    for (const tl of tlDocs) {
      const newProgramName = tl.programName.replace(/Guinness World Record/gi, 'World Record');
      await tlCol.updateOne(
        { _id: tl._id },
        {
          $set: {
            programName: newProgramName,
            updatedAt: new Date()
          }
        }
      );
      console.log(`  [tracking_links] Updated link "${tl.name}" -> programName: "${newProgramName}"`);
    }
  } catch (e) {
    console.log(`  [tracking_links] Note: ${e.message}`);
  }

  // 3. Migrate programs / events
  for (const progColName of ['program', 'programs']) {
    try {
      const pCol = conn.db.collection(progColName);
      const progDocs = await pCol.find({
        $or: [
          { headline: { $regex: /guinness/i } },
          { recordAttemptLogoUrl: { $regex: /guinness/i } },
          { isGuinnessAttempt: true },
          { 'zones.description': { $regex: /guinness/i } },
          { highlights: { $elemMatch: { $regex: /guinness/i } } }
        ]
      }).toArray();

      for (const p of progDocs) {
        const updateFields = {
          isRecordAttempt: true,
          recordTitle: 'World Record Attempt'
        };

        if (p.headline) {
          updateFields.headline = p.headline.replace(/Guinness World Record/gi, 'World Record');
        }
        if (p.recordAttemptLogoUrl && p.recordAttemptLogoUrl.includes('guinness')) {
          updateFields.recordAttemptLogoUrl = '';
        }
        if (Array.isArray(p.highlights)) {
          updateFields.highlights = p.highlights.map(h =>
            h.replace(/Guinness World Record Official Couple Attempt/gi, 'World Record Official Couple Attempt')
             .replace(/Guinness World Record/gi, 'World Record')
          );
        }
        if (Array.isArray(p.zones)) {
          updateFields.zones = p.zones.map(z => {
            if (z.description && z.description.includes('Guinness')) {
              return {
                ...z,
                description: z.description.replace(/Guinness World Records™?/gi, 'World Record')
              };
            }
            return z;
          });
        }

        await pCol.updateOne({ _id: p._id }, { $set: updateFields });
        console.log(`  [${progColName}] Updated event "${p.name || p.id}":`);
        console.log(`    headline: "${updateFields.headline || p.headline}"`);
      }
    } catch (e) {
      console.log(`  [${progColName}] Note: ${e.message}`);
    }
  }

  console.log(`Migration completed for [${label}].`);
  await conn.close();
}

async function run() {
  await migrateDb(uri, 'Primary Database');
  if (db25octUri && db25octUri !== uri) {
    await migrateDb(db25octUri, '25 Oct Mega Database');
  }
}

run().catch(console.error);
