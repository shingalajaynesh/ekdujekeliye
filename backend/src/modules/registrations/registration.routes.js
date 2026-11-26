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
  bulkUpdateFrameAlignments
} from './registration-bulk.controller.js';
import {
  bulkMoveSubmissions
} from './registration-transfer.controller.js';
import { requireAuth, requireSuperAuth, optionalAuth } from '../../middleware/auth.js';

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

// Admin Listing & Sub-resources
registrationRouter.get('/', requireAuth, getSubmissionsList);
registrationRouter.get('/list', requireAuth, getSubmissionsList);
registrationRouter.get('/duplicates', requireAuth, getDuplicateSubmissions);
registrationRouter.get('/trash', requireAuth, getTrashSubmissions);

// Admin Create & Bulk Operations
registrationRouter.post('/admin-create', requireAuth, upload.fields([{ name: 'couplePhoto', maxCount: 1 }]), adminCreateRegistration);
registrationRouter.post('/manual', requireAuth, upload.fields([{ name: 'couplePhoto', maxCount: 1 }]), manualInviteeRegistration);
registrationRouter.post('/bulk-attendance', requireAuth, bulkUpdateAttendance);
registrationRouter.post('/attendance-by-absentees', requireAuth, attendanceByAbsentees);
registrationRouter.post('/bulk-move', requireAuth, bulkMoveSubmissions);
registrationRouter.post('/bulk-delete', requireSuperAuth, bulkDeleteSubmissions);
registrationRouter.post('/mark-frame-exported', requireAuth, markFramesExported);
registrationRouter.get('/frame-export-logs', requireAuth, getFrameExportLogs);
registrationRouter.post('/bulk-alignments', requireAuth, bulkUpdateFrameAlignments);

// Admin Single Record Operations
registrationRouter.post('/:inquiryId/approve', requireAuth, approveRegistration);
registrationRouter.post('/:inquiryId/reject', requireAuth, rejectRegistration);
registrationRouter.post('/:inquiryId/attendance', requireAuth, markAttendance);
registrationRouter.post('/:inquiryId/restore', requireAuth, restoreSubmission);
registrationRouter.delete('/:inquiryId/permanent', requireSuperAuth, permanentDeleteSubmission);
registrationRouter.delete('/:inquiryId', requireAuth, softDeleteSubmission);
registrationRouter.put('/:inquiryId', requireAuth, upload.fields([{ name: 'couplePhoto', maxCount: 1 }]), updateSubmission);
registrationRouter.get('/:inquiryId/upgrade-options', requireAuth, getAdminUpgradeOptions);
registrationRouter.post('/:inquiryId/upgrade', requireAuth, adminUpgradeRegistration);
registrationRouter.post('/:inquiryId/sync-tier-code', requireAuth, syncRegistrationTierCode);

