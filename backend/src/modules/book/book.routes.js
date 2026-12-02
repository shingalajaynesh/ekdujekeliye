import express from 'express';
import { requireAuth, requireFeature, requireSuperAuth } from '../../middleware/auth.js';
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
// Admin & Super Admin Book Order Management Endpoints (Dynamic Feature Switchboard)
// ============================================================================
bookAdminRouter.use(requireAuth, requireFeature('book_orders'));
bookAdminRouter.get('/orders', bookController.getAdminOrders);
bookAdminRouter.get('/orders/export', requireFeature('export_data'), bookController.exportOrders);
bookAdminRouter.patch('/orders/print-status', requireFeature('book_fulfill'), bookController.updatePrintStatus);
bookAdminRouter.post('/orders/match-courier-manifest', requireSuperAuth, bookController.matchCourierManifest);
bookAdminRouter.post('/orders/bulk-fulfill', requireSuperAuth, bookController.bulkFulfillOrders);
bookAdminRouter.post('/orders/reconcile-razorpay', requireFeature('book_fulfill'), bookController.reconcileRazorpay);
bookAdminRouter.get('/orders/:orderId', bookController.getAdminOrderById);
bookAdminRouter.post('/orders/:orderId/verify-razorpay', requireFeature('book_fulfill'), bookController.verifyOrderWithRazorpay);
bookAdminRouter.patch('/orders/:orderId/fulfill', requireFeature('book_fulfill'), bookController.fulfillOrder);
bookAdminRouter.post('/orders/:orderId/whatsapp', requireFeature('send_pass'), bookController.sendManualWhatsApp);
bookAdminRouter.get('/orders/:orderId/whatsapp-preview', bookController.getWhatsAppPreview);
