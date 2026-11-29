import mongoose from 'mongoose';
import { CORE_TEMPLATES } from '../../../integrations/whatsapp/templateRegistry.js';
import { sendUtilityTemplate } from '../../../integrations/whatsapp/whatsapp.service.js';
import { WhatsappTemplate } from '../../../models/WhatsappTemplate.js';
import { Registration } from '../../../models/Registration.js';
import { Event } from '../../../models/Event.js';
import { invitationCardService } from '../../../services/invitationCard.service.js';
import { recordAuditLog } from '../../../services/auditLog.service.js';

/**
 * Get all official Meta approved WhatsApp templates configured in system (filtering out deprecated and fallback-only)
 */
export const getMetaTemplates = async (req, res) => {
  try {
    const includeAll = req.query.includeAll === 'true';
    const list = Object.values(CORE_TEMPLATES)
      .filter((tpl) => includeAll || (!tpl.isDeprecated && !tpl.isFallbackOnly && tpl.section !== 'DEPRECATED' && tpl.section !== 'FALLBACK'))
      .map((tpl) => {
        const bodyComp = tpl.components?.find((c) => c.type === 'BODY');
        const buttonComp = tpl.components?.find((c) => c.type === 'BUTTONS');
        const buttons = buttonComp?.buttons || [];

        return {
          key: tpl.key,
          metaName: tpl.metaName,
          category: tpl.category || 'UTILITY',
          section: tpl.section || 'CORE',
          language: tpl.language || 'en_US',
          purpose: tpl.purpose || '',
          trigger: tpl.trigger || '',
          bodyText: bodyComp?.text || '',
          buttons: buttons.map((b) => ({
            type: b.type,
            text: b.text,
            url: b.url
          })),
          requiredVariables: tpl.requiredVariables || [],
          status: 'APPROVED',
          channel: 'Meta WhatsApp Cloud API'
        };
      });

    res.json({ success: true, metaTemplates: list, total: list.length });
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching Meta templates.' });
  }
};

/**
 * Send a test or real Meta WhatsApp template message
 */
