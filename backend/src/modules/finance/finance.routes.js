import { Router } from 'express';
import { getFinancialSummary, downloadAuditPdf } from './finance.controller.js';
import { requireFinanceAccess } from '../../middleware/auth.js';

export const financeRouter = Router();

// Financial Overview & Ledger accessible by Super Admin or Authorized Finance Admins
financeRouter.get('/overview', requireFinanceAccess, getFinancialSummary);
financeRouter.get('/summary', requireFinanceAccess, getFinancialSummary);
financeRouter.get('/audit-pdf', requireFinanceAccess, downloadAuditPdf);
financeRouter.get('/direct-audit-pdf', requireFinanceAccess, downloadAuditPdf);


