import { Router } from 'express';
import { requireMvAuth, requireMvRole } from '../../middleware/auth.js';
import { list, getOne, create, patchStatus, downloadPdf } from './invoice.controller.js';

export const invoiceRouter = Router();

invoiceRouter.use(requireMvAuth);
invoiceRouter.use(requireMvRole('OWNER', 'ACCOUNTS', 'BOOKING_OPS'));

invoiceRouter.get('/', list);
invoiceRouter.post('/', requireMvRole('OWNER', 'ACCOUNTS'), create);
invoiceRouter.get('/:id', getOne);
invoiceRouter.patch('/:id/status', requireMvRole('OWNER', 'ACCOUNTS'), patchStatus);
invoiceRouter.get('/:id/pdf', downloadPdf);
