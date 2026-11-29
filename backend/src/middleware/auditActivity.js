import { recordAuditLog } from '../services/auditLog.service.js';

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function inferAuditClassification(req) {
  const path = String(req.originalUrl || req.path || '').split('?')[0].toLowerCase();

  if (path.includes('/staff-users')) {
    return { category: 'ACCESS_CONTROL', entityType: 'StaffUser' };
  }
  if (path.includes('/book-orders') || path.includes('/api/book')) {
    return { category: 'BOOK_ORDER', entityType: 'BookOrder' };
  }
  if (path.includes('/scanner') || path.includes('/staff/events/') && path.includes('/checkin')) {
    return { category: 'SCANNER', entityType: 'Scanner' };
  }
  if (path.includes('/whatsapp/campaigns') || path.includes('/broadcast')) {
    return { category: 'WHATSAPP', entityType: 'BroadcastCampaign' };
  }
  if (path.includes('/whatsapp/conversations')) {
    return { category: 'WHATSAPP', entityType: 'WhatsappConversation' };
  }
  if (path.includes('/whatsapp')) {
    return { category: 'WHATSAPP', entityType: 'WhatsappMessage' };
  }
  if (path.includes('/vip-links') || path.includes('/vip-request') || path.includes('/vip')) {
    return { category: 'VIP', entityType: 'VipPass' };
  }
  if (path.includes('/free-seats')) {
    return { category: 'VIP', entityType: 'FreeSeatLink' };
  }
  if (path.includes('/registrations') || path.includes('/submissions')) {
    return { category: 'REGISTRATION', entityType: 'Registration' };
  }
  if (path.includes('/events') || path.includes('/programs')) {
    return { category: 'EVENT', entityType: 'Event' };
  }
  if (path.includes('/finance') || path.includes('/promo-codes')) {
    return { category: 'FINANCE', entityType: 'Finance' };
  }
  if (path.includes('/feedback')) {
    return { category: 'FEEDBACK', entityType: 'Feedback' };
  }
  if (path.includes('/activities')) {
    return { category: 'ACTIVITY', entityType: 'CoupleActivity' };
  }
  if (path.includes('/team100')) {
    return { category: 'MARKETING', entityType: 'Team100' };
  }
  if (path.includes('/tracking-links')) {
    return { category: 'MARKETING', entityType: 'TrackingLink' };
  }
  if (path.includes('/event-cards')) {
    return { category: 'CONTENT', entityType: 'EventCard' };
  }
  if (path.includes('/bio-links')) {
    return { category: 'CONTENT', entityType: 'BioLink' };
  }
  if (path.includes('/organizer-agreements')) {
    return { category: 'AGREEMENT', entityType: 'OrganizerAgreement' };
  }
  if (path.includes('/influencers')) {
    return { category: 'MARKETING', entityType: 'Influencer' };
  }
  if (path.includes('/archive') || path.includes('/media')) {
    return { category: 'STORAGE', entityType: 'MediaArchive' };
  }
  if (path.includes('/settings') || path.includes('/system') || path.includes('/backups')) {
    return { category: 'SETTINGS', entityType: 'SystemSetting' };
  }

  return { category: 'SYSTEM', entityType: 'AdminRequest' };
}

function shouldAutoAuditRequest(req, statusCode) {
  const path = String(req.originalUrl || req.path || '').split('?')[0].toLowerCase();

  // Never log audit endpoints themselves or read-only health/auth checks
  if (
    path.startsWith('/api/admin/audit') ||
    path.startsWith('/api/auth/me') ||
    path.startsWith('/api/health') ||
    path.startsWith('/api/whatsapp/webhook') ||
    path.startsWith('/api/payments/webhook')
  ) {
    return false;
  }

  // Always audit authenticated admin/staff mutations or export/download GETs or denied requests
  const isAuthenticatedOperator = Boolean(
    req.user?.authenticated && ['STAFF', 'EVENT_ADMIN', 'SUPER_ADMIN'].includes(req.user.role)
  );
  if (!isAuthenticatedOperator) {
    return false;
  }

  if (MUTATION_METHODS.has(req.method)) return true;
  if (statusCode === 403) return true;
  if (req.method === 'GET' && (path.includes('/export') || path.includes('/audit-pdf') || path.includes('/download'))) {
    return true;
  }

  return false;
}

/**
 * Automatic Micro-Activity Express Middleware.
 * Captures any authenticated Staff/Admin/SuperAdmin mutation, export, or 403 denial
 * that was not already recorded by a specialized controller-level audit call.
 */
export function auditActivityMiddleware(req, res, next) {
  const startTime = Date.now();

  res.on('finish', () => {
    if (res.locals?.auditRecorded) return;
    if (!shouldAutoAuditRequest(req, res.statusCode)) return;

    const durationMs = Date.now() - startTime;
    const cleanPath = String(req.originalUrl || req.path || '').split('?')[0];
    const { category, entityType } = inferAuditClassification(req);
    const isDenied = res.statusCode === 401 || res.statusCode === 403;
    const isFailed = res.statusCode >= 400;

    const actionSlug = `${req.method}_${cleanPath.replace(/^\/api\//, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').toUpperCase()}`.slice(0, 90);
    const entityId = String(
      req.params?.inquiryId ||
      req.params?.orderId ||
      req.params?.id ||
      req.body?.inquiryId ||
      req.body?.orderId ||
      req.query?.eventId ||
      req.query?.programId ||
      'batch'
    );

    const isExportGet = req.method === 'GET' && (cleanPath.includes('export') || cleanPath.includes('audit-pdf') || cleanPath.includes('download'));
    const resolvedCategory = isExportGet ? 'EXPORT' : category;
    const summaryPrefix = isDenied ? 'Denied' : (isFailed ? 'Failed' : (isExportGet ? 'Exported' : req.method));

    void recordAuditLog({
      req,
      category: resolvedCategory,
      action: isDenied ? `ACCESS_DENIED_${actionSlug}` : actionSlug,
      entityType,
      entityId,
      summary: `${summaryPrefix} ${cleanPath}${entityId && entityId !== 'batch' ? ` (${entityId})` : ''}`,
      status: isDenied ? 'DENIED' : (isFailed ? 'FAILED' : 'SUCCESS'),
      durationMs,
      metadata: {
        httpStatus: res.statusCode,
        query: req.query && Object.keys(req.query).length > 0 ? req.query : undefined,
        bodyKeys: req.body && typeof req.body === 'object' ? Object.keys(req.body).slice(0, 25) : undefined
      }
    });
  });

  next();
}
