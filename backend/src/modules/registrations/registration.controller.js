/**
 * Registration Controller Facade
 * Decoupled into domain-driven submodules per rules/16-code-restructure-manifest.md.
 * Re-exports all controllers for full backward compatibility across the repository.
 */

// 1. Public Registrations & CDN Media Redirects
export {
  submitRegistration,
  getRegistrationStatus,
  getCouplePhotoRedirect,
  getPaymentScreenshotRedirect
} from './public-registration.controller.js';

// 2. VIP Registrations & Manual Invitees
export {
  submitVipRequest,
  manualInviteeRegistration
} from './vip-registration.controller.js';

// 3. Admin Registrations, Status Lifecycle, Query/Listing, Duplicates & Trash
export {
  adminCreateRegistration,
  approveRegistration,
  rejectRegistration,
  markAttendance,
  getSubmissionsList,
  getDuplicateSubmissions,
  getTrashSubmissions,
  restoreSubmission,
  permanentDeleteSubmission,
  softDeleteSubmission,
  updateSubmission,
  clearSubmissionsCache
} from './admin-registration.controller.js';

// 4. Bulk Operations (Attendance, Delete, Frame Alignment & Export)
export {
  bulkUpdateAttendance,
  attendanceByAbsentees,
  bulkDeleteSubmissions,
  markFramesExported,
  bulkUpdateFrameAlignments
} from './registration-bulk.controller.js';

// 5. Transfer Across Seminar Events
export {
  bulkMoveSubmissions
} from './registration-transfer.controller.js';
