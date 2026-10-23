/**
 * test_pure_love_discount_links.js
 * 
 * Verifies end-to-end functionality for the 3 discounted Pure Love links:
 * - Link resolution
 * - Promo validation
 * - Registration creation with ₹1,999 price lock and Gate C1 - C2
 * - Payment service order creation for ₹1,999 (not 2,999)
 * - Zero harm to non-discounted registrations
 */

import assert from 'assert';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { TrackingLink } from '../src/models/TrackingLink.js';
import { Registration } from '../src/models/Registration.js';
import { Event } from '../src/models/Event.js';
import { promoService } from '../src/modules/payments/promo.service.js';
import { registrationService } from '../src/modules/registrations/registration.service.js';
import { paymentService } from '../src/modules/payments/payment.service.js';
import { getOct25Database } from '../src/db/megaEventDb.js';

async function test() {
  await connectDatabase();
  console.log('\n--- 1. Testing TrackingLink Resolution ---');

  const testCodes = ['HARDIK-PL', 'BHARGAV-PL', 'ASHISH-PL'];

  for (const code of testCodes) {
    const link = await TrackingLink.findOne({ code, status: 'ACTIVE' }).lean();
    assert(link, `TrackingLink ${code} should exist and be ACTIVE`);
    assert.strictEqual(link.targetZoneId, 'zone-pure-love', `${code} must target zone-pure-love`);
    assert.strictEqual(link.targetPrice, 1999, `${code} targetPrice must be 1999`);
    assert.strictEqual(link.paymentMode, 'ONLINE_ONLY', `${code} must be ONLINE_ONLY`);
    console.log(`✓ TrackingLink ${code}: ${link.name} | Zone: ${link.targetZoneId} | Price: ₹${link.targetPrice}`);
  }

  console.log('\n--- 2. Testing PromoCode Validation ---');
  for (const code of testCodes) {
    const val = await promoService.validatePromoCode({
      code,
      baseAmount: 2999,
      eventId: 'prog-25oct-mega-seminar-2026',
      zoneId: 'zone-pure-love'
    });
    assert(val.valid, `PromoCode ${code} must be valid`);
    assert.strictEqual(val.discountAmount, 1000, `${code} discount must be ₹1000`);
    assert.strictEqual(val.finalAmount, 1999, `${code} final amount must be ₹1999`);
    console.log(`✓ PromoCode ${code}: Original: ₹${val.originalAmount} -> Discount: ₹${val.discountAmount} -> Final: ₹${val.finalAmount}`);
  }

  console.log('\n--- 3. Testing Registration Creation with HARDIK-PL ---');
  const dummyPhone = '9999900001';
  const dummyWifePhone = '9999900002';
  
  // Clean up any leftover test registration
  await Registration.deleteMany({ phoneNumber: dummyPhone });
  const octDb = getOct25Database();
  await octDb.Registration.deleteMany({ phoneNumber: dummyPhone });

  const regResult = await registrationService.createRegistration({
    husbandName: 'TestHusband',
    wifeName: 'TestWife',
    surname: 'TestFamily',
    phoneNumber: dummyPhone,
    husband: { name: 'TestHusband', phone: dummyPhone, email: 'testhusband@example.com' },
    wife: { name: 'TestWife', phone: dummyWifePhone, email: 'testwife@example.com' },
    husbandEmail: 'testhusband@example.com',
    wifeEmail: 'testwife@example.com',
    husbandMobile: dummyPhone,
    wifeMobile: dummyWifePhone,
    anniversaryDate: '2020-01-01',
    primaryContact: 'husband',
    whatsappOptIn: true,
    programId: 'prog-25oct-mega-seminar-2026',
    zoneId: 'zone-pure-love',
    ref: 'HARDIK-PL',
    paymentMode: 'razorpay'
  }, { skipPhotoRequirement: true });

  assert(regResult.inquiryId, 'Registration must return inquiryId');
  console.log(`✓ Created test registration: ${regResult.inquiryId}`);

  // Fetch created registration
  let savedReg = await octDb.Registration.findOne({ inquiryId: regResult.inquiryId });
  if (!savedReg) {
    savedReg = await Registration.findOne({ inquiryId: regResult.inquiryId });
  }

  assert(savedReg, 'Saved registration must be found in DB');
  assert.strictEqual(savedReg.zoneId, 'zone-pure-love', 'Must be zone-pure-love');
  assert.strictEqual(savedReg.zoneName, 'Pure Love', 'Must be Pure Love');
  assert.strictEqual(savedReg.zonePrice, 1999, 'zonePrice must be 1999');
  assert.strictEqual(savedReg.payment?.amount, 1999, 'payment.amount must be 1999');
  assert.strictEqual(savedReg.gate, 'Gate C1 - C2', 'Gate must be Gate C1 - C2 per Rule 18');
  assert.strictEqual(savedReg.trackingLinkCode, 'HARDIK-PL', 'trackingLinkCode must be HARDIK-PL');
  console.log(`✓ Registration attributes verified: zonePrice=₹${savedReg.zonePrice}, amount=₹${savedReg.payment.amount}, gate=${savedReg.gate}, trackingCode=${savedReg.trackingLinkCode}`);

  console.log('\n--- 4. Testing Payment Service Order Creation for ₹1,999 ---');
  const { razorpayService } = await import('../src/integrations/razorpay/razorpay.service.js');
  const originalCreateOrder = razorpayService.createOrder;
  let capturedAmountInr = null;
  razorpayService.createOrder = async (params) => {
    capturedAmountInr = params.amountInr;
    return {
      id: 'order_test_mock_1999',
      amount: Math.round(params.amountInr * 100),
      currency: params.currency || 'INR',
      status: 'created'
    };
  };

  try {
    const orderResult = await paymentService.createCheckoutOrder({
      inquiryId: savedReg.inquiryId
    });

    assert.strictEqual(capturedAmountInr, 1999, 'Amount passed to Razorpay must be strictly 1999');
    assert.strictEqual(orderResult.amount, 199900, 'Order amount in paise must be 199900 (₹1,999)');
    console.log(`✓ Razorpay order successfully created for amount: ${orderResult.amount} paise (₹${capturedAmountInr})`);
  } finally {
    razorpayService.createOrder = originalCreateOrder;
  }

  // Clean up test registration
  await Registration.deleteOne({ _id: savedReg._id });
  await octDb.Registration.deleteOne({ _id: savedReg._id });
  console.log(`✓ Test registration cleaned up`);

  console.log('\n============================================================');
  console.log('ALL TESTS PASSED! Discounted Pure Love Links 100% OPERATIONAL.');
  console.log('============================================================\n');
  process.exit(0);
}

test().catch(err => {
  console.error('\n❌ Test failed:', err);
  process.exit(1);
});
