import { influencerService } from './influencer.service.js';

export async function listInfluencers(req, res) {
  try {
    const { eventId, stage, postStatus, search, page, limit } = req.query;
    const result = await influencerService.listInfluencers({
      eventId,
      stage,
      postStatus,
      search,
      page,
      limit
    });
    return res.status(200).json({
      success: true,
      data: result.influencers,
      pagination: result.pagination,
      stats: result.stats
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to list influencer videos.'
    });
  }
}

export async function getInfluencerStats(req, res) {
  try {
    const { eventId } = req.query;
    const stats = await influencerService.getStats(eventId);
    return res.status(200).json({
      success: true,
      data: stats
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to calculate influencer stats.'
    });
  }
}

export async function getInfluencerById(req, res) {
  try {
    const { id } = req.params;
    const item = await influencerService.getInfluencerById(id);
    if (!item) {
      return res.status(404).json({
        success: false,
        error: 'Influencer record not found.'
      });
    }
    return res.status(200).json({
      success: true,
      data: item
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch influencer record.'
    });
  }
}

export async function createInfluencer(req, res) {
  try {
    const created = await influencerService.createInfluencer(req.body);
    return res.status(201).json({
      success: true,
      data: created,
      message: 'Influencer invitation video record created successfully.'
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      error: error.message || 'Failed to create influencer record.'
    });
  }
}

export async function updateInfluencer(req, res) {
  try {
    const { id } = req.params;
    const updated = await influencerService.updateInfluencer(id, req.body);
    return res.status(200).json({
      success: true,
      data: updated,
      message: 'Influencer record updated successfully.'
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      error: error.message || 'Failed to update influencer record.'
    });
  }
}

export async function quickUpdateStatus(req, res) {
  try {
    const { id } = req.params;
    const updated = await influencerService.quickUpdateStatus(id, req.body);
    return res.status(200).json({
      success: true,
      data: updated,
      message: 'Status updated successfully.'
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      error: error.message || 'Failed to update status.'
    });
  }
}

export async function deleteInfluencer(req, res) {
  try {
    const { id } = req.params;
    await influencerService.deleteInfluencer(id);
    return res.status(200).json({
      success: true,
      message: 'Influencer record deleted successfully.'
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      error: error.message || 'Failed to delete influencer record.'
    });
  }
}
