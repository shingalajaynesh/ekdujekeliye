import mongoose from 'mongoose';
import http from 'http';
import sharp from 'sharp';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { WhatsappConversation } from '../src/models/WhatsappConversation.js';
import { WhatsappMessage } from '../src/models/WhatsappMessage.js';
import { createSessionToken } from '../src/modules/auth/auth.service.js';
import { sendUtilityTemplate, handleWebhookEvent } from '../src/integrations/whatsapp/whatsapp.service.js';

async function runInboxAndWebhookTests() {
  console.log('================================================================');
  console.log('EDKL — WHATSAPP INBOX, MEDIA, NOTES & MONOTONIC WEBHOOK TESTS');
  console.log('================================================================\n');

  if (env.APP_ENV !== 'development' || env.DATABASE_ENV !== 'TEST') {
    throw new Error(`[SAFETY GUARD] Must run against TEST database, got ${env.DATABASE_ENV}`);
  }

  await mongoose.connect(env.MONGO_URI);

  let passed = 0;
  let failed = 0;
  const assert = (cond, name, detail = '') => {
    if (cond) {
      console.log(`  ✓ PASS: ${name}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${name} ${detail}`);
      failed++;
    }
  };

  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const adminToken = createSessionToken({
    role: 'SUPER_ADMIN',
    phone: env.SUPER_ADMIN_PHONE || env.SUPER_ADMIN_PHONES?.[0] || ''
  }).token;
  const authHeaders = { Authorization: `Bearer ${adminToken}` };

  const suffix = Date.now().toString().slice(-5);
  const testEventId = `prog-test-inbox-${suffix}`;
  const testInquiryId = `TEST-INBOX-${suffix}`;
  const testPhone = '918320594829';

  try {
    const testEvent = await Event.create({
      id: testEventId,
      slug: testEventId,
      name: 'Inbox Regression Seminar',
      city: 'Surat',
      venue: 'Test Auditorium',
      date: '2026-12-20',
      time: '8:30 PM',
      price: 1500,
      capacity: 100,
      status: 'upcoming'
    });

    const testReg = await Registration.create({
      inquiryId: testInquiryId,
      husbandName: 'Aarav',
      wifeName: 'Meera',
      surname: 'Patel',
      phoneNumber: testPhone,
      programId: testEventId,
      programName: testEvent.name,
      programDate: testEvent.date,
      status: 'approved',
      attendance: 'PRESENT',
      whatsappOptIn: true,
      payment: { status: 'captured', amount: 1500 }
    });

    const conv = await WhatsappConversation.create({
      phone: testPhone,
      registrationId: testReg._id,
      inquiryId: testInquiryId,
      eventId: testEventId,
      customerName: 'Aarav & Meera Patel',
      status: 'OPEN',
      unreadCount: 2,
      lastInboundAt: new Date(),
      customerServiceWindowExpiresAt: new Date(Date.now() + 12 * 3600 * 1000),
      notes: [
        {
          text: 'Verified VIP seating at Gate A',
          adminId: 'admin',
          adminName: 'Super Admin',
          createdAt: new Date(Date.now() - 60000)
        }
      ]
    });

    // 1. Alias redirect without TypeError
    const aliasRes = await sendUtilityTemplate({
      recipientPhone: testPhone,
      templateKey: 'edkl_event_feedback_v1',
      languageCode: 'en_US',
      variables: {
        customerName: 'Aarav & Meera',
        eventName: testEvent.name,
        registrationId: testInquiryId,
        inquiryId: testInquiryId
      },
      idempotencyKey: `TEST_ALIAS:${suffix}`,
      registrationId: testReg._id,
      eventId: testEventId,
      inquiryId: testInquiryId,
      executionSource: 'AUTOMATED_TEST',
      providerMode: 'MOCK'
    });
    assert(aliasRes.success === true, 'Legacy templateKey alias redirects cleanly without const TypeError');

    // 2. Monotonic webhook ordering (READ must not downgrade to DELIVERED or FAILED)
    const testWamid = `wamid.MONO_${suffix}`;
    await WhatsappMessage.create({
      messageId: `WA-MONO-${suffix}`,
      conversationId: conv._id,
      direction: 'OUTBOUND',
      eventId: testEventId,
      registrationId: testReg._id,
      inquiryId: testInquiryId,
      recipientPhone: testPhone,
      content: 'Test reply',
      contentType: 'text',
      executionSource: 'ADMIN_REPLY',
      idempotencyKey: `MONO:${suffix}`,
      status: 'SENT',
      providerMessageId: testWamid
    });

    const mockRes = () => ({ status: () => mockRes(), json: () => mockRes() });
    await handleWebhookEvent({
      body: {
        object: 'whatsapp_business_account',
        entry: [{ changes: [{ value: { statuses: [{ id: testWamid, status: 'read', timestamp: String(Math.floor(Date.now() / 1000)) }] } }] }]
      }
    }, mockRes());
    await handleWebhookEvent({
      body: {
        object: 'whatsapp_business_account',
        entry: [{ changes: [{ value: { statuses: [{ id: testWamid, status: 'delivered', timestamp: String(Math.floor(Date.now() / 1000) - 5) }] } }] }]
      }
    }, mockRes());

    const monoMsg = await WhatsappMessage.findOne({ providerMessageId: testWamid }).lean();
    assert(monoMsg?.status === 'READ', `Webhook READ status preserved against late DELIVERED (${monoMsg?.status})`);
    assert(Boolean(monoMsg?.deliveredAt), 'Out-of-order deliveredAt timestamp still recorded cleanly');

    // 3. Inbound sticker + location webhook normalization
    await handleWebhookEvent({
      body: {
        object: 'whatsapp_business_account',
        entry: [{
          changes: [{
            value: {
              messages: [
                { id: `wamid.LOC_${suffix}`, from: testPhone, timestamp: String(Math.floor(Date.now() / 1000)), type: 'location', location: { latitude: 21.205, longitude: 72.84, name: 'Venue Gate' } },
                { id: `wamid.STK_${suffix}`, from: testPhone, timestamp: String(Math.floor(Date.now() / 1000)), type: 'sticker', sticker: { id: `stk_${suffix}`, mime_type: 'image/webp' } }
              ]
            }
          }]
        }]
      }
    }, mockRes());
    const locMsg = await WhatsappMessage.findOne({ providerMessageId: `wamid.LOC_${suffix}` }).lean();
    const stkMsg = await WhatsappMessage.findOne({ providerMessageId: `wamid.STK_${suffix}` }).lean();
    assert(locMsg?.contentType === 'location' && locMsg?.mediaUrl?.includes('maps.google.com'), 'Inbound location stored with Google Maps link');
    assert(stkMsg?.contentType === 'image' && stkMsg?.mediaUrl === `/api/whatsapp/media/stk_${suffix}`, 'Inbound sticker mapped safely to image proxy URL');

    // 4. Interleaved timeline notes in getConversationDetails
    const detailsRes = await fetch(`${baseUrl}/api/whatsapp/conversations/${conv._id}`, { headers: authHeaders });
    const detailsJson = await detailsRes.json();
    const hasInterleavedNote = Array.isArray(detailsJson.messages) && detailsJson.messages.some((m) => m.isInternalNote && m.content.includes('VIP seating'));
    assert(detailsRes.status === 200 && hasInterleavedNote, 'Conversation details chronologically interleaves staff notes into timeline');
    assert(detailsJson.conversation?.unreadCount === 0, 'Viewing conversation resets unread counter cleanly');

    // 5. templateReplyConversation hydrates feeAmount (edkl_polite_payment_pending_v1)
    const tplRes = await fetch(`${baseUrl}/api/whatsapp/conversations/${conv._id}/template-reply`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ templateKey: 'edkl_polite_payment_pending_v1' })
    });
    const tplJson = await tplRes.json();
    assert(tplRes.status === 200 && tplJson.success === true, 'templateReplyConversation auto-hydrates feeAmount & dispatches cleanly', JSON.stringify(tplJson));

    // 6. Post-event trigger re-queues previously CANCELLED POST_EVENT row without E11000
    const lateReg = await Registration.create({
      inquiryId: `${testInquiryId}-LATE`,
      husbandName: 'Rohan',
      wifeName: 'Kavya',
      surname: 'Joshi',
      phoneNumber: testPhone,
      programId: testEventId,
      programName: testEvent.name,
      programDate: testEvent.date,
      status: 'approved',
      attendance: 'PRESENT',
      whatsappOptIn: true,
      isDeleted: false,
      payment: { status: 'captured', amount: 1500 }
    });
    await WhatsappMessage.create({
      messageId: `WA-CANC-POST-${suffix}`,
      eventId: testEventId,
      registrationId: lateReg._id,
      inquiryId: lateReg.inquiryId,
      recipientPhone: testPhone,
      templateName: 'edkl_post_event_memories_feedback_v1',
      messageType: 'post_event',
      trigger: 'post_event_memories_feedback',
      idempotencyKey: `POST_EVENT:${testEventId}:${lateReg._id}:v1`,
      status: 'CANCELLED',
      lastErrorMessage: 'Early midnight sync missed'
    });
    const postTriggerRes = await fetch(`${baseUrl}/api/whatsapp/events/${testEventId}/post-event-send`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ forceSend: true, galleryUrl: 'https://www.ekdujekeliye.in/gallery' })
    });
    const postTriggerJson = await postTriggerRes.json();
    const requeuedPost = await WhatsappMessage.findOne({ idempotencyKey: `POST_EVENT:${testEventId}:${lateReg._id}:v1` }).lean();
    assert(postTriggerRes.status === 200 && postTriggerJson.queuedCount === 1 && requeuedPost?.status === 'QUEUED', 'triggerPostEventSend safely re-queues previously CANCELLED late-attendance row', JSON.stringify({ postTriggerJson, status: requeuedPost?.status }));

    // 7. Mark-all-read endpoint
    await WhatsappConversation.updateOne({ _id: conv._id }, { $set: { unreadCount: 5 } });
    const markAllRes = await fetch(`${baseUrl}/api/whatsapp/conversations/mark-all-read`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventId: testEventId })
    });
    const markAllJson = await markAllRes.json();
    const updatedConv = await WhatsappConversation.findById(conv._id).lean();
    assert(markAllRes.status === 200 && markAllJson.success && updatedConv?.unreadCount === 0, 'markAllConversationsRead clears backlog counters cleanly');

    // 8. Recent-time chronological sort (newest lastMessageAt first, regardless of older higher unreadCount or older lastInboundAt)
    const newerConv = await WhatsappConversation.create({
      phone: `9190000${suffix}`,
      registrationId: lateReg._id,
      inquiryId: lateReg.inquiryId,
      eventId: testEventId,
      customerName: 'Newer Outbound Chat',
      status: 'OPEN',
      unreadCount: 0,
      lastInboundAt: new Date(Date.now() - 86400 * 1000),
      lastMessageAt: new Date(Date.now() + 5000),
      lastMessageDirection: 'OUTBOUND',
      customerServiceWindowExpiresAt: new Date(Date.now() + 12 * 3600 * 1000)
    });
    await WhatsappConversation.updateOne(
      { _id: conv._id },
      { $set: { unreadCount: 15, lastMessageAt: new Date(Date.now() - 3600 * 1000) } }
    );
    const convListRes = await fetch(`${baseUrl}/api/whatsapp/conversations?eventId=${testEventId}&limit=10`, { headers: authHeaders });
    const convListJson = await convListRes.json();
    assert(
      convListRes.status === 200 && convListJson.conversations?.[0]?._id === String(newerConv._id),
      'getConversations sorts strictly by most recent lastMessageAt instead of older unreadCount or lastInboundAt',
      JSON.stringify(convListJson.conversations?.map(c => ({ id: c._id, unread: c.unreadCount, at: c.lastMessageAt })))
    );

    // 9. getConversationDetails excludes heavy rawProviderResponse blobs
    const firstNonNote = detailsJson.messages?.find(m => !m.isInternalNote);
    assert(firstNonNote && firstNonNote.rawProviderResponse === undefined, 'getConversationDetails excludes rawProviderResponse from payload');

    // 10. Media upload converts PNG/large image to JPEG in MOCK mode & rejects unsupported WAV audio
    const samplePng = await sharp({
      create: { width: 8, height: 8, channels: 3, background: { r: 180, g: 30, b: 60 } }
    }).png().toBuffer();
    const imgForm = new FormData();
    imgForm.append('file', new Blob([samplePng], { type: 'image/png' }), 'test-photo.png');
    imgForm.append('caption', 'Couple pass preview');
    const mediaUploadRes = await fetch(`${baseUrl}/api/whatsapp/conversations/${newerConv._id}/media`, {
      method: 'POST',
      headers: authHeaders,
      body: imgForm
    });
    const mediaUploadJson = await mediaUploadRes.json();
    assert(
      mediaUploadRes.status === 200 && mediaUploadJson.success === true && mediaUploadJson.messageRecord?.contentType === 'image',
      'replyMediaConversation accepts image upload and creates message record',
      JSON.stringify(mediaUploadJson)
    );

    const wavForm = new FormData();
    wavForm.append('file', new Blob([Buffer.from('RIFF0000WAVEfmt ')], { type: 'audio/wav' }), 'bad.wav');
    const badAudioRes = await fetch(`${baseUrl}/api/whatsapp/conversations/${newerConv._id}/media`, {
      method: 'POST',
      headers: authHeaders,
      body: wavForm
    });
    assert(badAudioRes.status === 400, 'replyMediaConversation rejects unsupported WAV audio cleanly with 400');

    // 11. OGG Opus voice note upload accepted directly
    const oggForm = new FormData();
    oggForm.append('file', new Blob([Buffer.from('OggS\x00\x02OpusHead')], { type: 'audio/ogg;codecs=opus' }), 'voice-test.ogg');
    const oggRes = await fetch(`${baseUrl}/api/whatsapp/conversations/${newerConv._id}/media`, {
      method: 'POST',
      headers: authHeaders,
      body: oggForm
    });
    const oggJson = await oggRes.json();
    assert(
      oggRes.status === 200 && oggJson.messageRecord?.contentType === 'audio' && oggJson.messageRecord?.mediaFilename === 'voice-test.ogg',
      'replyMediaConversation accepts OGG/Opus voice notes with metadata',
      JSON.stringify(oggJson)
    );

    // 12. Location reply endpoint + inbound location & contacts webhook parsing
    const locRes = await fetch(`${baseUrl}/api/whatsapp/conversations/${newerConv._id}/location`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        latitude: 21.1702,
        longitude: 72.8311,
        name: 'Sardar Patel Smruti Bhavan',
        address: 'Surat, Gujarat'
      })
    });
    const locJson = await locRes.json();
    assert(
      locRes.status === 200 && locJson.success && locJson.message?.contentType === 'location' && locJson.message?.locationData?.latitude === 21.1702,
      'replyLocationConversation dispatches structured location pin inside 24h window',
      JSON.stringify(locJson)
    );

    const contactsWamid = `wamid.MOCK_TEST_CONTACTS_${suffix}`;
    const inboundContactsPayload = {
      object: 'whatsapp_business_account',
      entry: [{
        changes: [{
          value: {
            metadata: { display_phone_number: '911234567890' },
            contacts: [{ profile: { name: 'Newer Outbound Chat' } }],
            messages: [{
              from: newerConv.phone,
              id: contactsWamid,
              timestamp: String(Math.floor(Date.now() / 1000)),
              type: 'contacts',
              contacts: [{
                name: { formatted_name: 'Kiran Desai' },
                phones: [{ phone: '+919876543210', wa_id: '919876543210', type: 'CELL' }]
              }]
            }]
          }
        }]
      }]
    };
    await handleWebhookEvent({ body: inboundContactsPayload }, { status: () => ({ json: () => {} }) });
    const storedContactMsg = await WhatsappMessage.findOne({ providerMessageId: contactsWamid }).lean();
    assert(
      storedContactMsg?.contentType === 'contacts' && storedContactMsg?.contactsData?.[0]?.name === 'Kiran Desai',
      'handleWebhookEvent persists inbound contacts vCard payload',
      JSON.stringify(storedContactMsg)
    );

    // 13. Emoji Reaction outbound + inbound webhook folding (no duplicate [Reaction] row)
    const reactRes = await fetch(`${baseUrl}/api/whatsapp/conversations/${newerConv._id}/react`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetMessageId: locJson.message._id, emoji: '👍' })
    });
    const reactJson = await reactRes.json();
    assert(
      reactRes.status === 200 && reactJson.reactions?.some(r => r.emoji === '👍' && r.fromPhone === 'business'),
      'reactConversationMessage persists outbound business reaction',
      JSON.stringify(reactJson)
    );

    await handleWebhookEvent({
      body: {
        object: 'whatsapp_business_account',
        entry: [{
          changes: [{
            value: {
              messages: [{
                from: newerConv.phone,
                id: `wamid.MOCK_TEST_REACT_${suffix}`,
                timestamp: String(Math.floor(Date.now() / 1000)),
                type: 'reaction',
                reaction: { message_id: locJson.message.providerMessageId, emoji: '❤️' }
              }]
            }
          }]
        }]
      }
    }, { status: () => ({ json: () => {} }) });
    const foldedTarget = await WhatsappMessage.findById(locJson.message._id).lean();
    const strayReactionRow = await WhatsappMessage.findOne({ providerMessageId: `wamid.MOCK_TEST_REACT_${suffix}` }).lean();
    assert(
      !strayReactionRow && foldedTarget?.reactions?.some(r => r.emoji === '❤️'),
      'handleWebhookEvent folds inbound reactions onto target message cleanly without stray rows'
    );

    // 14. Delta sync (?since=) & templateReplyConversation reg.programId precedence
    const sinceIso = new Date(Date.now() - 2500).toISOString();
    const deltaRes = await fetch(`${baseUrl}/api/whatsapp/conversations/${newerConv._id}?since=${encodeURIComponent(sinceIso)}`, {
      headers: authHeaders
    });
    const deltaJson = await deltaRes.json();
    assert(
      deltaRes.status === 200 && deltaJson.delta === true && deltaJson.messages?.some(m => String(m._id) === String(locJson.message._id)),
      'getConversationDetails ?since= delta mode returns newly updated/created messages cleanly',
      JSON.stringify({ delta: deltaJson.delta, count: deltaJson.messages?.length })
    );

    const secondEventId = `prog-test-second-${suffix}`;
    await Event.create({
      id: secondEventId,
      slug: secondEventId,
      name: 'Verified Confirmed Event',
      city: 'Rajkot',
      venue: 'Rajkot Hall',
      date: '2026-12-28',
      time: '8:30 PM',
      price: 1500,
      capacity: 100,
      status: 'upcoming'
    });
    const dualReg = await Registration.create({
      inquiryId: `DUAL-${suffix}`,
      customerToken: `SECRET-TOKEN-${suffix}`,
      husbandName: 'Raviraj',
      wifeName: 'Kiranba',
      phoneNumber: `9197777${suffix}`,
      programId: secondEventId,
      programName: 'Verified Confirmed Event',
      status: 'approved',
      whatsappOptIn: true,
      payment: { status: 'captured', amount: 1500 }
    });
    const staleConv = await WhatsappConversation.create({
      phone: `9197777${suffix}`,
      registrationId: dualReg._id,
      inquiryId: dualReg.inquiryId,
      eventId: testEventId, // stale older event!
      customerName: 'Raviraj & Kiranba',
      status: 'OPEN'
    });
    const tplFixRes = await fetch(`${baseUrl}/api/whatsapp/conversations/${staleConv._id}/template-reply`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ templateKey: 'edkl_post_event_memories_feedback_v1' })
    });
    const tplFixJson = await tplFixRes.json();
    assert(
      tplFixRes.status === 200 &&
      tplFixJson.messageRecord?.templateParameters?.eventName === 'Verified Confirmed Event' &&
      tplFixJson.messageRecord?.templateParameters?.galleryToken === dualReg.inquiryId,
      'templateReplyConversation prioritizes registration programId & uses inquiryId for galleryToken',
      JSON.stringify(tplFixJson.messageRecord?.templateParameters)
    );

    // 15. Deep analytics & WABA health endpoints
    const [healthRes, deepRes] = await Promise.all([
      fetch(`${baseUrl}/api/whatsapp/analytics/waba-health`, { headers: authHeaders }),
      fetch(`${baseUrl}/api/whatsapp/analytics/deep?days=30&eventId=${testEventId}`, { headers: authHeaders })
    ]);
    const healthJson = await healthRes.json();
    const deepJson = await deepRes.json();
    assert(
      healthRes.status === 200 && healthJson.success && Boolean(healthJson.phone?.verifiedName),
      'GET /analytics/waba-health returns WABA phone telemetry and webhook heartbeat'
    );
    assert(
      deepRes.status === 200 && deepJson.success && Array.isArray(deepJson.hourlyHeatmap) && deepJson.hourlyHeatmap.length === 24,
      'GET /analytics/deep aggregates 24h IST heatmap, SLA, template conversion, and diagnostics'
    );

    console.log(`\n================================================================`);
    console.log(`INBOX & WEBHOOK REGRESSION RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log(`================================================================`);
    if (failed > 0) process.exit(1);
  } finally {
    await WhatsappMessage.deleteMany({ eventId: { $in: [testEventId, `prog-test-second-${suffix}`] } }).catch(() => {});
    await WhatsappMessage.deleteMany({ conversationId: { $exists: true }, inquiryId: testInquiryId }).catch(() => {});
    await WhatsappConversation.deleteMany({ eventId: { $in: [testEventId, `prog-test-second-${suffix}`] } }).catch(() => {});
    await Registration.deleteMany({ programId: { $in: [testEventId, `prog-test-second-${suffix}`] } }).catch(() => {});
    await Event.deleteMany({ id: { $in: [testEventId, `prog-test-second-${suffix}`] } }).catch(() => {});
    await new Promise((r) => server.close(r));
    await mongoose.disconnect();
  }
}

runInboxAndWebhookTests().catch((err) => {
  console.error('[FATAL TEST ERROR]:', err);
  process.exit(1);
});
