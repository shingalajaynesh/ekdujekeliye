import {
  getPublicCityLeadOptions,
  submitPublicCityLead,
  getAdminCityLeadsOverview,
  updateCityLeadById,
  exportCityLeadsCsv,
  deleteCityLeadById
} from './cityLead.service.js';

export const cityLeadController = {
  async getPublicOptions(req, res) {
    try {
      const data = await getPublicCityLeadOptions();
      return res.status(200).json({ success: true, ...data });
    } catch (error) {
      console.error('Error fetching city lead public options:', error);
      return res.status(error.statusCode || 500).json({
        success: false,
        error: error.message || 'Failed to load cities and states.'
      });
    }
  },

  async submitPublicLead(req, res) {
    try {
      const result = await submitPublicCityLead(req.body || {});
      return res.status(201).json({
        success: true,
        message: 'તમારી શહેર-આધારિત નોંધણી સફળતાપૂર્વક સેવ થઈ ગઈ છે!',
        ...result
      });
    } catch (error) {
      if ((error.statusCode || 500) >= 500) {
        console.error('Error submitting public city lead:', error);
      }
      return res.status(error.statusCode || 500).json({
        success: false,
        error: error.message || 'Failed to submit your city show request.'
      });
    }
  },

  async getAdminOverview(req, res) {
    try {
      const data = await getAdminCityLeadsOverview(req.query || {});
      return res.status(200).json({ success: true, ...data });
    } catch (error) {
      console.error('Error fetching admin city leads overview:', error);
      return res.status(error.statusCode || 500).json({
        success: false,
        error: error.message || 'Failed to fetch city & state leads.'
      });
    }
  },

  async updateLead(req, res) {
    try {
      const lead = await updateCityLeadById(req.params.id, req.body || {});
      return res.status(200).json({
        success: true,
        message: 'Lead updated successfully.',
        lead
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        error: error.message || 'Failed to update city lead.'
      });
    }
  },

  async exportCsv(req, res) {
    try {
      const { csvContent, filename } = await exportCityLeadsCsv(req.query || {});
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(csvContent);
    } catch (error) {
      console.error('Error exporting city leads CSV:', error);
      return res.status(error.statusCode || 500).json({
        success: false,
        error: error.message || 'Failed to export city leads.'
      });
    }
  },

  async deleteLead(req, res) {
    try {
      await deleteCityLeadById(req.params.id, req);
      return res.status(200).json({
        success: true,
        message: 'City lead deleted successfully.'
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        error: error.message || 'Failed to delete city lead.'
      });
    }
  }
};
