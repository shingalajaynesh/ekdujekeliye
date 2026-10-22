import express from 'express';
import multer from 'multer';
import { requireAuth } from '../../middleware/auth.js';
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
// Admin Endpoints (Super Admin / Admin protected)
// ============================================================================
freeSeatAdminRouter.get('/', requireAuth, getAdminFreeSeatLinks);
freeSeatAdminRouter.post('/', requireAuth, createFreeSeatLink);
freeSeatAdminRouter.post('/batch-vvip', requireAuth, createBatchVvipLinks);
freeSeatAdminRouter.put('/:id', requireAuth, updateFreeSeatLink);
freeSeatAdminRouter.delete('/:id', requireAuth, deleteFreeSeatLink);
freeSeatAdminRouter.get('/:id/registrations', requireAuth, getFreeSeatLinkRegistrations);
