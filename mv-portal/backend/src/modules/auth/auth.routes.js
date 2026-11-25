import { Router } from 'express';
import { requireMvAuth, requireMvRole } from '../../middleware/auth.js';
import { login, logout, getMe, getUsers, postUser, patchUser } from './auth.controller.js';

export const authRouter = Router();

authRouter.post('/login', login);
authRouter.post('/logout', logout);
authRouter.get('/me', requireMvAuth, getMe);

authRouter.get('/users', requireMvAuth, requireMvRole('OWNER'), getUsers);
authRouter.post('/users', requireMvAuth, requireMvRole('OWNER'), postUser);
authRouter.patch('/users/:id', requireMvAuth, requireMvRole('OWNER'), patchUser);
