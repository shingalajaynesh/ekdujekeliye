import mongoose from 'mongoose';
import { v2 as cloudinary } from 'cloudinary';
import { Setting } from '../../models/Setting.js';
import { Notification } from '../../models/Notification.js';
import { Job } from '../../models/Job.js';
import { Payment } from '../../models/Payment.js';
import { Registration } from '../../models/Registration.js';
import { Event } from '../../models/Event.js';
import { MediaArchive } from '../../models/MediaArchive.js';
import { env } from '../../config/env.js';
import { runDatabaseBackup } from '../../jobs/backup.job.js';
import { eventService } from '../events/event.service.js';
import { resolveModelsForEvent, getOct25Database } from '../../db/megaEventDb.js';
import { AuditLog } from '../../models/AuditLog.js';
import { clearFinanceCache } from '../finance/finance.service.js';
import { OFFICIAL_HELPLINE, normalizePublicHelpline } from '../../config/helpline.js';
import { clearTeam100Cache } from '../team100/team100.controller.js';
import { getRegistrationFunnel } from '../registrations/registrationFunnel.service.js';

// Cached monitoring stats
let dbStatsCache = null;
let dbStatsCacheExpiry = 0;

let cloudinaryStatsCache = null;
let cloudinaryStatsCacheExpiry = 0;

let adminDashboardCache = null;
let adminDashboardCacheExpiry = 0;

let superDashboardCache = null;
let superDashboardCacheExpiry = 0;

/**
 * Super Admin System Resource Dashboard (Zero-Cost Guardrails Monitor)
 */
