import { connectDatabase } from '../src/config/database.js';
import mongoose from 'mongoose';

async function sync() {
  await connectDatabase();
  const dbs = ['ekdujekeliye_test_oct25', 'ekdujekeliye_test', 'ekdujekeliye'];
  const tpl = 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/event-assets/event_cardTemplate_prog-25oct-mega-seminar-2026_1790078002400.png';

  for (const dbName of dbs) {
    try {
      const db = mongoose.connection.useDb(dbName).db;
      for (const col of ['programs', 'events', 'program']) {
        const res = await db.collection(col).updateMany(
          {
            $or: [
              { id: 'prog-25oct-mega-seminar-2026' },
              { slug: 'couple-seminar-25-october-2026' },
              { name: /25 October 2026|World Record/i }
            ]
          },
          {
            $set: {
              cardTemplate: tpl,
              cardTemplateUrl: tpl,
              heartX: 125,
              heartY: 91,
              heartWidth: 332,
              heartHeight: 321,
              photoZoom: 1.0,
              photoOffsetY: 0,
              photoOffsetX: 0
            }
          }
        );
        console.log(`[${dbName}.${col}] updated: ${res.modifiedCount}`);
      }
    } catch (e) {
      console.error(e);
    }
  }

  // Also check EKDL-FL-001 registration photoZoom
  for (const dbName of ['ekdujekeliye_test_oct25', 'ekdujekeliye_test', 'ekdujekeliye']) {
    try {
      const db = mongoose.connection.useDb(dbName).db;
      for (const col of ['registrations', 'submission', 'submissions']) {
        const regRes = await db.collection(col).updateMany(
          { inquiryId: 'EKDL-FL-001' },
          {
            $set: {
              photoZoom: 1.0,
              photoOffsetX: 0,
              photoOffsetY: 0
            }
          }
        );
        if (regRes.modifiedCount > 0) {
          console.log(`[${dbName}.${col}] EKDL-FL-001 updated photoZoom to 1.0: ${regRes.modifiedCount}`);
        }
      }
    } catch (_) {}
  }

  process.exit(0);
}

sync().catch(console.error);