export const sendTestMessage = async (req, res) => {
  const { recipientPhone, templateKey, submissionId, customVariables } = req.body;

  const tplKey = templateKey || 'edkl_payment_confirmed_pass_v1';
  let cleanPhone = recipientPhone ? recipientPhone.replace(/\D/g, '') : '';

  try {
    let targetRegistration = null;
    if (submissionId) {
      targetRegistration = await Registration.findOne({
        $or: [
          ...(mongoose.isValidObjectId(submissionId) ? [{ _id: submissionId }] : []),
          { inquiryId: submissionId }
        ]
      });
    }

    if (!cleanPhone && targetRegistration?.phoneNumber) {
      cleanPhone = targetRegistration.phoneNumber.replace(/\D/g, '');
    }

    if (!cleanPhone) {
      return res.status(400).json({ error: 'Recipient phone number or registered couple is required.' });
    }

    const customerName = targetRegistration
      ? `${targetRegistration.husbandName} & ${targetRegistration.wifeName} ${targetRegistration.surname || ''}`.trim()
      : customVariables?.customerName || 'Jaynesh & Partner';

    const eventName = targetRegistration?.programName || customVariables?.eventName || 'Ek Duje Ke Liye Seminar';
    const registrationId = targetRegistration?.inquiryId || customVariables?.registrationId || 'TEST-01';
    const eventDate = targetRegistration?.programDate || customVariables?.eventDate || '15 September 2026';
    const eventTime = targetRegistration?.programTime || customVariables?.eventTime || '8:30 PM';
    const venue = targetRegistration?.programVenue || customVariables?.venue || 'Sardar Smruti Bhavan, Surat';
    const feeAmount = targetRegistration?.payment?.amount
      ? `₹${targetRegistration.payment.amount}`
      : customVariables?.feeAmount || '₹1500';
    const inquiryId = targetRegistration?.inquiryId || customVariables?.inquiryId || 'TEST-01';

    let headerImageUrl = customVariables?.headerImageUrl;
    if (!headerImageUrl && targetRegistration) {
      try {
        const program = await Event.findOne({
          $or: [{ id: targetRegistration.programId }, { slug: targetRegistration.programId }]
        });
        const cardRes = await invitationCardService.ensureInvitationCardImage(targetRegistration, program);
        if (cardRes && cardRes.cardUrl) {
          headerImageUrl = cardRes.cardUrl;
        }
      } catch (_) {}
      if (!headerImageUrl) {
        headerImageUrl = targetRegistration.couplePhoto || 'https://www.ekdujekeliye.in/sample_couple.png';
      }
    }

    const statusText = targetRegistration?.isVip
      ? 'VIP Pass Confirmed'
      : (targetRegistration ? 'Payment Confirmed' : (customVariables?.statusText || 'Registration Confirmed'));

    const galleryToken = customVariables?.galleryToken || targetRegistration?.inquiryId || inquiryId || 'TEST-01';
    const feedbackToken = customVariables?.feedbackToken || targetRegistration?.customerToken || targetRegistration?.inquiryId || inquiryId || 'demo-feedback';

    const result = await sendUtilityTemplate({
      recipientPhone: cleanPhone,
      templateKey: tplKey,
      languageCode: 'en_US',
      variables: {
        customerName,
        eventName,
        registrationId,
        eventDate,
        eventTime,
        venue,
        feeAmount,
        inquiryId,
        statusText,
        headerImageUrl,
        galleryToken,
        feedbackToken,
        ...(customVariables || {})
      },
      idempotencyKey: `MANUAL_${targetRegistration ? 'REAL' : 'TEST'}:${tplKey}:${cleanPhone}:${Date.now()}`,
      trigger: targetRegistration ? (targetRegistration.isVip ? 'vip_invitation_pass' : 'manual_admin_resend') : 'manual_admin_test',
      registrationId: targetRegistration?._id,
      inquiryId: targetRegistration?.inquiryId
    });

    if (result.success) {
      void recordAuditLog({
        req,
        res,
        category: tplKey.toLowerCase().includes('pass') || tplKey.toLowerCase().includes('invitation') ? 'PASS' : 'WHATSAPP',
        action: targetRegistration ? 'WHATSAPP_MANUAL_PASS_SENT' : 'WHATSAPP_TEST_SENT',
        entityType: targetRegistration ? 'Registration' : 'WhatsappMessage',
        entityId: targetRegistration?.inquiryId || cleanPhone,
        eventId: targetRegistration?.programId || null,
        summary: `Sent "${tplKey}" WhatsApp to ${cleanPhone} (${customerName})`,
        metadata: {
          inquiryId: targetRegistration?.inquiryId || null,
          templateKey: tplKey,
          recipientPhone: cleanPhone
        }
      });
      return res.json({
        success: true,
        message: `WhatsApp message '${tplKey}' sent successfully to ${cleanPhone} (${customerName})!`,
        data: result
      });
    } else {
      return res.status(400).json({ error: result.error || 'Failed to dispatch WhatsApp message.' });
    }
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Error sending WhatsApp message.' });
  }
};

export const getTemplates = async (req, res) => {
  try {
    const templates = await WhatsappTemplate.find({});
    res.json(templates);
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching templates.' });
  }
};

export const createTemplate = async (req, res) => {
  const { name, text, type } = req.body;
  if (!name || !text) return res.status(400).json({ error: 'Name and text are required.' });

  try {
    const activeType = type || 'pass_delivery';
    const count = await WhatsappTemplate.countDocuments({ type: activeType });
    const template = await WhatsappTemplate.create({
      name,
      text,
      type: activeType,
      isActive: count === 0
    });
    res.status(201).json({ success: true, template });
  } catch (err) {
    res.status(500).json({ error: 'Server error creating template.' });
  }
};

export const activateTemplate = async (req, res) => {
  const { id } = req.params;
  try {
    const target = await WhatsappTemplate.findById(id);
    if (!target) return res.status(404).json({ error: 'Template not found.' });

    await WhatsappTemplate.updateMany({ type: target.type }, { isActive: false });
    target.isActive = true;
    await target.save();

    res.json({ success: true, message: 'Template activated.', template: target });
  } catch (err) {
    res.status(500).json({ error: 'Server error activating template.' });
  }
};

export const getActiveTemplate = async (req, res) => {
  const activeType = req.query.type || 'pass_delivery';
  try {
    const activeTemplate = await WhatsappTemplate.findOne({ type: activeType, isActive: true });
    if (!activeTemplate) {
      if (activeType === 'payment_request') {
        return res.json({ text: 'Hello! I have registered for {programName}. My Inquiry ID is {inquiryId}. Please verify my pass.' });
      }
      return res.json({ text: 'Hello! Your pass for {programName} is ready: {passUrl}' });
    }
    res.json(activeTemplate);
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching active template.' });
  }
};
