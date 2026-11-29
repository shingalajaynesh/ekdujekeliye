import { Router } from 'express';
import {
  getFeedbackForm,
  submitFeedback,
  getAdminFeedbackStats,
  getAdminFeedbackList,
  toggleTestimonialPermission,
  deleteFeedbackRecord,
  exportFeedbackData,
  getPublicTestimonials,
  resetFeedbackSubmission
} from './feedback.controller.js';
import { requireAuth, requireSuperAuth, requireFeature } from '../../middleware/auth.js';

export const feedbackRouter = Router();

// Public verified testimonials for website showcase
feedbackRouter.get('/public/testimonials', getPublicTestimonials);

// Admin & Super Admin feedback management (Must precede /:token, requires feedback toggle ON)
feedbackRouter.get('/admin/stats', requireFeature('feedback'), getAdminFeedbackStats);
feedbackRouter.get('/admin/list', requireFeature('feedback'), getAdminFeedbackList);
feedbackRouter.get('/admin/export', requireFeature('feedback'), requireFeature('export_data'), exportFeedbackData);
feedbackRouter.post('/admin/:id/toggle-testimonial', requireFeature('feedback'), toggleTestimonialPermission);
feedbackRouter.post('/admin/:id/reset', requireFeature('feedback'), resetFeedbackSubmission);
feedbackRouter.delete('/admin/:id', requireSuperAuth, deleteFeedbackRecord);

// Public couple feedback form retrieval & submission
feedbackRouter.get('/:token', getFeedbackForm);
feedbackRouter.post('/:token', submitFeedback);
