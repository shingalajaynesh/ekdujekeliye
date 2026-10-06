import { PromoCode } from '../../models/PromoCode.js';
import { Registration } from '../../models/Registration.js';
import { Team100Member } from '../../models/Team100Member.js';
import { getOct25Database, resolveModelsForEvent } from '../../db/megaEventDb.js';
import { env } from '../../config/env.js';

export class PromoService {
  /**
   * Internal helper to synchronize promo mutations to the dedicated mega event DB
   */
  async _syncToOct25(promoDoc, action = 'upsert') {
    if (!env.OCT25_DB_NAME) {
      return;
    }
    try {
      const octDb = getOct25Database();
      if (action === 'delete') {
        await octDb.PromoCode.deleteOne({ code: promoDoc.code });
      } else {
        const plainData = promoDoc.toObject ? promoDoc.toObject() : { ...promoDoc };
        delete plainData._id;
        delete plainData.__v;
        await octDb.PromoCode.findOneAndUpdate(
          { code: promoDoc.code },
          { $set: plainData },
          { upsert: true, new: true }
        );
      }
    } catch (err) {
      console.warn('[PromoService] Oct25 DB sync warning:', err.message);
    }
  }

  /**
   * Retrieves all promo codes and usage metrics for Super Admin
   */
  async getAllPromoCodes() {
    const promoCodes = await PromoCode.find().sort({ createdAt: -1 }).lean();

    const totalCodes = promoCodes.length;
    const activeCodes = promoCodes.filter((p) => p.isActive).length;
    const totalUsedCount = promoCodes.reduce((sum, p) => sum + (p.usedCount || 0), 0);
    const flatCoupons = promoCodes.filter((p) => p.discountType === 'FLAT').length;
    const percentageCoupons = promoCodes.filter((p) => p.discountType === 'PERCENTAGE').length;

    return {
      promoCodes,
      stats: {
        totalCodes,
        activeCodes,
        totalUsedCount,
        flatCoupons,
        percentageCoupons
      }
    };
  }

  /**
   * Creates a new dynamic promo code and synchronizes across both databases
   */
  async createPromoCode(data) {
    if (!data.code || typeof data.code !== 'string') {
      throw new Error('પ્રોમો કોડ દાખલ કરવો ફરજિયાત છે (Promo code is required).');
    }
    const cleanCode = data.code.trim().toUpperCase();
    if (!cleanCode) {
      throw new Error('માન્ય પ્રોમો કોડ દાખલ કરો (Valid promo code is required).');
    }

    const existing = await PromoCode.findOne({ code: cleanCode });
    if (existing) {
      throw new Error(`પ્રોમો કોડ "${cleanCode}" પહેલેથી અસ્તિત્વમાં છે (Promo code "${cleanCode}" already exists).`);
    }

    const discountValue = Number(data.discountValue);
    if (isNaN(discountValue) || discountValue <= 0) {
      throw new Error('ડિસ્કાઉન્ટ રકમ 0 થી વધુ હોવી જરૂરી છે (Discount value must be greater than 0).');
    }

    const discountType = data.discountType === 'PERCENTAGE' ? 'PERCENTAGE' : 'FLAT';
    if (discountType === 'PERCENTAGE' && discountValue > 100) {
      throw new Error('ટકાવારી ડિસ્કાઉન્ટ 100% થી વધુ ન હોઈ શકે (Percentage discount cannot exceed 100%).');
    }

    const promoPayload = {
      code: cleanCode,
      description: (data.description || '').trim(),
      discountType,
      discountValue,
      maxDiscount: data.maxDiscount ? Number(data.maxDiscount) : null,
      minOrderAmount: Number(data.minOrderAmount || 0),
      applicableEvents: Array.isArray(data.applicableEvents) ? data.applicableEvents.filter(Boolean) : [],
      applicableZones: Array.isArray(data.applicableZones) ? data.applicableZones.filter(Boolean) : [],
      usageLimit: data.usageLimit ? Number(data.usageLimit) : null,
      usedCount: 0,
      validFrom: data.validFrom ? new Date(data.validFrom) : new Date(),
      validUntil: data.validUntil ? new Date(data.validUntil) : null,
      isActive: data.isActive !== false
    };

    const newPromo = await PromoCode.create(promoPayload);
    await this._syncToOct25(newPromo, 'upsert');

    return newPromo;
  }

