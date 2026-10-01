import crypto from 'crypto';
import sharp from 'sharp';
import mongoose from 'mongoose';
import { Registration } from '../../models/Registration.js';
import { MediaArchive } from '../../models/MediaArchive.js';
import { Event } from '../../models/Event.js';
import { r2Provider } from '../../integrations/r2/r2.provider.js';
import { getOct25Database } from '../../db/megaEventDb.js';
import { mediaService } from './media.service.js';

/**
 * High-performance, idempotent R2 Migration & Media Vault Service
 * Safely unifies couple photos across Cloudinary, Cloudflare R2, and Google Drive
 */
export class MediaMigrationService {
  /**
   * Aggregates live media storage telemetry across both databases
   */
  async getMediaVaultOverview() {
    const mainDb = mongoose.connection.useDb('ekdujekeliye').db;
    
    // 1. Scan primary database registrations
    const mainSubmissions = await mainDb.collection('submission').aggregate([
      {
        $project: {
          hasPhoto: { $cond: [{ $ifNull: ['$couplePhoto', false] }, true, false] },
          isR2: {
            $or: [
              { $eq: ['$r2Media.status', 'R2_PRIMARY'] },
              { $regexMatch: { input: { $ifNull: ['$couplePhoto', ''] }, regex: 'r2|/api/media' } }
            ]
          },
          isCloudinary: { $regexMatch: { input: { $ifNull: ['$couplePhoto', ''] }, regex: 'cloudinary' } },
          isDrive: { $regexMatch: { input: { $ifNull: ['$couplePhoto', ''] }, regex: 'drive.google' } },
          eventId: { $ifNull: ['$programId', '$eventId'] }
        }
      },
      {
        $group: {
          _id: '$eventId',
          total: { $sum: 1 },
          withPhoto: { $sum: { $cond: ['$hasPhoto', 1, 0] } },
          r2Count: { $sum: { $cond: ['$isR2', 1, 0] } },
          cloudinaryCount: { $sum: { $cond: ['$isCloudinary', 1, 0] } },
          driveCount: { $sum: { $cond: ['$isDrive', 1, 0] } }
        }
      }
    ]).toArray();

    // 2. Scan dedicated mega-event database (ekdujekeliye_oct25)
    let octTotal = 0;
    let octR2Count = 0;
    try {
      const octDb = mongoose.connection.useDb('ekdujekeliye_oct25').db;
      const octCount = await octDb.collection('submission').countDocuments({});
      const octR2 = await octDb.collection('submission').countDocuments({
        $or: [
          { 'r2Media.status': 'R2_PRIMARY' },
          { couplePhoto: { $regex: 'r2|/api/media' } }
        ]
      });
      octTotal = octCount;
      octR2Count = octR2;
    } catch (_) {}

    // 3. Scan MediaArchive collection for Drive archives
    const archiveStats = await mainDb.collection('media_archives').aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]).toArray();

    const driveVerifiedCount = archiveStats.find(s => s._id === 'VERIFIED')?.count || 0;
    const driveQueuedCount = archiveStats.find(s => s._id === 'QUEUED')?.count || 0;

    let overallTotalPhotos = 0;
    let overallR2Count = octR2Count;
    let overallCloudinaryCount = 0;
    let overallDriveCount = driveVerifiedCount;

    for (const group of mainSubmissions) {
      overallTotalPhotos += group.withPhoto;
      overallR2Count += group.r2Count;
      overallCloudinaryCount += group.cloudinaryCount;
    }
    overallTotalPhotos += octTotal;

    const eventsList = await mainDb.collection('program').find({}).toArray();
    const eventNameMap = new Map();
    for (const ev of eventsList) {
      eventNameMap.set(String(ev._id), ev.title || ev.name || 'Past Seminar');
      if (ev.programId) eventNameMap.set(ev.programId, ev.title || ev.name);
    }

    const eventBreakdowns = mainSubmissions.map(item => ({
      eventId: item._id || 'legacy-seminar',
      eventName: eventNameMap.get(String(item._id)) || (item._id === 'prog-25oct-mega-seminar-2026' ? 'Surat Mega Seminar (25 Oct)' : 'Ek Duje Ke Liye Couple Seminar'),
      totalRegistrations: item.total,
      photosCount: item.withPhoto,
      r2Count: item.r2Count,
      cloudinaryCount: item.cloudinaryCount,
      driveCount: item.driveCount,
      migrationPercent: item.withPhoto > 0 ? Math.round((item.r2Count / item.withPhoto) * 100) : 100
    }));

    // Add Surat Mega Event to breakdown
    if (octTotal > 0) {
      eventBreakdowns.unshift({
        eventId: 'prog-25oct-mega-seminar-2026',
        eventName: 'Ek Duje Ke Liye - Surat Guinness World Record (25 Oct 2026)',
        totalRegistrations: octTotal,
        photosCount: octTotal,
        r2Count: octR2Count,
        cloudinaryCount: 0,
        driveCount: 0,
        migrationPercent: octTotal > 0 ? Math.round((octR2Count / octTotal) * 100) : 100
      });
    }

    return {
      success: true,
      stats: {
        totalPhotos: overallTotalPhotos,
        r2Active: overallR2Count,
        cloudinaryLegacy: overallCloudinaryCount,
        driveArchived: overallDriveCount,
        driveQueued: driveQueuedCount,
        overallR2Percent: overallTotalPhotos > 0 ? Math.round((overallR2Count / overallTotalPhotos) * 100) : 0,
        pendingMigrationCount: overallCloudinaryCount
      },
      events: eventBreakdowns
    };
  }

  /**
   * Unified, paginated couple photo explorer across all events (Past & Present)
   */
  async queryCouplePhotos({ page = 1, limit = 40, eventId = 'all', provider = 'all', search = '' }) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 40));
    const skip = (pageNum - 1) * limitNum;

    const mainDb = mongoose.connection.useDb('ekdujekeliye').db;
    const octDb = mongoose.connection.useDb('ekdujekeliye_oct25').db;

    // Build filter
    const matchConditions = {
      couplePhoto: { $exists: true, $ne: '' }
    };

    if (eventId && eventId !== 'all') {
      matchConditions.$or = [
        { programId: eventId },
        { eventId: eventId }
      ];
    }

    if (provider === 'r2') {
      matchConditions.$or = [
        { 'r2Media.status': 'R2_PRIMARY' },
        { couplePhoto: { $regex: 'r2|/api/media', $options: 'i' } }
      ];
    } else if (provider === 'cloudinary') {
      matchConditions['r2Media.status'] = { $ne: 'R2_PRIMARY' };
      matchConditions.couplePhoto = { $regex: 'cloudinary', $options: 'i' };
    } else if (provider === 'drive') {
      matchConditions['r2Media.status'] = { $ne: 'R2_PRIMARY' };
      matchConditions.couplePhoto = { $regex: 'drive.google', $options: 'i' };
    }

    if (search && search.trim()) {
      const s = search.trim();
      const sRegex = new RegExp(s.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&'), 'i');
      matchConditions.$or = [
        { inquiryId: sRegex },
        { husbandName: sRegex },
        { wifeName: sRegex },
        { surname: sRegex },
        { phoneNumber: sRegex },
        { 'husband.name': sRegex },
        { 'wife.name': sRegex }
      ];
    }

    // Determine target collection
    let records = [];
    let total = 0;

    if (eventId === 'prog-25oct-mega-seminar-2026') {
      try {
        total = await octDb.collection('submission').countDocuments(matchConditions);
        records = await octDb.collection('submission')
          .find(matchConditions)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limitNum)
          .toArray();
      } catch (_) {}
    } else {
      total = await mainDb.collection('submission').countDocuments(matchConditions);
      records = await mainDb.collection('submission')
        .find(matchConditions)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .toArray();
    }

    // Preload archive records for driveFileId lookup (matching either inquiryId or registrationId)
    const inquiryIds = records.map(r => r.inquiryId).filter(Boolean);
    const archives = await mainDb.collection('media_archives')
      .find({
        $or: [
          { inquiryId: { $in: inquiryIds } },
          { registrationId: { $in: inquiryIds } }
        ]
      })
      .toArray();
    const archiveMap = new Map();
    for (const a of archives) {
      if (a.inquiryId) archiveMap.set(a.inquiryId, a);
      if (a.registrationId) archiveMap.set(a.registrationId, a);
    }

    const photos = records.map(doc => {
      const rawPhoto = doc.couplePhoto || '';
      const r2 = doc.r2Media;
      const isR2 = Boolean(r2?.status === 'R2_PRIMARY' || rawPhoto.includes('r2') || rawPhoto.includes('/api/media/'));
      const isCloudinary = Boolean(rawPhoto.includes('cloudinary.com'));
      const archive = archiveMap.get(doc.inquiryId);
      const isDrive = Boolean(archive?.driveFileId || rawPhoto.includes('drive.google'));

      let providerType = 'CLOUDINARY';
      if (isR2) providerType = 'R2';
      else if (isDrive) providerType = 'DRIVE_ARCHIVE';

      // Secure canonical URL resolution
      let viewUrl = rawPhoto;
      let thumbUrl = rawPhoto;

      if (isR2) {
        const token = mediaService.generateSignedMediaToken({
          registrationId: doc.inquiryId,
          purpose: 'couple_photo',
          preset: 'any',
          expiresIn: 604800 // 7 days
        });
        const qs = `exp=${token.expiresAt}&sig=${token.sig}`;
        viewUrl = `/api/media/${encodeURIComponent(doc.inquiryId)}/couple-photo?preset=normal&${qs}`;
        thumbUrl = `/api/media/${encodeURIComponent(doc.inquiryId)}/couple-photo?preset=thumb&${qs}`;
      } else if (archive?.driveFileId && (archive.cloudinaryOriginalStatus === 'DELETED' || !isCloudinary)) {
        const driveLh3 = `https://lh3.googleusercontent.com/d/${archive.driveFileId}`;
        viewUrl = archive.operationalThumbnailUrl || driveLh3;
        thumbUrl = archive.operationalThumbnailUrl || driveLh3;
      } else if (isCloudinary) {
        thumbUrl = rawPhoto.replace('/upload/', '/upload/c_limit,w_240,q_auto,f_auto/');
        viewUrl = rawPhoto.replace('/upload/', '/upload/c_limit,w_800,q_auto,f_auto/');
      } else if (archive?.driveFileId) {
        const driveLh3 = `https://lh3.googleusercontent.com/d/${archive.driveFileId}`;
        viewUrl = driveLh3;
        thumbUrl = driveLh3;
      }

      const husband = doc.husbandName || doc.husband?.name || '';
      const wife = doc.wifeName || doc.wife?.name || '';
      const surname = doc.surname || '';
      const fullName = [husband, wife].filter(Boolean).join(' & ') + (surname ? ` ${surname}` : '');

      return {
        id: doc.inquiryId || doc._id,
        inquiryId: doc.inquiryId,
        coupleName: fullName || 'Ek Duje Ke Liye Couple',
        phone: doc.phoneNumber || doc.husband?.phone || doc.wife?.phone || '',
        eventId: doc.programId || doc.eventId || 'past-seminar',
        eventName: doc.programName || 'Ek Duje Ke Liye Couple Seminar',
        eventDate: doc.programDate || '',
        provider: providerType,
        thumbnailUrl: thumbUrl,
        viewUrl,
        rawPhoto,
        isR2Migrated: isR2,
        hasDriveBackup: Boolean(archive?.driveFileId),
        driveFileId: archive?.driveFileId || null,
        createdAt: doc.createdAt
      };
    });

    return {
      success: true,
      photos,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      limit: limitNum
    };
  }

  /**
   * Migrates a single couple photo from Cloudinary / Drive into Cloudflare R2
   * Generates 3 WebP variants (thumb: 240, normal: 720, large: 1200) and updates DB.
   */
  async migrateRegistrationToR2(inquiryId) {
    if (!inquiryId) {
      throw new Error('inquiryId is required for migration.');
    }

    const mainDb = mongoose.connection.useDb('ekdujekeliye').db;
    const reg = await mainDb.collection('submission').findOne({
      $or: [
        { inquiryId },
        { inquiryId: inquiryId.toUpperCase() },
        { inquiryId: inquiryId.toLowerCase() }
      ]
    });

    if (!reg) {
      throw new Error(`Registration "${inquiryId}" not found in database.`);
    }

    if (reg.r2Media?.status === 'R2_PRIMARY' && reg.r2Media?.normalKey) {
      return {
        success: true,
        alreadyMigrated: true,
        inquiryId,
        message: 'Registration is already in R2_PRIMARY storage.'
      };
    }

    const rawPhoto = reg.couplePhoto || '';
    if (!rawPhoto) {
      throw new Error(`Registration "${inquiryId}" does not have a couple photo.`);
    }

    let sourceBuffer = null;
    let sourceFormat = 'image/jpeg';

    // A. Fetch from Cloudinary
    if (rawPhoto.includes('cloudinary.com')) {
      try {
        const response = await fetch(rawPhoto, { signal: AbortSignal.timeout(15000) });
        if (response.ok) {
          sourceBuffer = Buffer.from(await response.arrayBuffer());
          sourceFormat = response.headers.get('content-type') || 'image/jpeg';
        }
      } catch (cloudErr) {
        console.warn(`[R2 Migration] Cloudinary fetch failed for ${inquiryId}:`, cloudErr.message);
      }
    }

    // B. If Cloudinary failed or 404, check MediaArchive for operational thumbnail or Drive
    if (!sourceBuffer) {
      const archive = await mainDb.collection('media_archives').findOne({
        $or: [
          { inquiryId },
          { registrationId: inquiryId }
        ]
      });
      if (archive?.operationalThumbnailUrl) {
        try {
          const res = await fetch(archive.operationalThumbnailUrl, { signal: AbortSignal.timeout(15000) });
          if (res.ok) {
            sourceBuffer = Buffer.from(await res.arrayBuffer());
          }
        } catch (_) {}
      }
      if (!sourceBuffer && archive?.driveFileId) {
        const driveUrls = [
          `https://lh3.googleusercontent.com/d/${encodeURIComponent(archive.driveFileId)}`,
          `https://drive.google.com/uc?export=download&id=${encodeURIComponent(archive.driveFileId)}`
        ];
        for (const dUrl of driveUrls) {
          try {
            const driveRes = await fetch(dUrl, { signal: AbortSignal.timeout(15000) });
            const contentType = driveRes.headers.get('content-type') || '';
            if (driveRes.ok && contentType.startsWith('image/')) {
              sourceBuffer = Buffer.from(await driveRes.arrayBuffer());
              sourceFormat = contentType;
              break;
            }
          } catch (_) {}
        }
      }
    }

    if (!sourceBuffer || sourceBuffer.length === 0) {
      throw new Error(`Could not retrieve source photo buffer for ${inquiryId}. Cloudinary or archive image is unreachable.`);
    }

    // C. Validate and process with Sharp
    const image = sharp(sourceBuffer);
    const meta = await image.metadata();
    if (!meta.width || !meta.height) {
      throw new Error(`Invalid image data for ${inquiryId}.`);
    }

    const [thumbBuf, normBuf, lrgBuf] = await Promise.all([
      sharp(sourceBuffer).rotate().resize(240, null, { withoutEnlargement: true }).webp({ quality: 80, effort: 4 }).toBuffer(),
      sharp(sourceBuffer).rotate().resize(720, null, { withoutEnlargement: true }).webp({ quality: 82, effort: 4 }).toBuffer(),
      sharp(sourceBuffer).rotate().resize(1200, null, { withoutEnlargement: true }).webp({ quality: 85, effort: 4 }).toBuffer()
    ]);

    // D. Upload WebP variants to Cloudflare R2 Private Bucket
    const targetBucket = r2Provider.privateBucket;
    const opaqueMediaId = crypto.randomBytes(16).toString('hex');
    const eventId = reg.programId || reg.eventId || 'seminar';
    const baseKey = `prod/events/${eventId}/registrations/${inquiryId}/couple/${opaqueMediaId}`;
    const thumbKey = `${baseKey}/thumb.webp`;
    const normalKey = `${baseKey}/normal.webp`;
    const largeKey = `${baseKey}/large.webp`;

    await Promise.all([
      r2Provider.putObject({
        bucket: targetBucket,
        key: thumbKey,
        body: thumbBuf,
        contentType: 'image/webp',
        cacheControl: 'private, max-age=31536000, immutable'
      }),
      r2Provider.putObject({
        bucket: targetBucket,
        key: normalKey,
        body: normBuf,
        contentType: 'image/webp',
        cacheControl: 'private, max-age=31536000, immutable'
      }),
      r2Provider.putObject({
        bucket: targetBucket,
        key: largeKey,
        body: lrgBuf,
        contentType: 'image/webp',
        cacheControl: 'private, max-age=31536000, immutable'
      })
    ]);

    // E. Verify all 3 objects exist on R2
    const [headThumb, headNormal, headLarge] = await Promise.all([
      r2Provider.headObject({ bucket: targetBucket, key: thumbKey }),
      r2Provider.headObject({ bucket: targetBucket, key: normalKey }),
      r2Provider.headObject({ bucket: targetBucket, key: largeKey })
    ]);

    if (!headThumb.exists || !headNormal.exists || !headLarge.exists) {
      throw new Error(`R2 HEAD verification failed for ${inquiryId}. Objects not committed.`);
    }

    // F. Atomically update MongoDB registration document
    const updatedCouplePhoto = `/api/media/${inquiryId}/couple-photo?preset=normal`;
    const updatedPhotoThumbnail = `/api/media/${inquiryId}/couple-photo?preset=thumb`;

    await mainDb.collection('submission').updateOne(
      { _id: reg._id },
      {
        $set: {
          couplePhoto: updatedCouplePhoto,
          photoThumbnailUrl: updatedPhotoThumbnail,
          mediaProvider: 'R2',
          r2Media: {
            status: 'R2_PRIMARY',
            bucket: targetBucket,
            isPrivate: true,
            key: normalKey,
            thumbKey,
            normalKey,
            largeKey,
            migratedFrom: 'CLOUDINARY',
            originalUrl: rawPhoto,
            verifiedAt: new Date()
          }
        }
      }
    );

    return {
      success: true,
      inquiryId,
      thumbKey,
      normalKey,
      largeKey,
      message: `Successfully migrated ${inquiryId} to Cloudflare R2.`
    };
  }

  /**
   * Bounded batch migration (runs in small batches to preserve server memory)
   */
  async migrateBatchToR2({ limit = 20, eventId = null, onlyCloudinary = false }) {
    const batchLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
    const mainDb = mongoose.connection.useDb('ekdujekeliye').db;

    const query = {
      'r2Media.status': { $ne: 'R2_PRIMARY' },
      couplePhoto: onlyCloudinary
        ? { $regex: 'cloudinary', $options: 'i' }
        : { $exists: true, $ne: '', $not: { $regex: '^/sample_couple.png' } }
    };

    if (eventId && eventId !== 'all') {
      query.$or = [{ programId: eventId }, { eventId }];
    }

    const candidateDocs = await mainDb.collection('submission')
      .find(query)
      .limit(batchLimit)
      .toArray();

    const totalRemaining = await mainDb.collection('submission').countDocuments(query);

    const results = {
      totalFound: candidateDocs.length,
      successCount: 0,
      failedCount: 0,
      remainingCount: Math.max(0, totalRemaining - candidateDocs.length),
      details: []
    };

    // Run sequentially to strictly respect memory limits (<300MB RAM)
    for (const doc of candidateDocs) {
      try {
        const res = await this.migrateRegistrationToR2(doc.inquiryId);
        results.successCount++;
        results.details.push({ inquiryId: doc.inquiryId, status: 'SUCCESS' });
      } catch (err) {
        results.failedCount++;
        results.details.push({ inquiryId: doc.inquiryId, status: 'FAILED', error: err.message });
      }
    }

    return {
      success: true,
      ...results
    };
  }
}

export const mediaMigrationService = new MediaMigrationService();
