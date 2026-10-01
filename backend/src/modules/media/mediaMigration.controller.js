import { mediaMigrationService } from './mediaMigration.service.js';

export async function getMediaVaultOverviewHandler(req, res) {
  try {
    const data = await mediaMigrationService.getMediaVaultOverview();
    return res.json(data);
  } catch (error) {
    console.error('[MediaMigrationController] Overview error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch media vault overview.'
    });
  }
}

export async function queryCouplePhotosHandler(req, res) {
  try {
    const { page, limit, eventId, provider, search } = req.query;
    const data = await mediaMigrationService.queryCouplePhotos({
      page,
      limit,
      eventId,
      provider,
      search
    });
    return res.json(data);
  } catch (error) {
    console.error('[MediaMigrationController] Query photos error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to retrieve couple photos.'
    });
  }
}

export async function migrateSingleToR2Handler(req, res) {
  try {
    const { inquiryId } = req.params;
    const result = await mediaMigrationService.migrateRegistrationToR2(inquiryId);
    return res.json({
      success: true,
      ...result
    });
  } catch (error) {
    console.error(`[MediaMigrationController] Migrate ${req.params?.inquiryId} error:`, error);
    return res.status(400).json({
      success: false,
      message: error.message || 'Failed to migrate registration to Cloudflare R2.'
    });
  }
}

export async function migrateBatchToR2Handler(req, res) {
  try {
    const { limit, eventId } = req.body || {};
    const result = await mediaMigrationService.migrateBatchToR2({ limit, eventId });
    return res.json(result);
  } catch (error) {
    console.error('[MediaMigrationController] Batch migration error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to execute batch R2 migration.'
    });
  }
}
