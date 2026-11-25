import { connectMvDatabase, disconnectMvDatabase } from '../src/config/db.js';
import { MvUser } from '../src/models/MvUser.js';
import { MvSettings } from '../src/models/MvSettings.js';
import { MvCounter } from '../src/models/MvCounter.js';
import { MvBooking } from '../src/models/MvBooking.js';
import { MvInvoice } from '../src/models/MvInvoice.js';
import { MvAuditLog } from '../src/models/MvAuditLog.js';

export async function syncAllMvIndexes() {
  await Promise.all([
    MvUser.syncIndexes(),
    MvSettings.syncIndexes(),
    MvCounter.syncIndexes(),
    MvBooking.syncIndexes(),
    MvInvoice.syncIndexes(),
    MvAuditLog.syncIndexes()
  ]);
}

if (process.argv[1] && process.argv[1].endsWith('sync-indexes.js')) {
  connectMvDatabase()
    .then(async () => {
      await syncAllMvIndexes();
      console.log('[MV Sync Indexes] All isolated indexes synchronized.');
      await disconnectMvDatabase();
    })
    .catch(err => {
      console.error('[MV Sync Indexes Error]:', err.message);
      process.exit(1);
    });
}
