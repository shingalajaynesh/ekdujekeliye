import { Registration } from '../../models/Registration.js';
import { clearSubmissionsCache } from './registration.controller.js';
import { getOct25Database } from '../../db/megaEventDb.js';

export const bulkUpdateAttendance = async (req, res) => {
  const { inquiryIds, attendance } = req.body;
  if (!Array.isArray(inquiryIds) || inquiryIds.length === 0) {
    return res.status(400).json({ error: 'No inquiry IDs provided.' });
  }

  try {
    await Promise.all([
      Registration.updateMany(
        { inquiryId: { $in: inquiryIds } },
        { $set: { attendance: attendance || 'present', attendanceMarkedAt: new Date() } }
      ),
      getOct25Database().Registration.updateMany(
        { inquiryId: { $in: inquiryIds } },
        { $set: { attendance: attendance || 'present', attendanceMarkedAt: new Date() } }
      ).catch(() => {})
    ]);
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
    const isOct25 = programId === 'prog-25oct-mega-seminar-2026' || programId?.includes('25oct');
    const TargetReg = isOct25 ? getOct25Database().Registration : Registration;
    const absenteesSet = new Set(absentInquiryIds.map((s) => String(s).trim().toUpperCase()));

    // Mark absentees
    if (absentInquiryIds.length > 0) {
      await TargetReg.updateMany(
        { programId, inquiryId: { $in: Array.from(absenteesSet) } },
        { $set: { attendance: 'absent', attendanceMarkedAt: new Date() } }
      );
    }

    // Mark all other approved couples in this program as present
    await TargetReg.updateMany(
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
    await Promise.all([
      Registration.updateMany(
        { inquiryId: { $in: inquiryIds } },
        { $set: { isDeleted: true } }
      ),
      getOct25Database().Registration.updateMany(
        { inquiryId: { $in: inquiryIds } },
        { $set: { isDeleted: true } }
      ).catch(() => {})
    ]);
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

    const [result1, result2] = await Promise.all([
      Registration.updateMany(query, { $set: updatePayload }),
      getOct25Database().Registration.updateMany(query, { $set: updatePayload }).catch(() => ({ modifiedCount: 0 }))
    ]);
    clearSubmissionsCache();

    res.json({
      success: true,
      modifiedCount: (result1.modifiedCount || 0) + (result2.modifiedCount || 0) || inquiryIds.length,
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

    const [result1, result2] = await Promise.all([
      Registration.bulkWrite(ops, { ordered: false }),
      getOct25Database().Registration.bulkWrite(ops, { ordered: false }).catch(() => ({ modifiedCount: 0 }))
    ]);
    clearSubmissionsCache();
    res.json({
      success: true,
      modifiedCount: (result1.modifiedCount || 0) + (result2.modifiedCount || 0) || alignments.length
    });
  } catch (err) {
    console.error('[Registration Controller] Error bulk updating frame alignments:', err);
    res.status(500).json({ error: 'Server error bulk updating frame alignments.' });
  }
};
