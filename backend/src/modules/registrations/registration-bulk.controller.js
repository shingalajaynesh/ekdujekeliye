import { Registration } from '../../models/Registration.js';
import { clearSubmissionsCache } from './registration.controller.js';

export const bulkUpdateAttendance = async (req, res) => {
  const { inquiryIds, attendance } = req.body;
  if (!Array.isArray(inquiryIds) || inquiryIds.length === 0) {
    return res.status(400).json({ error: 'No inquiry IDs provided.' });
  }

  try {
    await Registration.updateMany(
      { inquiryId: { $in: inquiryIds } },
      { $set: { attendance: attendance || 'present', attendanceMarkedAt: new Date() } }
    );
    clearSubmissionsCache();
    res.json({ success: true, count: inquiryIds.length });
  } catch (err) {
    res.status(500).json({ error: 'Server error updating bulk attendance.' });
  }
};

export const attendanceByAbsentees = async (req, res) => {
  const { programId, absentInquiryIds = [] } = req.body;
  if (!programId) {
    return res.status(400).json({ error: 'Program ID is required.' });
  }

  try {
    const absenteesSet = new Set(absentInquiryIds.map((s) => String(s).trim().toUpperCase()));

    // Mark absentees
    if (absentInquiryIds.length > 0) {
      await Registration.updateMany(
        { programId, inquiryId: { $in: Array.from(absenteesSet) } },
        { $set: { attendance: 'absent', attendanceMarkedAt: new Date() } }
      );
    }

    // Mark all other approved couples in this program as present
    await Registration.updateMany(
      { programId, status: 'approved', inquiryId: { $nin: Array.from(absenteesSet) }, isDeleted: { $ne: true } },
      { $set: { attendance: 'present', attendanceMarkedAt: new Date() } }
    );

    clearSubmissionsCache();
    res.json({ success: true, message: 'Attendance processed successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Server error processing absentees attendance.' });
  }
};

export const bulkDeleteSubmissions = async (req, res) => {
  const { inquiryIds } = req.body;
  if (!Array.isArray(inquiryIds) || inquiryIds.length === 0) {
    return res.status(400).json({ error: 'No inquiry IDs provided.' });
  }

  try {
    await Registration.updateMany(
      { inquiryId: { $in: inquiryIds } },
      { $set: { isDeleted: true } }
    );
    clearSubmissionsCache();
    res.json({ success: true, count: inquiryIds.length });
  } catch (err) {
    res.status(500).json({ error: 'Server error deleting submissions.' });
  }
};

export const markFramesExported = async (req, res) => {
  const { inquiryIds, batchNumber, status } = req.body;
  if (!Array.isArray(inquiryIds) || inquiryIds.length === 0) {
    return res.status(400).json({ error: 'No inquiry IDs provided.' });
  }

  try {
    const targetStatus = status === 'NOT_EXPORTED' ? 'NOT_EXPORTED' : 'EXPORTED';
    const updatePayload = {
      frameExportStatus: targetStatus,
      frameExportedAt: targetStatus === 'EXPORTED' ? new Date() : null
    };
    if (batchNumber !== undefined) {
      updatePayload.frameExportBatch = Number(batchNumber);
    }

    const query = { inquiryId: { $in: inquiryIds } };
    if (targetStatus === 'EXPORTED') {
      // Security Guard: Physical print status can ONLY be marked EXPORTED for paid attendees
      query.$or = [{ status: 'approved' }, { 'payment.status': 'captured' }];
    }

    const result = await Registration.updateMany(query, { $set: updatePayload });
    clearSubmissionsCache();

    res.json({
      success: true,
      modifiedCount: result.modifiedCount || inquiryIds.length,
      exportedAt: updatePayload.frameExportedAt
    });
  } catch (err) {
    console.error('[Registration Controller] Error marking frames exported:', err);
    res.status(500).json({ error: 'Server error marking frames exported.' });
  }
};

export const bulkUpdateFrameAlignments = async (req, res) => {
  const { alignments } = req.body;
  if (!Array.isArray(alignments) || alignments.length === 0) {
    return res.status(400).json({ error: 'No alignments provided.' });
  }

  try {
    const ops = alignments.map((item) => ({
      updateOne: {
        filter: { inquiryId: item.inquiryId },
        update: {
          $set: {
            photoZoom: item.photoZoom,
            photoOffsetX: item.photoOffsetX,
            photoOffsetY: item.photoOffsetY,
            ...(item.photoRotate !== undefined ? { photoRotate: item.photoRotate } : {}),
            frameExportStatus: 'MODIFIED'
          }
        }
      }
    }));

    const result = await Registration.bulkWrite(ops, { ordered: false });
    clearSubmissionsCache();
    res.json({
      success: true,
      modifiedCount: result.modifiedCount || alignments.length
    });
  } catch (err) {
    console.error('[Registration Controller] Error bulk updating frame alignments:', err);
    res.status(500).json({ error: 'Server error bulk updating frame alignments.' });
  }
};
