import express from 'express';
import multer from 'multer';
import { requireAuth, requireFeature, requireAnyFeature } from '../../middleware/auth.js';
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
// - Full CRUD access for Super Admin (Krishna), Vidura (EVENT_ADMIN), or Karna (STAFF)
//   when 'free_seats' / 'vvip_guests' is turned ON; completely blocked (403) when OFF.
// ============================================================================
freeSeatAdminRouter.get('/', requireAuth, requireAnyFeature(['free_seats', 'vvip_guests']), getAdminFreeSeatLinks);
freeSeatAdminRouter.get('/:id/registrations', requireAuth, requireAnyFeature(['free_seats', 'vvip_guests']), getFreeSeatLinkRegistrations);

freeSeatAdminRouter.post('/', requireAuth, requireAnyFeature(['free_seats', 'vvip_guests']), createFreeSeatLink);
freeSeatAdminRouter.post('/batch-vvip', requireAuth, requireFeature('vvip_guests'), createBatchVvipLinks);
freeSeatAdminRouter.put('/:id', requireAuth, requireAnyFeature(['free_seats', 'vvip_guests']), updateFreeSeatLink);
freeSeatAdminRouter.delete('/:id', requireAuth, requireAnyFeature(['free_seats', 'vvip_guests']), deleteFreeSeatLink);
