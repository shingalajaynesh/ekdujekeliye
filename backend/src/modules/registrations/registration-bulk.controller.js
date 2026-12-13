import { Registration } from '../../models/Registration.js';
import { Event } from '../../models/Event.js';
import { AuditLog } from '../../models/AuditLog.js';
import { clearSubmissionsCache } from './registration.controller.js';
import { getOct25Database } from '../../db/megaEventDb.js';
import { extractAuditActor, recordAuditLog } from '../../services/auditLog.service.js';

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
  const {
    inquiryIds,
    batchNumber,
    status,
    filename,
    programId,
    format,
    failedIds,
    totalAttempted,
    note,
    reexportedIds,
    duplicateOverrideConfirmed
  } = req.body;
  if (!Array.isArray(inquiryIds) || inquiryIds.length === 0) {
    return res.status(400).json({ error: 'No inquiry IDs provided.' });
  }

  try {
    const targetStatus = status === 'NOT_EXPORTED' ? 'NOT_EXPORTED' : 'EXPORTED';
    const hasExplicitBatch = batchNumber !== undefined && batchNumber !== null && Number.isFinite(Number(batchNumber));
    const resolvedBatchNumber = hasExplicitBatch ? Number(batchNumber) : Math.floor(Date.now() / 1000);
    const updatePayload = {
      frameExportStatus: targetStatus,
      frameExportedAt: targetStatus === 'EXPORTED' ? new Date() : null,
      frameExportBatch: targetStatus === 'EXPORTED' ? resolvedBatchNumber : null
    };

    const query = { inquiryId: { $in: inquiryIds } };
    if (targetStatus === 'EXPORTED') {
      // Security Guard: Physical print status can ONLY be marked EXPORTED for non-rejected paid attendees
      query.status = { $ne: 'rejected' };
      query.$or = [{ status: 'approved' }, { 'payment.status': 'captured' }];
    }

    const [result1, result2] = await Promise.all([
      Registration.updateMany(query, { $set: updatePayload }),
      getOct25Database().Registration.updateMany(query, { $set: updatePayload }).catch(() => ({ modifiedCount: 0 }))
    ]);
    clearSubmissionsCache();

    let effectiveEventId = programId && programId !== 'all' ? String(programId).trim() : null;
    if (!effectiveEventId && inquiryIds.length > 0) {
      const sample = await Registration.findOne({ inquiryId: inquiryIds[0] }).select('programId').lean()
        || await getOct25Database().Registration.findOne({ inquiryId: inquiryIds[0] }).select('programId').lean().catch(() => null);
      if (sample?.programId && sample.programId !== 'all') {
        effectiveEventId = sample.programId;
      }
    }

    const modifiedCount = (result1.modifiedCount || 0) + (result2.modifiedCount || 0) || inquiryIds.length;
    const normalizedFailedIds = Array.isArray(failedIds) ? failedIds.slice(0, 500) : [];
    const actor = extractAuditActor(req);
    const savedLog = await AuditLog.create({
      userId: actor.userId,
      actorUserId: actor.actorUserId,
      actorName: actor.actorName,
      actorPhone: actor.actorPhone,
      actorEmail: actor.actorEmail,
      role: actor.role,
      category: 'EXPORT',
      ...(effectiveEventId ? { eventId: effectiveEventId } : {}),
      action: targetStatus === 'NOT_EXPORTED' ? 'FRAME_BATCH_RESET' : 'FRAME_BATCH_EXPORT',
      entityType: 'FrameExportBatch',
      entityId: String(resolvedBatchNumber),
      summary: targetStatus === 'NOT_EXPORTED'
        ? `Reset frame export status for ${inquiryIds.length} registration(s)`
        : `Exported ${inquiryIds.length} frame(s) [${format || 'ZIP'}] (${filename || `Batch #${resolvedBatchNumber}`})`,
      method: req.method,
      path: req.originalUrl?.split('?')[0] || '',
      status: 'SUCCESS',
      metadata: {
        batchNumber: resolvedBatchNumber,
        status: targetStatus,
        filename: filename ? String(filename).slice(0, 180) : null,
        format: format ? String(format).slice(0, 16) : null,
        totalAttempted: Number.isFinite(Number(totalAttempted)) ? Number(totalAttempted) : inquiryIds.length,
        exportedCount: inquiryIds.length,
        modifiedCount,
        failedIds: normalizedFailedIds,
        inquiryIds: inquiryIds.slice(0, 3000),
        reexportedIds: Array.isArray(reexportedIds) ? reexportedIds.slice(0, 3000) : [],
        duplicateOverrideConfirmed: Boolean(duplicateOverrideConfirmed),
        note: note ? String(note).slice(0, 200) : null
      },
      ip: req.ip,
      userAgent: req.get('user-agent')
    }).catch((logErr) => {
      console.warn('[Registration Controller] Frame export AuditLog skipped:', logErr.message);
      return null;
    });
    if (res.locals) res.locals.auditRecorded = true;

    res.json({
      success: true,
      modifiedCount,
      batchNumber: resolvedBatchNumber,
      exportedAt: updatePayload.frameExportedAt,
      logId: savedLog ? String(savedLog._id) : null
    });
  } catch (err) {
    console.error('[Registration Controller] Error marking frames exported:', err);
    res.status(500).json({ error: 'Server error marking frames exported.' });
  }
};

