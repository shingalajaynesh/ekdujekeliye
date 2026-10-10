import express from 'express';
import { requireAuth } from '../../middleware/auth.js';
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

// Admin protected endpoints
team100AdminRouter.get('/members', requireAuth, getTeam100Members);
team100AdminRouter.get('/members/:id/registrations', requireAuth, getTeam100MemberRegistrations);
team100AdminRouter.post('/members', requireAuth, createTeam100Member);
team100AdminRouter.patch('/members/:id', requireAuth, updateTeam100Member);
team100AdminRouter.delete('/members/:id', requireAuth, deleteTeam100Member);
