import express from 'express';
import multer from 'multer';
import { requireAuth, requireSuperAuth, requireFeature } from '../../middleware/auth.js';
import {
  getAdminFreeSeatLinks,
  createFreeSeatLink,
  createBatchVvipLinks,
  updateFreeSeatLink,
  deleteFreeSeatLink,
  getFreeSeatLinkRegistrations,
  resolveFreeSeatCode,
  submitFreeSeatRegistration
} from './freeSeatLink.controller.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 } // 15MB
});

export const freeSeatPublicRouter = express.Router();
export const freeSeatAdminRouter = express.Router();

// ============================================================================
// Public Endpoints
// ============================================================================
freeSeatPublicRouter.get('/resolve', resolveFreeSeatCode);
freeSeatPublicRouter.post('/submit', upload.fields([
  { name: 'couplePhoto', maxCount: 1 },
  { name: 'photo', maxCount: 1 }
]), submitFreeSeatRegistration);

// ============================================================================
// Admin Endpoints:
// - Read-only access: Event Admins (Vidura) with 'free_seats' toggle or Super Admin (Krishna)
// - Mutation endpoints (Create/Update/Delete): Strictly Super Admin only
// ============================================================================
freeSeatAdminRouter.get('/', requireAuth, requireFeature('free_seats'), getAdminFreeSeatLinks);
freeSeatAdminRouter.get('/:id/registrations', requireAuth, requireFeature('free_seats'), getFreeSeatLinkRegistrations);

freeSeatAdminRouter.post('/', requireSuperAuth, createFreeSeatLink);
freeSeatAdminRouter.post('/batch-vvip', requireSuperAuth, createBatchVvipLinks);
freeSeatAdminRouter.put('/:id', requireSuperAuth, updateFreeSeatLink);
freeSeatAdminRouter.delete('/:id', requireSuperAuth, deleteFreeSeatLink);
