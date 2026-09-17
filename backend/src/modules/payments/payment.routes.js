import { Router } from 'express';
import {
  createOrder,
  verifyPayment,
  handleRazorpayWebhook,
  getPaymentStatus,
  triggerReconciliation
} from './payment.controller.js';
import {
  createPhonePeQr,
  verifyPhonePePayment,
  applyPromo,
  removePromo
} from './phonepe-payment.controller.js';
import { requireAuth } from '../../middleware/auth.js';

export const paymentRouter = Router();

// Standard Razorpay Endpoints
paymentRouter.post('/create-order', createOrder);
paymentRouter.post('/verify', verifyPayment);
paymentRouter.post('/webhook', handleRazorpayWebhook);
paymentRouter.get('/status/:inquiryId', getPaymentStatus);
paymentRouter.post('/reconcile', requireAuth, triggerReconciliation);

// PhonePe Dynamic UPI QR & Promo Code Endpoints (25 Oct Mega Event)
paymentRouter.post('/phonepe/create-qr', createPhonePeQr);
paymentRouter.post('/phonepe/verify', verifyPhonePePayment);
paymentRouter.post('/promo/apply', applyPromo);
paymentRouter.post('/promo/remove', removePromo);
