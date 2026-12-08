export const OFFICIAL_HELPLINE = {
  /** 10-digit Indian mobile number without country code */
  raw10: '9898532835',
  /** 12-digit number with 91 prefix (used for wa.me links) */
  wa: '919898532835',
  /** E.164 format with leading + */
  e164: '+919898532835',
  /** tel: URI for click-to-call anchors */
  tel: 'tel:+919898532835',
  /** Official WhatsApp chat URL */
  waUrl: 'https://wa.me/919898532835',
  /** Standard display format with country code */
  display: '+91 98985 32835',
  /** Compact 10-digit display format */
  shortDisplay: '98985 32835',
} as const;

export const RETIRED_PUBLIC_HELPLINES_10 = new Set([
  '8866632835',
  '9213532835',
  '8200302328',
  '9904936995'
]);

/**
 * Normalizes a public helpline or WhatsApp string so retired public helpline
 * numbers (88666 32835, 92135 32835, 82003 02328, 99049 36995) resolve to the single official number.
 */
export function normalizePublicHelpline(
  value?: string | null,
  fallback: string = OFFICIAL_HELPLINE.display
): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return fallback;
  const digits = trimmed.replace(/\D/g, '');
  const last10 = digits.length >= 10 ? digits.slice(-10) : digits;
  if (RETIRED_PUBLIC_HELPLINES_10.has(last10)) {
    return fallback;
  }
  return trimmed;
}

/**
 * Normalizes a helpline value into a wa.me-compatible digit string (e.g. 919898532835),
 * mapping empty or retired numbers to OFFICIAL_HELPLINE.wa.
 */
export function normalizePublicWhatsappDigits(value?: string | null): string {
  const normalized = normalizePublicHelpline(value, OFFICIAL_HELPLINE.wa);
  const digits = normalized.replace(/\D/g, '');
  if (!digits) return OFFICIAL_HELPLINE.wa;
  if (digits.length === 10) return `91${digits}`;
  return digits;
}
