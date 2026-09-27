import { requireAttendeeAuth, requireAuth } from '../../middleware/auth.js';

function rejectQueryCredential(req, res) {
  if (req.query?.token || req.query?.auth_token) {
    res.status(400).json({ success: false, error: 'Use a signed session or Authorization header.' });
    return true;
  }
  return false;
}

export function requirePortalAttendee(req, res, next) {
  if (rejectQueryCredential(req, res)) return;
  return requireAttendeeAuth(req, res, () => {
    if (req.user?.role !== 'ATTENDEE') return res.status(403).json({ success: false, error: 'Sign in with your attendee account.' });
    next();
  });
}

export function requirePortalSuperAdmin(req, res, next) {
  if (rejectQueryCredential(req, res)) return;
  return requireAuth(req, res, () => {
    if (req.user?.role !== 'SUPER_ADMIN') return res.status(403).json({ success: false, error: 'Super-admin access required.' });
    next();
  });
}
