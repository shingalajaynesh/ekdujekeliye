import { PromoCode } from '../../models/PromoCode.js';
import { Registration } from '../../models/Registration.js';
import { resolveModelsForEvent } from '../../db/megaEventDb.js';

export class PromoService {
  /**
   * Validates a promo code against registration and event boundaries
   */
  async validatePromoCode({ code, baseAmount, eventId, zoneId }) {
    if (!code || typeof code !== 'string') {
      throw new Error('Promo code is required.');
    }

    const cleanCode = code.trim().toUpperCase();
    const promo = await PromoCode.findOne({ code: cleanCode, isActive: true });

    if (!promo) {
      throw new Error('અમાન્ય પ્રોમો કોડ (Invalid promo code).');
    }

    const now = new Date();
    if (promo.validFrom && now < promo.validFrom) {
      throw new Error('આ પ્રોમો કોડ હજી શરૂ થયો નથી (This promo code is not active yet).');
    }
    if (promo.validUntil && now > promo.validUntil) {
      throw new Error('આ પ્રોમો કોડ એક્સપાયર થઈ ગયો છે (This promo code has expired).');
    }

    if (promo.usageLimit !== null && promo.usedCount >= promo.usageLimit) {
      throw new Error('આ પ્રોમો કોડની મર્યાદા પૂર્ણ થઈ ગઈ છે (Promo code usage limit exceeded).');
    }

    if (promo.applicableEvents && promo.applicableEvents.length > 0 && eventId) {
      if (!promo.applicableEvents.includes(eventId)) {
        throw new Error('આ પ્રોમો કોડ આ ઇવેન્ટ માટે માન્ય નથી (Promo code not applicable for this event).');
      }
    }

    if (promo.applicableZones && promo.applicableZones.length > 0 && zoneId) {
      if (!promo.applicableZones.includes(zoneId)) {
        throw new Error('આ પ્રોમો કોડ પસંદ કરેલ ઝોન માટે માન્ય નથી (Promo code not applicable for this zone).');
      }
    }

    const orderAmount = Number(baseAmount || 0);
    if (promo.minOrderAmount && orderAmount < promo.minOrderAmount) {
      throw new Error(`ન્યૂનતમ ઓર્ડર રકમ ₹${promo.minOrderAmount} હોવી જરૂરી છે (Minimum order ₹${promo.minOrderAmount} required).`);
    }

    // Calculate discount amount server-side
    let discountAmount = 0;
    if (promo.discountType === 'PERCENTAGE') {
      discountAmount = Math.round(orderAmount * (promo.discountValue / 100));
      if (promo.maxDiscount && discountAmount > promo.maxDiscount) {
        discountAmount = promo.maxDiscount;
      }
    } else {
      discountAmount = promo.discountValue;
    }

    // Guard: discount cannot exceed orderAmount - 1 (minimum ₹1 payable)
    discountAmount = Math.min(discountAmount, Math.max(0, orderAmount - 1));
    const finalAmount = orderAmount - discountAmount;

    return {
      valid: true,
      code: promo.code,
      discountType: promo.discountType,
      discountValue: promo.discountValue,
      discountAmount,
      originalAmount: orderAmount,
      finalAmount,
      description: promo.description
    };
  }

  /**
   * Applies a promo code to a pending registration
   */
  async applyPromoCode({ inquiryId, code }) {
    if (!inquiryId || !code) {
      throw new Error('Inquiry ID and promo code are required.');
    }

    const cleanInquiryId = String(inquiryId).trim().toUpperCase();
    const cleanCode = String(code).trim().toUpperCase();

    const registration = await Registration.findOne({ inquiryId: cleanInquiryId, isDeleted: { $ne: true } });
    if (!registration) {
      throw new Error('Registration not found.');
    }

    if (registration.status === 'approved' || registration.payment?.status === 'captured') {
      throw new Error('Cannot apply promo code to an already paid registration.');
    }

    // Authoritative base amount: revert to original amount if a code was already applied
    const baseAmount = Number(
      registration.promoCode?.originalAmount ||
      registration.zonePrice ||
      registration.payment?.amount ||
      0
    );

    const validation = await this.validatePromoCode({
      code: cleanCode,
      baseAmount,
      eventId: registration.programId,
      zoneId: registration.zoneId
    });

    registration.promoCode = {
      code: validation.code,
      discountAmount: validation.discountAmount,
      originalAmount: validation.originalAmount,
      appliedAt: new Date()
    };

    if (!registration.payment) {
      registration.payment = { provider: 'phonepe', status: 'pending', currency: 'INR' };
    }
    registration.payment.amount = validation.finalAmount;

    await registration.save();

    return {
      success: true,
      inquiryId: registration.inquiryId,
      promoCode: registration.promoCode,
      promo: registration.promoCode,
      discountAmount: validation.discountAmount,
      originalAmount: validation.originalAmount,
      finalAmount: validation.finalAmount,
      newAmount: validation.finalAmount
    };
  }

  /**
   * Removes an applied promo code and restores original amount
   */
  async removePromoCode({ inquiryId }) {
    if (!inquiryId) {
      throw new Error('Inquiry ID is required.');
    }

    const cleanInquiryId = String(inquiryId).trim().toUpperCase();
    const registration = await Registration.findOne({ inquiryId: cleanInquiryId, isDeleted: { $ne: true } });
    if (!registration) {
      throw new Error('Registration not found.');
    }

    if (registration.status === 'approved' || registration.payment?.status === 'captured') {
      throw new Error('Cannot modify an already paid registration.');
    }

    const originalAmount = Number(registration.promoCode?.originalAmount || registration.zonePrice || registration.payment?.amount || 0);

    registration.promoCode = {
      code: null,
      discountAmount: 0,
      originalAmount: null,
      appliedAt: null
    };

    if (registration.payment) {
      registration.payment.amount = originalAmount;
    }

    await registration.save();

    return {
      success: true,
      inquiryId: registration.inquiryId,
      finalAmount: originalAmount,
      newAmount: originalAmount
    };
  }
}

export const promoService = new PromoService();
