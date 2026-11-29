import { registrationTransferService } from './registration-transfer.service.js';
import { clearSubmissionsCache } from './registration.controller.js';
import { recordAuditLog } from '../../services/auditLog.service.js';

/**
 * Bulk Move / Transfer registrations across seminar dates
 */
export const bulkMoveSubmissions = async (req, res) => {
  const { inquiryIds, targetProgramId } = req.body;
  if (!Array.isArray(inquiryIds) || inquiryIds.length === 0 || !targetProgramId) {
    return res.status(400).json({ error: 'Inquiry IDs and target program ID are required.' });
  }

  try {
    const result = await registrationTransferService.transferSubmissions(inquiryIds, targetProgramId);
    clearSubmissionsCache();

    void recordAuditLog({
      req,
      res,
      category: 'REGISTRATION',
      action: 'REGISTRATIONS_BULK_TRANSFERRED',
      entityType: 'Registration',
      entityId: inquiryIds.slice(0, 5).join(','),
      eventId: targetProgramId,
      summary: `Transferred ${result.transferred.length} registration(s) to ${result.targetProgram.name}`,
      metadata: {
        targetProgramId,
        targetProgramName: result.targetProgram.name,
        inquiryIds: inquiryIds.slice(0, 100),
        transferredCount: result.transferred.length
      }
    });

    res.json({
      success: true,
      message: `Transferred ${result.transferred.length} submissions to ${result.targetProgram.name}.`,
      transferred: result.transferred
    });
  } catch (err) {
    console.error('[bulkMoveSubmissions] Error:', err);
    res.status(err.status || 500).json({ error: err.message || 'Server error moving submissions.' });
  }
};
