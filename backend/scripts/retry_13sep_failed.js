import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function retryFailed() {
  const isExecute = process.argv.includes('--execute');

  console.log('================================================================');
  console.log(`RETRY 13 SEP BROADCAST FAILURES — ${isExecute ? '🔴 LIVE RETRY' : '🟡 DRY RUN'}`);
  console.log('================================================================');

  const dbUri = env.PROD_MONGO_URI || env.MONGO_URI;
  await mongoose.connect(dbUri, { family: 4 });
  const col = mongoose.connection.db.collection('whatsapp_messages');

  // Find all FAILED messages for this campaign
  const failedDocs = await col.find({
    templateName: 'edkl_13sep_special_evening_mkt_v1',
    status: 'FAILED'
  }).toArray();

  console.log(`Total Failed Messages to Retry: ${failedDocs.length}`);

  if (failedDocs.length === 0) {
    console.log('No failed messages found.');
    await mongoose.disconnect();
    return;
  }

  if (!isExecute) {
    console.log('\nError reasons in failed list:');
    const reasons = {};
    failedDocs.forEach(d => {
      const r = d.lastErrorMessage || d.providerErrorMessage || 'Unknown';
      reasons[r] = (reasons[r] || 0) + 1;
    });
    console.log(JSON.stringify(reasons, null, 2));

    console.log('\nTo execute live retry, run:');
    console.log('  node --env-file=backend/.env backend/scripts/retry_13sep_failed.js --execute');
    await mongoose.disconnect();
    return;
  }

  console.log(`\n🚀 Executing live retry for ${failedDocs.length} recipients...`);
  const sendUrl = `https://graph.facebook.com/v26.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  let sent = 0;
  let failed = 0;
  const retryResults = [];

  for (let i = 0; i < failedDocs.length; i++) {
    const doc = failedDocs[i];
    const phone = doc.recipientPhone;

    try {
      const res = await fetch(sendUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: phone,
          type: 'template',
          template: {
            name: 'edkl_13sep_special_evening_mkt_v1',
            language: { code: 'gu' }
          }
        })
      });

      const data = await res.json();

      if (data.messages && data.messages[0]?.id) {
        sent++;
        const newWamid = data.messages[0].id;
        retryResults.push({ phone, status: 'SENT', newWamid });
        await col.updateOne(
          { _id: doc._id },
          {
            $set: {
              status: 'SENT',
              providerMessageId: newWamid,
              messageId: newWamid,
              retryAttemptAt: new Date(),
              updatedAt: new Date()
            },
            $unset: {
              lastErrorCode: '',
              lastErrorMessage: '',
              providerErrorCode: '',
              providerErrorMessage: ''
            }
          }
        );
      } else {
        failed++;
        const errMsg = data.error?.message || 'Failed';
        retryResults.push({ phone, status: 'FAILED', error: errMsg, code: data.error?.code });
        console.warn(`[RETRY FAIL] ${phone}: ${errMsg}`);
      }
    } catch (e) {
      failed++;
      console.error(`[RETRY ERROR] ${phone}: ${e.message}`);
      retryResults.push({ phone, status: 'ERROR', error: e.message });
    }

    await new Promise(r => setTimeout(r, 150));
  }

  console.log('\n================================================================');
  console.log(`RETRY FINISHED: Successfully Sent: ${sent} | Still Failed: ${failed}`);
  console.log('================================================================');

  await mongoose.disconnect();
}

retryFailed().catch(console.error);
