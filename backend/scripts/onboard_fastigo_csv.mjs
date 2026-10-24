import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import crypto from 'crypto';
import { EventSchema } from '../src/models/Event.js';
import { RegistrationSchema } from '../src/models/Registration.js';
import { CounterSchema } from '../src/models/Counter.js';
import { PassSchema } from '../src/models/Pass.js';
import { signPassPayload } from '../src/modules/passes/qrPass.service.js';
import { invitationCardService } from '../src/services/invitationCard.service.js';
import { sendUtilityTemplate } from '../src/integrations/whatsapp/whatsapp.service.js';
import { formatToDDMMYYYY } from '../src/utils/dateFormat.js';

// Load candidate .env safely
const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
let envContent = '';
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    envContent = fs.readFileSync(envPath, 'utf-8');
    break;
  }
}
const env = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim();
  }
});

const isProd = process.argv.includes('--prod');
const isDryRun = process.argv.includes('--dry-run');
const sendWhatsApp = process.argv.includes('--send-wa');
const defaultCsvPath = 'C:\\Users\\jayne\\Downloads\\Ek_Duje_Ke_Liye_Attendees.csv';

const fileArg = process.argv.find(a => a.startsWith('--file='));
const csvPath = fileArg ? fileArg.split('=')[1] : defaultCsvPath;

function parseCsvRecords(filePath) {
  if (fs.existsSync(filePath)) {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length > 1) {
      const headers = lines[0].split(',').map(h => h.trim());
      const records = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map(c => c.trim());
        const rec = {};
        headers.forEach((h, idx) => {
          rec[h] = cols[idx] || '';
        });
        records.push(rec);
      }
      return records;
    }
  }

  // Fallback to provided 3 records
  return [
    {
      'Sr No': '1',
      'Attendee Name': 'shivam kanjiya',
      'Phone Number': '9638925386',
      'Ticket Type': 'Heart beat',
      'Tickets Booked': '1',
      'Scanned Count': '0',
      'Pass Date': '25-10-2026',
      'Booking Date': '14-10-2026',
      'Booking Time': '9:50 PM',
      'Pass Type': 'Paid Ticket'
    },
    {
      'Sr No': '2',
      'Attendee Name': 'renis',
      'Phone Number': '9510789412',
      'Ticket Type': 'Warm Huge',
      'Tickets Booked': '1',
      'Scanned Count': '0',
      'Pass Date': '25-10-2026',
      'Booking Date': '06-10-2026',
      'Booking Time': '11:45 AM',
      'Pass Type': 'Paid Ticket'
    },
    {
      'Sr No': '3',
      'Attendee Name': 'bhargav',
      'Phone Number': '9499713264',
      'Ticket Type': 'Pure Love',
      'Tickets Booked': '1',
      'Scanned Count': '0',
      'Pass Date': '25-10-2026',
      'Booking Date': '08-10-2026',
      'Booking Time': '9:24 AM',
      'Pass Type': 'Paid Ticket'
    }
  ];
}

