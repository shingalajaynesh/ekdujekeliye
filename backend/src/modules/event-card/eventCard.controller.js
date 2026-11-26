import {
  getCardBySlug,
  getDefaultCard,
  recordCardDownload,
  recordCardShare,
  getAllCardsAdmin,
  createCard,
  updateCard,
  deleteCard,
  saveUploadedFrame,
  detectFrameMetricsAndCutout,
  optimizeOverlayToWebp
} from './eventCard.service.js';

export async function getDefaultCardHandler(req, res) {
  try {
    const card = await getDefaultCard();
    return res.json({
      success: true,
      data: card
    });
  } catch (error) {
    console.error('[EventCard Controller] Error getting default card:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve default event card.'
    });
  }
}

export async function getCardBySlugHandler(req, res) {
  try {
    const { slug } = req.params;
    const trackView = req.query.view === '1' || req.query.trackView === 'true' || req.query.view === 'true';

    const card = await getCardBySlug(slug, trackView);
    if (!card) {
      return res.status(404).json({
        success: false,
        message: `Event card "${slug}" not found.`
      });
    }

    return res.json({
      success: true,
      data: card
    });
  } catch (error) {
    console.error('[EventCard Controller] Error getting card by slug:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve event card.'
    });
  }
}

export async function recordDownloadHandler(req, res) {
  try {
    const { slug } = req.params;
    const updated = await recordCardDownload(slug);
    return res.json({
      success: true,
      downloadsCount: updated?.downloadsCount || 1
    });
  } catch (error) {
    console.error('[EventCard Controller] Error recording download:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to record download analytics.'
    });
  }
}

export async function recordShareHandler(req, res) {
  try {
    const { slug } = req.params;
    const updated = await recordCardShare(slug);
    return res.json({
      success: true,
      sharesCount: updated?.sharesCount || 1
    });
  } catch (error) {
    console.error('[EventCard Controller] Error recording share:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to record share analytics.'
    });
  }
}

export async function getAdminCardsHandler(req, res) {
  try {
    const result = await getAllCardsAdmin();
    return res.json({
      success: true,
      cards: result.cards,
      analytics: result.analytics
    });
  } catch (error) {
    console.error('[EventCard Admin] Error fetching cards:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch event cards for administrator.'
    });
  }
}

export async function createAdminCardHandler(req, res) {
  try {
    const card = await createCard(req.body);
    return res.status(201).json({
      success: true,
      card,
      message: 'Event card created successfully.'
    });
  } catch (error) {
    console.error('[EventCard Admin] Error creating card:', error);
    return res.status(400).json({
      success: false,
      message: error.message || 'Failed to create event card.'
    });
  }
}

export async function updateAdminCardHandler(req, res) {
  try {
    const { id } = req.params;
    const card = await updateCard(id, req.body);
    return res.json({
      success: true,
      card,
      message: 'Event card updated successfully.'
    });
  } catch (error) {
    console.error('[EventCard Admin] Error updating card:', error);
    return res.status(400).json({
      success: false,
      message: error.message || 'Failed to update event card.'
    });
  }
}

export async function deleteAdminCardHandler(req, res) {
  try {
    const { id } = req.params;
    const result = await deleteCard(id);
    return res.json({
      success: true,
      ...result,
      message: 'Event card deleted successfully.'
    });
  } catch (error) {
    console.error('[EventCard Admin] Error deleting card:', error);
    return res.status(400).json({
      success: false,
      message: error.message || 'Failed to delete event card.'
    });
  }
}

export async function uploadFrameHandler(req, res) {
  try {
    let fileBuffer = null;
    let fileName = 'event-frame.png';

    if (req.file && req.file.buffer) {
      fileBuffer = req.file.buffer;
      fileName = req.file.originalname || fileName;
    } else if (req.body && req.body.dataUrl) {
      const matches = String(req.body.dataUrl).match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      if (matches && matches[2]) {
        fileBuffer = Buffer.from(matches[2], 'base64');
      } else {
        fileBuffer = Buffer.from(req.body.dataUrl, 'base64');
      }
      if (req.body.fileName) {
        fileName = req.body.fileName;
      }
    }

    if (!fileBuffer || fileBuffer.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid image data received. Provide a file or base64 dataUrl.'
      });
    }

    let uploadBuffer = fileBuffer;
    try {
      uploadBuffer = await optimizeOverlayToWebp(fileBuffer, 1080, 1920);
    } catch (optErr) {
      console.warn('[EventCard Admin] WebP frame optimization skipped:', optErr.message);
    }

    const savedUrl = await saveUploadedFrame(uploadBuffer, fileName);
    let metrics = null;
    try {
      metrics = await detectFrameMetricsAndCutout(uploadBuffer);
    } catch (detectErr) {
      console.warn('[EventCard Admin] Cutout auto-detection skipped:', detectErr.message);
    }

    return res.json({
      success: true,
      url: savedUrl,
      frameWidth: metrics?.frameWidth,
      frameHeight: metrics?.frameHeight,
      archGeometry: metrics?.archGeometry,
      message: 'Frame cutout image uploaded successfully.'
    });
  } catch (error) {
    console.error('[EventCard Admin] Error uploading frame:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to upload frame cutout image.'
    });
  }
}
