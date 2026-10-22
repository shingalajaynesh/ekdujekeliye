import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';

const prodUri = 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye?retryWrites=true&w=majority';
const testUri = 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye_test?retryWrites=true&w=majority';

async function updateJasmin() {
  for (const [envName, uri] of [['PROD', prodUri], ['TEST', testUri]]) {
    const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();
    const primaryDb = conn.useDb(envName === 'PROD' ? 'ekdujekeliye' : 'ekdujekeliye_test');
    const octDb = conn.useDb(envName === 'PROD' ? 'ekdujekeliye_oct25' : 'ekdujekeliye_test_oct25');

    for (const db of [primaryDb, octDb]) {
      const res = await db.collection('submission').findOneAndUpdate(
        { inquiryId: 'EKDL-PL-203' },
        {
          $set: {
            isVip: true,
            freeSeatLinkId: '6ad9b255090ece50dcc493bb',
            freeSeatLinkCode: 'influencer',
            freeSeatLinkName: 'VIP Influencer Pass (₹2,999)',
            freeSeatType: 'INFLUENCER',
            vipCategory: 'INFLUENCER',
            tags: ['INFLUENCER', 'FREE_PASS'],
            zoneId: 'zone-pure-love',
            zoneName: 'Pure Love (પ્યોર લવ પાસ)',
            zonePrice: 2999,
            gate: 'Gate B (VIP)',
            status: 'approved',
            'payment.provider': 'free_complimentary',
            'payment.status': 'captured',
            'payment.amount': 0,
            'payment.currency': 'INR',
            'payment.utr': null,
            'payment.paymentId': null,
            'payment.razorpayPaymentId': null,
            'payment.razorpayOrderId': null
          },
          $unset: {
            'payment.bankStatementId': '',
            'payment.rawStatementMatch': ''
          }
        },
        { returnDocument: 'after' }
      );
      if (res) {
        console.log(`[${envName} -> ${db.name}] Updated EKDL-PL-203:`, {
          inquiryId: res.inquiryId,
          tags: res.tags,
          freeSeatType: res.freeSeatType,
          payment: res.payment
        });
      }
    }
    await conn.close();
  }
}

updateJasmin().catch(console.error);
