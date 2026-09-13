/**
 * Registration Policy
 * Governs state transitions, transfer eligibility, and deletion constraints.
 */

export const ALLOWED_STATUS_TRANSITIONS = {
  pending: ['approved', 'rejected', 'cancelled'],
  inquiry: ['pending', 'approved', 'rejected', 'cancelled'],
  approved: ['cancelled', 'pending'],
  rejected: ['pending', 'approved'],
  cancelled: ['pending']
};

export function canTransitionStatus(currentStatus, targetStatus) {
  if (!currentStatus || !targetStatus) return false;
  if (currentStatus === targetStatus) return true;
  const allowed = ALLOWED_STATUS_TRANSITIONS[currentStatus.toLowerCase()];
  return Array.isArray(allowed) && allowed.includes(targetStatus.toLowerCase());
}

export function isRegistrationConfirmed(registration) {
  if (!registration) return false;
  return registration.status === 'approved' || registration.payment?.status === 'captured';
}

export function canTransferProgram(registration) {
  if (!registration) return false;
  if (registration.isDeleted) return false;
  return true;
}
