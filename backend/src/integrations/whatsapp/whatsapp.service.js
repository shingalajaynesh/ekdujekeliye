import crypto from 'crypto';
import { env, getMetaGraphApiUrl, normalizePhoneNumber, maskSecret } from '../../config/env.js';
import { TEMPLATE_REGISTRY, validateTemplateVariables, renderTemplatePreview } from './templateRegistry.js';
import { WhatsappMessage } from '../../models/WhatsappMessage.js';
import { WhatsappConversation } from '../../models/WhatsappConversation.js';
import { Registration } from '../../models/Registration.js';
import { whatsappTemplateService } from './whatsappTemplate.service.js';
import { invitationCardService } from '../../services/invitationCard.service.js';
import { formatToDDMMYYYY } from '../../utils/dateFormat.js';
import { resolveModelsForEvent, getOct25Database } from '../../db/megaEventDb.js';
import { qrPassService } from '../../modules/passes/qrPass.service.js';
import { R2StorageProvider } from '../r2/r2.provider.js';

const r2MediaProvider = new R2StorageProvider();
const MEDIA_CACHE_MAX_ENTRIES = 24;
const MEDIA_CACHE_MAX_BYTES = 12 * 1024 * 1024;
const mediaStreamCache = new Map();
let mediaStreamCacheBytes = 0;

function getCachedMediaStream(mediaId) {
  const cached = mediaStreamCache.get(mediaId);
  if (!cached) return null;
  if (Date.now() > cached.expiresAt) {
    mediaStreamCacheBytes = Math.max(0, mediaStreamCacheBytes - cached.buffer.length);
    mediaStreamCache.delete(mediaId);
    return null;
  }
  mediaStreamCache.delete(mediaId);
  mediaStreamCache.set(mediaId, cached);
  return cached;
}

function setCachedMediaStream(mediaId, buffer, mimeType) {
  if (!buffer || buffer.length === 0 || buffer.length > 4 * 1024 * 1024) return;
  const existing = mediaStreamCache.get(mediaId);
  if (existing) {
    mediaStreamCacheBytes = Math.max(0, mediaStreamCacheBytes - existing.buffer.length);
    mediaStreamCache.delete(mediaId);
  }
  while (
    mediaStreamCache.size >= MEDIA_CACHE_MAX_ENTRIES ||
    mediaStreamCacheBytes + buffer.length > MEDIA_CACHE_MAX_BYTES
  ) {
    const oldestKey = mediaStreamCache.keys().next().value;
    if (!oldestKey) break;
    const oldest = mediaStreamCache.get(oldestKey);
    mediaStreamCacheBytes = Math.max(0, mediaStreamCacheBytes - (oldest?.buffer?.length || 0));
    mediaStreamCache.delete(oldestKey);
  }
  mediaStreamCache.set(mediaId, {
    buffer,
    mimeType: mimeType || 'application/octet-stream',
    expiresAt: Date.now() + 30 * 60 * 1000
  });
  mediaStreamCacheBytes += buffer.length;
}

function persistWhatsappMediaToR2(mediaId, buffer, mimeType) {
  if (!r2MediaProvider.enabled || !mediaId || !buffer?.length) return;
  const cleanId = String(mediaId).trim();
  if (!/^[A-Za-z0-9_-]{4,128}$/.test(cleanId) || cleanId.startsWith('mock_media_')) return;
  r2MediaProvider
    .putObject({
      bucket: r2MediaProvider.privateBucket,
      key: `whatsapp-media/${cleanId}`,
      body: buffer,
      contentType: mimeType || 'application/octet-stream'
    })
    .catch(() => {});
}

// In-Memory cache of Meta template statuses (refreshed every 5 minutes)
let metaTemplateStatusCache = new Map();
let lastTemplateCacheFetch = 0;

/**
 * Refresh and retrieve cached template statuses from Meta WABA
 */
export async function getCachedMetaTemplateStatus(metaName, language = 'en_US') {
  const now = Date.now();
  if (now - lastTemplateCacheFetch > 5 * 60 * 1000 || metaTemplateStatusCache.size === 0) {
    try {
      const res = await whatsappTemplateService.fetchMetaTemplates();
      if (res.success && res.templates) {
        metaTemplateStatusCache.clear();
        res.templates.forEach(t => {
          metaTemplateStatusCache.set(`${t.name}_${t.language}`, t.status);
        });
        lastTemplateCacheFetch = now;
      }
    } catch (_) {}
  }

  return metaTemplateStatusCache.get(`${metaName}_${language}`) || null;
}

/**
 * Hash a phone number for privacy-compliant index lookups
 */
export function hashPhoneNumber(phone) {
  if (!phone) return '';
  return crypto.createHash('sha256').update(phone).digest('hex').substring(0, 16);
}

/**
 * Mask phone number for safe logging (e.g. 918320****29)
 */
export function maskPhoneNumber(phone) {
  if (!phone) return '';
  const str = String(phone);
  if (str.length <= 6) return '******';
  return str.substring(0, 6) + '****' + str.substring(str.length - 2);
}

/**
 * Format Meta WhatsApp Cloud API error codes into human-readable strings
 */
export function formatMetaErrorMessage(code, defaultMsg = '') {
  const c = String(code || '').trim();
  if (c === '131026') return 'Phone number not reachable on WhatsApp (not registered or offline)';
  if (c === '131047') return '24-hour customer service window is closed (awaiting customer reply)';
  if (c === '131049') return 'Meta ecosystem frequency limit reached for this user (wait 24-48h)';
  if (c === '131048') return 'Meta spam rate limit hit temporarily';
  if (c === '131050') return 'User blocked or opted out of business WhatsApp messages';
  if (c === '131051') return 'Unsupported message type or media format';
  if (c === '130429') return 'Meta rate limit reached. Throttled temporarily';
  if (c === '131005') return 'Access denied or invalid Meta WABA permission';
  if (c === '131000') return 'Meta service generic delivery failure';
  return defaultMsg || (c ? `Meta Error ${c}` : 'Delivery failed');
}

/**
 * Normalizes a recipient phone number (canonical export)
 */
export const normalizeWhatsAppRecipient = normalizePhoneNumber;
export { normalizePhoneNumber };

/**
 * Safely get WhatsApp configuration status without exposing raw secrets
 */
export function getWhatsAppConfigStatus() {
  return {
    wabaIdConfigured: Boolean(env.WHATSAPP_WABA_ID),
    phoneIdConfigured: Boolean(env.WHATSAPP_PHONE_NUMBER_ID),
    tokenConfigured: Boolean(env.WHATSAPP_ACCESS_TOKEN),
    webhookConfigured: Boolean(env.WHATSAPP_WEBHOOK_VERIFY_TOKEN),
    isReady: Boolean(env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID),
    sendEnabled: env.WHATSAPP_SEND_ENABLED,
    mode: env.WHATSAPP_MODE,
    apiVersion: env.META_GRAPH_API_VERSION
  };
}

/**
 * Master WhatsApp Message Dispatcher
 * Strictly validates all Master Send Guards
 */
