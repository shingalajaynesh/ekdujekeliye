import { Router } from 'express';
import { requireMvAuth, requireMvRole } from '../../middleware/auth.js';
import {
  list,
  calendar,
  conflicts,
  getOne,
  create,
  update,
  addPayment,
  deletePayment,
  addFollowUp,
  logMessage,
  remove,
  financeSummary
} from './booking.controller.js';

export const bookingRouter = Router();

bookingRouter.use(requireMvAuth);

bookingRouter.get('/calendar', calendar);
bookingRouter.get('/finance-summary', requireMvRole('OWNER', 'ACCOUNTS'), financeSummary);
bookingRouter.post('/check-conflicts', requireMvRole('OWNER', 'BOOKING_OPS'), conflicts);

bookingRouter.get('/', list);
bookingRouter.post('/', requireMvRole('OWNER', 'BOOKING_OPS'), create);
bookingRouter.get('/:id', getOne);
bookingRouter.patch('/:id', update); // Service enforces MEDIA_DESIGN ops-only restriction
bookingRouter.delete('/:id', requireMvRole('OWNER'), remove);

bookingRouter.post('/:id/payments', requireMvRole('OWNER', 'BOOKING_OPS', 'ACCOUNTS'), addPayment);
bookingRouter.delete('/:id/payments/:paymentId', requireMvRole('OWNER', 'ACCOUNTS'), deletePayment);

bookingRouter.post('/:id/follow-ups', requireMvRole('OWNER', 'BOOKING_OPS'), addFollowUp);
bookingRouter.post('/:id/message-logs', logMessage);
