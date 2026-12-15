/**
 * PURPOSE: Send the post-event talk video + feedback message to every approved couple of one event.
 * TEMPLATE: edkl_post_event_video_feedback_v2 (UTILITY, gu) — must be APPROVED on Meta.
 * AUDIENCE: Approved (or payment captured), not deleted, WhatsApp not opted out. One message per phone.
 * SAFETY: Dry run by default. --execute sends. --test-phone=<10 digits> sends one sample only.
 * IDEMPOTENCY: Ledger key POST_EVENT_VIDEO:<eventId>:<inquiryId>:v1 in whatsapp_messages; re-runs skip
 *              couples already SENT/DELIVERED/READ, so a crash or second run never double-sends.
 * USAGE: node --env-file=.env.production scripts/broadcast_post_event_video_feedback.mjs --event=prog-2026-12-13 [--execute]
 */
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { canReceiveBroadcast } from '../src/modules/whatsapp/policies/whatsapp-consent.policy.js';

const TEMPLATE_NAME = 'edkl_post_event_video_feedback_v2'; // v1 was re-categorised MARKETING by Meta
const TEMPLATE_LANGUAGE = 'gu';
const GRAPH = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION || 'v21.0'}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DELIVERED_STATES = ['SENT', 'DELIVERED', 'READ'];

const args = process.argv.slice(2);
const getArg = (name) => (args.find((a) => a.startsWith(`--${name}=`)) || '').split('=').slice(1).join('=');
const isExecute = args.includes('--execute');
const eventId = getArg('event');
const testPhone = getArg('test-phone').replace(/\D/g, '').slice(-10);
const limit = Number(getArg('limit')) || 0;

function toE164(phone) {
  return `91${String(phone).replace(/\D/g, '').slice(-10)}`;
}

async function templateApproved() {
  const res = await fetch(`${GRAPH}/${env.WHATSAPP_WABA_ID}/message_templates?name=${TEMPLATE_NAME}&fields=name,status,language`, {
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
  });
  const data = await res.json();
  const variant = (data.data || []).find((t) => t.language === TEMPLATE_LANGUAGE);
  return variant?.status || 'NOT_FOUND';
}