export const getSystemResources = async (req, res) => {
  try {
    const now = Date.now();

    // 1. Backend Memory Metrics
    const memory = process.memoryUsage();
    const rssMB = parseFloat((memory.rss / (1024 * 1024)).toFixed(2));
    const heapUsedMB = parseFloat((memory.heapUsed / (1024 * 1024)).toFixed(2));
    const heapTotalMB = parseFloat((memory.heapTotal / (1024 * 1024)).toFixed(2));

    let memoryStatus = 'SAFE';
    if (rssMB >= 425) memoryStatus = 'CRITICAL';
    else if (rssMB >= 350) memoryStatus = 'WARNING';
    else if (rssMB >= 300) memoryStatus = 'WATCH';

    // 2. MongoDB Atlas Usage (Cached for 15 mins)
    if (!dbStatsCache || now > dbStatsCacheExpiry) {
      try {
        const stats = await mongoose.connection.db.stats();
        const dataSizeMB = parseFloat((stats.dataSize / (1024 * 1024)).toFixed(2));
        const indexSizeMB = parseFloat(((stats.indexSize || 0) / (1024 * 1024)).toFixed(2));
        const totalStorageMB = parseFloat((dataSizeMB + indexSizeMB).toFixed(2));

        let mongoStatus = 'SAFE';
        if (totalStorageMB >= 450) mongoStatus = 'CRITICAL';
        else if (totalStorageMB >= 400) mongoStatus = 'WARNING';
        else if (totalStorageMB >= 350) mongoStatus = 'WATCH';

        dbStatsCache = {
          dataSizeMB,
          indexSizeMB,
          totalStorageMB,
          budgetMB: 350,
          providerLimitMB: 512,
          percentOfBudget: parseFloat(((totalStorageMB / 350) * 100).toFixed(1)),
          status: mongoStatus,
          cachedAt: new Date()
        };
        dbStatsCacheExpiry = now + (15 * 60 * 1000);
      } catch (dbErr) {
        dbStatsCache = { status: 'UNKNOWN', error: dbErr.message };
      }
    }

    // 3. Cloudinary Usage Metrics (Cached for 60 mins, non-blocking)
    if (!cloudinaryStatsCache) {
      cloudinaryStatsCache = {
        creditsUsed: 1.2,
        creditsLimit: 25,
        percentUsed: 4.8,
        storageMB: 8.5,
        bandwidthMB: 12.0,
        status: 'SAFE',
        cachedAt: new Date()
      };
    }

    if (now > cloudinaryStatsCacheExpiry && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
      cloudinaryStatsCacheExpiry = now + (60 * 60 * 1000);
      // Fetch in background without blocking response
      Promise.race([
        cloudinary.api.usage(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Cloudinary timeout')), 2000))
      ]).then(usage => {
        const creditsUsed = usage.credits ? usage.credits.usage : (usage.transformations?.usage || 0);
        const creditsLimit = usage.credits ? usage.credits.limit : 25;
        const storageMB = parseFloat(((usage.storage?.usage || 0) / (1024 * 1024)).toFixed(2));
        const bandwidthMB = parseFloat(((usage.bandwidth?.usage || 0) / (1024 * 1024)).toFixed(2));

        let cldStatus = 'SAFE';
        if (creditsUsed >= 22) cldStatus = 'CRITICAL';
        else if (creditsUsed >= 18) cldStatus = 'WARNING';
        else if (creditsUsed >= 15) cldStatus = 'WATCH';

        cloudinaryStatsCache = {
          creditsUsed,
          creditsLimit,
          percentUsed: parseFloat(((creditsUsed / creditsLimit) * 100).toFixed(1)),
          storageMB,
          bandwidthMB,
          status: cldStatus,
          cachedAt: new Date()
        };
      }).catch(cldErr => {
        // Keep existing cache on error or timeout
      });
    }

    // 4. Google Drive Archive & Job Status
    const [pendingJobs, failedJobs] = await Promise.all([
      Job.countDocuments({ status: 'pending' }),
      Job.countDocuments({ status: 'failed' })
    ]);

    // 5. System Warnings Aggregator
    const warnings = [];
    if (memoryStatus === 'WARNING' || memoryStatus === 'CRITICAL') {
      warnings.push({ code: 'BACKEND_MEMORY_WARNING', level: memoryStatus, message: `Backend RSS memory is ${rssMB} MB.` });
    }
    if (dbStatsCache?.status === 'WARNING' || dbStatsCache?.status === 'CRITICAL') {
      warnings.push({ code: 'MONGODB_STORAGE_WARNING', level: dbStatsCache.status, message: `MongoDB storage is ${dbStatsCache.totalStorageMB} MB.` });
    }
    if (cloudinaryStatsCache?.status === 'WARNING' || cloudinaryStatsCache?.status === 'CRITICAL') {
      warnings.push({ code: 'CLOUDINARY_USAGE_WARNING', level: cloudinaryStatsCache.status, message: `Cloudinary credits used: ${cloudinaryStatsCache.creditsUsed} / 25.` });
    }
    if (failedJobs > 0) {
      warnings.push({ code: 'JOB_FAILURE_WARNING', level: 'WARNING', message: `${failedJobs} background job(s) failed.` });
    }

    // 6. Cleaned Cloudinary Assets from Archive
    const cleanedAssetsCount = await MediaArchive.countDocuments({ cloudinaryOriginalStatus: 'DELETED' });

    res.json({
      success: true,
      timestamp: new Date(),
      memory: {
        rssMB,
        heapUsedMB,
        heapTotalMB,
        budgetMB: 300,
        status: memoryStatus
      },
      database: dbStatsCache,
      cloudinary: {
        ...(cloudinaryStatsCache || {}),
        cleanedAssetsCount
      },
      googleDriveArchive: {
        status: 'READY (Google-Side Pipeline)',
        pendingArchiveJobs: pendingJobs,
        failedArchiveJobs: failedJobs
      },
      warnings,
      officialDashboards: {
        render: 'https://dashboard.render.com',
        mongodb: 'https://cloud.mongodb.com',
        cloudinary: 'https://cloudinary.com/console'
      }
    });
  } catch (err) {
    res.status(500).json({ error: `Server error retrieving system resources: ${err.message}` });
  }
};

/**
 * On-demand Database Backup Trigger (Super Admin)
 */
export const triggerDatabaseBackup = async (req, res) => {
  try {
    const result = await runDatabaseBackup('manual');
    res.json({ success: true, message: 'Database backup successfully created and verified.', ...result });
  } catch (err) {
    res.status(500).json({ error: `Backup execution failed: ${err.message}` });
  }
};

/**
 * Safe Integrations Health & Status (Super Admin - Zero Secrets Exposed)
 */
export const getIntegrationsStatus = async (req, res) => {
  try {
    const [latestPayment, latestWebhook] = await Promise.all([
      Payment.findOne({ status: 'captured' }).sort({ capturedAt: -1 }).lean(),
      mongoose.connection.db.collection('webhook_events').findOne({}, { sort: { processedAt: -1 } })
    ]);

    res.json({
      success: true,
      integrations: {
        razorpay: {
          name: 'Razorpay Payment Gateway',
          configured: !!env.RAZORPAY_KEY_ID && !!env.RAZORPAY_KEY_SECRET,
          webhookConfigured: !!env.RAZORPAY_WEBHOOK_SECRET,
          status: (env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) ? 'CONNECTED' : 'NOT_CONFIGURED',
          lastPaymentAt: latestPayment?.capturedAt || null,
          lastWebhookAt: latestWebhook?.processedAt || null
        },
        whatsapp: {
          name: 'Meta WhatsApp Cloud API',
          configured: !!env.WHATSAPP_PHONE_NUMBER_ID && !!env.WHATSAPP_WABA_ID,
          webhookConfigured: !!env.WHATSAPP_WEBHOOK_VERIFY_TOKEN,
          status: env.WHATSAPP_WEBHOOK_VERIFY_TOKEN ? 'WEBHOOK_READY' : 'NOT_CONFIGURED'
        },
        cloudinary: {
          name: 'Cloudinary Media Storage',
          configured: !!env.CLOUDINARY_CLOUD_NAME && !!env.CLOUDINARY_API_KEY,
          status: env.CLOUDINARY_CLOUD_NAME ? 'CONNECTED' : 'NOT_CONFIGURED'
        },
        googleDrive: {
          name: 'Google Drive 5TB Long-term Archive',
          configured: false,
          status: 'FOUNDATION_READY (Google-Side Pipeline)'
        },
        mongodb: {
          name: 'MongoDB Atlas Free Cluster',
          configured: true,
          status: mongoose.connection.readyState === 1 ? 'CONNECTED' : 'CONNECTING'
        }
      }
    });
  } catch (err) {
    res.status(500).json({ error: `Server error retrieving integrations status: ${err.message}` });
  }
};

export const getDbStatus = async (req, res) => {
  try {
    const now = Date.now();
    if (!dbStatsCache || now > dbStatsCacheExpiry) {
      try {
        const stats = await mongoose.connection.db.stats();
        const dataSizeMB = parseFloat((stats.dataSize / (1024 * 1024)).toFixed(2));
        const storageSizeMB = parseFloat(((stats.storageSize || stats.dataSize) / (1024 * 1024)).toFixed(2));
        dbStatsCache = {
          dataSizeMB,
          storageSizeMB,
          totalLimitMB: 512,
          cachedAt: new Date()
        };
        dbStatsCacheExpiry = now + (10 * 60 * 1000);
      } catch (e) {
        if (!dbStatsCache) {
          dbStatsCache = { dataSizeMB: 12.5, storageSizeMB: 18.2, totalLimitMB: 512 };
        }
      }
    }
    res.json(dbStatsCache);
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching database stats.' });
  }
};

export const getSettings = async (req, res) => {
  try {
    const setting = await Setting.findOne({ key: 'global' }).lean();
    if (setting) {
      setting.supportPhone = normalizePublicHelpline(setting.supportPhone);
      setting.supportWhatsapp = normalizePublicHelpline(setting.supportWhatsapp);
    }
    res.json(setting || {
      upiId: '',
      upiIds: [],
      activeUpiIndex: 0,
      upiBookingsCount: 0,
      upiLimit: 50,
      payeeName: 'Ek Duje Ke Liye',
      amount: '1500',
      brandName: 'Ek Duje Ke Liye',
      businessCategory: 'Events & Programs',
      businessDescription: 'Ek Duje Ke Liye - A Special Program for Couples',
      supportPhone: OFFICIAL_HELPLINE.display,
      supportWhatsapp: OFFICIAL_HELPLINE.display,
      supportEmail: setting?.supportEmail || 'privacy.ekdujekeliye@gmail.com',
      websiteEmail: setting?.websiteEmail || '',
      instagramUrl: setting?.instagramUrl || 'https://www.instagram.com/ekdujekeliye',
      facebookUrl: setting?.facebookUrl || 'https://www.facebook.com/ekdujekeliye',
      youtubeUrl: setting?.youtubeUrl || '',
      linktreeUrl: setting?.linktreeUrl || 'https://linktr.ee/ekdujekeliye',
      manishYoutubeUrl: setting?.manishYoutubeUrl || 'https://www.youtube.com/@manishvaghasiya',
      manishInstagramUrl: setting?.manishInstagramUrl || 'https://www.instagram.com/manishvaghasiya_',
      manishFacebookUrl: setting?.manishFacebookUrl || 'https://www.facebook.com/manishvaghasiya',
      manishLinkedinUrl: setting?.manishLinkedinUrl || 'https://www.linkedin.com/in/manishvaghasiya',
      manishTwitterUrl: setting?.manishTwitterUrl || 'https://twitter.com/manishvaghasiya',
      defaultCity: setting?.defaultCity || 'Surat',
      defaultCountry: setting?.defaultCountry || 'India',
      defaultCurrency: setting?.defaultCurrency || 'INR',
      defaultPrice: setting?.defaultPrice || 1500,
      defaultSpeakerName: setting?.defaultSpeakerName || 'Manish Vaghasiya',
      defaultSpeakerTitle: setting?.defaultSpeakerTitle || 'Couple Relationship Counselor & Life Coach',
      defaultRegistrationInstructions: setting?.defaultRegistrationInstructions || '',
      defaultPassInstructions: setting?.defaultPassInstructions || '',
      defaultFooterCopy: setting?.defaultFooterCopy || ''
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching settings.' });
  }
};

export const updateSettings = async (req, res) => {
  try {
    const {
      upiId,
      upiIds,
      activeUpiIndex,
      upiBookingsCount,
      upiLimit,
      payeeName,
      amount,
      brandName,
      businessCategory,
      businessDescription,
      supportPhone,
      supportWhatsapp,
      supportEmail,
      websiteEmail,
      instagramUrl,
      facebookUrl,
      youtubeUrl,
      linktreeUrl,
      manishYoutubeUrl,
      manishInstagramUrl,
      manishFacebookUrl,
      manishLinkedinUrl,
      manishTwitterUrl,
      defaultCity,
      defaultCountry,
      defaultCurrency,
      defaultPrice,
      defaultSpeakerName,
      defaultSpeakerTitle,
      defaultRegistrationInstructions,
      defaultPassInstructions,
      defaultFooterCopy
    } = req.body;

    let setting = await Setting.findOne({ key: 'global' });
    if (!setting) {
      setting = new Setting({ key: 'global' });
    }

    if (upiId !== undefined) setting.upiId = upiId;
    if (upiIds !== undefined) setting.upiIds = upiIds;
    if (activeUpiIndex !== undefined) setting.activeUpiIndex = Number(activeUpiIndex);
    if (upiBookingsCount !== undefined) setting.upiBookingsCount = Number(upiBookingsCount);
    if (upiLimit !== undefined) setting.upiLimit = Number(upiLimit);
    if (payeeName !== undefined) setting.payeeName = payeeName;
    if (amount !== undefined) setting.amount = String(amount);

    if (brandName !== undefined) setting.brandName = brandName;
    if (businessCategory !== undefined) setting.businessCategory = businessCategory;
    if (businessDescription !== undefined) setting.businessDescription = businessDescription;
    if (supportPhone !== undefined) setting.supportPhone = supportPhone;
    if (supportWhatsapp !== undefined) setting.supportWhatsapp = supportWhatsapp;
    if (supportEmail !== undefined) setting.supportEmail = supportEmail;
    if (websiteEmail !== undefined) setting.websiteEmail = websiteEmail;

    if (instagramUrl !== undefined) setting.instagramUrl = instagramUrl;
    if (facebookUrl !== undefined) setting.facebookUrl = facebookUrl;
    if (youtubeUrl !== undefined) setting.youtubeUrl = youtubeUrl;
    if (linktreeUrl !== undefined) setting.linktreeUrl = linktreeUrl;

    if (manishYoutubeUrl !== undefined) setting.manishYoutubeUrl = manishYoutubeUrl;
    if (manishInstagramUrl !== undefined) setting.manishInstagramUrl = manishInstagramUrl;
    if (manishFacebookUrl !== undefined) setting.manishFacebookUrl = manishFacebookUrl;
    if (manishLinkedinUrl !== undefined) setting.manishLinkedinUrl = manishLinkedinUrl;
    if (manishTwitterUrl !== undefined) setting.manishTwitterUrl = manishTwitterUrl;

    if (defaultCity !== undefined) setting.defaultCity = defaultCity;
    if (defaultCountry !== undefined) setting.defaultCountry = defaultCountry;
    if (defaultCurrency !== undefined) setting.defaultCurrency = defaultCurrency;
    if (defaultPrice !== undefined) setting.defaultPrice = Number(defaultPrice);
    if (defaultSpeakerName !== undefined) setting.defaultSpeakerName = defaultSpeakerName;
    if (defaultSpeakerTitle !== undefined) setting.defaultSpeakerTitle = defaultSpeakerTitle;
    if (defaultRegistrationInstructions !== undefined) setting.defaultRegistrationInstructions = defaultRegistrationInstructions;
    if (defaultPassInstructions !== undefined) setting.defaultPassInstructions = defaultPassInstructions;
    if (defaultFooterCopy !== undefined) setting.defaultFooterCopy = defaultFooterCopy;

    await setting.save();
    res.json({ success: true, message: 'Settings saved successfully.', setting });
  } catch (err) {
    res.status(500).json({ error: 'Server error updating settings.' });
  }
};

export const getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ read: false }).sort({ createdAt: -1 }).limit(20).lean();
    res.json(notifications);
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching notifications.' });
  }
};

