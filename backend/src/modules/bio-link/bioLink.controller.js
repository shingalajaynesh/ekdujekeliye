import {
  getPublicBioLinks,
  getAdminBioLinkConfig,
  updateAdminBioLinkConfig,
  syncLiveEventsToBioLinks,
  incrementBioLinkClick
} from './bioLink.service.js';

export async function getPublicLinksHandler(req, res) {
  try {
    const data = await getPublicBioLinks();
    return res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error('[BioLink] Error fetching public bio links:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve bio links.'
    });
  }
}

export async function getAdminConfigHandler(req, res) {
  try {
    const config = await getAdminBioLinkConfig();
    return res.json({
      success: true,
      config
    });
  } catch (error) {
    console.error('[BioLink Admin] Error fetching config:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve bio links configuration.'
    });
  }
}

export async function updateAdminConfigHandler(req, res) {
  try {
    const updated = await updateAdminBioLinkConfig(req.body);
    return res.json({
      success: true,
      message: 'Bio links updated successfully.',
      config: updated
    });
  } catch (error) {
    console.error('[BioLink Admin] Error updating config:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update bio links.'
    });
  }
}

export async function syncLiveEventsHandler(req, res) {
  try {
    const result = await syncLiveEventsToBioLinks();
    return res.json({
      success: true,
      message: `Successfully synchronized ${result.addedCount} new active event(s) to Bio Links.`,
      addedCount: result.addedCount,
      totalLinks: result.totalLinks,
      config: result.doc
    });
  } catch (error) {
    console.error('[BioLink Admin] Error syncing live events:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to synchronize live events.'
    });
  }
}

export async function recordClickHandler(req, res) {
  try {
    const { linkId } = req.params;
    await incrementBioLinkClick(linkId);
    return res.json({ success: true });
  } catch (error) {
    return res.json({ success: false });
  }
}