async function main() {
  console.log('====================================================');
  console.log(`[Onboard Fastigo] Mode: ${isProd ? 'PRODUCTION' : 'DEVELOPMENT / TEST'}`);
  console.log(`[Onboard Fastigo] Dry Run: ${isDryRun ? 'YES (No DB Writes)' : 'NO (Live Ingestion)'}`);
  console.log(`[Onboard Fastigo] Send WhatsApp: ${sendWhatsApp ? 'YES' : 'NO'}`);
  console.log(`[Onboard Fastigo] CSV File: ${csvPath}`);
  console.log('====================================================\n');

  const mongoUri = isProd ? (env.PROD_MONGO_URI || process.env.PROD_MONGO_URI) : (env.MONGO_URI || process.env.MONGO_URI);
  if (!mongoUri) {
    throw new Error('Database URI is not configured.');
  }

  const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();
  console.log(`Connected to Cluster: ${conn.host}\n`);

  const primaryDb = conn.useDb(isProd ? 'ekdujekeliye' : 'ekdujekeliye_test');
  const octDb = conn.useDb(isProd ? 'ekdujekeliye_oct25' : 'ekdujekeliye_test_oct25');

  console.log(`Primary Database: ${primaryDb.name}`);
  console.log(`Dedicated Event Database: ${octDb.name}\n`);

  const RegModel = octDb.model('Submission', RegistrationSchema);
  const PriRegModel = primaryDb.model('Submission', RegistrationSchema);
  const EventModel = octDb.model('Program', EventSchema);
  const PriEventModel = primaryDb.model('Program', EventSchema);
  const CounterModel = primaryDb.model('Counter', CounterSchema);
  const PassModel = primaryDb.model('Pass', PassSchema);
  const OctPassModel = octDb.model('Pass', PassSchema);

  const targetProgramId = 'prog-25oct-mega-seminar-2026';
  const event = await EventModel.findOne({ id: targetProgramId }).lean() || await PriEventModel.findOne({ id: targetProgramId }).lean();
  if (!event) {
    throw new Error(`Target event ${targetProgramId} not found in database!`);
  }
  console.log(`Target Event: "${event.name}" (${event.date} at ${event.venue})\n`);

  const rawRecords = parseCsvRecords(csvPath);
  console.log(`Found ${rawRecords.length} records to process.\n`);

  const results = [];

  for (let i = 0; i < rawRecords.length; i++) {
    const row = rawRecords[i];
    const rawName = (row['Attendee Name'] || '').trim();
    const rawPhone = row['Phone Number'] || '';
    const cleanPhone = String(rawPhone).replace(/\D/g, '').slice(-10);
    const rawTier = (row['Ticket Type'] || '').trim();
    const bookingDate = row['Booking Date'] || '';
    const bookingTime = row['Booking Time'] || '';
    const ticketNo = `FASTIGO-TKT-${cleanPhone.slice(-6)}`;
    const orderNo = `FASTIGO-ORD-${cleanPhone.slice(-6)}`;

    // Parse Name cleanly
    const nameParts = rawName.split(/\s+/).map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase());
    let husbandName = '';
    let surname = 'Couple';
    let wifeName = 'Partner';

    if (nameParts.length >= 2) {
      husbandName = nameParts.slice(0, -1).join(' ');
      surname = nameParts[nameParts.length - 1];
      wifeName = 'Partner';
    } else if (nameParts.length === 1 && nameParts[0]) {
      husbandName = nameParts[0];
      surname = 'Couple';
      wifeName = 'Partner';
    } else {
      husbandName = 'Fastigo Guest';
      surname = 'Couple';
      wifeName = 'Partner';
    }

    console.log(`[${i + 1}/${rawRecords.length}] Inspecting: ${husbandName} & ${wifeName} ${surname} (${cleanPhone}) | Tier: ${rawTier}`);

    // Check duplicate
    const existing = await RegModel.findOne({
      $or: [
        { phoneNumber: cleanPhone },
        { 'husband.phone': cleanPhone },
        { externalTicketId: ticketNo }
      ],
      isDeleted: { $ne: true }
    }).lean() || await PriRegModel.findOne({
      $or: [
        { phoneNumber: cleanPhone },
        { 'husband.phone': cleanPhone },
        { externalTicketId: ticketNo }
      ],
      isDeleted: { $ne: true }
    }).lean();

    if (existing) {
      console.log(`   ⚠️ Already exists as ${existing.inquiryId} (Status: ${existing.status}). Skipping.\n`);
      results.push({
        status: 'ALREADY_EXISTS',
        inquiryId: existing.inquiryId,
        couple: `${husbandName} & ${wifeName} ${surname}`,
        phone: cleanPhone,
        tier: rawTier
      });
      continue;
    }

    // Resolve tier details
    let zoneId = 'zone-heartbeat';
    let canonicalZoneName = 'Heartbeat';
    let gate = 'Gate C / Gate D';
    let tierCode = 'HB';
    let tierPrice = 999;
    let padLength = 3;

    const lowerTier = rawTier.toLowerCase();
    if (lowerTier.includes('forever')) {
      zoneId = 'zone-forever-love';
      canonicalZoneName = 'Forever Love';
      gate = 'Gate C1 - C2';
      tierCode = 'FL';
      tierPrice = 4999;
      padLength = 3;
    } else if (lowerTier.includes('beloved')) {
      zoneId = 'zone-beloved';
      canonicalZoneName = 'Beloved';
      gate = 'Gate C1 - C2';
      tierCode = 'BL';
      tierPrice = 2999;
      padLength = 3;
    } else if (lowerTier.includes('pure')) {
      zoneId = 'zone-pure-love';
      canonicalZoneName = 'Pure Love';
      gate = 'Gate C1 - C2';
      tierCode = 'PL';
      tierPrice = 1999;
      padLength = 3;
    } else if (lowerTier.includes('warm')) {
      zoneId = 'zone-warm-hug';
      canonicalZoneName = 'Warm Hug';
      gate = 'Gate C / Gate D';
      tierCode = 'WH';
      tierPrice = 1499;
      padLength = 3;
    } else {
      zoneId = 'zone-heartbeat';
      canonicalZoneName = 'Heartbeat';
      gate = 'Gate C / Gate D';
      tierCode = 'HB';
      tierPrice = 999;
      padLength = 3;
    }

    if (isDryRun) {
      console.log(`   [DRY RUN] Would assign ${tierCode} inquiry ID for ${canonicalZoneName} (₹${tierPrice})\n`);
      results.push({
        status: 'DRY_RUN',
        inquiryId: `EKDL-${tierCode}-XXXX`,
        couple: `${husbandName} & ${wifeName} ${surname}`,
        phone: cleanPhone,
        tier: canonicalZoneName,
        price: tierPrice
      });
      continue;
    }

    // Generate unique Inquiry ID atomically using primary Counter collection
    const counterKey = `inquiryNumber_${event.id}_${tierCode}`;
    let inquiryId = '';
    for (let attempt = 0; attempt < 50; attempt++) {
      const counterDoc = await CounterModel.findOneAndUpdate(
        { $or: [{ _id: counterKey }, { name: counterKey }] },
        {
          $inc: { seq: 1 },
          $set: { name: counterKey }
        },
        { returnDocument: 'after', upsert: true }
      );
      const counterVal = counterDoc.seq;
      const candidateId = `EKDL-${tierCode}-${String(counterVal).padStart(padLength, '0')}`;
      const duplicateOct = await RegModel.findOne({ inquiryId: candidateId }).select('_id').lean();
      const duplicatePri = await PriRegModel.findOne({ inquiryId: candidateId }).select('_id').lean();
      if (!duplicateOct && !duplicatePri) {
        inquiryId = candidateId;
        break;
      }
    }

    if (!inquiryId) {
      const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
      inquiryId = `EKDL-${tierCode}-${rand}`;
    }

    const regDoc = new RegModel({
      inquiryId,
      customerToken: crypto.randomBytes(16).toString('hex'),
      husbandName,
      wifeName,
      surname,
      phoneNumber: cleanPhone,
      husband: {
        name: husbandName,
        phone: cleanPhone,
        mobile: cleanPhone,
        email: null
      },
      wife: {
        name: wifeName,
        phone: null,
        mobile: null,
        email: null
      },
      anniversaryDate: null,
      primaryContact: 'husband',
      whatsappOptIn: true,
      whatsappOptInAt: new Date(),
      whatsappConsentSource: 'fastigo_partner_import',
      whatsappMarketingOptIn: false,
      whatsappOptOutAt: null,
      whatsappOptOutReason: '',
      isVip: tierPrice >= 2999,
      zoneId,
      zoneName: canonicalZoneName,
      zonePrice: tierPrice,
      gate,
      programId: event.id,
      programName: event.name,
      programDate: event.date,
      programTime: event.time || '1:30 PM',
      venue: event.venue || 'Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat',
      couplePhoto: '/sample_couple.png',
      mediaProvider: 'CLOUDINARY',
      status: 'approved',
      ticketingPlatform: 'fastigo',
      externalOrderId: orderNo,
      externalTicketId: ticketNo,
      freeSeatLinkCode: 'fastigo',
      payment: {
        provider: 'fastigo',
        status: 'captured',
        amount: tierPrice,
        currency: 'INR',
        orderId: orderNo,
        paymentId: ticketNo,
        paidAt: new Date(),
        createdAt: new Date()
      },
      attendance: 'unmarked',
      frameExportStatus: 'NOT_EXPORTED'
    });

    await regDoc.save();

    // Mirror to Primary DB collection
    await PriRegModel.findOneAndUpdate(
      { inquiryId: regDoc.inquiryId },
      { $set: regDoc.toObject ? regDoc.toObject() : { ...regDoc } },
      { upsert: true, returnDocument: 'after' }
    ).catch(err => console.warn(`   ⚠️ Primary mirror notice:`, err.message));

    // Issue cryptographic pass in Primary DB (where scanners / passes live) and Oct DB
    const passId = `EDKL-P-${crypto.randomBytes(7).toString('hex').toUpperCase()}`;
    const nowSeconds = Math.floor(Date.now() / 1000);
    const passPayload = {
      v: 1,
      eventId: event.id,
      passId,
      version: 1,
      issuedAt: nowSeconds,
      keyId: 'edkl-k1'
    };
    const qrToken = signPassPayload(passPayload);

    const passData = {
      passId,
      eventId: event.id,
      registrationId: regDoc._id,
      inquiryId,
      version: 1,
      qrVersion: 1,
      status: 'ACTIVE',
      qrToken,
      keyId: 'edkl-k1',
      firstScannedAt: null,
      firstScannedBy: null,
      lastScannedAt: null,
      scanCount: 0,
      issuedAt: new Date()
    };

    await PassModel.findOneAndUpdate(
      { inquiryId, eventId: event.id },
      { $set: passData },
      { upsert: true, returnDocument: 'after' }
    );
    await OctPassModel.findOneAndUpdate(
      { inquiryId, eventId: event.id },
      { $set: passData },
      { upsert: true, returnDocument: 'after' }
    );
    console.log(`   ✓ Pass generated: https://www.ekdujekeliye.in/pass/${inquiryId}`);

    // Generate personalized invitation card
    let headerImageUrl = '/sample_couple.png';
    try {
      const cardRes = await invitationCardService.ensureInvitationCardImage(regDoc, event);
      if (cardRes && cardRes.cardUrl) {
        headerImageUrl = cardRes.cardUrl;
        console.log(`   ✓ Invitation card rendered: ${headerImageUrl}`);
      }
    } catch (cardErr) {
      console.warn(`   ⚠️ Card notice for ${inquiryId}:`, cardErr.message);
    }

    // Optional WhatsApp dispatch
    if (sendWhatsApp) {
      try {
        const customerName = `${husbandName} & ${wifeName}`.trim();
        await sendUtilityTemplate({
          recipientPhone: cleanPhone,
          templateKey: 'edkl_personal_invitation_24h_v2',
          languageCode: 'en_US',
          variables: {
            customerName,
            eventName: event.name || 'Ek Duje Ke Liye Seminar',
            eventDate: formatToDDMMYYYY(event.date) || '25-10-2026',
            eventTime: event.time || '1:30 PM',
            venue: event.venue || 'Pandit Dindayal Upadhyay Indoor Stadium, Surat',
            registrationId: inquiryId,
            inquiryId,
            headerImageUrl
          }
        });
        console.log(`   ✓ WhatsApp message dispatched to +91${cleanPhone}`);
      } catch (waErr) {
        console.warn(`   ⚠️ WhatsApp notice for ${cleanPhone}:`, waErr.message);
      }
    }

    results.push({
      status: 'ONBOARDED',
      inquiryId,
      couple: `${husbandName} & ${wifeName} ${surname}`,
      phone: cleanPhone,
      tier: canonicalZoneName,
      price: tierPrice,
      passUrl: `https://www.ekdujekeliye.in/pass/${inquiryId}`
    });

    console.log(`   ✅ Successfully onboarded as ${inquiryId}!\n`);
  }

  console.log('====================================================');
  console.log('            FASTIGO ONBOARDING SUMMARY              ');
  console.log('====================================================');
  console.table(results.map(r => ({
    InquiryID: r.inquiryId,
    Couple: r.couple,
    Phone: r.phone,
    Tier: r.tier,
    Price: r.price,
    Status: r.status
  })));

  await conn.close();
  console.log('Database connection closed. Operation complete.');
}

main().catch(err => {
  console.error('[Onboard Fastigo] Fatal Error:', err);
  process.exit(1);
});
