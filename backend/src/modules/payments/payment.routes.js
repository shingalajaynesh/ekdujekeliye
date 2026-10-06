import { Router } from 'express';
import {
  createOrder,
  verifyPayment,
  handleRazorpayWebhook,
  getPaymentStatus,
  triggerReconciliation,
  getUpgradeOptions,
  updateUnpaidTier,
  createUpgradeOrder,
  verifyUpgradePayment
} from './payment.controller.js';
import {
  createPhonePeQr,
  verifyPhonePePayment,
  handlePhonePeWebhook,
  getPhonePeDiagnostics,
  checkPhonePeStatus,
  applyPromo,
  removePromo,
  validatePromo
} from './phonepe-payment.controller.js';
import {
  listPromoCodes,
  createPromoCode,
  updatePromoCode,
  togglePromoCode,
  deletePromoCode
} from './promo.controller.js';
import { requireAuth, requireSuperAuth } from '../../middleware/auth.js';

export const paymentRouter = Router();

// Standard Razorpay Endpoints
paymentRouter.post('/create-order', createOrder);
paymentRouter.post('/verify', verifyPayment);
paymentRouter.post('/webhook', handleRazorpayWebhook);
paymentRouter.get('/status/:inquiryId', getPaymentStatus);
paymentRouter.post('/reconcile', requireAuth, triggerReconciliation);

// Ticket Tier Upgrade Endpoints (Delta Payments & In-Place Unpaid Switches)
paymentRouter.get('/upgrade/options/:inquiryId', getUpgradeOptions);
paymentRouter.post('/upgrade/update-unpaid-tier', updateUnpaidTier);
paymentRouter.post('/upgrade/create-order', createUpgradeOrder);
paymentRouter.post('/upgrade/verify', verifyUpgradePayment);

// PhonePe Dynamic UPI QR & TrueUPI Endpoints (25 Oct Mega Event)
paymentRouter.post('/phonepe/create-qr', createPhonePeQr);
paymentRouter.post('/phonepe/verify', verifyPhonePePayment);
paymentRouter.post('/phonepe/webhook', handlePhonePeWebhook);
paymentRouter.post('/phonepe/status', requireAuth, checkPhonePeStatus);
paymentRouter.get('/phonepe/diagnostic', requireSuperAuth, getPhonePeDiagnostics);
paymentRouter.post('/promo/apply', applyPromo);
paymentRouter.post('/promo/remove', removePromo);
paymentRouter.post('/promo/validate', validatePromo);

// Super Admin Promo Code Management Endpoints
paymentRouter.get('/admin/promo-codes', requireSuperAuth, listPromoCodes);
paymentRouter.post('/admin/promo-codes', requireSuperAuth, createPromoCode);
paymentRouter.put('/admin/promo-codes/:id', requireSuperAuth, updatePromoCode);
paymentRouter.patch('/admin/promo-codes/:id/toggle', requireSuperAuth, togglePromoCode);
paymentRouter.delete('/admin/promo-codes/:id', requireSuperAuth, deletePromoCode);

