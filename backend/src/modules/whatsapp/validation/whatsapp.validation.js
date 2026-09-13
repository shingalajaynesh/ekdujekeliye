/**
 * WhatsApp Input Validation and Phone Number Sanitization
 */
import { normalizePhoneNumber } from '../../../integrations/whatsapp/whatsapp.service.js';

export function sanitizePhoneDigits(raw) {
  if (!raw) return '';
  return String(raw).replace(/\D/g, '');
}

export function parseRawPhoneNumbers(rawNumbers) {
  if (!rawNumbers) return [];
  const rawList = String(rawNumbers)
    .split(/[\n,;\t]+/)
    .map((s) => s.trim().replace(/\D/g, ''))
    .filter((s) => s.length >= 10);

  return [...new Set(rawList.map((num) => normalizePhoneNumber(num)))];
}

export function validateTemplateInput(name, text) {
  if (!name || !name.trim()) return { isValid: false, error: 'Template name is required.' };
  if (!text || !text.trim()) return { isValid: false, error: 'Template text is required.' };
  return { isValid: true };
}
