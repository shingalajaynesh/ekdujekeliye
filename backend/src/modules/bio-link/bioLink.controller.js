import {
  getPublicBioLinks,
  getAdminBioLinkConfig,
  updateAdminBioLinkConfig,
  syncLiveEventsToBioLinks,
  incrementBioLinkClick,
  uploadBioLinkImage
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

export async function uploadBioLinkImageHandler(req, res) {
  try {
    let fileBuffer = null;
    let fileName = req.body?.fileName || 'bio-image.png';
    let mimeType = 'image/png';

    if (req.file && req.file.buffer) {
      fileBuffer = req.file.buffer;
      fileName = req.file.originalname || fileName;
      mimeType = req.file.mimetype || mimeType;
    } else if (req.body && req.body.dataUrl) {
      const matches = String(req.body.dataUrl).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (matches && matches[2]) {
        mimeType = matches[1];
        fileBuffer = Buffer.from(matches[2], 'base64');
      } else {
        fileBuffer = Buffer.from(String(req.body.dataUrl), 'base64');
      }
    }

    if (!fileBuffer || fileBuffer.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid image provided. Pass dataUrl or multipart file.'
      });
    }

    const url = await uploadBioLinkImage(fileBuffer, fileName, mimeType);
    return res.json({
      success: true,
      url,
      message: 'Image uploaded successfully.'
    });
  } catch (error) {
    console.error('[BioLink Admin] Error uploading image:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to upload image.'
    });
  }
}
