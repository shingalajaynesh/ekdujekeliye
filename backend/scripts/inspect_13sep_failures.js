import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function check13SepFailures() {
  const dbUri = env.PROD_MONGO_URI || env.MONGO_URI;
  await mongoose.connect(dbUri, { family: 4 });
  const db = mongoose.connection.db;

  const all = await db.collection('whatsapp_messages').find({
    templateName: 'edkl_13sep_special_evening_mkt_v1'
  }).toArray();

  console.log(`Total messages in DB: ${all.length}`);

  const counts = {};
  const failedList = [];

  all.forEach(m => {
    counts[m.status] = (counts[m.status] || 0) + 1;
    if (m.status === 'FAILED') {
      failedList.push({
        phone: m.recipientPhone,
        name: m.templateParameters?.customerName,
        wamid: m.providerMessageId,
        providerErrorCode: m.providerErrorCode,
        providerErrorMessage: m.providerErrorMessage,
        lastErrorCode: m.lastErrorCode,
        lastErrorMessage: m.lastErrorMessage,
        raw: m.rawProviderResponse
      });
    }
  });

  console.log('Status Counts:', counts);
  console.log(`Failed count: ${failedList.length}`);
  console.log('Sample 5 Failures:\n', JSON.stringify(failedList.slice(0, 5), null, 2));

  // Count distinct error messages/codes
  const errorReasons = {};
  failedList.forEach(f => {
    const reason = f.lastErrorMessage || f.providerErrorMessage || f.providerErrorCode || f.lastErrorCode || 'NO_ERROR_REASON_RECORDED';
    errorReasons[reason] = (errorReasons[reason] || 0) + 1;
  });
  console.log('Error Reasons Summary:', JSON.stringify(errorReasons, null, 2));

  await mongoose.disconnect();
}

check13SepFailures().catch(console.error);
