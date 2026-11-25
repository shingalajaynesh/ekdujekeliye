import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getBookingById } from '../bookings/booking.service.js';
import { getOrInitSettings } from '../settings/settings.controller.js';
import { renderGreetingPdfBuffer } from './greetingPdf.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RIDERS_DIR = path.resolve(__dirname, '../../../assets/riders');

export function downloadSoundRiderPdf(_req, res) {
  const filePath = path.join(RIDERS_DIR, 'SOUND_REQ_Universal.pdf');
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, error: 'Sound Rider master PDF missing.', code: 'NOT_FOUND' });
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="SOUND_REQ_Manish_Vaghasiya.pdf"');
  res.setHeader('Cache-Control', 'no-store');
  return res.sendFile(filePath);
}

export function downloadLedRiderPdf(_req, res) {
  const filePath = path.join(RIDERS_DIR, 'LED_VIDEO_PHOTO_REQ_Universal.pdf');
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, error: 'LED & Video/Photo Rider master PDF missing.', code: 'NOT_FOUND' });
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="LED_VIDEO_PHOTO_REQ_Manish_Vaghasiya.pdf"');
  res.setHeader('Cache-Control', 'no-store');
  return res.sendFile(filePath);
}

export async function downloadGreetingPdf(req, res) {
  try {
    const { bookingId } = req.params;
    const type = String(req.query.type || 'APPRECIATION').toUpperCase() === 'WELCOME' ? 'WELCOME' : 'APPRECIATION';
    const lang = ['gu', 'en', 'hi', 'bilingual'].includes(String(req.query.lang))
      ? String(req.query.lang)
      : 'bilingual';

    const booking = await getBookingById(bookingId, req.mvUser.role);
    if (!booking) {
      return res.status(404).json({ success: false, error: 'Booking not found.', code: 'NOT_FOUND' });
    }

    const settings = await getOrInitSettings();
    const pdfBuf = await renderGreetingPdfBuffer({ booking, settings, type, lang });
    const filename = `Greeting_${type}_${booking.bookingCode}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    return res.send(pdfBuf);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message, code: 'GREETING_PDF_ERROR' });
  }
}
