import express from 'express';
import { requireAuth, requireFeature } from '../../middleware/auth.js';
import {
  getPublicScoreboard,
  getAmbassadorByCode,
  getTeam100Members,
  createTeam100Member,
  updateTeam100Member,
  deleteTeam100Member,
  getTeam100MemberRegistrations
} from './team100.controller.js';

export const team100PublicRouter = express.Router();
export const team100AdminRouter = express.Router();

// Public race track scoreboard (No auth needed)
team100PublicRouter.get('/scoreboard', getPublicScoreboard);
team100PublicRouter.get('/ambassador/:code', getAmbassadorByCode);

// Admin protected endpoints (Dynamic Feature Switchboard)
team100AdminRouter.use(requireAuth, requireFeature('team100'));
team100AdminRouter.get('/members', getTeam100Members);
team100AdminRouter.get('/members/:id/registrations', getTeam100MemberRegistrations);
team100AdminRouter.post('/members', createTeam100Member);
team100AdminRouter.patch('/members/:id', updateTeam100Member);
team100AdminRouter.delete('/members/:id', deleteTeam100Member);