export const getFrameExportLogs = async (req, res) => {
  try {
    const { programId, limit = 25 } = req.query;
    const safeLimit = Math.min(Math.max(1, Number(limit) || 25), 100);
    const query = { entityType: 'FrameExportBatch' };
    const userRole = req.user?.role || 'ADMIN';

    if (programId && programId !== 'all') {
      const pid = String(programId).trim();
      const matchedIds = new Set([pid]);
      const [primEv, octEv] = await Promise.all([
        Event.findOne({ $or: [{ id: pid }, { slug: pid }, { date: pid }] }).select('id slug date').lean().catch(() => null),
        getOct25Database().Event.findOne({ $or: [{ id: pid }, { slug: pid }, { date: pid }] }).select('id slug date').lean().catch(() => null)
      ]);
      [primEv, octEv].filter(Boolean).forEach((ev) => {
        if (ev.id) matchedIds.add(ev.id);
        if (ev.slug) matchedIds.add(ev.slug);
        if (ev.date) matchedIds.add(ev.date);
      });
      query.eventId = { $in: Array.from(matchedIds) };
    } else if (userRole === 'STAFF') {
      const [primStaff, octStaff] = await Promise.all([
        Event.find({ visibleToStaff: true }).select('id slug date').lean().catch(() => []),
        getOct25Database().Event.find({ visibleToStaff: true }).select('id slug date').lean().catch(() => [])
      ]);
      const allowedIds = Array.from(new Set([...primStaff, ...octStaff].flatMap((e) => [e.id, e.slug, e.date].filter(Boolean))));
      if (allowedIds.length === 0) {
        return res.json({ success: true, logs: [] });
      }
      query.eventId = { $in: allowedIds };
    } else if (userRole === 'EVENT_ADMIN') {
      const hiddenEvents = await Event.find({ visibleToAdmin: false }).select('id slug date').lean().catch(() => []);
      const hiddenIds = hiddenEvents.flatMap((e) => [e.id, e.slug, e.date].filter(Boolean));
      if (hiddenIds.length > 0) {
        query.eventId = { $nin: hiddenIds };
      }
    }

    const rawLogs = await AuditLog.find(query)
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .lean();

    const logs = rawLogs.map((log) => ({
      id: String(log._id),
      batchNumber: Number(log.metadata?.batchNumber || log.entityId) || null,
      action: log.action,
      eventId: log.eventId || null,
      status: log.metadata?.status || (log.action === 'FRAME_BATCH_RESET' ? 'NOT_EXPORTED' : 'EXPORTED'),
      filename: log.metadata?.filename || null,
      format: log.metadata?.format || null,
      exportedCount: Number(log.metadata?.exportedCount || 0),
      totalAttempted: Number(log.metadata?.totalAttempted || 0),
      modifiedCount: Number(log.metadata?.modifiedCount || 0),
      failedIds: Array.isArray(log.metadata?.failedIds) ? log.metadata.failedIds : [],
      inquiryIds: Array.isArray(log.metadata?.inquiryIds) ? log.metadata.inquiryIds : [],
      note: log.metadata?.note || null,
      actor: log.userId || 'admin',
      createdAt: log.createdAt
    }));

    res.json({ success: true, logs });
  } catch (err) {
    console.error('[Registration Controller] Error fetching frame export logs:', err);
    res.status(500).json({ error: 'Server error fetching frame export logs.' });
  }
};