async function sendOne(phone, customerName, eventName, inquiryId, feedbackToken) {
  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: toE164(phone),
    type: 'template',
    template: {
      name: TEMPLATE_NAME,
      language: { code: TEMPLATE_LANGUAGE },
      components: [
        { type: 'body', parameters: [{ type: 'text', text: customerName }, { type: 'text', text: eventName }, { type: 'text', text: inquiryId }] },
        { type: 'button', sub_type: 'url', index: '1', parameters: [{ type: 'text', text: feedbackToken }] }
      ]
    }
  };
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(`${GRAPH}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.messages?.[0]?.id) return { ok: true, id: data.messages[0].id };
      if (data.error?.code === 131048 || data.error?.code === 130429) {
        await sleep(3000 * attempt);
        continue;
      }
      return { ok: false, error: data.error?.message || JSON.stringify(data) };
    } catch (err) {
      if (attempt === 3) return { ok: false, error: err.message };
      await sleep(1000 * attempt);
    }
  }
  return { ok: false, error: 'MAX_RETRIES_EXCEEDED' };
}

async function main() {
  if (!eventId) throw new Error('--event=<eventId> is required');
  const status = await templateApproved();
  console.log(`Template ${TEMPLATE_NAME} (${TEMPLATE_LANGUAGE}): ${status}`);
  console.log(`Mode: ${isExecute ? 'LIVE' : 'DRY RUN'}${testPhone ? ` | test phone ****${testPhone.slice(-4)}` : ''}`);

  await mongoose.connect(env.MONGO_URI);
  const db = mongoose.connection.db;
  const event = await db.collection('programs').findOne({ $or: [{ id: eventId }, { slug: eventId }] });
  if (!event) throw new Error(`Event ${eventId} not found`);
  const eventIds = [event.id, event.slug, event.date].filter(Boolean);
  const eventName = event.name || 'Ek Duje Ke Liye';

  const regs = await db.collection('submission').find(
    { programId: { $in: eventIds }, isDeleted: { $ne: true }, $or: [{ status: 'approved' }, { 'payment.status': 'captured' }] },
    { projection: { inquiryId: 1, husbandName: 1, wifeName: 1, surname: 1, phoneNumber: 1, whatsappOptIn: 1, customerToken: 1 } }
  ).sort({ inquiryId: 1 }).toArray();

  const done = new Set(
    (await db.collection('whatsapp_messages').find({ eventId: event.id, messageType: 'post_event_video', status: { $in: DELIVERED_STATES } })
      .project({ inquiryId: 1 }).toArray()).map((m) => m.inquiryId)
  );

  const seenPhones = new Set();
  const queue = [];
  const skipped = { optedOutOrNoPhone: 0, duplicatePhone: 0, alreadySent: 0 };
  for (const r of regs) {
    const inquiryId = String(r.inquiryId || '').trim().toUpperCase();
    if (!inquiryId) continue;
    if (!canReceiveBroadcast(r) || String(r.phoneNumber).replace(/\D/g, '').length < 10) { skipped.optedOutOrNoPhone++; continue; }
    const phone10 = String(r.phoneNumber).replace(/\D/g, '').slice(-10);
    if (seenPhones.has(phone10)) { skipped.duplicatePhone++; continue; }
    seenPhones.add(phone10);
    if (done.has(inquiryId)) { skipped.alreadySent++; continue; }
    const husband = (r.husbandName || '').trim();
    const wife = (r.wifeName || '').trim();
    const customerName = husband && wife ? `${husband} & ${wife} ${(r.surname || '').trim()}`.trim() : (husband || wife || 'Respected Couple');
    queue.push({ inquiryId, phone10, customerName, feedbackToken: r.customerToken || inquiryId, regId: r._id });
  }

  console.log(`Approved registrations: ${regs.length} | to send: ${queue.length} | skipped: ${JSON.stringify(skipped)}`);
  if (queue[0]) console.log('Sample:', JSON.stringify({ ...queue[0], phone10: `****${queue[0].phone10.slice(-4)}` }));

  if (testPhone) {
    if (isExecute && status === 'APPROVED') {
      const s = queue[0] || { customerName: 'Test Couple', inquiryId: 'TEST', feedbackToken: 'TEST' };
      console.log('Test send:', JSON.stringify(await sendOne(testPhone, s.customerName, eventName, s.inquiryId, s.feedbackToken)));
    } else {
      console.log('Test not sent (needs --execute and APPROVED template).');
    }
    return mongoose.disconnect();
  }
  if (!isExecute) {
    console.log('DRY RUN complete. Nothing sent.');
    return mongoose.disconnect();
  }
  if (status !== 'APPROVED') throw new Error(`Template is ${status}; refusing to send.`);

  const batch = limit > 0 ? queue.slice(0, limit) : queue;
  let sent = 0;
  let failed = 0;
  for (const item of batch) {
    const key = `POST_EVENT_VIDEO:${event.id}:${item.inquiryId}:v1`;
    // Claim before sending so two concurrent runs never both send to the same couple
    const claim = await db.collection('whatsapp_messages').updateOne(
      { idempotencyKey: key, status: { $nin: [...DELIVERED_STATES, 'SENDING'] } },
      {
        $set: { status: 'SENDING', templateName: TEMPLATE_NAME, lockedAt: new Date(), updatedAt: new Date() },
        $setOnInsert: {
          idempotencyKey: key,
          messageId: `WA-VID-${new mongoose.Types.ObjectId().toString()}`,
          registrationId: item.regId,
          eventId: event.id,
          inquiryId: item.inquiryId,
          recipientPhone: item.phone10,
          recipientMasked: item.phone10.replace(/(\d{4})\d{4}(\d{2})/, '$1****$2'),
          templateLanguage: TEMPLATE_LANGUAGE,
          templateCategory: 'UTILITY',
          messageType: 'post_event_video',
          trigger: 'broadcast_post_event_video_feedback',
          executionSource: 'BROADCAST',
          providerMode: 'META',
          templateParameters: { customerName: item.customerName, eventName, feedbackToken: item.feedbackToken },
          createdAt: new Date()
        }
      },
      { upsert: true }
    ).catch((err) => (err?.code === 11000 ? { matchedCount: 0, upsertedCount: 0 } : Promise.reject(err)));
    if (!claim.matchedCount && !claim.upsertedCount) continue;

    const res = await sendOne(item.phone10, item.customerName, eventName, item.inquiryId, item.feedbackToken);
    await db.collection('whatsapp_messages').updateOne(
      { idempotencyKey: key },
      res.ok
        ? { $set: { status: 'SENT', providerMessageId: res.id, sentAt: new Date(), lockedAt: null, updatedAt: new Date() } }
        : { $set: { status: 'FAILED', lastErrorMessage: res.error, lockedAt: null, updatedAt: new Date() }, $inc: { attemptCount: 1 } }
    );
    if (res.ok) sent++;
    else {
      failed++;
      console.log(`[FAIL] ${item.inquiryId}: ${res.error}`);
    }
    if ((sent + failed) % 50 === 0) console.log(`Progress: sent ${sent}, failed ${failed} / ${batch.length}`);
    await sleep(150);
  }
  console.log(`DONE. Sent ${sent}, failed ${failed}, of ${batch.length}.`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('Fatal:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
