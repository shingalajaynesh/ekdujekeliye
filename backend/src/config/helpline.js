export const OFFICIAL_HELPLINE = Object.freeze({
  raw10: '9898532835',
  wa: '919898532835',
  e164: '+919898532835',
  display: '+91 98985 32835',
  shortDisplay: '98985 32835',
});

export const RETIRED_PUBLIC_HELPLINES_10 = new Set([
  '8866632835',
  '9213532835',
  '8200302328',
  '9904936995'
]);

export function isRetiredPublicHelpline(value) {
  if (!value) return false;
  const digits = String(value).replace(/\D/g, '');
  const last10 = digits.length >= 10 ? digits.slice(-10) : digits;
  return RETIRED_PUBLIC_HELPLINES_10.has(last10);
}

/**
 * Normalizes retired public helpline numbers (88666 32835, 92135 32835, 82003 02328, 99049 36995)
 * to the single official registration helpline (+91 98985 32835 by default).
 */
export function normalizePublicHelpline(value, fallback = OFFICIAL_HELPLINE.display) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return fallback;
  if (isRetiredPublicHelpline(trimmed)) {
    return fallback;
  }
  return trimmed;
}

/**
 * Mongo regex matching any retired public helpline variant.
 */
export const RETIRED_HELPLINE_REGEX = /(?:88666[\s-]*32835|92135[\s-]*32835|82003[\s-]*02328|99049[\s-]*36995)/;