export async function sendWhatsAppMessage(rawParams = {}) {
  const {
    recipientPhone,
    idempotencyKey,
    registrationId = null,
    paymentId = null,
    passId = null,
    eventId = null,
    inquiryId = null,
    customerId = null,
    trigger = 'manual',
    messageType = null,
    executionSource = 'NORMAL',
    providerMode = rawParams.providerMode || ((env.WHATSAPP_MODE === 'mock' || env.WHATSAPP_MODE === 'test') ? 'MOCK' : 'META')
  } = rawParams;

  let templateKey = rawParams.templateKey || rawParams.templateName;
  const languageCode = rawParams.languageCode || rawParams.templateLanguage || 'en_US';
  const variables = { ...(rawParams.templateParameters || {}), ...(rawParams.variables || {}) };
  const category = rawParams.category || rawParams.templateCategory || 'UTILITY';
  // 1. Send Enabled Guard
  if (!env.WHATSAPP_SEND_ENABLED) {
    return {
      success: false,
      status: 'BLOCKED_DISABLED',
      error: 'WHATSAPP_SEND_ENABLED is false in configuration.'
    };
  }

  // 2. Normalize Recipient Number
  const normalizedPhone = normalizePhoneNumber(recipientPhone);
  if (!normalizedPhone || normalizedPhone.length < 10) {
    return {
      success: false,
      status: 'INVALID_RECIPIENT',
      error: `Invalid phone number format: '${recipientPhone}'`
    };
  }

  const maskedPhone = maskPhoneNumber(normalizedPhone);
  const phoneHash = hashPhoneNumber(normalizedPhone);

  // 3. Test Mode Allowlist Guard (Blocks real Meta dispatch to non-allowlisted numbers in non-production)
  const isTestRunner = typeof process !== 'undefined' && Array.isArray(process.argv) && process.argv.some(arg => typeof arg === 'string' && (arg.includes('tests/') || arg.includes('tests\\')));
  const isBroadcast = trigger === 'marketing_broadcast' || trigger === 'gst_invoice_dispatch' || trigger === 'scheduled_48h_pass_reminder' || rawParams.isBroadcast === true || executionSource === 'BROADCAST';
  const isExplicitMeta = rawParams.providerMode === 'META';
  const isMetaAttempt = isExplicitMeta || (providerMode === 'META' && env.WHATSAPP_MODE === 'test');
  const isNonProd = env.APP_ENV !== 'production' || env.WHATSAPP_MODE !== 'production';

  if (isMetaAttempt && !isBroadcast && isNonProd) {
    const isAllowed = env.WHATSAPP_TEST_RECIPIENTS.includes(normalizedPhone);
    if (!isAllowed) {
      console.warn(`[WhatsApp Master Guard] Blocked test dispatch to non-allowlisted number: ${maskedPhone}`);
      try {
        await WhatsappMessage.findOneAndUpdate(
          { idempotencyKey: idempotencyKey || `BLOCKED:${Date.now()}:${phoneHash}` },
          {
            messageId: `WA-BLK-${crypto.randomBytes(8).toString('hex')}`,
            eventId,
            registrationId,
            paymentId,
            passId,
            inquiryId,
            customerId,
            recipientPhone: normalizedPhone,
            recipientMasked: maskedPhone,
            recipientHash: phoneHash,
            templateName: templateKey,
            templateLanguage: languageCode || 'en_US',
            templateCategory: category,
            trigger,
            executionSource: executionSource || 'NORMAL',
            providerMode: providerMode || 'META',
            status: 'BLOCKED_TEST_MODE',
            lastErrorCode: 'TEST_RECIPIENT_NOT_ALLOWED',
            lastErrorMessage: `Recipient '${maskedPhone}' is not in WHATSAPP_TEST_RECIPIENTS allowlist.`
          },
          { upsert: true }
        );
      } catch (_) {}

      return {
        success: false,
        status: 'BLOCKED_TEST_MODE',
        error: 'TEST_RECIPIENT_NOT_ALLOWED',
        message: `Recipient '${maskedPhone}' is not in WHATSAPP_TEST_RECIPIENTS allowlist.`
      };
    }
  }

  const isBookOrder =
    String(trigger || '').startsWith('book_order_') ||
    String(inquiryId || '').startsWith('EDK-BK-') ||
    String(templateKey || '').startsWith('edkl_book_');

  // 4. Opt-Out & Opt-In Verification from Database (Event Registrations only; Book Orders are standalone)
  if (!isBookOrder && (registrationId || inquiryId || normalizedPhone)) {
    try {
      let reg = await Registration.findOne({
        $or: [
          ...(registrationId ? [{ _id: registrationId }] : []),
          ...(inquiryId ? [{ inquiryId }] : []),
          { phoneNumber: normalizedPhone }
        ]
      }).lean();

      if (!reg && (eventId === 'prog-25oct-mega-seminar-2026' || (typeof inquiryId === 'string' && inquiryId.startsWith('EKDL-')))) {
        try {
          const oct25 = getOct25Database();
          reg = await oct25.Registration.findOne({
            $or: [
              ...(registrationId ? [{ _id: registrationId }] : []),
              ...(inquiryId ? [{ inquiryId }] : []),
              { phoneNumber: normalizedPhone }
            ]
          }).lean();
        } catch (_) {}
      }

      if (reg) {
        if (reg.whatsappOptOutAt) {
          console.warn(`[WhatsApp Master Guard] Blocked dispatch to opted-out recipient: ${maskedPhone}`);
          return {
            success: false,
            status: 'BLOCKED_OPT_OUT',
            error: 'RECIPIENT_OPTED_OUT',
            message: 'Recipient has explicitly opted out of WhatsApp messages.'
          };
        }

        if (category === 'MARKETING' && !reg.whatsappMarketingOptIn) {
          console.warn(`[WhatsApp Master Guard] Blocked marketing dispatch: No explicit marketing consent.`);
          return {
            success: false,
            status: 'BLOCKED_NO_CONSENT',
            error: 'NO_MARKETING_CONSENT',
            message: 'Recipient has not granted explicit marketing consent.'
          };
        }

        if (category === 'UTILITY' && reg.whatsappOptIn === false) {
          return {
            success: false,
            status: 'BLOCKED_NO_CONSENT',
            error: 'NO_UTILITY_CONSENT',
            message: 'Recipient opted out of WhatsApp service notifications.'
          };
        }
      }
    } catch (e) {
      console.warn('[WhatsApp Master Guard] Warning checking opt-in status:', e.message);
    }
  }

  // Bulletproof Guard: Guarantee that personalized invitation always uses the freshest rendered official invitation card
  if (templateKey === 'edkl_personal_invitation_24h_v2' || messageType === 'invitation') {
    try {
      const targetLookup = inquiryId || registrationId || variables.inquiryId || variables.registrationId;
      if (targetLookup) {
        const cardRes = await invitationCardService.ensureInvitationCardImage(targetLookup, eventId);
        if (cardRes && cardRes.cardUrl) {
          variables.headerImageUrl = cardRes.cardUrl;
          variables.imageUrl = cardRes.cardUrl;
          variables.invitationImageUrl = cardRes.cardUrl;
        }
      }
    } catch (cardErr) {
      console.warn('[WhatsApp Service] Dynamic invitation card rendering warning:', cardErr.message);
    }
  }

  // Handle alias redirects for legacy/uncreated keys
  if (templateKey === 'edkl_payment_confirmed_pass_v2') {
    templateKey = 'edkl_payment_confirmed_pass_v1';
  }
  if (templateKey === 'edkl_personal_invitation_48h_v1') {
    templateKey = 'edkl_personal_invitation_24h_v2';
  }
  if (templateKey === 'edkl_event_feedback_v1') {
    templateKey = 'edkl_post_event_memories_feedback_v1';
  }

  // 5. Template Registry Existence & Schema Check
  let templateDef = TEMPLATE_REGISTRY[templateKey];
  if (!templateDef) {
    return {
      success: false,
      status: 'INVALID_TEMPLATE',
      error: `Template '${templateKey}' is not registered in TEMPLATE_REGISTRY.`
    };
  }

  // Graceful fallback to approved version if v2 is pending or not created on Meta WABA
  if (templateDef.fallbackTemplateKey) {
    try {
      const metaStatus = await getCachedMetaTemplateStatus(templateDef.metaName, templateDef.language || 'en_US');
      if (!metaStatus || metaStatus !== 'APPROVED') {
        const fallbackDef = TEMPLATE_REGISTRY[templateDef.fallbackTemplateKey];
        if (fallbackDef) {
          console.log(`[WhatsAppService] Template '${templateDef.metaName}' status is ${metaStatus || 'NOT_FOUND'}. Using approved fallback '${fallbackDef.metaName}'.`);
          templateDef = fallbackDef;
        }
      }
    } catch (_) {}
  }

  const resolvedLang = templateDef.language || languageCode || 'en_US';

  // 6. Template Variable Validation
  const varValidation = validateTemplateVariables(templateDef.key, variables);
  if (!varValidation.valid) {
    return {
      success: false,
      status: 'INVALID_VARIABLES',
      error: varValidation.error
    };
  }

  // 7. Idempotency Check
  const finalIdempotencyKey = idempotencyKey || `${templateKey}:${inquiryId || normalizedPhone}:${Date.now()}`;
  let existingMsg = await WhatsappMessage.findOne({ idempotencyKey: finalIdempotencyKey });

  if (existingMsg && (existingMsg.status === 'SENT' || existingMsg.status === 'DELIVERED' || existingMsg.status === 'READ')) {
    return {
      success: true,
      status: 'ALREADY_SENT',
      providerMessageId: existingMsg.providerMessageId,
      messageRecord: existingMsg
    };
  }

  // 7.5. Render Human-Readable Template Body for Live Chat Thread Preview
  const renderedContent = renderTemplatePreview(templateDef.key, variables);

  // Match Customer to Registration (Prefer active/upcoming, then latest; skip for Book Orders)
  const clean10Phone = normalizedPhone.replace(/^91/, '');
  let targetRegistration = null;
  if (!isBookOrder) {
    try {
      const { Registration: TargetReg } = resolveModelsForEvent(eventId || inquiryId);
      const registrations = await TargetReg.find({
        $or: [
          ...(registrationId ? [{ _id: registrationId }] : []),
          ...(inquiryId ? [{ inquiryId }] : []),
          { phoneNumber: normalizedPhone },
          { phoneNumber: clean10Phone },
          { phoneNumber: `+91${clean10Phone}` },
          { phoneNumber: `+${normalizedPhone}` },
          { phoneNumber: { $regex: clean10Phone + '$' } }
        ],
        isDeleted: { $ne: true }
      }).sort({ createdAt: -1 });
      targetRegistration = registrations.find(r => r.status === 'approved' || r.status === 'pending') || registrations[0] || null;
    } catch (_) {}
  }

  const customerName = targetRegistration
    ? `${targetRegistration.husbandName || ''} & ${targetRegistration.wifeName || ''} ${targetRegistration.surname || ''}`.trim() || targetRegistration.coupleName || 'Respected Couple'
    : (variables.customerName || 'WhatsApp Guest');

  // Find or create Conversation to ensure two-way inbox linkage
  let conversation = null;
  try {
    conversation = await WhatsappConversation.findOne({
      $or: [
        { phone: normalizedPhone },
        { phone: clean10Phone },
        { phone: `+91${clean10Phone}` },
        ...(targetRegistration ? [{ registrationId: targetRegistration._id }] : []),
        ...(inquiryId ? [{ inquiryId }] : [])
      ]
    });

    if (!conversation) {
      // Only auto-create support conversations for registrations or direct 1-to-1 customer messages.
      // Mass marketing broadcasts are logged in whatsapp_messages ledger and only enter
      // the support inbox if the customer replies (handled by inbound webhook).
      if (trigger !== 'marketing_broadcast' || targetRegistration || inquiryId) {
        conversation = await WhatsappConversation.create({
          phone: normalizedPhone,
          phoneMasked: maskedPhone,
          phoneHash,
          registrationId: targetRegistration?._id || registrationId || null,
          inquiryId: targetRegistration?.inquiryId || inquiryId || null,
          eventId: targetRegistration?.programId || eventId || null,
          customerName,
          status: 'CLOSED', // Pure outbound notifications start CLOSED; reopened to OPEN when attendee replies
          unreadCount: 0,
          lastMessageAt: new Date(),
          lastMessagePreview: renderedContent || `[Template: ${templateDef.metaName}]`,
          lastMessageDirection: 'OUTBOUND',
          lastMessageStatus: 'SENDING',
          lastOutboundAt: new Date()
        });
      }
    } else {
      conversation.lastMessageAt = new Date();
      conversation.lastMessagePreview = renderedContent || `[Template: ${templateDef.metaName}]`;
      conversation.lastMessageDirection = 'OUTBOUND';
      conversation.lastMessageStatus = 'SENDING';
      conversation.lastOutboundAt = new Date();
      if (targetRegistration && !conversation.registrationId) {
        conversation.registrationId = targetRegistration._id;
        conversation.inquiryId = targetRegistration.inquiryId;
        conversation.eventId = targetRegistration.programId;
        conversation.customerName = customerName;
      }
      await conversation.save();
    }
  } catch (convErr) {
    console.warn('[WhatsApp Service] Warning ensuring conversation record:', convErr.message);
  }

  // Infer canonical messageType from templateKey, trigger, or explicit parameter
  let resolvedMessageType = messageType;
  if (!resolvedMessageType) {
    const tKey = String(templateKey || '').toLowerCase();
    const trig = String(trigger || '').toLowerCase();
    if (tKey.includes('registration_received') || trig.includes('registration_received')) {
      resolvedMessageType = 'registration_received';
    } else if (tKey.includes('payment_pending') || tKey.includes('polite_payment') || trig.includes('payment_pending') || trig === 'registration_created') {
      resolvedMessageType = 'payment_pending';
    } else if (tKey.includes('payment_confirmed') || tKey.includes('pass_ready') || trig.includes('payment_verified') || trig === 'manual_approval') {
      resolvedMessageType = 'payment_confirmation';
    } else if (tKey.includes('invitation') || tKey.includes('personal_invitation') || trig.includes('invitation')) {
      resolvedMessageType = 'invitation';
    } else if (tKey.includes('reminder') || trig.includes('reminder')) {
      resolvedMessageType = 'reminder';
    } else if (tKey.includes('feedback') || trig.includes('feedback')) {
      resolvedMessageType = 'feedback_request';
    } else if (tKey.includes('gallery') || trig.includes('gallery')) {
      resolvedMessageType = 'gallery_ready';
    } else {
      resolvedMessageType = 'custom';
    }
  }

  // 8. Create or Update Ledger Record
  const internalMessageId = existingMsg?.messageId || `WA-MSG-${crypto.randomBytes(8).toString('hex')}`;
  const messageRecord = await WhatsappMessage.findOneAndUpdate(
    { idempotencyKey: finalIdempotencyKey },
    {
      messageId: internalMessageId,
      conversationId: conversation?._id || null,
      direction: 'OUTBOUND',
      eventId: eventId || targetRegistration?.programId,
      registrationId: registrationId || targetRegistration?._id,
      paymentId,
      passId,
      inquiryId: inquiryId || targetRegistration?.inquiryId,
      customerId,
      recipientPhone: normalizedPhone,
      recipientMasked: maskedPhone,
      recipientHash: phoneHash,
      content: renderedContent,
      contentType: 'template',
      templateName: templateDef.metaName,
      messageType: resolvedMessageType,
      languageCode: resolvedLang,
      templateLanguage: resolvedLang,
      templateCategory: templateDef.category,
      trigger,
      executionSource: executionSource || 'NORMAL',
      providerMode: providerMode || 'META',
      idempotencyKey: finalIdempotencyKey,
      templateParameters: variables,
      status: 'SENDING',
      attemptCount: (existingMsg?.attemptCount || 0) + 1,
      lastAttemptAt: new Date()
    },
    { upsert: true, returnDocument: 'after' }
  );

  // 9. Check Credentials
  if (!env.WHATSAPP_PHONE_NUMBER_ID || !env.WHATSAPP_ACCESS_TOKEN) {
    const errorMsg = 'Meta WhatsApp Cloud API credentials missing.';
    messageRecord.status = 'FAILED';
    messageRecord.lastErrorMessage = errorMsg;
    messageRecord.failedAt = new Date();
    await messageRecord.save();
    if (conversation?._id) {
      await WhatsappConversation.updateOne(
        { _id: conversation._id },
        { $set: { lastMessageStatus: 'FAILED' } }
      ).catch(() => {});
    }
    return { success: false, status: 'FAILED', error: errorMsg };
  }

  // 10. Construct Meta Template Payload
  const bodyComponent = templateDef.components.find(c => c.type === 'BODY');
  const buttonComponent = templateDef.components.find(c => c.type === 'BUTTONS');

  const bodyParameters = [];
  const bodyVars = templateDef.bodyVariables || templateDef.requiredVariables || [];
  const DATE_PARAM_KEYS = new Set(['eventDate', 'programDate', 'updatedDate', 'date', 'scheduledDate']);
  if (bodyComponent && bodyVars.length > 0) {
    bodyVars.forEach(varKey => {
      let val = variables[varKey] !== undefined ? String(variables[varKey]) : '';
      if (DATE_PARAM_KEYS.has(varKey) && val) {
        val = formatToDDMMYYYY(val);
      }
      // Meta rejects template text params containing newlines, tabs, or >4 consecutive spaces
      val = val.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
      bodyParameters.push({
        type: 'text',
        text: val
      });
    });
  }

  const componentsPayload = [];

  const headerComponent = templateDef.components?.find(c => c.type === 'HEADER');
  if (headerComponent && headerComponent.format === 'IMAGE') {
    let mediaUrl = variables.headerImageUrl || variables.imageUrl || variables.invitationImageUrl || 'https://www.ekdujekeliye.in/sample_couple.png';

    // Safety Normalizer: rewrite any unresolvable media.ekdujekeliye.in domain to active Cloudflare R2 public URL
    if (mediaUrl && mediaUrl.includes('media.ekdujekeliye.in')) {
      mediaUrl = mediaUrl.replace('https://media.ekdujekeliye.in', 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev');
    }

    componentsPayload.push({
      type: 'header',
      parameters: [
        {
          type: 'image',
          image: {
            link: mediaUrl
          }
        }
      ]
    });
  } else if (headerComponent && headerComponent.format === 'DOCUMENT') {
    let docUrl = variables.headerDocumentUrl || variables.documentUrl || variables.invoiceUrl;
    let filename = variables.documentFilename || variables.invoiceFilename || 'EkDujeKeLiye_GST_Invoice.pdf';

    if (docUrl && docUrl.includes('media.ekdujekeliye.in')) {
      docUrl = docUrl.replace('https://media.ekdujekeliye.in', 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev');
    }

    if (docUrl) {
      componentsPayload.push({
        type: 'header',
        parameters: [
          {
            type: 'document',
            document: {
              link: docUrl,
              filename: filename
            }
          }
        ]
      });
    }
  }

  if (bodyParameters.length > 0) {
    componentsPayload.push({
      type: 'body',
      parameters: bodyParameters
    });
  }

  if (buttonComponent && Array.isArray(buttonComponent.buttons) && buttonComponent.buttons.length > 0) {
    buttonComponent.buttons.forEach((btn, btnIdx) => {
      if (btn.type === 'URL') {
        // Static URL buttons without dynamic variables do not accept parameters from Meta API
        if (!btn.url || !btn.url.includes('{{')) {
          return;
        }

        let btnVal = '';
        const buttonVarKey = Array.isArray(templateDef.buttonVariables)
          ? templateDef.buttonVariables[btnIdx]
          : undefined;
        if (buttonVarKey && variables[buttonVarKey] !== undefined && variables[buttonVarKey] !== null && String(variables[buttonVarKey]).trim() !== '') {
          btnVal = String(variables[buttonVarKey]).trim();
        } else if (btnIdx === 0) {
          btnVal = String(variables.galleryToken || variables.inquiryId || variables.registrationId || inquiryId || '').trim();
        } else if (btnIdx === 1) {
          btnVal = String(variables.feedbackToken || variables.inquiryId || variables.registrationId || '').trim();
        }

        // Security: If this button points to the digital pass (/pass/{{1}}), attach signed cryptographic token
        if (btn.url && btn.url.includes('/pass/')) {
          const targetInquiryId = String(variables.inquiryId || variables.registrationId || '').trim();
          if (targetInquiryId) {
            const token = qrPassService.generatePassAccessToken(targetInquiryId, normalizedPhone);
            btnVal = `${targetInquiryId}?token=${token}`;
          }
        }

        if (btnVal) {
          componentsPayload.push({
            type: 'button',
            sub_type: 'url',
            index: String(btnIdx),
            parameters: [
              {
                type: 'text',
                text: btnVal
              }
            ]
          });
        }
      }
    });
  } else if (buttonComponent && (variables.inquiryId || variables.registrationId)) {
    const targetInquiryId = String(variables.inquiryId || variables.registrationId || '').trim();
    const token = qrPassService.generatePassAccessToken(targetInquiryId, normalizedPhone);
    const buttonValue = `${targetInquiryId}?token=${token}`;
    componentsPayload.push({
      type: 'button',
      sub_type: 'url',
      index: '0',
      parameters: [
        {
          type: 'text',
          text: buttonValue
        }
      ]
    });
  }

  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: normalizedPhone,
    type: 'template',
    template: {
      name: templateDef.metaName,
      language: {
        code: resolvedLang
      },
      ...(componentsPayload.length > 0 ? { components: componentsPayload } : {})
    }
  };

  // 10.5. Mock Provider Interceptor for Automated Tests and Local Testing
  if (!isExplicitMeta && (providerMode === 'MOCK' || executionSource === 'AUTOMATED_TEST' || env.WHATSAPP_MODE === 'mock' || isTestRunner)) {
    const mockWamid = `wamid.MOCK_TEST_${Date.now()}`;
    messageRecord.status = 'SENT';
    messageRecord.providerMessageId = mockWamid;
    messageRecord.providerMode = 'MOCK';
    messageRecord.providerAcceptedAt = new Date();
    messageRecord.sentAt = new Date();
    messageRecord.rawProviderResponse = {
      messaging_product: 'whatsapp',
      contacts: [{ input: normalizedPhone, wa_id: normalizedPhone }],
      messages: [{ id: mockWamid, message_status: 'accepted' }]
    };
    await messageRecord.save();

    if (conversation?._id) {
      await WhatsappConversation.updateOne(
        { _id: conversation._id },
        { $set: { lastMessageStatus: 'SENT', lastOutboundAt: new Date() } }
      ).catch(() => {});
    }

    console.log(`[WhatsApp Mock Dispatch] Simulated message '${templateDef.metaName}' for ${maskedPhone} -> ${mockWamid}`);

    return {
      success: true,
      status: 'SENT',
      providerMessageId: mockWamid,
      messageRecord: messageRecord.toObject ? messageRecord.toObject() : messageRecord
    };
  }

  const metaUrl = getMetaGraphApiUrl(`${env.WHATSAPP_PHONE_NUMBER_ID}/messages`);

  // 11. Send HTTPS Request to Meta Graph API
  try {
    const response = await fetch(metaUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      const errCode = String(data.error?.code || response.status);
      const errTitle = data.error?.message || `HTTP ${response.status}`;
      const friendlyError = formatMetaErrorMessage(errCode, errTitle);

      console.warn(`[WhatsApp API Error] Meta dispatch rejected for ${templateDef.metaName}: Code ${errCode} - ${errTitle}`);

      messageRecord.lastErrorCode = errCode;
      messageRecord.lastErrorMessage = friendlyError;
      messageRecord.providerErrorCode = errCode;
      messageRecord.providerErrorMessage = errTitle;
      messageRecord.rawProviderResponse = data;

      if (
        executionSource === 'MANUAL_ADMIN' ||
        isBookOrder ||
        ['131008', '132000', '132001', '132012'].includes(errCode) ||
        messageRecord.attemptCount >= (messageRecord.maxAttempts || 3)
      ) {
        messageRecord.status = 'FAILED';
        messageRecord.failedAt = new Date();
      } else {
        messageRecord.status = 'QUEUED';
      }
      await messageRecord.save();

      if (conversation?._id) {
        await WhatsappConversation.updateOne(
          { _id: conversation._id },
          { $set: { lastMessageStatus: messageRecord.status } }
        ).catch(() => {});
      }

      return {
        success: false,
        status: messageRecord.status,
        error: friendlyError,
        code: errCode,
        messageRecord: messageRecord.toObject ? messageRecord.toObject() : messageRecord,
        data
      };
    }

    // 12. Success: Set Status to SENT (Accepted by Meta)
    const providerMessageId = data.messages?.[0]?.id || '';
    messageRecord.status = 'SENT';
    messageRecord.providerMessageId = providerMessageId;
    messageRecord.providerMode = (providerMessageId && providerMessageId.startsWith('wamid.MOCK_TEST_')) ? 'MOCK' : 'META';
    messageRecord.providerAcceptedAt = new Date();
    messageRecord.sentAt = new Date();
    messageRecord.rawProviderResponse = data;
    await messageRecord.save();

    if (conversation?._id) {
      await WhatsappConversation.updateOne(
        { _id: conversation._id },
        { $set: { lastMessageStatus: 'SENT', lastOutboundAt: new Date() } }
      ).catch(() => {});
    }

    console.log(`[WhatsApp Success] Meta accepted message '${templateDef.metaName}' for ${maskedPhone} -> ${providerMessageId}`);

    return {
      success: true,
      status: 'SENT',
      providerMessageId,
      messageRecord
    };
  } catch (netErr) {
    console.error(`[WhatsApp Network Error] Exception dispatching to ${maskedPhone}:`, netErr.message);
    messageRecord.lastErrorMessage = netErr.message;
    if (messageRecord.attemptCount >= (messageRecord.maxAttempts || 3)) {
      messageRecord.status = 'FAILED';
      messageRecord.failedAt = new Date();
    } else {
      messageRecord.status = 'QUEUED';
    }
    await messageRecord.save();

    if (conversation?._id) {
      await WhatsappConversation.updateOne(
        { _id: conversation._id },
        { $set: { lastMessageStatus: messageRecord.status } }
      ).catch(() => {});
    }

    return { success: false, status: messageRecord.status, error: netErr.message };
  }
}

/**
 * Send Transactional Utility Template
 */
export async function sendUtilityTemplate(params) {
  return sendWhatsAppMessage({ ...params, category: 'UTILITY' });
}

/**
 * Send Promotional Marketing Template
 */
export async function sendMarketingTemplate(params) {
  return sendWhatsAppMessage({ ...params, category: 'MARKETING' });
}

export const dispatchTemplateMessage = sendWhatsAppMessage;

/**
 * Helper to queue registration pass confirmation message
 */
export async function queuePassConfirmationMessage({ registration, pass, event }) {
  if (!registration || !registration.phoneNumber) return null;

  const inquiryId = registration.inquiryId;
  const idempotencyKey = `pass_ready:${inquiryId}:${pass?.version || 1}`;

  const eventName = event?.name || registration.programName || 'Ek Duje Ke Liye Seminar';
  const eventDate = event?.date || registration.programDate || '';
  const customerName = `${registration.husbandName || ''} & ${registration.wifeName || ''}`.trim() || 'Guest';

  return sendUtilityTemplate({
    recipientPhone: registration.phoneNumber,
    templateKey: 'edkl_payment_confirmed_pass_v1',
    languageCode: 'en_US',
    variables: {
      customerName,
      eventName,
      eventDate,
      eventTime: event?.time || '8:30 PM',
      venue: event?.venue || 'Sardar Smruti Bhavan, Surat',
      registrationId: inquiryId,
      inquiryId
    },
    idempotencyKey,
    registrationId: registration._id,
    eventId: registration.programId,
    inquiryId,
    trigger: 'payment_verified'
  });
}

/**
 * Dispatch free-text reply to an open 24-hour customer service window
 */
export async function sendFreeTextMessage({
  recipientPhone,
  text,
  conversationId,
  registrationId = null,
  eventId = null,
  inquiryId = null,
  adminId = null,
  adminName = 'Admin',
  replyToMessageId = null,
  executionSource = 'ADMIN_REPLY',
  providerMode = 'META'
}) {
  const normalizedPhone = normalizePhoneNumber(recipientPhone);
  if (!normalizedPhone || normalizedPhone.length < 10) {
    throw new Error(`Invalid recipient phone: ${recipientPhone}`);
  }

  const maskedPhone = maskPhoneNumber(normalizedPhone);
  const idempotencyKey = `REPLY:${conversationId || normalizedPhone}:${Date.now()}:${crypto.randomBytes(4).toString('hex')}`;

  const messageRecord = await WhatsappMessage.create({
    messageId: `WA-REP-${crypto.randomBytes(8).toString('hex')}`,
    conversationId,
    direction: 'OUTBOUND',
    eventId,
    registrationId,
    inquiryId,
    recipientPhone: normalizedPhone,
    recipientMasked: maskedPhone,
    recipientHash: hashPhoneNumber(normalizedPhone),
    content: text,
    contentType: 'text',
    replyToMessageId,
    sentByAdminId: adminId,
    sentByAdminName: adminName,
    messageType: 'admin_reply',
    trigger: 'support_reply',
    executionSource,
    providerMode: env.WHATSAPP_MODE === 'test' ? 'MOCK' : providerMode,
    idempotencyKey,
    status: 'SENDING',
    attemptCount: 1,
    lastAttemptAt: new Date()
  });

  // Mock Provider for automated tests / local test mode
  if (providerMode === 'MOCK' || executionSource === 'AUTOMATED_TEST' || env.WHATSAPP_MODE === 'mock' || env.WHATSAPP_MODE === 'test') {
    const mockWamid = `wamid.MOCK_TEST_${Date.now()}`;
    messageRecord.status = 'SENT';
    messageRecord.providerMessageId = mockWamid;
    messageRecord.providerMode = 'MOCK';
    messageRecord.providerAcceptedAt = new Date();
    messageRecord.sentAt = new Date();
    messageRecord.rawProviderResponse = {
      messaging_product: 'whatsapp',
      contacts: [{ input: normalizedPhone, wa_id: normalizedPhone }],
      messages: [{ id: mockWamid, message_status: 'accepted' }]
    };
    await messageRecord.save();

    if (conversationId) {
      await WhatsappConversation.updateOne(
        { _id: conversationId },
        {
          $set: {
            lastOutboundAt: new Date(),
            lastMessageAt: new Date(),
            lastMessagePreview: text,
            lastMessageDirection: 'OUTBOUND',
            lastMessageStatus: 'SENT'
          }
        }
      );
    }

    return {
      success: true,
      status: 'SENT',
      providerMessageId: mockWamid,
      messageRecord
    };
  }

  // Dispatch via Meta Graph API
  const metaUrl = getMetaGraphApiUrl(`${env.WHATSAPP_PHONE_NUMBER_ID}/messages`);
  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: normalizedPhone,
    type: 'text',
    text: {
      preview_url: false,
      body: text
    },
    ...(replyToMessageId ? { context: { message_id: replyToMessageId } } : {})
  };

  try {
    const response = await fetch(metaUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      const errCode = String(data.error?.code || response.status);
      const errTitle = data.error?.message || `HTTP ${response.status}`;
      const friendlyError = formatMetaErrorMessage(errCode, errTitle);
      messageRecord.status = 'FAILED';
      messageRecord.providerErrorCode = errCode;
      messageRecord.providerErrorMessage = errTitle;
      messageRecord.lastErrorCode = errCode;
      messageRecord.lastErrorMessage = friendlyError;
      messageRecord.failedAt = new Date();
      messageRecord.rawProviderResponse = data;
      await messageRecord.save();
      if (conversationId) {
        await WhatsappConversation.updateOne(
          { _id: conversationId },
          { $set: { lastMessageStatus: 'FAILED' } }
        ).catch(() => {});
      }
      return {
        success: false,
        status: 'FAILED',
        error: friendlyError,
        code: errCode,
        messageRecord: messageRecord.toObject ? messageRecord.toObject() : messageRecord
      };
    }

    const providerMessageId = data.messages?.[0]?.id || '';
    messageRecord.status = 'SENT';
    messageRecord.providerMessageId = providerMessageId;
    messageRecord.providerAcceptedAt = new Date();
    messageRecord.sentAt = new Date();
    messageRecord.rawProviderResponse = data;
    await messageRecord.save();

    if (conversationId) {
      await WhatsappConversation.updateOne(
        { _id: conversationId },
        {
          $set: {
            lastOutboundAt: new Date(),
            lastMessageAt: new Date(),
            lastMessagePreview: text,
            lastMessageDirection: 'OUTBOUND',
            lastMessageStatus: 'SENT'
          }
        }
      );
    }

    return {
      success: true,
      status: 'SENT',
      providerMessageId,
      messageRecord: messageRecord.toObject ? messageRecord.toObject() : messageRecord
    };
  } catch (netErr) {
    messageRecord.status = 'FAILED';
    messageRecord.lastErrorMessage = netErr.message;
    messageRecord.failedAt = new Date();
    await messageRecord.save();
    return {
      success: false,
      status: 'FAILED',
      error: netErr.message,
      messageRecord: messageRecord.toObject ? messageRecord.toObject() : messageRecord
    };
  }
}