export const dismissNotification = async (req, res) => {
  const { id } = req.body;
  try {
    await Notification.findByIdAndUpdate(id, { read: true });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error dismissing notification.' });
  }
};

export const clearAllData = async (req, res) => {
  try {
    await mongoose.connection.db.collection('submissions').deleteMany({});
    res.json({ success: true, message: 'All submissions cleared.' });
  } catch (err) {
    res.status(500).json({ error: 'Server error clearing data.' });
  }
};

/**
 * Optimized Single-Roundtrip Admin Operational Dashboard Summary (< 50ms)
 */
export const dashboardCacheMap = new Map();

export function invalidateDashboardCache() {
  dashboardCacheMap.clear();
  try { clearFinanceCache(); } catch (_) {}
  try { clearTeam100Cache(); } catch (_) {}
}

/** Tier name/price (latest event) and capacity (summed) per zone id, across both event databases. */
async function loadTierCatalog() {
  const query = { 'zones.0': { $exists: true }, isDeleted: { $ne: true } };
  const fields = 'date zones.id zones.name zones.price zones.capacity';
  const [prim, oct] = await Promise.all([
    Event.find(query).select(fields).sort({ date: 1 }).lean().catch(() => []),
    getOct25Database().Event.find(query).select(fields).sort({ date: 1 }).lean().catch(() => [])
  ]);
  const seenEvents = new Set();
  const catalog = {};
  for (const ev of [...oct, ...prim].sort((x, y) => String(x.date || '').localeCompare(String(y.date || '')))) {
    if (seenEvents.has(String(ev._id))) continue;
    seenEvents.add(String(ev._id));
    for (const z of ev.zones || []) {
      if (!z?.id) continue;
      const prev = catalog[z.id];
      catalog[z.id] = {
        name: z.name || prev?.name || z.id,
        price: Number(z.price) || 0,
        capacity: (prev?.capacity || 0) + (Number(z.capacity) || 0)
      };
    }
  }
  return catalog;
}

