import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Registration } from '../src/models/Registration.js';
import { PromoCode } from '../src/models/PromoCode.js';
import { phonePeService } from '../src/integrations/phonepe/phonepe.service.js';
import { promoService } from '../src/modules/payments/promo.service.js';

async function runTest() {
  await mongoose.connect(env.MONGO_URI, { dbName: env.DB_NAME });
  console.log(`Connected to ${env.DB_NAME}`);

  // 1. Find or create a test registration for 25 Oct Mega Seminar
  const testInquiryId = 'EKDL-TEST-PHONEPE-01';
  let reg = await Registration.findOne({ inquiryId: testInquiryId });
  if (!reg) {
    reg = new Registration({
      inquiryId: testInquiryId,
      customerToken: 'tok_test_phonepe_123',
      programId: 'prog-25oct-mega-seminar-2026',
      programName: 'Ek Duje Ke Liye - 25 Oct Mega Seminar 2026',
      programDate: '2026-10-25',
      husbandName: 'Rahul',
      wifeName: 'Anjali',
      surname: 'Sharma',
      phoneNumber: '9924904555',
      zoneId: 'zone-forever-love',
      zoneName: 'Forever Love',
      zonePrice: 1500,
      payment: {
        amount: 1500,
        provider: 'phonepe',
        status: 'pending'
      },
      status: 'pending'
    });
    await reg.save();
    console.log(`✓ Created test registration: ${testInquiryId} with price ₹1500`);
  } else {
    reg.payment.amount = 1500;
    reg.zonePrice = 1500;
    reg.promoCode = undefined;
    reg.status = 'pending';
    await reg.save();
    console.log(`✓ Reset test registration: ${testInquiryId}`);
  }

  // 2. Test PhonePe UPI URI Generator
  const uri = phonePeService.generateUpiUri({
    amount: reg.payment.amount,
    inquiryId: reg.inquiryId
  });
  console.log('✓ Generated UPI URI:', uri);
  if (!uri.includes('pa=Q240427916%40ybl') && !uri.includes('pa=Q240427916@ybl')) {
    throw new Error('VPA mismatch in UPI URI!');
  }
  if (!uri.includes('am=1500.00')) {
    throw new Error('Amount mismatch in UPI URI!');
  }
  if (!uri.includes(`tn=${testInquiryId}`)) {
    throw new Error('Transaction note mismatch in UPI URI!');
  }

  // 3. Test Applying Promo Code 'EDKL500'
  const applyRes = await promoService.applyPromoCode({
    inquiryId: testInquiryId,
    code: 'EDKL500'
  });
  console.log('✓ Promo Apply Result:', applyRes);
  if (applyRes.newAmount !== 1000) {
    throw new Error(`Expected newAmount 1000, got ${applyRes.newAmount}`);
  }

  // 4. Test UPI URI after Promo Code
  const discountedUri = phonePeService.generateUpiUri({
    amount: applyRes.newAmount,
    inquiryId: testInquiryId
  });
  console.log('✓ Discounted UPI URI:', discountedUri);
  if (!discountedUri.includes('am=1000.00')) {
    throw new Error('Discounted amount mismatch in UPI URI!');
  }

  // 5. Test Removing Promo Code
  const removeRes = await promoService.removePromoCode({
    inquiryId: testInquiryId
  });
  console.log('✓ Promo Remove Result:', removeRes);
  if (removeRes.newAmount !== 1500) {
    throw new Error(`Expected restored amount 1500, got ${removeRes.newAmount}`);
  }

  // 6. Test Percentage Promo Code 'COUPLE10' (10% of 1500 = 150 off => 1350)
  const pctRes = await promoService.applyPromoCode({
    inquiryId: testInquiryId,
    code: 'COUPLE10'
  });
  console.log('✓ Percentage Promo Result:', pctRes);
  if (pctRes.newAmount !== 1350 || pctRes.discountAmount !== 150) {
    throw new Error(`Expected 1350 with 150 discount, got ${pctRes.newAmount} & ${pctRes.discountAmount}`);
  }

  // Cleanup test reg promo
  await promoService.removePromoCode({ inquiryId: testInquiryId });

  console.log('\n========================================');
  console.log('ALL PHONEPE & PROMO BACKEND TESTS PASSED!');
  console.log('========================================\n');

  await mongoose.disconnect();
}

runTest().catch((err) => {
  console.error('Test Failed:', err);
  process.exit(1);
});
