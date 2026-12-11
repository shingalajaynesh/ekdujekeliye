import { Event } from '../../models/Event.js';
import { qrPassService } from '../passes/qrPass.service.js';
import { invitationCardService } from '../../services/invitationCard.service.js';
import { sendUtilityTemplate } from '../../integrations/whatsapp/whatsapp.service.js';
import { communicationSchedulerService } from '../../services/communicationScheduler.service.js';
import { formatToDDMMYYYY } from '../../utils/dateFormat.js';

/**
 * Atomically increments zone or event booked counts for an instantly approved pass,
 * idempotently guarded by `inquiryId`.
 */
export async function incrementEventCapacity({ TargetEvent, event, zoneId, inquiryId }) {
  if (!event?._id || !inquiryId) return;
  const EventModel = TargetEvent || Event;
  const hasZoneTarget = Boolean(
    zoneId && (event.hasZones || (Array.isArray(event.zones) && event.zones.length > 0))
  );

  if (hasZoneTarget) {
    await EventModel.updateOne(
      {
        _id: event._id,
        'zones.id': zoneId,
        'zones.bookedInquiryIds': { $ne: inquiryId }
      },
      {
        $inc: { 'zones.$.bookedCouples': 1, bookingsCount: 1 },
        $addToSet: { 'zones.$.bookedInquiryIds': inquiryId }
      }
    ).catch(() => {});
  } else {
    await EventModel.updateOne(
      {
        _id: event._id,
        bookedInquiryIds: { $ne: inquiryId }
      },
      {
        $inc: { bookingsCount: 1 },
        $addToSet: { bookedInquiryIds: inquiryId }
      }
    ).catch(() => {});
  }
}

/**
 * Generates the cryptographic QR pass synchronously and dispatches personalized card,
 * WhatsApp confirmation, and communication lifecycle in the background.
 */
export async function ensureAndDispatchComplimentaryPass({
  reg,
  event,
  recipientPhone,
  logTag = 'ComplimentaryPass',
  invitationIdempotencyPrefix = 'FREE_SEAT_INVITATION',
  confirmedIdempotencyPrefix = 'FREE_SEAT_CONFIRMED',
  trigger = 'free_seat_invitation',
  fallbackTrigger = 'free_seat_invitation_fallback'
}) {
  try {
    await qrPassService.ensurePass(reg, event);
  } catch (passErr) {
    console.warn(`[${logTag}] Pass generation warning:`, passErr.message);
  }

  (async () => {
    const cleanPhone = String(recipientPhone || reg.phoneNumber || '').replace(/\D/g, '').slice(-10);
    if (!cleanPhone) return;

    const customerName = `${reg.husbandName || ''} & ${reg.wifeName || ''}`.trim();
    let headerImageUrl = reg.couplePhoto || 'https://www.ekdujekeliye.in/sample_couple.png';

    try {
      const cardRes = await invitationCardService.ensureInvitationCardImage(reg, event);
      if (cardRes && cardRes.cardUrl) {
        headerImageUrl = cardRes.cardUrl;
      }
    } catch (cardErr) {
      console.warn(`[${logTag}] Invitation card warning:`, cardErr.message);
    }

    let waSent = false;
    try {
      await sendUtilityTemplate({
        recipientPhone: cleanPhone,
        templateKey: 'edkl_personal_invitation_24h_v2',
        languageCode: 'en_US',
        variables: {
          customerName,
          eventName: event.name || 'Ek Duje Ke Liye Seminar',
          eventDate: formatToDDMMYYYY(event.date) || 'TBD',
          eventTime: event.time || '8:30 PM',
          venue: event.venue || '',
          registrationId: reg.inquiryId,
          inquiryId: reg.inquiryId,
          headerImageUrl
        },
        idempotencyKey: `${invitationIdempotencyPrefix}:${reg._id}:${reg.inquiryId}`,
        registrationId: reg._id,
        eventId: event.id,
        inquiryId: reg.inquiryId,
        trigger
      });
      waSent = true;
    } catch (invErr) {
      console.warn(`[${logTag}] Invitation template notice, attempting pass fallback:`, invErr.message);
    }

    if (!waSent) {
      try {
        await sendUtilityTemplate({
          recipientPhone: cleanPhone,
          templateKey: 'edkl_payment_confirmed_pass_v1',
          languageCode: 'en_US',
          variables: {
            customerName,
            eventName: event.name || 'Ek Duje Ke Liye Seminar',
            eventDate: formatToDDMMYYYY(event.date) || 'TBD',
            eventTime: event.time || '8:30 PM',
            venue: event.venue || '',
            registrationId: reg.inquiryId,
            inquiryId: reg.inquiryId
          },
          idempotencyKey: `${confirmedIdempotencyPrefix}:${reg._id}:${reg.inquiryId}`,
          registrationId: reg._id,
          eventId: event.id,
          inquiryId: reg.inquiryId,
          trigger: fallbackTrigger
        });
      } catch (passSendErr) {
        console.warn(`[${logTag}] WhatsApp pass fallback notice:`, passSendErr.message);
      }
    }

    try {
      await communicationSchedulerService.scheduleRegistrationLifecycle(reg, event);
    } catch (lcErr) {
      console.warn(`[${logTag}] Lifecycle schedule notice:`, lcErr.message);
    }
  })().catch((err) => console.warn(`[${logTag}] WhatsApp async dispatch notice:`, err.message));
}
