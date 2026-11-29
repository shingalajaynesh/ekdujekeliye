import { AuditLog } from '../../models/AuditLog.js';
import { StaffUser } from '../../models/StaffUser.js';
import { recordAuditLog } from '../../services/auditLog.service.js';

function escapeRegex(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildAuditFilter(queryParams = {}) {
  const {
    userId,
    actorUserId,
    actorPhone,
    actorKey,
    category,
    action,
    eventId,
    status,
    search,
    startDate,
    endDate
  } = queryParams;

  const andConditions = [];

  // Single-user filter matches across actorUserId, userId, actorPhone, actorEmail for complete timeline
  const targetActor = actorKey || actorUserId || userId || actorPhone;
  if (targetActor && targetActor !== 'all') {
    const raw = String(targetActor).trim();
    const digits = raw.replace(/\D/g, '').slice(-10);
    const actorOr = [
      { actorUserId: raw },
      { userId: raw },
      { actorEmail: raw.toLowerCase() }
    ];
    if (digits.length === 10) {
      actorOr.push(
        { actorPhone: digits },
        { userId: digits },
        { userId: `91${digits}` },
        { 'metadata.actorPhone': digits }
      );
    }
    andConditions.push({ $or: actorOr });
  }

  if (category && category !== 'ALL' && category !== 'all') {
    andConditions.push({ category: String(category).toUpperCase() });
  }

  if (action && action !== 'ALL' && action !== 'all') {
    andConditions.push({ action: String(action).toUpperCase() });
  }

  if (status && status !== 'ALL' && status !== 'all') {
    andConditions.push({ status: String(status).toUpperCase() });
  }

  if (eventId && eventId !== 'all' && eventId !== 'ALL') {
    andConditions.push({ eventId: String(eventId).trim() });
  }

  if (startDate || endDate) {
    const range = {};
    if (startDate) {
      const s = String(startDate).includes('T') ? new Date(startDate) : new Date(`${startDate}T00:00:00+05:30`);
      if (!Number.isNaN(s.getTime())) range.$gte = s;
    }
    if (endDate) {
      const e = String(endDate).includes('T') ? new Date(endDate) : new Date(`${endDate}T23:59:59.999+05:30`);
      if (!Number.isNaN(e.getTime())) range.$lte = e;
    }
    if (Object.keys(range).length > 0) {
      andConditions.push({ createdAt: range });
    }
  }

  if (search && String(search).trim()) {
    const safeRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
    andConditions.push({
      $or: [
        { summary: safeRegex },
        { action: safeRegex },
        { entityId: safeRegex },
        { entityType: safeRegex },
        { actorName: safeRegex },
        { actorPhone: safeRegex },
        { actorEmail: safeRegex },
        { userId: safeRegex },
        { eventId: safeRegex },
        { ip: safeRegex },
        { 'metadata.filename': safeRegex },
        { 'metadata.inquiryId': safeRegex },
        { 'metadata.recipientPhone': safeRegex },
        { 'metadata.details': safeRegex }
      ]
    });
  }

  return andConditions.length === 0
    ? {}
    : (andConditions.length === 1 ? andConditions[0] : { $and: andConditions });
}

/**
 * POST /api/admin/audit/track
 * Record frontend-triggered micro-actions (CSV/PDF/ZIP exports, wa.me clicks, copy links).
 */
export async function trackClientAuditActivity(req, res) {
  try {
    const {
      category = 'EXPORT',
      action = 'CLIENT_ACTION',
      entityType = 'ClientExport',
      entityId = 'batch',
      eventId = null,
      summary = '',
      metadata = {}
    } = req.body || {};

    const doc = await recordAuditLog({
      req,
      res,
      category: String(category).toUpperCase(),
      action: String(action).toUpperCase(),
      entityType: String(entityType),
      entityId: String(entityId || 'batch'),
      eventId,
      summary: summary || `${action} on ${entityType}`,
      method: 'UI_ACTION',
      path: String(metadata?.route || req.headers?.referer || '/admin').slice(0, 200),
      status: 'SUCCESS',
      metadata
    });

    return res.json({ success: true, id: doc ? String(doc._id) : null });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to record client activity.' });
  }
}

/**
 * GET /api/admin/audit/logs
 * Super Admin paginated micro-activity explorer with summary counts.
 */
export async function getUserAuditLogs(req, res) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 40));
    const skip = (page - 1) * limit;

    // Resolve user record if staffUserId passed so we match all identifiers (userId, phone, email)
    let resolvedActorKey = req.query.actorKey || req.query.actorUserId || req.query.userId || req.query.actorPhone || null;
    const filterParams = { ...req.query };

    if (req.query.staffUserId && req.query.staffUserId !== 'all') {
      const staff = await StaffUser.findById(req.query.staffUserId).select('phone email').lean().catch(() => null);
      if (staff) {
        const orTerms = [{ actorUserId: String(staff._id) }, { userId: String(staff._id) }];
        if (staff.phone) {
          orTerms.push({ actorPhone: staff.phone }, { userId: staff.phone }, { userId: `91${staff.phone}` });
        }
        if (staff.email) {
          orTerms.push({ actorEmail: staff.email }, { userId: staff.email });
        }
        delete filterParams.actorKey;
        delete filterParams.actorUserId;
        delete filterParams.userId;
        delete filterParams.actorPhone;
        resolvedActorKey = null;
        filterParams._staffOrTerms = orTerms;
      }
    }

    const baseQuery = buildAuditFilter(filterParams);
    let finalQuery = baseQuery;
    if (filterParams._staffOrTerms) {
      finalQuery = Object.keys(baseQuery).length > 0
        ? { $and: [baseQuery, { $or: filterParams._staffOrTerms }] }
        : { $or: filterParams._staffOrTerms };
    } else if (resolvedActorKey) {
      finalQuery = baseQuery;
    }

    const [logs, total, categoryStats] = await Promise.all([
      AuditLog.find(finalQuery)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(finalQuery),
      AuditLog.aggregate([
        { $match: finalQuery },
        {
          $group: {
            _id: { category: '$category', status: '$status' },
            count: { $sum: 1 }
          }
        }
      ]).catch(() => [])
    ]);

    const summaryStats = {
      totalActions: total,
      exportsCount: 0,
      registrationsCount: 0,
      passesWhatsappCount: 0,
      bookOrdersCount: 0,
      scannerCount: 0,
      authCount: 0,
      deniedFailedCount: 0
    };

    for (const row of categoryStats || []) {
      const cat = String(row._id?.category || '').toUpperCase();
      const st = String(row._id?.status || '').toUpperCase();
      const cnt = Number(row.count || 0);
      if (cat === 'EXPORT') summaryStats.exportsCount += cnt;
      if (cat === 'REGISTRATION') summaryStats.registrationsCount += cnt;
      if (cat === 'PASS' || cat === 'WHATSAPP' || cat === 'VIP') summaryStats.passesWhatsappCount += cnt;
      if (cat === 'BOOK_ORDER') summaryStats.bookOrdersCount += cnt;
      if (cat === 'SCANNER') summaryStats.scannerCount += cnt;
      if (cat === 'AUTH') summaryStats.authCount += cnt;
      if (st === 'DENIED' || st === 'FAILED') summaryStats.deniedFailedCount += cnt;
    }

    const mappedLogs = logs.map((l) => ({
      id: String(l._id),
      userId: l.userId,
      actorUserId: l.actorUserId || null,
      actorName: l.actorName || l.metadata?.actorName || l.userId || 'System',
      actorPhone: l.actorPhone || l.metadata?.actorPhone || '',
      actorEmail: l.actorEmail || '',
      role: l.role || 'SYSTEM',
      category: l.category || 'SYSTEM',
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId,
      eventId: l.eventId || null,
      summary: l.summary || l.metadata?.details || `${l.action} (${l.entityType}: ${l.entityId})`,
      method: l.method || '',
      path: l.path || '',
      status: l.status || 'SUCCESS',
      location: l.location || l.metadata?.location || '',
      ip: l.ip || '',
      userAgent: l.userAgent || '',
      requestId: l.requestId || '',
      durationMs: l.durationMs ?? null,
      metadata: l.metadata || {},
      createdAt: l.createdAt
    }));

    return res.json({
      success: true,
      logs: mappedLogs,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit) || 1,
      summary: summaryStats
    });
  } catch (err) {
    console.error('[getUserAuditLogs Error]:', err);
    return res.status(500).json({ error: err.message || 'Server error fetching audit logs.' });
  }
}

