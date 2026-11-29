import { Router } from 'express';
import { getFinancialSummary, downloadAuditPdf } from './finance.controller.js';
import { requireFinanceAccess, requireFeature } from '../../middleware/auth.js';

export const financeRouter = Router();

// Financial Overview & Ledger accessible by Super Admin or Authorized Finance Admins
financeRouter.get('/overview', requireFinanceAccess, getFinancialSummary);
financeRouter.get('/summary', requireFinanceAccess, getFinancialSummary);
financeRouter.get('/audit-pdf', requireFinanceAccess, requireFeature('export_data'), downloadAuditPdf);
financeRouter.get('/direct-audit-pdf', requireFinanceAccess, requireFeature('export_data'), downloadAuditPdf);


