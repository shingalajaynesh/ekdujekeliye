/**
 * WhatsApp Consent & Customer Service Window Policy
 * Enforces Meta Cloud API opt-in rules and 24-hour service window boundaries.
 */

export function isWhatsAppOptedIn(registration) {
  if (!registration) return false;
  return registration.whatsappOptIn !== false;
}

export function canReceiveBroadcast(registration) {
  if (!registration) return false;
  return registration.whatsappOptIn !== false && Boolean(registration.phoneNumber && registration.phoneNumber.trim());
}

export function isCustomerServiceWindowOpen(conversation, now = new Date()) {
  if (!conversation) return false;
  if (conversation.isCustomerServiceWindowOpen) return true;
  if (conversation.customerServiceWindowExpiresAt) {
    return new Date(conversation.customerServiceWindowExpiresAt) > now;
  }
  return false;
}
