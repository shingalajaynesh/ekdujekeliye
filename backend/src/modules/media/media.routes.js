import { Router } from 'express';
import {
  createUploadSession,
  getDirectUploadUrl,
  completeUpload,
  getPrivateCouplePhoto,
  getPrivatePaymentProof,
  createMediaViewToken,
  getArchivedMediaPreview,
  downloadArchivedOriginal
} from './media.controller.js';
import {
  getMediaVaultOverviewHandler,
  queryCouplePhotosHandler,
  migrateSingleToR2Handler,
  migrateBatchToR2Handler
} from './mediaMigration.controller.js';
import { requireAuth, optionalAuth, requireFeature, requireEventScope, requireAllEventsAccess } from '../../middleware/auth.js';

export const mediaRouter = Router();

// =========================================================
// 1. Super Admin Media Vault & R2 Migration Endpoints
// =========================================================
mediaRouter.get('/vault/overview', requireFeature('storage'), requireAllEventsAccess, getMediaVaultOverviewHandler);
mediaRouter.get('/vault/photos', requireFeature('storage'), requireEventScope, queryCouplePhotosHandler);
mediaRouter.post('/vault/migrate-one/:inquiryId', requireFeature('storage'), requireAllEventsAccess, migrateSingleToR2Handler);
mediaRouter.post('/vault/migrate-batch', requireFeature('storage'), requireAllEventsAccess, migrateBatchToR2Handler);

// =========================================================
// 2. Hardened direct browser upload pipeline
// =========================================================
mediaRouter.post('/upload-session', optionalAuth, createUploadSession);
mediaRouter.post('/upload-url', optionalAuth, getDirectUploadUrl);
mediaRouter.post('/upload-complete', optionalAuth, completeUpload);

// =========================================================
// 3. Private media endpoints (Couple photos & Payment proofs)
// =========================================================
mediaRouter.get('/:registrationId/couple-photo', optionalAuth, getPrivateCouplePhoto);
mediaRouter.get('/:registrationId/payment-proof', requireAuth, getPrivatePaymentProof);

// =========================================================
// 4. Protected signed view token endpoint
// =========================================================
mediaRouter.post('/:registrationId/view-token', requireAuth, createMediaViewToken);
mediaRouter.get('/:registrationId/view-token', requireAuth, createMediaViewToken);

// =========================================================
// 5. Historical media preview and download endpoints (protected by Admin RBAC or signed HMAC token)
// =========================================================
mediaRouter.get('/:registrationId/preview', optionalAuth, getArchivedMediaPreview);
mediaRouter.get('/:registrationId/download', optionalAuth, downloadArchivedOriginal);

