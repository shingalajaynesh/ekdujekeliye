import { Router } from 'express';
import { requireAuth, requireFeature } from '../../middleware/auth.js';
import {
  getPublicAgreement,
  agreeToPolicy,
  getAdminAgreements,
  getAdminAgreementById,
  createAgreement,
  updateAgreement,
  deleteAgreement
} from './organizerAgreement.controller.js';

export const organizerAgreementPublicRouter = Router();
export const organizerAgreementAdminRouter = Router();

// Public routes (for Organizers accessing their agreement via link)
organizerAgreementPublicRouter.get('/:code', getPublicAgreement);
organizerAgreementPublicRouter.get('/public/:code', getPublicAgreement);
organizerAgreementPublicRouter.post('/:code/agree', agreeToPolicy);
organizerAgreementPublicRouter.post('/public/:code/agree', agreeToPolicy);

// Admin / Super Admin routes (Dynamic Feature Switchboard)
organizerAgreementAdminRouter.use(requireAuth, requireFeature('organizer_agreements'));
organizerAgreementAdminRouter.get('/', getAdminAgreements);
organizerAgreementAdminRouter.get('/:id', getAdminAgreementById);
organizerAgreementAdminRouter.post('/', createAgreement);
organizerAgreementAdminRouter.patch('/:id', updateAgreement);
organizerAgreementAdminRouter.delete('/:id', deleteAgreement);
