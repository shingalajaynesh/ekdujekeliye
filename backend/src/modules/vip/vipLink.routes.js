import express from 'express';
import { requireAuth, requireFeature } from '../../middleware/auth.js';
import {
  checkVipLink,
  getVipLinks,
  createVipLink,
  updateVipLink,
  toggleVipLinkStatus,
  deleteVipLink
} from './vipLink.controller.js';

export const vipLinkPublicRouter = express.Router();
export const vipLinkAdminRouter = express.Router();

// Public check endpoint
vipLinkPublicRouter.get('/check', checkVipLink);

// Admin protected endpoints (Requires vip_passes toggle ON for this number)
vipLinkAdminRouter.get('/', requireFeature('vip_passes'), getVipLinks);
vipLinkAdminRouter.post('/', requireFeature('vip_passes'), createVipLink);
vipLinkAdminRouter.patch('/:id', requireFeature('vip_passes'), updateVipLink);
vipLinkAdminRouter.post('/:id/toggle', requireFeature('vip_passes'), toggleVipLinkStatus);
vipLinkAdminRouter.delete('/:id', requireFeature('vip_passes'), deleteVipLink);
