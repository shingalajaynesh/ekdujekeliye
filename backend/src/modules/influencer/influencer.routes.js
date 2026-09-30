import { Router } from 'express';
import { requireSuperAuth } from '../../middleware/auth.js';
import {
  listInfluencers,
  getInfluencerStats,
  getInfluencerById,
  createInfluencer,
  updateInfluencer,
  quickUpdateStatus,
  deleteInfluencer
} from './influencer.controller.js';

export const influencerRouter = Router();

// All influencer invitation video management endpoints strictly require Super Admin authorization
influencerRouter.use(requireSuperAuth);

influencerRouter.get('/', listInfluencers);
influencerRouter.get('/stats', getInfluencerStats);
influencerRouter.get('/:id', getInfluencerById);
influencerRouter.post('/', createInfluencer);
influencerRouter.put('/:id', updateInfluencer);
influencerRouter.patch('/:id/status', quickUpdateStatus);
influencerRouter.delete('/:id', deleteInfluencer);
