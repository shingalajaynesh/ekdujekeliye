import express from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { bookController } from './book.controller.js';

export const bookPublicRouter = express.Router();
export const bookAdminRouter = express.Router();

// ============================================================================
// Public Book Endpoints
// ============================================================================
bookPublicRouter.get('/catalog', bookController.getCatalog);
bookPublicRouter.post('/checkout/create-order', bookController.createOrder);
bookPublicRouter.post('/checkout/retry-payment', bookController.initiatePayment);
bookPublicRouter.post('/checkout/verify', bookController.verifyPayment);
bookPublicRouter.get('/track/:orderId', bookController.getOrderTracking);
bookPublicRouter.post('/feedback', bookController.submitFeedback);
bookPublicRouter.get('/feedbacks', bookController.getPublicFeedbacks);

// ============================================================================
// Admin & Super Admin Book Order Management Endpoints
// ============================================================================
bookAdminRouter.get('/orders', requireAuth, bookController.getAdminOrders);
bookAdminRouter.get('/orders/export', requireAuth, bookController.exportOrders);
bookAdminRouter.patch('/orders/print-status', requireAuth, bookController.updatePrintStatus);
bookAdminRouter.post('/orders/bulk-fulfill', requireAuth, bookController.bulkFulfillOrders);
bookAdminRouter.post('/orders/reconcile-razorpay', requireAuth, bookController.reconcileRazorpay);
bookAdminRouter.get('/orders/:orderId', requireAuth, bookController.getAdminOrderById);
bookAdminRouter.post('/orders/:orderId/verify-razorpay', requireAuth, bookController.verifyOrderWithRazorpay);
bookAdminRouter.patch('/orders/:orderId/fulfill', requireAuth, bookController.fulfillOrder);
bookAdminRouter.post('/orders/:orderId/whatsapp', requireAuth, bookController.sendManualWhatsApp);
bookAdminRouter.get('/orders/:orderId/whatsapp-preview', requireAuth, bookController.getWhatsAppPreview);

