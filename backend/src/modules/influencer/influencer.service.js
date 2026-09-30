import { InfluencerVideo } from '../../models/InfluencerVideo.js';
import { Event } from '../../models/Event.js';

export class InfluencerService {
  /**
   * Retrieves paginated influencer list and workflow statistics
   */
  async listInfluencers({ eventId, stage, postStatus, search, page = 1, limit = 50 } = {}) {
    const filter = {};

    // 1. Event Boundary Filter
    if (eventId && eventId !== 'all') {
      filter.eventId = eventId;
    }

    // 2. Workflow Stage Filter
    if (stage) {
      const upperStage = String(stage).toUpperCase();
      if (upperStage === 'SHOOT') {
        filter.shootStatus = { $in: ['PENDING', 'SCHEDULED'] };
      } else if (upperStage === 'EDITING') {
        filter.shootStatus = 'COMPLETED';
        filter.editingStatus = { $in: ['PENDING', 'IN_PROGRESS'] };
      } else if (upperStage === 'POSTED') {
        filter.postStatus = 'POSTED';
      }
    }

    // 3. Post Status Filter
    if (postStatus) {
      const upperPost = String(postStatus).toUpperCase();
      if (['PENDING', 'POSTED'].includes(upperPost)) {
        filter.postStatus = upperPost;
      }
    }

    // 4. Search Filter (Name, Phone, Social Handle)
    if (search && String(search).trim()) {
      const q = String(search).trim();
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { phone: { $regex: escaped, $options: 'i' } },
        { socialHandle: { $regex: escaped, $options: 'i' } }
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    // Parallel fetch: Items and Pipeline Stats
    const [items, totalCount, statsAgg] = await Promise.all([
      InfluencerVideo.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      InfluencerVideo.countDocuments(filter),
      this.getStats(eventId)
    ]);

    return {
      influencers: items,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limitNum) || 1
      },
      stats: statsAgg
    };
  }

  /**
   * Computes pipeline statistics for summary KPI cards
   */
  async getStats(eventId = null) {
    const baseMatch = {};
    if (eventId && eventId !== 'all') {
      baseMatch.eventId = eventId;
    }

    const allRecords = await InfluencerVideo.find(baseMatch)
      .select('shootStatus editingStatus postStatus videoLink')
      .lean();

    const total = allRecords.length;
    let shootPending = 0;
    let editingPending = 0;
    let postedLive = 0;
    let notPosted = 0;
    let withVideoLink = 0;

    for (const r of allRecords) {
      if (r.postStatus === 'POSTED') {
        postedLive++;
      } else {
        notPosted++;
      }

      if (r.shootStatus === 'PENDING' || r.shootStatus === 'SCHEDULED') {
        shootPending++;
      } else if (r.shootStatus === 'COMPLETED' && r.editingStatus !== 'COMPLETED') {
        editingPending++;
      }

      if (r.videoLink && r.videoLink.trim().length > 0) {
        withVideoLink++;
      }
    }

    const completionRate = total > 0 ? Math.round((postedLive / total) * 100) : 0;

    return {
      total,
      shootPending,
      editingPending,
      postedLive,
      notPosted,
      withVideoLink,
      completionRate
    };
  }

  /**
   * Retrieves single influencer record by ID
   */
  async getInfluencerById(id) {
    return InfluencerVideo.findById(id).lean();
  }

  /**
   * Creates a new influencer video record
   */
  async createInfluencer(data) {
    if (!data.name || !String(data.name).trim()) {
      throw new Error('Influencer name is required.');
    }
    if (!data.phone || !String(data.phone).trim()) {
      throw new Error('Contact phone number is required.');
    }

    // Resolve eventName if eventId is provided
    let eventName = data.eventName || '';
    if (data.eventId && data.eventId !== 'all') {
      const eventDoc = await Event.findOne({ id: data.eventId }).select('name title').lean();
      if (eventDoc) {
        eventName = eventDoc.name || eventDoc.title || '';
      }
    }

    const cleanPhone = String(data.phone).trim();
    const isPosted = data.postStatus === 'POSTED';

    const doc = new InfluencerVideo({
      name: String(data.name).trim(),
      phone: cleanPhone,
      platform: data.platform || 'Instagram',
      socialHandle: data.socialHandle ? String(data.socialHandle).trim() : '',
      eventId: data.eventId && data.eventId !== 'all' ? data.eventId : null,
      eventName,
      shootStatus: data.shootStatus || 'PENDING',
      shootDate: data.shootDate ? new Date(data.shootDate) : null,
      editingStatus: data.editingStatus || 'PENDING',
      postStatus: data.postStatus || 'PENDING',
      videoLink: data.videoLink ? String(data.videoLink).trim() : '',
      postedAt: isPosted ? (data.postedAt ? new Date(data.postedAt) : new Date()) : null,
      notes: data.notes ? String(data.notes).trim() : ''
    });

    return doc.save();
  }

  /**
   * Updates an existing influencer video record
   */
  async updateInfluencer(id, data) {
    const existing = await InfluencerVideo.findById(id);
    if (!existing) {
      throw new Error('Influencer record not found.');
    }

    if (data.name !== undefined) existing.name = String(data.name).trim();
    if (data.phone !== undefined) existing.phone = String(data.phone).trim();
    if (data.platform !== undefined) existing.platform = data.platform;
    if (data.socialHandle !== undefined) existing.socialHandle = String(data.socialHandle).trim();

    if (data.eventId !== undefined) {
      existing.eventId = data.eventId && data.eventId !== 'all' ? data.eventId : null;
      if (existing.eventId) {
        const eventDoc = await Event.findOne({ id: existing.eventId }).select('name title').lean();
        if (eventDoc) existing.eventName = eventDoc.name || eventDoc.title || '';
      } else {
        existing.eventName = '';
      }
    }

    if (data.shootStatus !== undefined) existing.shootStatus = data.shootStatus;
    if (data.shootDate !== undefined) existing.shootDate = data.shootDate ? new Date(data.shootDate) : null;
    if (data.editingStatus !== undefined) existing.editingStatus = data.editingStatus;

    if (data.postStatus !== undefined) {
      existing.postStatus = data.postStatus;
      if (existing.postStatus === 'POSTED') {
        if (!existing.postedAt) existing.postedAt = new Date();
      } else {
        existing.postedAt = null;
      }
    }

    if (data.postedAt !== undefined) {
      existing.postedAt = data.postedAt ? new Date(data.postedAt) : null;
    }

    if (data.videoLink !== undefined) existing.videoLink = String(data.videoLink).trim();
    if (data.notes !== undefined) existing.notes = String(data.notes).trim();

    return existing.save();
  }

  /**
   * Fast 1-click stage advancer / updater
   */
  async quickUpdateStatus(id, { shootStatus, editingStatus, postStatus, videoLink }) {
    const existing = await InfluencerVideo.findById(id);
    if (!existing) {
      throw new Error('Influencer record not found.');
    }

    if (shootStatus !== undefined) existing.shootStatus = shootStatus;
    if (editingStatus !== undefined) existing.editingStatus = editingStatus;
    if (postStatus !== undefined) {
      existing.postStatus = postStatus;
      if (postStatus === 'POSTED') {
        if (!existing.postedAt) existing.postedAt = new Date();
      } else {
        existing.postedAt = null;
      }
    }
    if (videoLink !== undefined) existing.videoLink = String(videoLink).trim();

    return existing.save();
  }

  /**
   * Deletes an influencer record
   */
  async deleteInfluencer(id) {
    const result = await InfluencerVideo.findByIdAndDelete(id);
    if (!result) {
      throw new Error('Influencer record not found.');
    }
    return { success: true };
  }
}

export const influencerService = new InfluencerService();