/**
 * GET /api/admin/audit/logs/export
 * Export filtered micro-activity logs as CSV (Super Admin only).
 */
export async function exportUserAuditLogs(req, res) {
  try {
    const query = buildAuditFilter(req.query);
    const logs = await AuditLog.find(query)
      .sort({ createdAt: -1 })
      .limit(2000)
      .lean();

    const csvEscape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Timestamp (IST)',
      'Actor Name',
      'Actor Phone',
      'Actor Email',
      'Role',
      'Category',
      'Action',
      'Status',
      'Summary',
      'Entity Type',
      'Entity ID',
      'Event ID',
      'IP Address',
      'Location',
      'Path'
    ];

    const rows = logs.map((l) => {
      const ist = l.createdAt
        ? new Intl.DateTimeFormat('en-IN', {
            timeZone: 'Asia/Kolkata',
            dateStyle: 'medium',
            timeStyle: 'medium'
          }).format(new Date(l.createdAt))
        : '';
      return [
        csvEscape(ist),
        csvEscape(l.actorName || l.metadata?.actorName || l.userId),
        csvEscape(l.actorPhone || ''),
        csvEscape(l.actorEmail || ''),
        csvEscape(l.role || ''),
        csvEscape(l.category || ''),
        csvEscape(l.action || ''),
        csvEscape(l.status || 'SUCCESS'),
        csvEscape(l.summary || l.metadata?.details || ''),
        csvEscape(l.entityType || ''),
        csvEscape(l.entityId || ''),
        csvEscape(l.eventId || ''),
        csvEscape(l.ip || ''),
        csvEscape(l.location || l.metadata?.location || ''),
        csvEscape(l.path || '')
      ].join(',');
    });

    const csv = `\uFEFF${headers.join(',')}\n${rows.join('\n')}`;

    await recordAuditLog({
      req,
      res,
      category: 'EXPORT',
      action: 'EXPORT_AUDIT_LOGS_CSV',
      entityType: 'AuditLog',
      entityId: `count:${logs.length}`,
      summary: `Exported ${logs.length} micro-activity audit logs as CSV`,
      metadata: {
        format: 'CSV',
        exportedCount: logs.length,
        filters: req.query
      }
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="EDKL_Micro_Activity_Logs_${new Date().toISOString().split('T')[0]}.csv"`);
    return res.send(csv);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to export audit logs.' });
  }
}