  /**
   * Updates an existing promo code and synchronizes across both databases
   */
  async updatePromoCode(id, data) {
    const promo = await PromoCode.findById(id);
    if (!promo) {
      throw new Error('પ્રોમો કોડ મળ્યો નથી (Promo code not found).');
    }

    const oldCode = promo.code;

    if (data.code && typeof data.code === 'string') {
      const cleanCode = data.code.trim().toUpperCase();
      if (cleanCode !== oldCode) {
        const existing = await PromoCode.findOne({ code: cleanCode, _id: { $ne: promo._id } });
        if (existing) {
          throw new Error(`પ્રોમો કોડ "${cleanCode}" પહેલેથી અસ્તિત્વમાં છે (Promo code "${cleanCode}" already exists).`);
        }
        promo.code = cleanCode;
      }
    }

    if (data.description !== undefined) promo.description = String(data.description).trim();
    if (data.discountType !== undefined) {
      promo.discountType = data.discountType === 'PERCENTAGE' ? 'PERCENTAGE' : 'FLAT';
    }
    if (data.discountValue !== undefined) {
      const discountVal = Number(data.discountValue);
      if (isNaN(discountVal) || discountVal <= 0) {
        throw new Error('ડિસ્કાઉન્ટ રકમ 0 થી વધુ હોવી જરૂરી છે (Discount value must be greater than 0).');
      }
      if (promo.discountType === 'PERCENTAGE' && discountVal > 100) {
        throw new Error('ટકાવારી ડિસ્કાઉન્ટ 100% થી વધુ ન હોઈ શકે (Percentage discount cannot exceed 100%).');
      }
      promo.discountValue = discountVal;
    }
    if (data.maxDiscount !== undefined) {
      promo.maxDiscount = data.maxDiscount ? Number(data.maxDiscount) : null;
    }
    if (data.minOrderAmount !== undefined) {
      promo.minOrderAmount = Number(data.minOrderAmount || 0);
    }
    if (data.applicableEvents !== undefined) {
      promo.applicableEvents = Array.isArray(data.applicableEvents) ? data.applicableEvents.filter(Boolean) : [];
    }
    if (data.applicableZones !== undefined) {
      promo.applicableZones = Array.isArray(data.applicableZones) ? data.applicableZones.filter(Boolean) : [];
    }
    if (data.usageLimit !== undefined) {
      promo.usageLimit = data.usageLimit ? Number(data.usageLimit) : null;
    }
    if (data.validFrom !== undefined) {
      promo.validFrom = data.validFrom ? new Date(data.validFrom) : promo.validFrom;
    }
    if (data.validUntil !== undefined) {
      promo.validUntil = data.validUntil ? new Date(data.validUntil) : null;
    }
    if (data.isActive !== undefined) {
      promo.isActive = Boolean(data.isActive);
    }

    await promo.save();

    if (oldCode !== promo.code && env.OCT25_DB_NAME) {
      try {
        const octDb = getOct25Database();
        await octDb.PromoCode.deleteOne({ code: oldCode });
      } catch (err) {
        console.warn('[PromoService] Failed to cleanup old code from oct25 DB:', err.message);
      }
    }
    await this._syncToOct25(promo, 'upsert');

    return promo;
  }

  /**
   * Toggles promo code active status
   */
  async togglePromoStatus(id) {
    const promo = await PromoCode.findById(id);
    if (!promo) {
      throw new Error('પ્રોમો કોડ મળ્યો નથી (Promo code not found).');
    }

    if (promo.discountType === 'fixed' || promo.discountType === 'flat') {
      promo.discountType = 'FLAT';
    } else if (promo.discountType === 'percentage') {
      promo.discountType = 'PERCENTAGE';
    }

    promo.isActive = !promo.isActive;
    await promo.save();
    await this._syncToOct25(promo, 'upsert');

    return promo;
  }

  /**
   * Deletes promo code from primary and Oct 25 database
   */
  async deletePromoCode(id) {
    const promo = await PromoCode.findById(id);
    if (!promo) {
      throw new Error('પ્રોમો કોડ મળ્યો નથી (Promo code not found).');
    }

    await PromoCode.findByIdAndDelete(id);
    await this._syncToOct25(promo, 'delete');

    return { success: true, message: `Promo code "${promo.code}" deleted successfully.` };
  }

  /**
   * Records promo usage across both databases
   */
  async recordPromoUsage(code) {
    if (!code) return;
    const cleanCode = code.trim().toUpperCase();
    await PromoCode.updateOne(
      { code: cleanCode },
      { $inc: { usedCount: 1 } }
    ).catch(() => {});

    if (env.OCT25_DB_NAME) {
      try {
        const octDb = getOct25Database();
        await octDb.PromoCode.updateOne(
          { code: cleanCode },
          { $inc: { usedCount: 1 } }
        ).catch(() => {});
      } catch {
        // ignore non-fatal secondary sync
      }
    }
  }

  /**
   * Validates a promo code against registration and event boundaries
   */
  async validatePromoCode({ code, baseAmount, eventId, zoneId }) {
    if (!code || typeof code !== 'string') {
      throw new Error('Promo code is required.');
    }

    const cleanCode = code.trim().toUpperCase();
    let promo = null;
    if (eventId && (eventId === 'prog-25oct-mega-seminar-2026' || eventId.includes('25oct'))) {
      try {
        promo = await getOct25Database().PromoCode.findOne({ code: cleanCode, isActive: true });
      } catch {}
    }
    if (!promo) {
      promo = await PromoCode.findOne({ code: cleanCode, isActive: true });
    }
    if (!promo) {
      try {
        promo = await getOct25Database().PromoCode.findOne({ code: cleanCode, isActive: true });
      } catch {}
    }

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

    let registration = await Registration.findOne({ inquiryId: cleanInquiryId, isDeleted: { $ne: true } });
    if (!registration) {
      try {
        registration = await getOct25Database().Registration.findOne({ inquiryId: cleanInquiryId, isDeleted: { $ne: true } });
      } catch {}
    }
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

    // Attribute to Team 100 member if code belongs to an ambassador
    try {
      const member = await Team100Member.findOne({
        $or: [
          { 'promoCodes.code': cleanCode },
          { referralCode: cleanCode }
        ]
      }).lean();
      if (member) {
        registration.team100MemberId = member._id;
        registration.team100MemberName = member.name;
        registration.team100ReferralCode = member.referralCode;
      }
    } catch (_) {}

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
    let registration = await Registration.findOne({ inquiryId: cleanInquiryId, isDeleted: { $ne: true } });
    if (!registration) {
      try {
        registration = await getOct25Database().Registration.findOne({ inquiryId: cleanInquiryId, isDeleted: { $ne: true } });
      } catch {}
    }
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

    registration.team100MemberId = null;
    registration.team100MemberName = null;
    registration.team100ReferralCode = null;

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