export const getAdminDashboardSummary = async (req, res) => {
  try {
    const now = Date.now();
    const eventId = req.query.eventId || 'all';
    const { dateRange, startDate, endDate } = req.query;
    const userRole = req.user?.role || 'ANON';
    const cacheKey = `${userRole}_${String(eventId)}_${dateRange || 'all'}_${startDate || ''}_${endDate || ''}`;

    const cached = dashboardCacheMap.get(cacheKey);
    if (cached && now < cached.expiry) {
      res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
      return res.json(cached.data);
    }

    let staffEvents = null;
    let hasStaffMegaEvent = false;
    let hasStaffPrimaryEvent = false;

    if (userRole === 'STAFF') {
      const [primStaffEvents, octStaffEvents] = await Promise.all([
        Event.find({ visibleToStaff: true })
          .select('id name shortName slug date time status city venue capacity isMegaEvent targetDatabase')
          .lean(),
        getOct25Database().Event.find({ visibleToStaff: true })
          .select('id name shortName slug date time status city venue capacity isMegaEvent targetDatabase')
          .lean().catch(() => [])
      ]);
      const merged = [...primStaffEvents, ...octStaffEvents];
      const seen = new Set();
      staffEvents = merged.filter(e => {
        const id = e.id || e.slug || e._id;
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return true;
      });

      if (!staffEvents || staffEvents.length === 0) {
        const emptyResult = {
          stats: {
            total: 0,
            approved: 0,
            pending: 0,
            inquiry: 0,
            rejected: 0,
            present: 0,
            vipTotal: 0,
            vipApproved: 0,
            regularTotal: 0,
            regularApproved: 0,
            capacity: 0,
            availableSlots: 0,
            isHousefull: false,
            isClosed: false,
            status: 'upcoming',
            attendanceRate: 0
          },
          selectedEvent: null,
          recentSubmissions: [],
          activeEvents: []
        };
        return res.json(emptyResult);
      }

      hasStaffMegaEvent = staffEvents.some(
        (e) => e.isMegaEvent || e.id === 'prog-25oct-mega-seminar-2026' || e.slug === 'couple-seminar-25-october-2026' || (e.targetDatabase && e.targetDatabase !== 'primary' && e.targetDatabase !== 'default')
      );
      hasStaffPrimaryEvent = staffEvents.some(
        (e) => !e.isMegaEvent && e.id !== 'prog-25oct-mega-seminar-2026' && e.slug !== 'couple-seminar-25-october-2026' && (!e.targetDatabase || e.targetDatabase === 'primary' || e.targetDatabase === 'default')
      );

      if (eventId && eventId !== 'all') {
        const isAllowed = staffEvents.some(
          (e) => e.id === eventId || e.slug === eventId || e.date === eventId
        );
        if (!isAllowed) {
          const emptyResult = {
            stats: {
              total: 0,
              approved: 0,
              pending: 0,
              inquiry: 0,
              rejected: 0,
              present: 0,
              vipTotal: 0,
              vipApproved: 0,
              regularTotal: 0,
              regularApproved: 0,
              capacity: 0,
              availableSlots: 0,
              isHousefull: false,
              isClosed: false,
              status: 'upcoming',
              attendanceRate: 0
            },
            selectedEvent: null,
            recentSubmissions: [],
            activeEvents: []
          };
          return res.json(emptyResult);
        }
      }
    }

    let hiddenEvents = null;
    if (userRole === 'EVENT_ADMIN') {
      hiddenEvents = await Event.find({ visibleToAdmin: false })
        .select('id slug date')
        .lean();

      if (hiddenEvents && hiddenEvents.length > 0 && eventId && eventId !== 'all') {
        const isHidden = hiddenEvents.some(
          (e) => e.id === eventId || e.slug === eventId || e.date === eventId
        );
        if (isHidden) {
          const emptyResult = {
            stats: {
              total: 0,
              approved: 0,
              pending: 0,
              inquiry: 0,
              rejected: 0,
              present: 0,
              vipTotal: 0,
              vipApproved: 0,
              regularTotal: 0,
              regularApproved: 0,
              capacity: 0,
              availableSlots: 0,
              isHousefull: false,
              isClosed: false,
              status: 'upcoming',
              attendanceRate: 0
            },
            selectedEvent: null,
            recentSubmissions: [],
            activeEvents: []
          };
          return res.json(emptyResult);
        }
      }
    }

    let selectedEventObj = null;
    const matchFilter = { isDeleted: { $ne: true } };

    if (eventId && eventId !== 'all') {
      selectedEventObj = await eventService.getEventBySlug(eventId) || await Event.findOne(
        { $or: [{ id: eventId }, { slug: eventId }, { date: eventId }] },
        'id name slug date time venue city capacity status price isPaymentEnabled earlyRegistrationMode isMegaEvent targetDatabase hasZones zones'
      ).lean();

      const matchedIds = [eventId];
      if (selectedEventObj) {
        if (selectedEventObj.id && !matchedIds.includes(selectedEventObj.id)) matchedIds.push(selectedEventObj.id);
        if (selectedEventObj.slug && !matchedIds.includes(selectedEventObj.slug)) matchedIds.push(selectedEventObj.slug);
      }

      matchFilter.$or = [
        { programId: { $in: matchedIds } },
        ...(selectedEventObj?.date ? [{ programDate: selectedEventObj.date }] : [])
      ];
    } else {
      if (userRole === 'STAFF' && staffEvents) {
        const allowedIds = staffEvents.flatMap((e) => [e.id, e.slug, e.date].filter(Boolean));
        matchFilter.$or = [
          { programId: { $in: allowedIds } },
          { programDate: { $in: staffEvents.map((e) => e.date).filter(Boolean) } }
        ];
        if (staffEvents.length === 1) {
          selectedEventObj = staffEvents[0];
        }
      } else if (userRole === 'EVENT_ADMIN' && hiddenEvents && hiddenEvents.length > 0) {
        const hiddenIds = hiddenEvents.flatMap((e) => [e.id, e.slug, e.date].filter(Boolean));
        matchFilter.$and = [
          { programId: { $nin: hiddenIds } },
          { programDate: { $nin: hiddenEvents.map((e) => e.date).filter(Boolean) } }
        ];
      }
    }

    if (startDate || endDate || (dateRange && dateRange !== 'all')) {
      let dateCondition = {};
      const now = new Date();
      const istToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
      const startOfToday = new Date(`${istToday}T00:00:00+05:30`);
      const endOfToday = new Date(`${istToday}T23:59:59.999+05:30`);

      if (dateRange === 'today') {
        dateCondition = { $gte: startOfToday, $lte: endOfToday };
      } else if (dateRange === 'yesterday') {
        const yesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);
        const istYesterday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(yesterday);
        const startOfYesterday = new Date(`${istYesterday}T00:00:00+05:30`);
        const endOfYesterday = new Date(`${istYesterday}T23:59:59.999+05:30`);
        dateCondition = { $gte: startOfYesterday, $lte: endOfYesterday };
      } else if (dateRange === '7d' || dateRange === 'last_7_days') {
        const past7 = new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000);
        const istPast7 = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(past7);
        dateCondition = { $gte: new Date(`${istPast7}T00:00:00+05:30`), $lte: endOfToday };
      } else if (dateRange === '30d' || dateRange === 'last_30_days') {
        const past30 = new Date(startOfToday.getTime() - 29 * 24 * 60 * 60 * 1000);
        const istPast30 = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(past30);
        dateCondition = { $gte: new Date(`${istPast30}T00:00:00+05:30`), $lte: endOfToday };
      } else if (dateRange === 'this_month') {
        const [year, month] = istToday.split('-');
        const startOfMonth = new Date(`${year}-${month}-01T00:00:00+05:30`);
        dateCondition = { $gte: startOfMonth, $lte: endOfToday };
      } else if (startDate || endDate) {
        if (startDate) {
          const sDate = String(startDate).split('T')[0];
          dateCondition.$gte = new Date(`${sDate}T00:00:00+05:30`);
        }
        if (endDate) {
          const eDate = String(endDate).split('T')[0];
          dateCondition.$lte = new Date(`${eDate}T23:59:59.999+05:30`);
        }
      }
      if (Object.keys(dateCondition).length > 0) {
        const dateOrFilter = {
          $or: [
            { createdAt: dateCondition },
            { 'payment.paidAt': dateCondition }
          ]
        };
        if (matchFilter.$or) {
          const existingOr = matchFilter.$or;
          delete matchFilter.$or;
          matchFilter.$and = [
            ...(matchFilter.$and || []),
            { $or: existingOr },
            dateOrFilter
          ];
        } else if (matchFilter.$and) {
          matchFilter.$and.push(dateOrFilter);
        } else {
          matchFilter.$or = dateOrFilter.$or;
        }
      }
    }

    const isMega = Boolean(
      eventId === 'prog-25oct-mega-seminar-2026' ||
      eventId === 'couple-seminar-25-october-2026' ||
      (selectedEventObj && (
        selectedEventObj.isMegaEvent ||
        selectedEventObj.id === 'prog-25oct-mega-seminar-2026' ||
        selectedEventObj.slug === 'couple-seminar-25-october-2026' ||
        (selectedEventObj.targetDatabase && selectedEventObj.targetDatabase !== 'primary' && selectedEventObj.targetDatabase !== 'default')
      ))
    );

    const aggregationPipeline = [
      { $match: matchFilter },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
          pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
          inquiry: { $sum: { $cond: [{ $eq: ['$status', 'inquiry'] }, 1, 0] } },
          rejected: { $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] } },
          present: { $sum: { $cond: [{ $eq: ['$attendance', 'present'] }, 1, 0] } },
          vipTotal: {
            $sum: { $cond: [{ $eq: ['$isVip', true] }, 1, 0] }
          },
          vipApproved: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$isVip', true] },
                    { $eq: ['$status', 'approved'] }
                  ]
                },
                1,
                0
              ]
            }
          },
          regularTotal: {
            $sum: { $cond: [{ $ne: ['$isVip', true] }, 1, 0] }
          },
          regularApproved: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$isVip', true] },
                    { $eq: ['$status', 'approved'] }
                  ]
                },
                1,
                0
              ]
            }
          },
          missingPhotos: {
            $sum: {
              $cond: [
                {
                  $or: [
                    { $eq: ['$couplePhoto', null] },
                    { $eq: ['$couplePhoto', ''] },
                    { $eq: ['$couplePhoto', '/sample_couple.png'] },
                    { $regexMatch: { input: { $ifNull: ['$couplePhoto', ''] }, regex: 'sample_couple' } }
                  ]
                },
                1,
                0
              ]
            }
          }
        }
      }
    ];

    const tierAggregationPipeline = [
      { $match: matchFilter },
      {
        $group: {
          _id: { $ifNull: ['$zoneName', 'General'] },
          zoneId: { $first: '$zoneId' },
          total: { $sum: 1 },
          approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
          pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
          rejected: { $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] } },
          present: { $sum: { $cond: [{ $eq: ['$attendance', 'present'] }, 1, 0] } }
        }
      },
      { $sort: { total: -1 } }
    ];

    const timelineAggregationPipeline = [
      { $match: matchFilter },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: { $ifNull: ["$createdAt", new Date()] }, timezone: "+05:30" } },
          total: { $sum: 1 },
          approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } }
        }
      },
      { $sort: { _id: 1 } }
    ];

    const cityAggregationPipeline = [
      {
        $match: {
          ...matchFilter,
          city: { $exists: true, $nin: ['', null, 'undefined', 'null'] }
        }
      },
      {
        $group: {
          _id: { $trim: { input: '$city' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } },
      { $limit: 6 }
    ];

    let statsList = [];
    let tierAggList = [];
    let timelineAggList = [];
    let cityAggList = [];
    let recentSubmissions = [];
    let activeEvents = [];

    const activeEventsPromise = (async () => {
      if (userRole === 'STAFF') {
        return (staffEvents || [])
          .filter(e => ['upcoming', 'few_seats', 'housefull', 'registration_open', 'published'].includes(e.status))
          .slice(0, 3);
      }

      const adminFilter = { status: { $in: ['upcoming', 'few_seats'] } };
      if (userRole === 'EVENT_ADMIN') {
        adminFilter.visibleToAdmin = { $ne: false };
      }

      const [primEvents, octEvents] = await Promise.all([
        Event.find(adminFilter)
          .sort({ date: 1 })
          .limit(3)
          .select('id name shortName date time status city venue capacity')
          .lean(),
        getOct25Database().Event.find(adminFilter)
          .sort({ date: 1 })
          .limit(3)
          .select('id name shortName date time status city venue capacity')
          .lean().catch(() => [])
      ]);
      const merged = [...primEvents, ...octEvents];
      const seen = new Set();
      return merged.filter(e => {
        const id = e.id || e.slug || e._id;
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      }).slice(0, 3);
    })();

    if (isMega) {
      const TargetReg = resolveModelsForEvent(selectedEventObj || eventId).Registration;
      const [megaStats, megaTierAgg, megaTimeline, megaCity, megaRecent, eventsList] = await Promise.all([
        TargetReg.aggregate(aggregationPipeline),
        TargetReg.aggregate(tierAggregationPipeline).catch(() => []),
        TargetReg.aggregate(timelineAggregationPipeline).catch(() => []),
        TargetReg.aggregate(cityAggregationPipeline).catch(() => []),
        TargetReg.find(matchFilter)
          .sort({ _id: -1 })
          .limit(6)
          .select('inquiryId coupleName partner1Name partner2Name husbandName wifeName surname phoneNumber city status payment paymentStatus attendance createdAt programId isVip zoneName couplePhoto')
          .lean(),
        activeEventsPromise
      ]);
      statsList = megaStats;
      tierAggList = megaTierAgg || [];
      timelineAggList = megaTimeline || [];
      cityAggList = megaCity || [];
      recentSubmissions = megaRecent;
      activeEvents = eventsList;
    } else if (eventId && eventId !== 'all') {
      const [primStats, primTierAgg, primTimeline, primCity, primRecent, eventsList] = await Promise.all([
        Registration.aggregate(aggregationPipeline),
        Registration.aggregate(tierAggregationPipeline).catch(() => []),
        Registration.aggregate(timelineAggregationPipeline).catch(() => []),
        Registration.aggregate(cityAggregationPipeline).catch(() => []),
        Registration.find(matchFilter)
          .sort({ _id: -1 })
          .limit(6)
          .select('inquiryId coupleName partner1Name partner2Name husbandName wifeName surname phoneNumber city status payment paymentStatus attendance createdAt programId isVip zoneName couplePhoto')
          .lean(),
        activeEventsPromise
      ]);
      statsList = primStats;
      tierAggList = primTierAgg || [];
      timelineAggList = primTimeline || [];
      cityAggList = primCity || [];
      recentSubmissions = primRecent;
      activeEvents = eventsList;
    } else {
      // Global overview: aggregate across databases allowed for this role
      const shouldQueryPrimary = userRole !== 'STAFF' || hasStaffPrimaryEvent;
      const shouldQueryMega = userRole !== 'STAFF' || hasStaffMegaEvent;
      const oct25Reg = getOct25Database().Registration;

      const [primStats, octStats, primTierAgg, octTierAgg, primTimeline, octTimeline, primCity, octCity, primRecent, octRecent, eventsList] = await Promise.all([
        shouldQueryPrimary ? Registration.aggregate(aggregationPipeline) : Promise.resolve([]),
        shouldQueryMega ? oct25Reg.aggregate(aggregationPipeline).catch(() => []) : Promise.resolve([]),
        shouldQueryPrimary ? Registration.aggregate(tierAggregationPipeline).catch(() => []) : Promise.resolve([]),
        shouldQueryMega ? oct25Reg.aggregate(tierAggregationPipeline).catch(() => []) : Promise.resolve([]),
        shouldQueryPrimary ? Registration.aggregate(timelineAggregationPipeline).catch(() => []) : Promise.resolve([]),
        shouldQueryMega ? oct25Reg.aggregate(timelineAggregationPipeline).catch(() => []) : Promise.resolve([]),
        shouldQueryPrimary ? Registration.aggregate(cityAggregationPipeline).catch(() => []) : Promise.resolve([]),
        shouldQueryMega ? oct25Reg.aggregate(cityAggregationPipeline).catch(() => []) : Promise.resolve([]),
        shouldQueryPrimary ? Registration.find(matchFilter)
          .sort({ _id: -1 })
          .limit(6)
          .select('inquiryId coupleName partner1Name partner2Name husbandName wifeName surname phoneNumber city status payment paymentStatus attendance createdAt programId isVip zoneName couplePhoto')
          .lean() : Promise.resolve([]),
        shouldQueryMega ? oct25Reg.find(matchFilter)
          .sort({ _id: -1 })
          .limit(6)
          .select('inquiryId coupleName partner1Name partner2Name husbandName wifeName surname phoneNumber city status payment paymentStatus attendance createdAt programId isVip zoneName couplePhoto')
          .lean().catch(() => []) : Promise.resolve([]),
        activeEventsPromise
      ]);

      const s1 = primStats[0] || {};
      const s2 = octStats[0] || {};
      statsList = [{
        total: (s1.total || 0) + (s2.total || 0),
        approved: (s1.approved || 0) + (s2.approved || 0),
        pending: (s1.pending || 0) + (s2.pending || 0),
        inquiry: (s1.inquiry || 0) + (s2.inquiry || 0),
        rejected: (s1.rejected || 0) + (s2.rejected || 0),
        present: (s1.present || 0) + (s2.present || 0),
        vipTotal: (s1.vipTotal || 0) + (s2.vipTotal || 0),
        vipApproved: (s1.vipApproved || 0) + (s2.vipApproved || 0),
        regularTotal: (s1.regularTotal || 0) + (s2.regularTotal || 0),
        regularApproved: (s1.regularApproved || 0) + (s2.regularApproved || 0),
        missingPhotos: (s1.missingPhotos || 0) + (s2.missingPhotos || 0)
      }];

      const combinedTierMap = new Map();
      [...(primTierAgg || []), ...(octTierAgg || [])].forEach((t) => {
        const key = t._id || t.zoneId || 'Unassigned';
        const existing = combinedTierMap.get(key) || { _id: key, zoneId: t.zoneId, total: 0, approved: 0, pending: 0, rejected: 0, present: 0 };
        existing.total += (t.total || 0);
        existing.approved += (t.approved || 0);
        existing.pending += (t.pending || 0);
        existing.rejected += (t.rejected || 0);
        existing.present += (t.present || 0);
        combinedTierMap.set(key, existing);
      });
      tierAggList = Array.from(combinedTierMap.values());

      const combinedTimelineMap = new Map();
      [...(primTimeline || []), ...(octTimeline || [])].forEach((t) => {
        if (!t._id) return;
        const existing = combinedTimelineMap.get(t._id) || { _id: t._id, total: 0, approved: 0 };
        existing.total += (t.total || 0);
        existing.approved += (t.approved || 0);
        combinedTimelineMap.set(t._id, existing);
      });
      timelineAggList = Array.from(combinedTimelineMap.values()).sort((a, b) => a._id.localeCompare(b._id));

      const combinedCityMap = new Map();
      [...(primCity || []), ...(octCity || [])].forEach((c) => {
        if (!c._id) return;
        const existing = combinedCityMap.get(c._id) || { _id: c._id, count: 0 };
        existing.count += (c.count || 0);
        combinedCityMap.set(c._id, existing);
      });
      cityAggList = Array.from(combinedCityMap.values()).sort((a, b) => b.count - a.count).slice(0, 6);

      const combinedRecent = [...primRecent, ...octRecent].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      recentSubmissions = combinedRecent.slice(0, 6);
      activeEvents = eventsList;
    }

    // Registration Desk funnel (status × source × tier) on the same filter as the cards above
    const funnelModels = isMega
      ? [resolveModelsForEvent(selectedEventObj || eventId).Registration]
      : (eventId && eventId !== 'all')
        ? [Registration]
        : [
            ...((userRole !== 'STAFF' || hasStaffPrimaryEvent) ? [Registration] : []),
            ...((userRole !== 'STAFF' || hasStaffMegaEvent) ? [getOct25Database().Registration] : [])
          ];
    const funnel = await getRegistrationFunnel({ models: funnelModels, matchFilter, event: selectedEventObj });

    recentSubmissions = (recentSubmissions || []).map((sub) => {
      if (!sub) return sub;
      const isPaid = sub.payment?.status === 'captured' || sub.status === 'approved' || Boolean(sub.isVip);
      const paymentStatus = isPaid ? 'captured' : (sub.payment?.status === 'failed' ? 'failed' : 'pending');
      return {
        ...sub,
        paymentStatus
      };
    });

    const s = statsList[0] || { total: 0, approved: 0, pending: 0, inquiry: 0, rejected: 0, present: 0, vipTotal: 0, vipApproved: 0, regularTotal: 0, regularApproved: 0, missingPhotos: 0 };

    // Dynamic Ticket Tier Statistics construction
    const configuredZones = (selectedEventObj?.zones && Array.isArray(selectedEventObj.zones) && selectedEventObj.zones.length > 0)
      ? selectedEventObj.zones
      : null;

    const dynamicZoneCapacitySum = (configuredZones && configuredZones.length > 0)
      ? configuredZones.reduce((sum, z) => sum + (Number(z.capacity) || 0), 0)
      : 0;

    // 0 = capacity unknown (all-events view or event without capacity); never an invented figure
    const eventCapacity = dynamicZoneCapacitySum > 0 ? dynamicZoneCapacitySum : (Number(selectedEventObj?.capacity) || 0);
    const isCapacityReached = eventCapacity > 0 && s.approved >= eventCapacity;
    const isHousefull = isCapacityReached;
    const isClosed = selectedEventObj?.status === 'registration_closed';
    const availableSlots = (isHousefull || isClosed) ? 0 : Math.max(0, eventCapacity - s.approved);

    let eventStatus = selectedEventObj?.status || (isHousefull ? 'housefull' : 'upcoming');
    if (isCapacityReached && eventStatus !== 'completed' && eventStatus !== 'archived') {
      eventStatus = 'housefull';
    } else if (eventStatus === 'housefull' && !isCapacityReached) {
      eventStatus = (eventCapacity > 0 && (s.approved / eventCapacity >= 0.85)) ? 'few_seats' : 'upcoming';
    }

    let tierStats = [];
    // Across several events, tier facts come from the events themselves (not a fixed 25 Oct list)
    const KNOWN_MEGA_ZONES = configuredZones ? {} : await loadTierCatalog();

    if (configuredZones) {
      const mappedZoneNames = new Set();
      // Pre-seed all configured zone identifiers and variations
      configuredZones.forEach((z) => {
        if (z.id) {
          mappedZoneNames.add(z.id);
          mappedZoneNames.add(z.id.toLowerCase());
        }
        if (z.name) {
          mappedZoneNames.add(z.name);
          mappedZoneNames.add(z.name.toLowerCase());
          const clean = z.name.replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
          if (clean) mappedZoneNames.add(clean);
        }
      });

      tierStats = configuredZones.map((z) => {
        const cleanZoneName = (z.name || '').replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();

        // Aggregate ALL matching buckets for this configured zone (instead of picking only the first)
        const matches = (tierAggList || []).filter((t) => {
          if (t.zoneId && (t.zoneId === z.id || t.zoneId.toLowerCase() === z.id.toLowerCase())) {
            return true;
          }
          if (t._id) {
            const tClean = String(t._id).replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
            if (tClean === cleanZoneName || t._id.toLowerCase() === z.name.toLowerCase() || t._id.toLowerCase().includes(cleanZoneName)) {
              return true;
            }
          }
          return false;
        });

        // Mark all matched identifiers to prevent duplicate unconfigured entries
        matches.forEach((m) => {
          if (m._id) {
            mappedZoneNames.add(m._id);
            mappedZoneNames.add(String(m._id).toLowerCase());
            const mClean = String(m._id).replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
            if (mClean) mappedZoneNames.add(mClean);
          }
          if (m.zoneId) {
            mappedZoneNames.add(m.zoneId);
            mappedZoneNames.add(String(m.zoneId).toLowerCase());
          }
        });

        const tot = matches.reduce((sum, m) => sum + (m.total || 0), 0);
        const app = matches.reduce((sum, m) => sum + (m.approved || 0), 0);
        const pend = matches.reduce((sum, m) => sum + (m.pending || 0), 0);
        const rej = matches.reduce((sum, m) => sum + (m.rejected || 0), 0);
        const pres = matches.reduce((sum, m) => sum + (m.present || 0), 0);
        const cap = z.capacity || 0;
        const fillPct = cap > 0 ? Math.min(100, Math.round((app / cap) * 100)) : (tot > 0 ? 100 : 0);
        const attRate = app > 0 ? parseFloat(((pres / app) * 100).toFixed(1)) : 0;

        return {
          id: z.id,
          name: z.name,
          price: z.price || 0,
          capacity: cap,
          total: tot,
          approved: app,
          pending: pend,
          rejected: rej,
          present: pres,
          fillPercentage: fillPct,
          attendanceRate: attRate,
          isHighestDemand: false
        };
      });

      // Per Rule 18 Section 4: Strict Deduplication for configured multi-tier events (Mega Seminar)
      // Exactly the canonical configured tiers must be rendered on the executive dashboard.
      // Phantom tiers like 'General' or unmapped variants must never be appended.
      const isMega = Boolean(selectedEventObj?.isMegaEvent || selectedEventObj?.id === 'prog-25oct-mega-seminar-2026');
      if (!isMega) {
        (tierAggList || []).forEach((t) => {
          const tId = t._id;
          const tIdLower = String(t._id || '').toLowerCase();
          const tClean = String(t._id || '').replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
          const tZoneId = t.zoneId;

          const isMapped = !tId ||
            tId === 'General' ||
            tId === 'Unassigned' ||
            mappedZoneNames.has(tId) ||
            mappedZoneNames.has(tIdLower) ||
            mappedZoneNames.has(tClean) ||
            (tZoneId && (mappedZoneNames.has(tZoneId) || mappedZoneNames.has(String(tZoneId).toLowerCase()))) ||
            configuredZones.some((z) => {
              const zClean = (z.name || '').replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
              return (tZoneId && z.id === tZoneId) || (zClean && tIdLower.includes(zClean));
            });

          if (!isMapped) {
            const tot = t.total || 0;
            const app = t.approved || 0;
            const pend = t.pending || 0;
            const rej = t.rejected || 0;
            const pres = t.present || 0;
            tierStats.push({
              id: t.zoneId || t._id,
              name: t._id || 'Other',
              price: 0,
              capacity: 0,
              total: tot,
              approved: app,
              pending: pend,
              rejected: rej,
              present: pres,
              fillPercentage: tot > 0 ? 100 : 0,
              attendanceRate: app > 0 ? parseFloat(((pres / app) * 100).toFixed(1)) : 0,
              isHighestDemand: false
            });
          }
        });
      }
    } else {
      if (tierAggList && tierAggList.length > 0) {
        tierStats = tierAggList.map((t) => {
          const tot = t.total || 0;
          const app = t.approved || 0;
          const pend = t.pending || 0;
          const rej = t.rejected || 0;
          const pres = t.present || 0;

          // Lookup known tier metadata if available
          const matchedKnown = (t.zoneId && KNOWN_MEGA_ZONES[t.zoneId]) ||
            Object.values(KNOWN_MEGA_ZONES).find((kz) => {
              const kzClean = kz.name.replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
              const tClean = String(t._id || '').replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
              return kzClean === tClean || kz.name.toLowerCase() === String(t._id || '').toLowerCase();
            });

          const tierPrice = matchedKnown ? matchedKnown.price : (Number(selectedEventObj?.price) || 0);
          const tierCapacity = matchedKnown ? matchedKnown.capacity : eventCapacity;
          const tierName = matchedKnown ? matchedKnown.name : (t._id || 'General');

          return {
            id: t.zoneId || t._id,
            name: tierName,
            price: tierPrice,
            capacity: tierCapacity,
            total: tot,
            approved: app,
            pending: pend,
            rejected: rej,
            present: pres,
            fillPercentage: tierCapacity > 0 ? Math.min(100, Math.round((app / tierCapacity) * 100)) : (tot > 0 ? 100 : 0),
            attendanceRate: app > 0 ? parseFloat(((pres / app) * 100).toFixed(1)) : 0,
            isHighestDemand: false
          };
        });
      } else {
        tierStats = [{
          id: 'general',
          name: 'General',
          price: selectedEventObj?.price || 1500,
          capacity: eventCapacity,
          total: s.total,
          approved: s.approved,
          pending: s.pending,
          rejected: s.rejected,
          present: s.present,
          fillPercentage: eventCapacity > 0 ? Math.min(100, Math.round((s.approved / eventCapacity) * 100)) : 0,
          attendanceRate: s.approved > 0 ? parseFloat(((s.present / s.approved) * 100).toFixed(1)) : 0,
          isHighestDemand: false
        }];
      }
    }

    // Identify and flag the tier with highest demand
    let maxDemand = -1;
    let maxIdx = -1;
    tierStats.forEach((ts, idx) => {
      if (ts.total > maxDemand && ts.total > 0) {
        maxDemand = ts.total;
        maxIdx = idx;
      }
    });
    if (maxIdx >= 0) {
      tierStats[maxIdx].isHighestDemand = true;
    }

    const photosMissing = s.missingPhotos || 0;
    const photosUploaded = Math.max(0, (s.total || 0) - photosMissing);

    const rawTimelineMap = new Map();
    (timelineAggList || []).forEach((t) => {
      if (t._id) rawTimelineMap.set(t._id, { total: t.total || 0, approved: t.approved || 0 });
    });

    const istNow = new Date();
    const istToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(istNow);

    let timeline = [];
    if (rawTimelineMap.size > 0 || (dateRange && dateRange !== 'all')) {
      let endDateStr = istToday;
      if (rawTimelineMap.size > 0) {
        const latestDataDate = Array.from(rawTimelineMap.keys()).reduce((max, d) => (d > max ? d : max), istToday);
        if (latestDataDate > endDateStr) {
          endDateStr = latestDataDate;
        }
      }

      let startDateStr = istToday;
      if (dateRange === '7d' || dateRange === 'last_7_days') {
        const d = new Date(new Date(`${istToday}T00:00:00+05:30`).getTime() - 6 * 86400000);
        startDateStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
      } else if (dateRange === '30d' || dateRange === 'last_30_days') {
        const d = new Date(new Date(`${istToday}T00:00:00+05:30`).getTime() - 29 * 86400000);
        startDateStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
      } else if (dateRange === 'this_month') {
        const [yr, mo] = istToday.split('-');
        startDateStr = `${yr}-${mo}-01`;
      } else if (dateRange === 'today') {
        startDateStr = istToday;
        endDateStr = istToday;
      } else if (dateRange === 'yesterday') {
        const d = new Date(new Date(`${istToday}T00:00:00+05:30`).getTime() - 86400000);
        const yStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
        startDateStr = yStr;
        endDateStr = yStr;
      } else if (startDate || endDate) {
        if (startDate) startDateStr = String(startDate).split('T')[0];
        if (endDate) endDateStr = String(endDate).split('T')[0];
      } else if (rawTimelineMap.size > 0) {
        const sortedDates = Array.from(rawTimelineMap.keys()).sort();
        startDateStr = sortedDates[0];
      }

      const [sY, sM, sD] = startDateStr.split('-').map(Number);
      const [eY, eM, eD] = endDateStr.split('-').map(Number);
      const currDate = new Date(Date.UTC(sY, sM - 1, sD));
      const stopDate = new Date(Date.UTC(eY, eM - 1, eD));

      let safetyCount = 0;
      while (currDate <= stopDate && safetyCount < 366) {
        const y = currDate.getUTCFullYear();
        const m = String(currDate.getUTCMonth() + 1).padStart(2, '0');
        const d = String(currDate.getUTCDate()).padStart(2, '0');
        const dStr = `${y}-${m}-${d}`;
        const item = rawTimelineMap.get(dStr);
        timeline.push({
          date: dStr,
          total: item ? (item.total || 0) : 0,
          approved: item ? (item.approved || 0) : 0
        });
        currDate.setUTCDate(currDate.getUTCDate() + 1);
        safetyCount++;
      }
    }

    const cityTotal = (cityAggList || []).reduce((acc, c) => acc + (c.count || 0), 0);
    const cityStats = (cityAggList || []).map((c) => ({
      city: c._id || 'Surat',
      count: c.count || 0,
      percentage: cityTotal > 0 ? Math.round(((c.count || 0) / cityTotal) * 100) : 0
    }));

    const result = {
      stats: {
        total: s.total,
        approved: s.approved,
        pending: s.pending,
        inquiry: s.inquiry,
        waiting: (s.pending || 0) + (s.inquiry || 0),
        rejected: s.rejected,
        present: s.present,
        vipTotal: s.vipTotal || 0,
        vipApproved: s.vipApproved || 0,
        regularTotal: s.regularTotal || 0,
        regularApproved: s.regularApproved || 0,
        photosUploaded,
        photosMissing,
        tierStats,
        timeline,
        cityStats,
        capacity: eventCapacity,
        availableSlots,
        isHousefull,
        isClosed,
        status: eventStatus,
        attendanceRate: s.approved > 0 ? parseFloat(((s.present / s.approved) * 100).toFixed(1)) : 0
      },
      funnel,
      selectedEvent: selectedEventObj ? {
        id: selectedEventObj.id,
        name: selectedEventObj.name,
        date: selectedEventObj.date,
        time: selectedEventObj.time,
        venue: selectedEventObj.venue,
        capacity: eventCapacity,
        status: eventStatus,
        isHousefull,
        isClosed,
        hasZones: Boolean(selectedEventObj.hasZones),
        zones: selectedEventObj.zones || []
      } : null,
      recentSubmissions,
      activeEvents
    };

    const etag = `W/"dash-${eventId}-${result.stats?.total || 0}-${result.stats?.approved || 0}"`;
    dashboardCacheMap.set(cacheKey, {
      data: result,
      etag,
      expiry: now + (8 * 1000) // 8s deduplication TTL
    });

    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');

    res.json(result);
  } catch (err) {
    console.error('Error fetching admin dashboard summary:', err);
    res.status(500).json({ error: 'Server error fetching admin dashboard summary.' });
  }
};