export const bulkUpdateFrameAlignments = async (req, res) => {
  const { alignments } = req.body;
  if (!Array.isArray(alignments) || alignments.length === 0) {
    return res.status(400).json({ error: 'No alignments provided.' });
  }

  try {
    const adjustedAt = new Date();
    const ops = alignments.map((item) => ({
      updateOne: {
        filter: { inquiryId: item.inquiryId },
        update: {
          $set: {
            photoZoom: item.photoZoom,
            photoOffsetX: item.photoOffsetX,
            photoOffsetY: item.photoOffsetY,
            ...(item.photoRotate !== undefined ? { photoRotate: item.photoRotate } : {}),
            frameAdjusted: true,
            frameAdjustedAt: adjustedAt,
            invitationHash: null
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

/**
 * Pre-export duplicate / already-printed check against both current registration
 * print state and historical FrameExportBatch audit logs (respecting subsequent resets).
 */
export const checkFrameExportDuplicates = async (req, res) => {
  const rawIds = req.body?.inquiryIds;
  if (!Array.isArray(rawIds) || rawIds.length === 0) {
    return res.status(400).json({ error: 'No inquiry IDs provided.' });
  }

  const uniqueIds = Array.from(
    new Set(rawIds.map((id) => String(id || '').trim()).filter(Boolean))
  ).slice(0, 5000);

  try {
    const idSet = new Set(uniqueIds);
    const selectFields =
      'inquiryId husbandName wifeName surname frameExportStatus frameExportedAt frameExportBatch frameAdjusted couplePhoto photoThumbnailUrl';

    const [primaryDocs, oct25Docs, batchLogs] = await Promise.all([
      Registration.find({ inquiryId: { $in: uniqueIds }, isDeleted: { $ne: true } })
        .select(selectFields)
        .lean(),
      getOct25Database()
        .Registration.find({ inquiryId: { $in: uniqueIds }, isDeleted: { $ne: true } })
        .select(selectFields)
        .lean()
        .catch(() => []),
      AuditLog.find({
        entityType: 'FrameExportBatch',
        'metadata.inquiryIds': { $in: uniqueIds }
      })
        .sort({ createdAt: 1 })
        .select('action entityId metadata createdAt actorName userId')
        .lean()
    ]);

    const regMap = new Map();
    for (const doc of [...oct25Docs, ...primaryDocs]) {
      if (doc?.inquiryId) regMap.set(doc.inquiryId, doc);
    }

    const logHistoryMap = new Map();
    for (const log of batchLogs) {
      const logIds = Array.isArray(log.metadata?.inquiryIds) ? log.metadata.inquiryIds : [];
      const batchNum = Number(log.metadata?.batchNumber || log.entityId) || null;
      const isReset = log.action === 'FRAME_BATCH_RESET' || log.metadata?.status === 'NOT_EXPORTED';

      for (const id of logIds) {
        if (!idSet.has(id)) continue;
        const entry = logHistoryMap.get(id) || {
          activeInLogs: false,
          exportCount: 0,
          latestBatchNumber: null,
          latestFilename: null,
          latestExportedAt: null,
          latestActor: null,
          lastResetAt: null
        };

        if (isReset) {
          entry.activeInLogs = false;
          entry.lastResetAt = log.createdAt;
        } else {
          entry.activeInLogs = true;
          entry.exportCount += 1;
          entry.latestBatchNumber = batchNum;
          entry.latestFilename = log.metadata?.filename || entry.latestFilename || null;
          entry.latestExportedAt = log.createdAt;
          entry.latestActor = log.actorName || log.userId || 'admin';
        }
        logHistoryMap.set(id, entry);
      }
    }

    const duplicates = [];
    const freshIds = [];

    for (const id of uniqueIds) {
      const doc = regMap.get(id);
      const logInfo = logHistoryMap.get(id);
      const isPrintedOnDoc = Boolean(
        doc &&
          (doc.frameExportStatus === 'EXPORTED' ||
            (doc.frameExportStatus === 'MODIFIED' && Boolean(doc.frameExportedAt)))
      );
      const isExportedInLogs = Boolean(logInfo?.activeInLogs);

      if (isPrintedOnDoc || isExportedInLogs) {
        duplicates.push({
          inquiryId: id,
          husbandName: doc?.husbandName || '',
          wifeName: doc?.wifeName || '',
          surname: doc?.surname || '',
          couplePhoto: doc?.couplePhoto || '',
          photoThumbnailUrl: doc?.photoThumbnailUrl || '',
          frameExportStatus: doc?.frameExportStatus || (isExportedInLogs ? 'EXPORTED' : 'NOT_EXPORTED'),
          frameExportedAt: doc?.frameExportedAt || logInfo?.latestExportedAt || null,
          frameExportBatch: doc?.frameExportBatch || logInfo?.latestBatchNumber || null,
          frameAdjusted: Boolean(doc?.frameAdjusted) || doc?.frameExportStatus === 'MODIFIED',
          latestBatchNumber: logInfo?.latestBatchNumber || doc?.frameExportBatch || null,
          latestFilename: logInfo?.latestFilename || null,
          latestExportedAt: logInfo?.latestExportedAt || doc?.frameExportedAt || null,
          latestActor: logInfo?.latestActor || null,
          exportCount: Math.max(logInfo?.exportCount || 0, isPrintedOnDoc ? 1 : 0)
        });
      } else {
        freshIds.push(id);
      }
    }

    return res.json({
      success: true,
      totalChecked: uniqueIds.length,
      duplicatesCount: duplicates.length,
      freshCount: freshIds.length,
      freshIds,
      duplicates
    });
  } catch (err) {
    console.error('[Registration Controller] Error checking frame export duplicates:', err);
    return res.status(500).json({ error: 'Server error checking previous frame exports.' });
  }
};