/**
 * Send media reply (image, document, audio, video) within open 24-hour customer service window
 */
export async function sendMediaMessage({
  recipientPhone,
  mediaType = 'image',
  buffer,
  mimeType,
  filename = 'attachment',
  caption = '',
  conversationId = null,
  registrationId = null,
  eventId = null,
  inquiryId = null,
  adminId = null,
  adminName = 'Admin',
  replyToMessageId = null,
  executionSource = 'ADMIN_REPLY',
  providerMode = 'META'
}) {
  const normalizedPhone = normalizePhoneNumber(recipientPhone);
  if (!normalizedPhone || normalizedPhone.length < 10) {
    throw new Error(`Invalid recipient phone: ${recipientPhone}`);
  }
  const safeType = ['image', 'document', 'audio', 'video'].includes(mediaType) ? mediaType : 'document';
  const maskedPhone = maskPhoneNumber(normalizedPhone);
  const previewLabel = caption?.trim() || (safeType === 'document' && filename ? `[Document: ${filename}]` : `[${safeType.toUpperCase()}]`);
  const idempotencyKey = `MEDIA_REPLY:${conversationId || normalizedPhone}:${Date.now()}:${crypto.randomBytes(4).toString('hex')}`;

  const messageRecord = await WhatsappMessage.create({
    messageId: `WA-MED-${crypto.randomBytes(8).toString('hex')}`,
    conversationId,
    direction: 'OUTBOUND',
    eventId,
    registrationId,
    inquiryId,
    recipientPhone: normalizedPhone,
    recipientMasked: maskedPhone,
    recipientHash: hashPhoneNumber(normalizedPhone),
    content: previewLabel,
    contentType: safeType,
    mediaMimeType: mimeType || null,
    mediaCaption: caption?.trim() || null,
    mediaFilename: filename || null,
    mediaSize: buffer?.length || null,
    replyToMessageId,
    sentByAdminId: adminId,
    sentByAdminName: adminName,
    messageType: 'admin_reply',
    trigger: 'support_reply',
    executionSource,
    providerMode: (env.WHATSAPP_MODE === 'test' || env.WHATSAPP_MODE === 'mock') ? 'MOCK' : providerMode,
    idempotencyKey,
    status: 'SENDING',
    attemptCount: 1,
    lastAttemptAt: new Date()
  });

  if (providerMode === 'MOCK' || executionSource === 'AUTOMATED_TEST' || env.WHATSAPP_MODE === 'mock' || env.WHATSAPP_MODE === 'test') {
    const mockMediaId = `mock_media_${Date.now()}`;
    const mockWamid = `wamid.MOCK_MEDIA_${Date.now()}`;
    messageRecord.status = 'SENT';
    messageRecord.mediaId = mockMediaId;
    messageRecord.mediaUrl = `/api/whatsapp/media/${mockMediaId}`;
    messageRecord.providerMessageId = mockWamid;
    messageRecord.providerMode = 'MOCK';
    messageRecord.providerAcceptedAt = new Date();
    messageRecord.sentAt = new Date();
    await messageRecord.save();

    if (conversationId) {
      await WhatsappConversation.updateOne(
        { _id: conversationId },
        {
          $set: {
            lastOutboundAt: new Date(),
            lastMessageAt: new Date(),
            lastMessagePreview: previewLabel,
            lastMessageDirection: 'OUTBOUND',
            lastMessageStatus: 'SENT'
          }
        }
      ).catch(() => {});
    }

    return {
      success: true,
      status: 'SENT',
      providerMessageId: mockWamid,
      messageRecord: messageRecord.toObject ? messageRecord.toObject() : messageRecord
    };
  }

  try {
    // 1. Upload media to Meta Graph API (Meta expects clean base MIME without codec parameters)
    const uploadMime = (mimeType || 'application/octet-stream').split(';')[0].trim().toLowerCase();
    const uploadUrl = getMetaGraphApiUrl(`${env.WHATSAPP_PHONE_NUMBER_ID}/media`);
    const form = new FormData();
    form.append('messaging_product', 'whatsapp');
    form.append('type', uploadMime);
    form.append('file', new Blob([buffer], { type: uploadMime }), filename || 'attachment');

    const uploadRes = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`
      },
      body: form
    });
    const uploadData = await uploadRes.json();

    if (!uploadRes.ok || uploadData.error || !uploadData.id) {
      const errCode = String(uploadData.error?.code || uploadRes.status);
      const errTitle = uploadData.error?.message || `Media upload failed (HTTP ${uploadRes.status})`;
      const friendlyError = formatMetaErrorMessage(errCode, errTitle);
      messageRecord.status = 'FAILED';
      messageRecord.lastErrorCode = errCode;
      messageRecord.lastErrorMessage = friendlyError;
      messageRecord.failedAt = new Date();
      messageRecord.rawProviderResponse = uploadData;
      await messageRecord.save();
      if (conversationId) {
        await WhatsappConversation.updateOne(
          { _id: conversationId },
          { $set: { lastMessageStatus: 'FAILED' } }
        ).catch(() => {});
      }
      return {
        success: false,
        status: 'FAILED',
        error: friendlyError,
        code: errCode,
        messageRecord: messageRecord.toObject ? messageRecord.toObject() : messageRecord
      };
    }

    const uploadedMediaId = String(uploadData.id);
    const mediaPayload = { id: uploadedMediaId };
    if (caption?.trim() && ['image', 'video', 'document'].includes(safeType)) {
      mediaPayload.caption = caption.trim();
    }
    if (safeType === 'document' && filename) {
      mediaPayload.filename = filename;
    }

    const msgUrl = getMetaGraphApiUrl(`${env.WHATSAPP_PHONE_NUMBER_ID}/messages`);
    const sendRes = await fetch(msgUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: normalizedPhone,
        type: safeType,
        [safeType]: mediaPayload,
        ...(replyToMessageId ? { context: { message_id: replyToMessageId } } : {})
      })
    });
    const sendData = await sendRes.json();

    if (!sendRes.ok || sendData.error) {
      const errCode = String(sendData.error?.code || sendRes.status);
      const errTitle = sendData.error?.message || `HTTP ${sendRes.status}`;
      const friendlyError = formatMetaErrorMessage(errCode, errTitle);
      messageRecord.status = 'FAILED';
      messageRecord.mediaId = uploadedMediaId;
      messageRecord.lastErrorCode = errCode;
      messageRecord.lastErrorMessage = friendlyError;
      messageRecord.failedAt = new Date();
      messageRecord.rawProviderResponse = sendData;
      await messageRecord.save();
      if (conversationId) {
        await WhatsappConversation.updateOne(
          { _id: conversationId },
          { $set: { lastMessageStatus: 'FAILED' } }
        ).catch(() => {});
      }
      return {
        success: false,
        status: 'FAILED',
        error: friendlyError,
        code: errCode,
        messageRecord: messageRecord.toObject ? messageRecord.toObject() : messageRecord
      };
    }

    const providerMessageId = sendData.messages?.[0]?.id || '';
    messageRecord.status = 'SENT';
    messageRecord.mediaId = uploadedMediaId;
    messageRecord.mediaUrl = `/api/whatsapp/media/${uploadedMediaId}`;
    messageRecord.providerMessageId = providerMessageId;
    messageRecord.providerAcceptedAt = new Date();
    messageRecord.sentAt = new Date();
    messageRecord.rawProviderResponse = sendData;
    await messageRecord.save();

    setCachedMediaStream(uploadedMediaId, buffer, mimeType);
    persistWhatsappMediaToR2(uploadedMediaId, buffer, mimeType);

    if (conversationId) {
      await WhatsappConversation.updateOne(
        { _id: conversationId },
        {
          $set: {
            lastOutboundAt: new Date(),
            lastMessageAt: new Date(),
            lastMessagePreview: previewLabel,
            lastMessageDirection: 'OUTBOUND',
            lastMessageStatus: 'SENT'
          }
        }
      ).catch(() => {});
    }

    return {
      success: true,
      status: 'SENT',
      providerMessageId,
      messageRecord: messageRecord.toObject ? messageRecord.toObject() : messageRecord
    };
  } catch (netErr) {
    messageRecord.status = 'FAILED';
    messageRecord.lastErrorMessage = netErr.message;
    messageRecord.failedAt = new Date();
    await messageRecord.save();
    if (conversationId) {
      await WhatsappConversation.updateOne(
        { _id: conversationId },
        { $set: { lastMessageStatus: 'FAILED' } }
      ).catch(() => {});
    }
    return {
      success: false,
      status: 'FAILED',
      error: netErr.message,
      messageRecord: messageRecord.toObject ? messageRecord.toObject() : messageRecord
    };
  }
}

/**
 * Send structured Location pin within open 24-hour customer service window
 */
export async function sendLocationMessage({
  recipientPhone,
  latitude,
  longitude,
  name = '',
  address = '',
  conversationId = null,
  registrationId = null,
  eventId = null,
  inquiryId = null,
  adminId = null,
  adminName = 'Admin',
  replyToMessageId = null,
  executionSource = 'ADMIN_REPLY',
  providerMode = 'META'
}) {
  const normalizedPhone = normalizePhoneNumber(recipientPhone);
  if (!normalizedPhone || normalizedPhone.length < 10) {
    throw new Error(`Invalid recipient phone: ${recipientPhone}`);
  }
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new Error('Valid latitude and longitude coordinates are required.');
  }

  const maskedPhone = maskPhoneNumber(normalizedPhone);
  const cleanName = String(name || '').trim();
  const cleanAddress = String(address || '').trim();
  const mapsUrl = `https://maps.google.com/?q=${lat},${lng}`;
  const previewLabel = cleanName || cleanAddress
    ? `📍 ${[cleanName, cleanAddress].filter(Boolean).join(', ')}`
    : `📍 Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
  const idempotencyKey = `LOC_REPLY:${conversationId || normalizedPhone}:${Date.now()}:${crypto.randomBytes(4).toString('hex')}`;

  const messageRecord = await WhatsappMessage.create({
    messageId: `WA-LOC-${crypto.randomBytes(8).toString('hex')}`,
    conversationId,
    direction: 'OUTBOUND',
    eventId,
    registrationId,
    inquiryId,
    recipientPhone: normalizedPhone,
    recipientMasked: maskedPhone,
    recipientHash: hashPhoneNumber(normalizedPhone),
    content: previewLabel,
    contentType: 'location',
    mediaUrl: mapsUrl,
    locationData: {
      latitude: lat,
      longitude: lng,
      name: cleanName,
      address: cleanAddress
    },
    replyToMessageId,
    sentByAdminId: adminId,
    sentByAdminName: adminName,
    messageType: 'admin_reply',
    trigger: 'support_reply',
    executionSource,
    providerMode: (env.WHATSAPP_MODE === 'test' || env.WHATSAPP_MODE === 'mock') ? 'MOCK' : providerMode,
    idempotencyKey,
    status: 'SENDING',
    attemptCount: 1,
    lastAttemptAt: new Date()
  });

  if (providerMode === 'MOCK' || executionSource === 'AUTOMATED_TEST' || env.WHATSAPP_MODE === 'mock' || env.WHATSAPP_MODE === 'test') {
    const mockWamid = `wamid.MOCK_LOC_${Date.now()}`;
    messageRecord.status = 'SENT';
    messageRecord.providerMessageId = mockWamid;
    messageRecord.providerMode = 'MOCK';
    messageRecord.providerAcceptedAt = new Date();
    messageRecord.sentAt = new Date();
    await messageRecord.save();
    if (conversationId) {
      await WhatsappConversation.updateOne(
        { _id: conversationId },
        {
          $set: {
            lastOutboundAt: new Date(),
            lastMessageAt: new Date(),
            lastMessagePreview: previewLabel,
            lastMessageDirection: 'OUTBOUND',
            lastMessageStatus: 'SENT'
          }
        }
      ).catch(() => {});
    }
    return {
      success: true,
      status: 'SENT',
      providerMessageId: mockWamid,
      messageRecord: messageRecord.toObject ? messageRecord.toObject() : messageRecord
    };
  }

  try {
    const metaUrl = getMetaGraphApiUrl(`${env.WHATSAPP_PHONE_NUMBER_ID}/messages`);
    const payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: normalizedPhone,
      type: 'location',
      location: {
        latitude: lat,
        longitude: lng,
        ...(cleanName ? { name: cleanName } : {}),
        ...(cleanAddress ? { address: cleanAddress } : {})
      },
      ...(replyToMessageId ? { context: { message_id: replyToMessageId } } : {})
    };

    const response = await fetch(metaUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json();

    if (!response.ok || data.error) {
      const errCode = String(data.error?.code || response.status);
      const errTitle = data.error?.message || `HTTP ${response.status}`;
      const friendlyError = formatMetaErrorMessage(errCode, errTitle);
      messageRecord.status = 'FAILED';
      messageRecord.providerErrorCode = errCode;
      messageRecord.providerErrorMessage = errTitle;
      messageRecord.lastErrorCode = errCode;
      messageRecord.lastErrorMessage = friendlyError;
      messageRecord.failedAt = new Date();
      messageRecord.rawProviderResponse = data;
      await messageRecord.save();
      if (conversationId) {
        await WhatsappConversation.updateOne({ _id: conversationId }, { $set: { lastMessageStatus: 'FAILED' } }).catch(() => {});
      }
      return {
        success: false,
        status: 'FAILED',
        error: friendlyError,
        code: errCode,
        messageRecord: messageRecord.toObject ? messageRecord.toObject() : messageRecord
      };
    }

    const providerMessageId = data.messages?.[0]?.id || '';
    messageRecord.status = 'SENT';
    messageRecord.providerMessageId = providerMessageId;
    messageRecord.providerAcceptedAt = new Date();
    messageRecord.sentAt = new Date();
    messageRecord.rawProviderResponse = data;
    await messageRecord.save();
    if (conversationId) {
      await WhatsappConversation.updateOne(
        { _id: conversationId },
        {
          $set: {
            lastOutboundAt: new Date(),
            lastMessageAt: new Date(),
            lastMessagePreview: previewLabel,
            lastMessageDirection: 'OUTBOUND',
            lastMessageStatus: 'SENT'
          }
        }
      ).catch(() => {});
    }

    return {
      success: true,
      status: 'SENT',
      providerMessageId,
      messageRecord: messageRecord.toObject ? messageRecord.toObject() : messageRecord
    };
  } catch (netErr) {
    messageRecord.status = 'FAILED';
    messageRecord.lastErrorMessage = netErr.message;
    messageRecord.failedAt = new Date();
    await messageRecord.save();
    return {
      success: false,
      status: 'FAILED',
      error: netErr.message,
      messageRecord: messageRecord.toObject ? messageRecord.toObject() : messageRecord
    };
  }
}

/**
 * Send Emoji Reaction to an existing message inside 24-hour customer service window
 */
export async function sendReactionMessage({
  recipientPhone,
  targetMessageId,
  targetProviderMessageId,
  emoji = '',
  conversationId = null,
  adminName = 'Staff',
  providerMode = 'META'
}) {
  const normalizedPhone = normalizePhoneNumber(recipientPhone);
  if (!normalizedPhone || !targetProviderMessageId) {
    throw new Error('Recipient phone and providerMessageId are required for WhatsApp reactions.');
  }

  const cleanEmoji = String(emoji || '').trim();
  const isMock = providerMode === 'MOCK' || env.WHATSAPP_MODE === 'mock' || env.WHATSAPP_MODE === 'test';

  if (!isMock) {
    const metaUrl = getMetaGraphApiUrl(`${env.WHATSAPP_PHONE_NUMBER_ID}/messages`);
    const response = await fetch(metaUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: normalizedPhone,
        type: 'reaction',
        reaction: {
          message_id: targetProviderMessageId,
          emoji: cleanEmoji
        }
      })
    });
    const data = await response.json();
    if (!response.ok || data.error) {
      const errCode = String(data.error?.code || response.status);
      const errTitle = data.error?.message || `HTTP ${response.status}`;
      return {
        success: false,
        code: errCode,
        error: formatMetaErrorMessage(errCode, errTitle)
      };
    }
  }

  const filter = targetMessageId ? { _id: targetMessageId } : { providerMessageId: targetProviderMessageId };
  await WhatsappMessage.updateOne(filter, { $pull: { reactions: { fromPhone: 'business' } } });
  let updated = null;
  if (cleanEmoji) {
    updated = await WhatsappMessage.findOneAndUpdate(
      filter,
      {
        $push: {
          reactions: {
            emoji: cleanEmoji,
            fromPhone: 'business',
            adminName,
            reactedAt: new Date()
          }
        }
      },
      { returnDocument: 'after' }
    ).lean();
  } else {
    updated = await WhatsappMessage.findOne(filter).lean();
  }

  return {
    success: true,
    reactions: updated?.reactions || [],
    conversationId
  };
}

/**
 * Fetch and stream WhatsApp Cloud API media bytes securely using server credentials,
 * with bounded LRU memory cache and Cloudflare R2 private-bucket durable fallback.
 */
export async function fetchWhatsAppMediaStream(mediaId) {
  const cleanId = String(mediaId || '').trim();
  if (!/^[A-Za-z0-9_-]{4,128}$/.test(cleanId)) {
    return { success: false, status: 400, error: 'Invalid media ID format.' };
  }

  if (cleanId.startsWith('mock_media_')) {
    return { success: false, status: 404, error: 'Media preview not available in mock mode.' };
  }

  const cached = getCachedMediaStream(cleanId);
  if (cached) {
    return { success: true, buffer: cached.buffer, mimeType: cached.mimeType };
  }

  // Try Private R2 durable copy first (eliminates Meta latency & survives Meta 30-day expiry)
  if (r2MediaProvider.enabled) {
    try {
      const r2Key = `whatsapp-media/${cleanId}`;
      const head = await r2MediaProvider.headObject({ bucket: r2MediaProvider.privateBucket, key: r2Key });
      if (head?.exists) {
        const buffer = await r2MediaProvider.getObjectBuffer({ bucket: r2MediaProvider.privateBucket, key: r2Key });
        const mimeType = head.contentType || 'application/octet-stream';
        setCachedMediaStream(cleanId, buffer, mimeType);
        return { success: true, buffer, mimeType };
      }
    } catch (_) {}
  }

  if (!env.WHATSAPP_ACCESS_TOKEN) {
    return { success: false, status: 503, error: 'WhatsApp credentials are not configured.' };
  }

  try {
    const metaInfoRes = await fetch(getMetaGraphApiUrl(cleanId), {
      headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
    });
    const metaInfo = await metaInfoRes.json();

    if (!metaInfoRes.ok || !metaInfo?.url) {
      const isExpiredOnMeta = metaInfo?.error?.code === 100 || metaInfoRes.status === 404;
      return {
        success: false,
        status: isExpiredOnMeta ? 410 : (metaInfoRes.status || 404),
        error: isExpiredOnMeta
          ? 'Media expired on Meta (older than 30 days).'
          : (metaInfo?.error?.message || 'Media URL not returned by Meta.')
      };
    }

    const mediaUrl = String(metaInfo.url);
    if (!mediaUrl.startsWith('https://')) {
      return { success: false, status: 400, error: 'Blocked non-HTTPS media origin.' };
    }

    const binaryRes = await fetch(mediaUrl, {
      headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
    });

    if (!binaryRes.ok) {
      return { success: false, status: binaryRes.status, error: 'Failed to download media payload.' };
    }

    const arrayBuffer = await binaryRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const mimeType = metaInfo.mime_type || binaryRes.headers.get('content-type') || 'application/octet-stream';
    setCachedMediaStream(cleanId, buffer, mimeType);
    persistWhatsappMediaToR2(cleanId, buffer, mimeType);
    return {
      success: true,
      buffer,
      mimeType
    };
  } catch (err) {
    return { success: false, status: 502, error: err.message || 'Meta media proxy failed.' };
  }
}

/**
 * Webhook Inbound Event Handler with Status Updates, STOP / Opt-Out, and Two-Way Inbox Inbound Messages
 */
export const verifyWebhook = (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const verifyToken = env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;

  if (mode === 'subscribe' && token === verifyToken) {
    console.log('[WhatsApp Webhook] Meta subscription verified successfully.');
    return res.status(200).send(challenge);
  }

  console.warn('[WhatsApp Webhook] Verification challenge rejected.');
  return res.status(403).send('Forbidden');
};

const WEBHOOK_STATUS_RANK = {
  QUEUED: 1,
  SENDING: 2,
  SENT: 3,
  DELIVERED: 4,
  READ: 5,
  FAILED: 2
};

const VALID_CONTENT_TYPES = new Set([
  'text',
  'image',
  'document',
  'audio',
  'video',
  'location',
  'interactive',
  'template',
  'button',
  'note',
  'contacts'
]);

async function findRegistrationByPhoneAcrossDbs(senderPhone) {
  const clean10Phone = senderPhone.replace(/^91/, '');
  const phoneFilter = {
    $or: [
      { phoneNumber: senderPhone },
      { phoneNumber: clean10Phone },
      { phoneNumber: `+91${clean10Phone}` },
      { phoneNumber: `+${senderPhone}` },
      { phoneNumber: { $regex: `${clean10Phone}$` } }
    ],
    isDeleted: { $ne: true }
  };

  let registrations = await Registration.find(phoneFilter).sort({ createdAt: -1 }).lean();
  if (!registrations.length) {
    try {
      const oct25 = getOct25Database();
      registrations = await oct25.Registration.find(phoneFilter).sort({ createdAt: -1 }).lean();
    } catch (_) {}
  }

  return registrations.find((r) => r.status === 'approved' || r.status === 'pending') || registrations[0] || null;
}

export const handleWebhookEvent = async (req, res) => {
  try {
    const body = req.body;
    if (!body || body.object !== 'whatsapp_business_account') {
      return res.status(200).json({ status: 'ignored' });
    }

    res.status(200).json({ status: 'received' });

    if (Array.isArray(body.entry)) {
      for (const entry of body.entry) {
        if (!Array.isArray(entry.changes)) continue;

        for (const change of entry.changes) {
          const value = change.value;
          if (!value) continue;

          // 1. Process Status Updates (sent, delivered, read, failed) with strict monotonic ordering
          if (Array.isArray(value.statuses)) {
            for (const statusObj of value.statuses) {
              const providerMessageId = statusObj.id;
              if (!providerMessageId) continue;

              const statusName = (statusObj.status || '').toLowerCase();
              const timestamp = statusObj.timestamp ? new Date(Number(statusObj.timestamp) * 1000) : new Date();

              const existingMsg = await WhatsappMessage.findOne({ providerMessageId })
                .select('_id status conversationId eventId')
                .lean();

              const currentRank = WEBHOOK_STATUS_RANK[existingMsg?.status] || 0;
              const updateFields = {};
              let targetStatus = null;

              if (statusName === 'sent') {
                updateFields.sentAt = timestamp;
                targetStatus = 'SENT';
              } else if (statusName === 'delivered') {
                updateFields.deliveredAt = timestamp;
                targetStatus = 'DELIVERED';
              } else if (statusName === 'read') {
                updateFields.readAt = timestamp;
                targetStatus = 'READ';
              } else if (statusName === 'failed') {
                targetStatus = 'FAILED';
              }

              const targetRank = targetStatus ? (WEBHOOK_STATUS_RANK[targetStatus] || 0) : 0;
              const canAdvanceStatus = Boolean(
                targetStatus && (
                  targetStatus === 'FAILED'
                    ? !['DELIVERED', 'READ'].includes(existingMsg?.status)
                    : targetRank > currentRank
                )
              );

              if (canAdvanceStatus) {
                updateFields.status = targetStatus;
                if (targetStatus === 'FAILED') {
                  updateFields.failedAt = timestamp;
                  if (statusObj.errors && statusObj.errors.length > 0) {
                    const errCode = statusObj.errors[0].code;
                    const errTitle = statusObj.errors[0].title || statusObj.errors[0].message || '';
                    const humanError = formatMetaErrorMessage(errCode, errTitle);
                    updateFields.providerErrorCode = String(errCode || '');
                    updateFields.providerErrorMessage = errTitle;
                    updateFields.lastErrorCode = String(errCode || '');
                    updateFields.lastErrorMessage = humanError;
                  } else {
                    updateFields.lastErrorMessage = 'Delivery failed by Meta WhatsApp.';
                  }
                }
              }

              if (Object.keys(updateFields).length > 0) {
                await WhatsappMessage.updateOne({ providerMessageId }, { $set: updateFields });

                if (canAdvanceStatus && existingMsg?.conversationId) {
                  await WhatsappConversation.updateOne(
                    {
                      _id: existingMsg.conversationId,
                      lastMessageDirection: 'OUTBOUND'
                    },
                    { $set: { lastMessageStatus: targetStatus } }
                  ).catch(() => {});
                }

                import('../../modules/whatsapp/whatsapp.controller.js')
                  .then((m) => {
                    m.invalidateConversationStatsCache?.();
                    if (existingMsg?.eventId) {
                      m.invalidateEventRegsCommCache?.(existingMsg.eventId);
                    }
                  })
                  .catch(() => {});
              }
            }
          }

          // 2. Process Inbound Messages (Two-Way Support Chat + Opt-Out)
          if (Array.isArray(value.messages)) {
            for (const msg of value.messages) {
              const providerMessageId = msg.id;
              const senderPhone = normalizePhoneNumber(msg.from);
              if (!senderPhone || senderPhone.length < 10) continue;

              const timestamp = msg.timestamp ? new Date(Number(msg.timestamp) * 1000) : new Date();

              // Idempotency: Ignore duplicate webhook delivery from Meta
              if (providerMessageId) {
                const existing = await WhatsappMessage.findOne({ providerMessageId });
                if (existing) continue;
              }

              const rawMsgType = msg.type || 'text';
              let contentType = rawMsgType === 'sticker' ? 'image' : (VALID_CONTENT_TYPES.has(rawMsgType) ? rawMsgType : 'text');
              let textBody = '';
              let mediaId = null;
              let mediaUrl = null;
              let mediaMimeType = null;
              let mediaCaption = null;
              let mediaFilename = null;
              let locationData = null;
              let contactsData = undefined;

              if (rawMsgType === 'text') {
                textBody = (msg.text?.body || '').trim();
              } else if (rawMsgType === 'button') {
                textBody = msg.button?.text || '';
              } else if (rawMsgType === 'interactive') {
                textBody = msg.interactive?.button_reply?.title || msg.interactive?.list_reply?.title || '';
              } else if (rawMsgType === 'location' && msg.location) {
                const { latitude, longitude, name, address } = msg.location;
                const latNum = Number(latitude);
                const lngNum = Number(longitude);
                locationData = {
                  latitude: Number.isFinite(latNum) ? latNum : undefined,
                  longitude: Number.isFinite(lngNum) ? lngNum : undefined,
                  name: name || '',
                  address: address || ''
                };
                textBody = name || address
                  ? `📍 Location: ${[name, address].filter(Boolean).join(', ')} (${latitude}, ${longitude})`
                  : `📍 Location: ${latitude}, ${longitude}`;
                if (latitude !== undefined && longitude !== undefined) {
                  mediaUrl = `https://maps.google.com/?q=${latitude},${longitude}`;
                }
              } else if (rawMsgType === 'contacts' && Array.isArray(msg.contacts)) {
                contentType = 'contacts';
                contactsData = msg.contacts.map((c) => ({
                  name: c.name?.formatted_name || [c.name?.first_name, c.name?.last_name].filter(Boolean).join(' ') || 'Contact',
                  org: c.org?.company || '',
                  phones: Array.isArray(c.phones)
                    ? c.phones.map((p) => ({
                        phone: p.phone || p.wa_id || '',
                        waId: p.wa_id || normalizePhoneNumber(p.phone || '') || '',
                        type: p.type || 'CELL'
                      }))
                    : [],
                  emails: Array.isArray(c.emails) ? c.emails.map((e) => e.email).filter(Boolean) : []
                }));
                textBody = `👤 Contact: ${contactsData.map((c) => c.name).filter(Boolean).join(', ') || 'Shared Contact'}`;
              } else if (rawMsgType === 'reaction') {
                contentType = 'text';
                textBody = msg.reaction?.emoji ? `Reacted ${msg.reaction.emoji}` : '';
              } else if (msg[rawMsgType]) {
                mediaId = msg[rawMsgType]?.id || null;
                mediaUrl = mediaId ? `/api/whatsapp/media/${mediaId}` : null;
                mediaMimeType = msg[rawMsgType]?.mime_type || null;
                mediaFilename = msg[rawMsgType]?.filename || null;
                mediaCaption = msg[rawMsgType]?.caption || '';
                textBody = mediaCaption || (mediaFilename ? `[${rawMsgType.toUpperCase()}: ${mediaFilename}]` : `[${rawMsgType.toUpperCase()}]`);
              }

              // Check Opt-Out Keywords
              const optOutKeywords = ['STOP', 'UNSUBSCRIBE', 'CANCEL', 'OPT OUT', 'OPTOUT', 'બંધ કરો', 'રોકો'];
              if (optOutKeywords.includes(textBody.toUpperCase())) {
                console.log(`[WhatsApp Opt-Out] User '${maskPhoneNumber(senderPhone)}' requested opt-out with keyword: "${textBody}"`);
                const optOutUpdate = {
                  $set: {
                    whatsappOptOutAt: new Date(),
                    whatsappOptOutReason: `Inbound keyword: ${textBody}`
                  }
                };
                await Registration.updateMany({ phoneNumber: senderPhone }, optOutUpdate);
                try {
                  await getOct25Database().Registration.updateMany({ phoneNumber: senderPhone }, optOutUpdate);
                } catch (_) {}
              }

              // Match Customer to Registration across primary + Mega Event DB
              const activeReg = await findRegistrationByPhoneAcrossDbs(senderPhone);

              const customerName = activeReg
                ? `${activeReg.husbandName || ''} & ${activeReg.wifeName || ''} ${activeReg.surname || ''}`.trim() || activeReg.coupleName || 'Respected Couple'
                : (value.contacts?.[0]?.profile?.name || maskPhoneNumber(senderPhone));

              // Find or create Conversation and set 24h Customer Service Window
              const clean10Phone = senderPhone.replace(/^91/, '');
              const windowExpiry = new Date(timestamp.getTime() + 24 * 60 * 60 * 1000);
              let conversation = await WhatsappConversation.findOne({
                $or: [
                  { phone: senderPhone },
                  { phone: clean10Phone },
                  { phone: `+91${clean10Phone}` }
                ]
              });

              // Fold inbound Meta reactions directly onto the target WhatsappMessage when present
              if (rawMsgType === 'reaction' && msg.reaction?.message_id) {
                const targetWamid = msg.reaction.message_id;
                const cleanEmoji = String(msg.reaction.emoji || '').trim();
                await WhatsappMessage.updateOne(
                  { providerMessageId: targetWamid },
                  { $pull: { reactions: { fromPhone: senderPhone } } }
                );
                let targetUpdated = null;
                if (cleanEmoji) {
                  targetUpdated = await WhatsappMessage.findOneAndUpdate(
                    { providerMessageId: targetWamid },
                    {
                      $push: {
                        reactions: {
                          emoji: cleanEmoji,
                          fromPhone: senderPhone,
                          adminName: customerName,
                          reactedAt: timestamp
                        }
                      }
                    },
                    { returnDocument: 'after' }
                  ).select('_id eventId').lean();
                } else {
                  targetUpdated = await WhatsappMessage.findOne({ providerMessageId: targetWamid }).select('_id eventId').lean();
                }

                if (targetUpdated || !cleanEmoji) {
                  if (conversation) {
                    conversation.status = 'OPEN';
                    const existingInboundMs = conversation.lastInboundAt ? new Date(conversation.lastInboundAt).getTime() : 0;
                    if (timestamp.getTime() >= existingInboundMs) {
                      conversation.lastInboundAt = timestamp;
                      conversation.customerServiceWindowExpiresAt = windowExpiry;
                    }
                    if (cleanEmoji) {
                      const existingLastMsgMs = conversation.lastMessageAt ? new Date(conversation.lastMessageAt).getTime() : 0;
                      if (timestamp.getTime() >= existingLastMsgMs) {
                        conversation.lastMessagePreview = `Reacted ${cleanEmoji}`;
                      }
                    }
                    await conversation.save();
                    import('../../modules/whatsapp/whatsapp.controller.js')
                      .then((m) => {
                        m.invalidateConversationStatsCache?.();
                        if (conversation.eventId) {
                          m.invalidateEventRegsCommCache?.(conversation.eventId);
                        }
                      })
                      .catch(() => {});
                  }
                  continue;
                }
              }

              if (!conversation) {
                conversation = await WhatsappConversation.create({
                  phone: senderPhone,
                  phoneMasked: maskPhoneNumber(senderPhone),
                  phoneHash: hashPhoneNumber(senderPhone),
                  registrationId: activeReg?._id || null,
                  inquiryId: activeReg?.inquiryId || null,
                  eventId: activeReg?.programId || null,
                  customerName,
                  status: 'OPEN',
                  unreadCount: 1,
                  lastMessageAt: timestamp,
                  lastMessagePreview: textBody || `[${rawMsgType.toUpperCase()}]`,
                  lastMessageDirection: 'INBOUND',
                  lastMessageStatus: 'RECEIVED',
                  lastInboundAt: timestamp,
                  customerServiceWindowExpiresAt: windowExpiry
                });
              } else {
                conversation.status = 'OPEN'; // Reopen conversation on new inbound message
                conversation.unreadCount = (conversation.unreadCount || 0) + 1;
                const existingLastMsgMs = conversation.lastMessageAt ? new Date(conversation.lastMessageAt).getTime() : 0;
                if (timestamp.getTime() >= existingLastMsgMs) {
                  conversation.lastMessageAt = timestamp;
                  conversation.lastMessagePreview = textBody || `[${rawMsgType.toUpperCase()}]`;
                  conversation.lastMessageDirection = 'INBOUND';
                  conversation.lastMessageStatus = 'RECEIVED';
                }
                const existingInboundMs = conversation.lastInboundAt ? new Date(conversation.lastInboundAt).getTime() : 0;
                if (timestamp.getTime() >= existingInboundMs) {
                  conversation.lastInboundAt = timestamp;
                  conversation.customerServiceWindowExpiresAt = windowExpiry;
                }
                if (activeReg) {
                  conversation.registrationId = activeReg._id;
                  conversation.inquiryId = activeReg.inquiryId;
                  conversation.eventId = activeReg.programId;
                  conversation.customerName = customerName;
                } else if (!conversation.customerName || conversation.customerName === 'WhatsApp Guest') {
                  conversation.customerName = customerName;
                }
                await conversation.save();
              }

              // Store Inbound Message Record
              const displayBusinessNumber = value.metadata?.display_phone_number || env.WHATSAPP_PHONE_NUMBER_ID || 'business';
              await WhatsappMessage.create({
                messageId: `WA-IN-${providerMessageId || crypto.randomBytes(8).toString('hex')}`,
                conversationId: conversation._id,
                direction: 'INBOUND',
                eventId: conversation.eventId,
                registrationId: conversation.registrationId,
                inquiryId: conversation.inquiryId,
                recipientPhone: normalizePhoneNumber(displayBusinessNumber),
                recipientMasked: maskPhoneNumber(displayBusinessNumber),
                recipientHash: hashPhoneNumber(displayBusinessNumber),
                senderPhone,
                senderMasked: maskPhoneNumber(senderPhone),
                content: textBody,
                contentType,
                mediaId,
                mediaUrl,
                mediaMimeType,
                mediaCaption,
                mediaFilename,
                ...(locationData ? { locationData } : {}),
                ...(contactsData ? { contactsData } : {}),
                replyToMessageId: msg.context?.id || null,
                messageType: 'chat_message',
                executionSource: 'INBOUND_WEBHOOK',
                providerMode: (providerMessageId && providerMessageId.startsWith('wamid.MOCK_TEST_')) ? 'MOCK' : 'META',
                idempotencyKey: `INBOUND:${providerMessageId || crypto.randomBytes(8).toString('hex')}`,
                status: 'RECEIVED',
                providerMessageId,
                receivedAt: timestamp,
                rawProviderResponse: msg
              });

              // Fire-and-forget R2 durable mirror for inbound client media so it never expires after Meta's 30-day window
              if (mediaId && r2MediaProvider.enabled && process.env.NODE_ENV !== 'test' && env.WHATSAPP_MODE !== 'mock') {
                fetchWhatsAppMediaStream(mediaId).catch(() => {});
              }

              import('../../modules/whatsapp/whatsapp.controller.js')
                .then((m) => {
                  m.invalidateConversationStatsCache?.();
                  if (conversation.eventId) {
                    m.invalidateEventRegsCommCache?.(conversation.eventId);
                  }
                })
                .catch(() => {});
            }
          }
        }
      }
    }
  } catch (err) {
    console.error('[WhatsApp Webhook Error]:', err.message);
  }
};
