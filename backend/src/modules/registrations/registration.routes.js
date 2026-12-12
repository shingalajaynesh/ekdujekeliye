import { Router } from 'express';
import multer from 'multer';
import {
  submitRegistration,
  getRegistrationStatus,
  getCouplePhotoRedirect,
  getPaymentScreenshotRedirect,
  uploadCouplePhotoPublic
} from './public-registration.controller.js';
import {
  submitVipRequest,
  manualInviteeRegistration
} from './vip-registration.controller.js';
import {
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
  getAdminUpgradeOptions,
  adminUpgradeRegistration,
  syncRegistrationTierCode
} from './admin-registration.controller.js';
import {
  bulkUpdateAttendance,
  attendanceByAbsentees,
  bulkDeleteSubmissions,
  markFramesExported,
  getFrameExportLogs,
  bulkUpdateFrameAlignments,
  checkFrameExportDuplicates
} from './registration-bulk.controller.js';
import {
  bulkMoveSubmissions
} from './registration-transfer.controller.js';
import {
  requireAuth,
  requireSuperAuth,
  optionalAuth,
  requireFeature,
  requireAnyFeature,
  requireAssignedEvent
} from '../../middleware/auth.js';

const upload = multer({ storage: multer.memoryStorage() });
export const registrationRouter = Router();

// Public registration & status routes
registrationRouter.post('/submit', upload.fields([{ name: 'couplePhoto', maxCount: 1 }]), submitRegistration);
registrationRouter.post('/vip-request', upload.fields([{ name: 'couplePhoto', maxCount: 1 }]), submitVipRequest);
registrationRouter.get('/status/:inquiryId', getRegistrationStatus);
registrationRouter.post('/photo/:inquiryId', upload.fields([{ name: 'couplePhoto', maxCount: 1 }]), uploadCouplePhotoPublic);
registrationRouter.post('/:inquiryId/photo', upload.fields([{ name: 'couplePhoto', maxCount: 1 }]), uploadCouplePhotoPublic);

// Direct Cloudinary CDN Redirects
registrationRouter.get('/:inquiryId/photo', getCouplePhotoRedirect);
registrationRouter.get('/:inquiryId/screenshot', optionalAuth, getPaymentScreenshotRedirect);

// Admin Listing & Sub-resources (Dynamic Feature + Event Scope Enforcement)
registrationRouter.get('/', requireAuth, requireAnyFeature(['registrations', 'scanner', 'vip_passes']), requireAssignedEvent, getSubmissionsList);
registrationRouter.get('/list', requireAuth, requireAnyFeature(['registrations', 'scanner', 'vip_passes']), requireAssignedEvent, getSubmissionsList);
registrationRouter.get('/duplicates', requireAuth, requireFeature('registrations'), getDuplicateSubmissions);
registrationRouter.get('/trash', requireAuth, requireFeature('registrations'), getTrashSubmissions);

// Admin Create & Bulk Operations
registrationRouter.post('/admin-create', requireAuth, requireFeature('registrations'), requireFeature('registrations_edit'), requireAssignedEvent, upload.fields([{ name: 'couplePhoto', maxCount: 1 }]), adminCreateRegistration);
registrationRouter.post('/manual', requireAuth, requireAnyFeature(['registrations', 'vip_passes']), requireFeature('registrations_edit'), requireAssignedEvent, upload.fields([{ name: 'couplePhoto', maxCount: 1 }]), manualInviteeRegistration);
registrationRouter.post('/bulk-attendance', requireAuth, requireAnyFeature(['registrations', 'scanner']), bulkUpdateAttendance);
registrationRouter.post('/attendance-by-absentees', requireAuth, requireAnyFeature(['registrations', 'scanner']), requireAssignedEvent, attendanceByAbsentees);
registrationRouter.post('/bulk-move', requireAuth, requireFeature('registrations_transfer'), bulkMoveSubmissions);
registrationRouter.post('/bulk-delete', requireSuperAuth, bulkDeleteSubmissions);
registrationRouter.post('/mark-frame-exported', requireAuth, requireFeature('export_data'), markFramesExported);
registrationRouter.post('/check-frame-duplicates', requireAuth, requireAnyFeature(['registrations', 'export_data']), checkFrameExportDuplicates);
registrationRouter.get('/frame-export-logs', requireAuth, requireAnyFeature(['registrations', 'export_data']), requireAssignedEvent, getFrameExportLogs);
registrationRouter.post('/bulk-alignments', requireAuth, requireAnyFeature(['registrations', 'export_data']), bulkUpdateFrameAlignments);

// Admin Single Record Operations
registrationRouter.post('/:inquiryId/approve', requireAuth, requireFeature('registrations_approve'), approveRegistration);
registrationRouter.post('/:inquiryId/reject', requireAuth, requireFeature('registrations_approve'), rejectRegistration);
registrationRouter.post('/:inquiryId/attendance', requireAuth, requireAnyFeature(['registrations', 'scanner']), markAttendance);
registrationRouter.post('/:inquiryId/restore', requireAuth, requireFeature('registrations_delete'), restoreSubmission);
registrationRouter.delete('/:inquiryId/permanent', requireSuperAuth, permanentDeleteSubmission);
registrationRouter.delete('/:inquiryId', requireAuth, requireFeature('registrations_delete'), softDeleteSubmission);
registrationRouter.put('/:inquiryId', requireAuth, requireFeature('registrations_edit'), upload.fields([{ name: 'couplePhoto', maxCount: 1 }]), updateSubmission);
registrationRouter.get('/:inquiryId/upgrade-options', requireAuth, requireFeature('registrations_approve'), getAdminUpgradeOptions);
registrationRouter.post('/:inquiryId/upgrade', requireAuth, requireFeature('registrations_approve'), adminUpgradeRegistration);
registrationRouter.post('/:inquiryId/sync-tier-code', requireAuth, requireFeature('registrations_approve'), syncRegistrationTierCode);
