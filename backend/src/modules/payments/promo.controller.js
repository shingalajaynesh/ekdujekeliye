import { promoService } from './promo.service.js';

/**
 * Super Admin Controller for dynamic Promo Code & Coupon Management
 */
export async function listPromoCodes(req, res) {
  try {
    const result = await promoService.getAllPromoCodes();
    return res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('[Promo Controller] listPromoCodes error:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch promo codes.'
    });
  }
}

export async function createPromoCode(req, res) {
  try {
    const promo = await promoService.createPromoCode(req.body);
    return res.status(201).json({
      success: true,
      message: `પ્રોમો કોડ "${promo.code}" સફળતાપૂર્વક બનાવવામાં આવ્યો છે.`,
      data: promo
    });
  } catch (error) {
    console.error('[Promo Controller] createPromoCode error:', error);
    return res.status(400).json({
      success: false,
      error: error.message || 'Failed to create promo code.'
    });
  }
}

export async function updatePromoCode(req, res) {
  try {
    const { id } = req.params;
    const promo = await promoService.updatePromoCode(id, req.body);
    return res.json({
      success: true,
      message: `પ્રોમો કોડ "${promo.code}" સફળતાપૂર્વક અપડેટ કરવામાં આવ્યો છે.`,
      data: promo
    });
  } catch (error) {
    console.error('[Promo Controller] updatePromoCode error:', error);
    return res.status(400).json({
      success: false,
      error: error.message || 'Failed to update promo code.'
    });
  }
}

export async function togglePromoCode(req, res) {
  try {
    const { id } = req.params;
    const promo = await promoService.togglePromoStatus(id);
    return res.json({
      success: true,
      message: `પ્રોમો કોડ "${promo.code}" હવે ${promo.isActive ? 'સક્રિય (Active)' : 'નિષ્ક્રિય (Paused)'} છે.`,
      data: promo
    });
  } catch (error) {
    console.error('[Promo Controller] togglePromoCode error:', error);
    return res.status(400).json({
      success: false,
      error: error.message || 'Failed to toggle promo code status.'
    });
  }
}

export async function deletePromoCode(req, res) {
  try {
    const { id } = req.params;
    const result = await promoService.deletePromoCode(id);
    return res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    console.error('[Promo Controller] deletePromoCode error:', error);
    return res.status(400).json({
      success: false,
      error: error.message || 'Failed to delete promo code.'
    });
  }
}