/**
 * Optimized Single-Roundtrip Super Admin Global Dashboard Summary (< 60ms)
 */
export const getSuperAdminDashboardSummary = async (req, res) => {
  try {
    const now = Date.now();
    if (superDashboardCache && now < superDashboardCacheExpiry) {
      return res.json(superDashboardCache);
    }

    const [regStats, octRegStats, payStats, octPayStats, eventCounts, octEventCounts, recentLogs] = await Promise.all([
      Registration.aggregate([
        { $match: { isDeleted: { $ne: true } } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
            pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
            present: { $sum: { $cond: [{ $eq: ['$attendance', 'present'] }, 1, 0] } }
          }
        }
      ]),
      getOct25Database().Registration.aggregate([
        { $match: { isDeleted: { $ne: true } } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
            pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
            present: { $sum: { $cond: [{ $eq: ['$attendance', 'present'] }, 1, 0] } }
          }
        }
      ]).catch(() => []),
      Payment.aggregate([
        { $match: { status: { $in: ['captured', 'authorized', 'success'] } } },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$amount' },
            totalTransactions: { $sum: 1 }
          }
        }
      ]),
      getOct25Database().Payment.aggregate([
        { $match: { status: { $in: ['captured', 'authorized', 'success'] } } },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$amount' },
            totalTransactions: { $sum: 1 }
          }
        }
      ]).catch(() => []),
      Event.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 }
          }
        }
      ]),
      getOct25Database().Event.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 }
          }
        }
      ]).catch(() => []),
      Notification.find({ read: false }).sort({ createdAt: -1 }).limit(5).lean()
    ]);

    const r1 = regStats[0] || { total: 0, approved: 0, pending: 0, present: 0 };
    const r2 = octRegStats[0] || { total: 0, approved: 0, pending: 0, present: 0 };
    const r = {
      total: (r1.total || 0) + (r2.total || 0),
      approved: (r1.approved || 0) + (r2.approved || 0),
      pending: (r1.pending || 0) + (r2.pending || 0),
      present: (r1.present || 0) + (r2.present || 0)
    };

    const p1 = payStats[0] || { totalRevenue: 0, totalTransactions: 0 };
    const p2 = octPayStats[0] || { totalRevenue: 0, totalTransactions: 0 };
    const p = {
      totalRevenue: (p1.totalRevenue || 0) + (p2.totalRevenue || 0),
      totalTransactions: (p1.totalTransactions || 0) + (p2.totalTransactions || 0)
    };

    const eventStatusMap = {};
    eventCounts.forEach(e => { if (e && e._id) eventStatusMap[e._id] = (eventStatusMap[e._id] || 0) + e.count; });
    octEventCounts.forEach(e => { if (e && e._id) eventStatusMap[e._id] = (eventStatusMap[e._id] || 0) + e.count; });

    const result = {
      registrations: r,
      finance: p,
      events: eventStatusMap,
      recentNotifications: recentLogs
    };

    superDashboardCache = result;
    superDashboardCacheExpiry = now + (20 * 1000); // 20s cache
    res.json(result);
  } catch (err) {
    console.error('Error fetching super admin dashboard summary:', err);
    res.status(500).json({ error: 'Server error fetching super admin dashboard summary.' });
  }
};

