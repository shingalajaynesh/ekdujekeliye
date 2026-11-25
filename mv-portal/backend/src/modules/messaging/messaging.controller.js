import { getBookingById } from '../bookings/booking.service.js';
import { getOrInitSettings } from '../settings/settings.controller.js';
import { buildBookingMessage, MESSAGE_STAGES } from './messaging.service.js';

export async function previewMessage(req, res) {
  try {
    const { bookingId } = req.params;
    const { stage = 'INQUIRY_SUMMARY', language = 'gu', bankAccountId = '', includePhotoLink = true } = req.body || {};

    if (!MESSAGE_STAGES.includes(stage)) {
      return res.status(400).json({ success: false, error: 'Unsupported message stage.', code: 'INVALID_STAGE' });
    }

    const booking = await getBookingById(bookingId, req.mvUser.role);
    if (!booking) {
      return res.status(404).json({ success: false, error: 'Booking not found.', code: 'NOT_FOUND' });
    }

    if (req.mvUser.role === 'MEDIA_DESIGN' && stage === 'CONFIRM_WITH_PAYMENT') {
      return res.status(403).json({ success: false, error: 'Role cannot generate payment messages.', code: 'FORBIDDEN_STAGE' });
    }

    const settings = await getOrInitSettings();
    const payload = buildBookingMessage({
      booking,
      settings,
      stage,
      language,
      bankAccountId,
      includePhotoLink: includePhotoLink !== false
    });

    return res.json({ success: true, data: payload });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message, code: 'MESSAGE_PREVIEW_ERROR' });
  }
}
