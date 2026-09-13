/**
 * Registration Input Validation
 * Validates couple registration payloads and inquiry IDs.
 */

export function sanitizePhoneNumber(phone) {
  if (!phone) return '';
  return String(phone).replace(/\D/g, '').slice(-10);
}

export function normalizeInquiryId(id) {
  if (!id) return '';
  return String(id).trim().toUpperCase();
}

export function validateCoupleRegistrationInput({ husbandName, wifeName, phoneNumber, programId }) {
  const errors = [];

  if (!husbandName || !String(husbandName).trim()) {
    errors.push('Husband name is required.');
  }

  if (!wifeName || !String(wifeName).trim()) {
    errors.push('Wife name is required.');
  }

  const cleanPhone = sanitizePhoneNumber(phoneNumber);
  if (!cleanPhone || cleanPhone.length !== 10) {
    errors.push('Please enter a valid 10-digit mobile number.');
  }

  if (!programId || !String(programId).trim()) {
    errors.push('Please select a seminar slot.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    cleanPhone
  };
}
