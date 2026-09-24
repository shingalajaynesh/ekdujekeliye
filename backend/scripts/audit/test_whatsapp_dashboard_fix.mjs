import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

// Load .env
const envPath = path.resolve(process.cwd(), '.env');
fs.readFileSync(envPath, 'utf-8').split('\n').forEach(l => {
  const m = l.match(/^([^#=]+)=(.*)$/);
  if (m) process.env[m[1].trim()] = m[2].trim();
});

const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
await mongoose.connect(uri, { family: 4 });

// Invalidate caches before test
const {
  getEventCommunicationDashboard,
  getEventRegistrationsCommunication,
  getRegistrationTimeline,
  invalidateEventRegsCommCache
} = await import('../../src/modules/whatsapp/lifecycle/communication-dashboard.controller.js');

invalidateEventRegsCommCache();

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    set(key, val) {
      this.headers[key] = val;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
    end() {
      return this;
    }
  };
}

console.log('--- 1. Testing getEventCommunicationDashboard for prog-25oct-mega-seminar-2026 ---');
const req1 = {
  params: { eventId: 'prog-25oct-mega-seminar-2026' },
  user: { role: 'SUPER_ADMIN' }
};
const res1 = createMockRes();
await getEventCommunicationDashboard(req1, res1);

console.log('Dashboard Result:');
console.log('Success:', res1.body?.success);
console.log('Event Name:', res1.body?.eventName);
console.log('Event Date:', res1.body?.eventDate);
console.log('Total Registrations:', res1.body?.summary?.totalRegistrations);
console.log('Confirmed:', res1.body?.summary?.confirmedRegistrations);
console.log('Pending:', res1.body?.summary?.paymentPendingRegistrations);
console.log('Messages Dispatched:', res1.body?.summary?.totalMessagesAttempted);
console.log('Messages Delivered:', res1.body?.summary?.totalMessagesDelivered);
console.log('Payment Confirmed Eligible:', res1.body?.messageTypeStats?.payment_confirmation?.eligible);
console.log('Payment Pending Eligible:', res1.body?.messageTypeStats?.payment_pending?.eligible);

console.log('\n--- 2. Testing getEventRegistrationsCommunication for prog-25oct-mega-seminar-2026 ---');
const req2 = {
  params: { eventId: 'prog-25oct-mega-seminar-2026' },
  query: { page: 1, limit: 10 },
  user: { role: 'SUPER_ADMIN' },
  headers: {}
};
const res2 = createMockRes();
await getEventRegistrationsCommunication(req2, res2);

console.log('Registrations Communication Result:');
console.log('Success:', res2.body?.success);
console.log('Total Count:', res2.body?.pagination?.total);
console.log('Rows returned:', res2.body?.rows?.length);
if (res2.body?.rows?.length > 0) {
  const r0 = res2.body.rows[0];
  console.log('First Attendee Sample:', {
    inquiryId: r0.inquiryId,
    coupleName: r0.coupleName,
    maskedPhone: r0.maskedPhone,
    paymentStatus: r0.paymentStatus,
    passStatus: r0.passStatus,
    health: r0.health,
    totals: r0.totals,
    paymentConfirmedMsg: r0.messages?.paymentConfirmed?.status
  });
}

const sampleInquiryId = res2.body?.rows?.[0]?.inquiryId || 'EKDL-FL-024';
console.log(`\n--- 3. Testing getRegistrationTimeline for ${sampleInquiryId} ---`);
const req3 = {
  params: { inquiryId: sampleInquiryId },
  user: { role: 'SUPER_ADMIN' }
};
const res3 = createMockRes();
await getRegistrationTimeline(req3, res3);

console.log('Timeline Result:');
console.log('Success:', res3.body?.success);
console.log('Inquiry ID:', res3.body?.inquiryId);
console.log('Customer:', res3.body?.customerName);
console.log('Payment Status:', res3.body?.paymentStatus);
console.log('Pass ID:', res3.body?.passId);
console.log('Timeline Events Count:', res3.body?.timeline?.length);

console.log('\n--- 4. Testing Global Overview (eventId === "all") ---');
const req4 = {
  params: { eventId: 'all' },
  query: { page: 1, limit: 5 },
  user: { role: 'SUPER_ADMIN' },
  headers: {}
};
const res4 = createMockRes();
await getEventRegistrationsCommunication(req4, res4);
console.log('Global Registrations Total Count:', res4.body?.pagination?.total);
console.log('Global Rows Returned:', res4.body?.rows?.length);

await mongoose.disconnect();
console.log('\nVerification Complete!');
