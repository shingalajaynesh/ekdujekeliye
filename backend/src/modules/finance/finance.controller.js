import { financeService } from './finance.service.js';
import { Event } from '../../models/Event.js';
import { recordAuditLog } from '../../services/auditLog.service.js';
import { buildFinanceAuditPdf } from './financeAuditPdf.service.js';

/**
 * Event scope for finance reads. EVENT_ADMIN accounts are held to their assigned events;
 * returns { targetId, allowed } or { denied: true }.
 */
async function resolveFinanceScope(req) {
  const { eventId, programId } = req.query;
  const targetId = eventId || programId;
  if (req.user && req.user.role === 'EVENT_ADMIN') {
    const assigned = req.user.assignedEvents;
    if (Array.isArray(assigned) && assigned.length > 0 && !assigned.includes('all')) {
      if (targetId && targetId !== 'all') {
        const isDirectlyAssigned = assigned.includes(targetId) || assigned.some(a => String(a).toLowerCase() === String(targetId).toLowerCase());
        if (!isDirectlyAssigned) {
          const ev = await Event.findOne({ $or: [{ id: targetId }, { slug: targetId }] }).lean();
          const isMatch = ev && (assigned.includes(ev.id) || assigned.includes(ev.slug));
          if (!isMatch) return { denied: true };
        }
      }
      return { targetId, allowed: assigned };
    }
  }
  return { targetId, allowed: null };
}

export const getFinancialSummary = async (req, res) => {
  try {
    const scope = await resolveFinanceScope(req);
    if (scope.denied) return res.status(403).json({ error: 'Access Denied: You are not assigned to this event.' });
    const summary = await financeService.getFinancialOverview(scope.targetId, scope.allowed);
    res.json({
      success: true,
      summary,
      ...summary
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error retrieving financial overview.' });
  }
};

/** Audit PDF built live from the ledger for the selected event (or all events in the caller's scope). */
export const downloadAuditPdf = async (req, res) => {
  const isDirectOnly = req.query.type === 'direct' || req.query.scope === 'direct' || req.path.includes('direct');
  try {
    const scope = await resolveFinanceScope(req);
    if (scope.denied) return res.status(403).json({ error: 'Access Denied: You are not assigned to this event.' });

    const summary = await financeService.getFinancialOverview(scope.targetId, scope.allowed);
    const isSingle = scope.targetId && scope.targetId !== 'all';
    const ev = isSingle ? (summary.eventBreakdown || []).find((e) => e.eventId === scope.targetId) : null;
    const scopeLabel = ev
      ? [ev.name, ev.date, ev.city].filter(Boolean).join(' · ')
      : (isSingle ? String(scope.targetId) : 'All events in your access');

    const pdf = await buildFinanceAuditPdf(summary, {
      directOnly: isDirectOnly,
      scopeLabel,
      generatedBy: req.user?.name || req.user?.phone || req.user?.role || ''
    });

    const day = new Date().toISOString().slice(0, 10);
    const safeScope = String(isSingle ? scope.targetId : 'all-events').replace(/[^a-z0-9_-]/gi, '');
    const fileName = `EkDujeKeLiye_Finance_Audit_${safeScope}${isDirectOnly ? '_Direct' : ''}_${day}.pdf`;

    void recordAuditLog({
      req,
      res,
      category: 'EXPORT',
      action: 'EXPORT_FINANCE_AUDIT_PDF',
      entityType: 'FinanceReport',
      entityId: fileName,
      summary: `Downloaded financial audit PDF (${fileName})`,
      metadata: { format: 'PDF', filename: fileName, isDirectOnly, eventId: scope.targetId || 'all' }
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(pdf);
  } catch (err) {
    console.error('[finance] audit PDF failed:', err?.message);
    return res.status(500).json({ error: 'Could not build the audit PDF.' });
  }
};
