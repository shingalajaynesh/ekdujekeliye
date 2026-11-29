import fs from 'fs';
import path from 'path';
import { financeService } from './finance.service.js';
import { Event } from '../../models/Event.js';
import { recordAuditLog } from '../../services/auditLog.service.js';

export const getFinancialSummary = async (req, res) => {
  const { eventId, programId } = req.query;
  const targetId = eventId || programId;

  try {
    // If user is Event Admin, enforce event boundary containment
    if (req.user && req.user.role === 'EVENT_ADMIN') {
      const assigned = req.user.assignedEvents;
      if (Array.isArray(assigned) && assigned.length > 0 && !assigned.includes('all')) {
        if (targetId && targetId !== 'all') {
          const isDirectlyAssigned = assigned.includes(targetId) || assigned.some(a => String(a).toLowerCase() === String(targetId).toLowerCase());
          if (!isDirectlyAssigned) {
            const ev = await Event.findOne({ $or: [{ id: targetId }, { slug: targetId }] }).lean();
            const isMatch = ev && (assigned.includes(ev.id) || assigned.includes(ev.slug));
            if (!isMatch) {
              return res.status(403).json({ error: 'Access Denied: You are not assigned to this event.' });
            }
          }
        }
        const summary = await financeService.getFinancialOverview(targetId, assigned);
        return res.json({
          success: true,
          summary,
          ...summary
        });
      }
    }

    const summary = await financeService.getFinancialOverview(targetId);
    res.json({
      success: true,
      summary,
      ...summary
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error retrieving financial overview.' });
  }
};

export const downloadAuditPdf = async (req, res) => {
  const isDirectOnly = req.query.type === 'direct' || req.query.scope === 'direct' || req.path.includes('direct');

  const candidatePaths = isDirectOnly ? [
    'C:/Users/jayne/Downloads/EkDujeKeLiye_Direct_Banks_And_PhonePe_Audit_Report.pdf',
    'C:/Users/jayne/Downloads/EkDujeKeLiye_Oct25_Direct_Collection_Audit_Report.pdf',
    'C:/Users/jayne/.gemini/antigravity-ide/brain/e850c742-ab64-4c83-be6b-8fe7b85fd32e/EkDujeKeLiye_Direct_Banks_And_PhonePe_Audit_Report.pdf'
  ] : [
    'C:/Users/jayne/Downloads/EkDujeKeLiye_Oct25_Financial_Audit_Report.pdf',
    'C:/Users/jayne/.gemini/antigravity-ide/brain/e850c742-ab64-4c83-be6b-8fe7b85fd32e/EkDujeKeLiye_Oct25_Financial_Audit_Report.pdf',
    'C:/Users/jayne/.gemini/antigravity-ide/brain/58d4ac0c-fe72-4e1b-8520-71be6430cf86/EkDujeKeLiye_Oct25_Financial_Audit_Report.pdf'
  ];

  const fileName = isDirectOnly 
    ? 'EkDujeKeLiye_Direct_Banks_And_PhonePe_Audit_Report.pdf'
    : 'EkDujeKeLiye_Oct25_Financial_Audit_Report.pdf';

  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      void recordAuditLog({
        req,
        res,
        category: 'EXPORT',
        action: 'EXPORT_FINANCE_AUDIT_PDF',
        entityType: 'FinanceReport',
        entityId: fileName,
        summary: `Downloaded financial audit PDF (${fileName})`,
        metadata: { format: 'PDF', filename: fileName, isDirectOnly }
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      return fs.createReadStream(p).pipe(res);
    }
  }

  return res.status(404).json({ error: 'Audit PDF not found. Please compile the audit report first.' });
};