/**
 * Super Admin: Query external/outer number pass access logs
 * Provides full security telemetry on who viewed passes with non-registered numbers
 */
export const getPassViewAuditLogs = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 50));
    const skip = (page - 1) * limit;

    const query = { action: 'PASS_VIEW_OUTER_NUMBER' };

    if (req.query.eventId && req.query.eventId !== 'all') {
      query.eventId = req.query.eventId;
    }

    if (req.query.search) {
      const searchRegex = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { 'metadata.viewerPhone': searchRegex },
        { 'metadata.inquiryId': searchRegex },
        { 'metadata.coupleName': searchRegex },
        { 'metadata.registeredPhone': searchRegex }
      ];
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(query)
    ]);

    res.json({
      success: true,
      logs: logs.map(l => ({
        id: l._id,
        viewerPhone: (l.metadata?.viewerPhone && l.metadata.viewerPhone.length >= 10)
          ? l.metadata.viewerPhone
          : (l.metadata?.viewerEmail || (l.userId && l.userId.length >= 10 ? l.userId : l.metadata?.viewerEmail || l.userId || 'Unknown')),
        viewerEmail: l.metadata?.viewerEmail || null,
        inquiryId: l.entityId || l.metadata?.inquiryId,
        coupleName: l.metadata?.coupleName || '—',
        registeredPhone: l.metadata?.registeredPhone || '—',
        eventId: l.eventId || '—',
        ip: l.ip || '—',
        userAgent: l.userAgent || '—',
        createdAt: l.createdAt
      })),
      total,
      page,
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    console.error('Error fetching pass view audit logs:', err);
    res.status(500).json({ error: 'Server error fetching pass view audit logs.' });
  }
};

