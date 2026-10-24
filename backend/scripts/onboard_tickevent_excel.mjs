import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import crypto from 'crypto';
import { execSync } from 'child_process';
import { EventSchema } from '../src/models/Event.js';
import { RegistrationSchema } from '../src/models/Registration.js';
import { CounterSchema } from '../src/models/Counter.js';
import { PassSchema } from '../src/models/Pass.js';
import { FreeSeatLinkSchema } from '../src/models/FreeSeatLink.js';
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
const defaultExcelPath = 'C:\\Users\\jayne\\Downloads\\Ek_Duje_Ke_Liye_Confirmed_Tickets.xlsx';

const fileArg = process.argv.find(a => a.startsWith('--file='));
const excelPath = fileArg ? fileArg.split('=')[1] : defaultExcelPath;

async function extractExcelRecords(filePath) {
  const output = execSync(`python scripts/read_tickevent_excel.py "${filePath}"`, {
    encoding: 'utf-8',
    maxBuffer: 15 * 1024 * 1024
  });
  return JSON.parse(output.trim());
}

async function main() {
  console.log('====================================================');
  console.log(`[Onboard TicketEvent] Mode: ${isProd ? 'PRODUCTION' : 'DEVELOPMENT / TEST'}`);
  console.log(`[Onboard TicketEvent] Dry Run: ${isDryRun ? 'YES (No DB Writes)' : 'NO (Live Ingestion)'}`);
  console.log(`[Onboard TicketEvent] Send WhatsApp: ${sendWhatsApp ? 'YES' : 'NO'}`);
  console.log(`[Onboard TicketEvent] Excel File: ${excelPath}`);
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
  const FreeSeatModel = octDb.model('FreeSeatLink', FreeSeatLinkSchema);
  const PriFreeSeatModel = primaryDb.model('FreeSeatLink', FreeSeatLinkSchema);

  const targetProgramId = 'prog-25oct-mega-seminar-2026';
  const event = await EventModel.findOne({ id: targetProgramId }).lean() || await PriEventModel.findOne({ id: targetProgramId }).lean();
  if (!event) {
    throw new Error(`Target event ${targetProgramId} not found in database!`);
  }
  console.log(`Target Event: "${event.name}" (${event.date} at ${event.venue})\n`);

  const rawRecords = await extractExcelRecords(excelPath);
  console.log(`Found ${rawRecords.length} records in 'Confirmed Tickets' sheet.\n`);

  const results = [];

  for (let i = 0; i < rawRecords.length; i++) {
    const row = rawRecords[i];
    const ticketNo = row['Ticket Number'] || row['ticketNumber'] || row['Ticket #'];
    const orderNo = row['Order Number'] || row['orderNumber'] || row['Order # / Ref'] || row['Order #'];
    const tierName = row['Tier Name'] || row['tierName'];
    const tierPriceStr = row['Tier Price (₹)'] || row['Tier Price'] || row['tierPrice'] || '0';
    const tierPrice = parseFloat(tierPriceStr) || 0;
    const husbandName = (row['Husband Name'] || row['husbandName'] || '').trim();
    const wifeName = (row['Wife Name'] || row['wifeName'] || '').trim();
    const surname = (row['Family Surname'] || row['familySurname'] || '').trim();
    const rawHPhone = row['Husband Phone'] || row['husbandPhone'] || row['Mobile Number'] || row['Contact Phone'] || '';
    const cleanHPhone = String(rawHPhone).replace(/\D/g, '').slice(-10);
    const rawWPhone = row['Wife Phone'] || row['wifePhone'] || '';
    const cleanWPhone = rawWPhone ? String(rawWPhone).replace(/\D/g, '').slice(-10) : null;
    const hEmail = (row['Husband Email'] || row['husbandEmail'] || row['Contact Email'] || row['Email Address'] || '').trim().toLowerCase() || null;
    const anniversary = (row['Anniversary Date'] || row['anniversaryDate'] || '').trim() || null;
    const couplePhoto = row['Couple Photo Link'] || row['couplePhotoUrl'] || '/sample_couple.png';

    console.log(`[${i + 1}/${rawRecords.length}] Inspecting: ${husbandName} & ${wifeName} ${surname} (${cleanHPhone}) | Ticket: ${ticketNo} | Tier: ${tierName}`);

    // Check duplicate in Oct25 DB or Primary DB
    const existing = await RegModel.findOne({
      $or: [
        { phoneNumber: cleanHPhone },
        { 'husband.phone': cleanHPhone },
        { externalTicketId: ticketNo },
        { 'payment.paymentId': ticketNo }
      ],
      isDeleted: { $ne: true }
    }).lean() || await PriRegModel.findOne({
      $or: [
        { phoneNumber: cleanHPhone },
        { 'husband.phone': cleanHPhone },
        { externalTicketId: ticketNo },
        { 'payment.paymentId': ticketNo }
      ],
      isDeleted: { $ne: true }
    }).lean();

    if (existing) {
      console.log(`   ⚠️ Already exists as ${existing.inquiryId} (Status: ${existing.status}). Skipping.\n`);
      results.push({
        status: 'ALREADY_EXISTS',
        inquiryId: existing.inquiryId,
        ticketNo,
        couple: `${husbandName} & ${wifeName} ${surname}`,
        phone: cleanHPhone,
        tier: tierName
      });
      continue;
    }

    // Resolve tier details
    let zoneId = 'zone-heartbeat';
    let canonicalZoneName = 'Heartbeat';
    let gate = 'Gate C / Gate D';
    let tierCode = 'HB';
    let padLength = 3;

    const lowerTier = tierName.toLowerCase();
    if (lowerTier.includes('forever')) {
      zoneId = 'zone-forever-love';
      canonicalZoneName = 'Forever Love';
      gate = 'Gate C1 - C2';
      tierCode = 'FL';
      padLength = 3;
    } else if (lowerTier.includes('beloved')) {
      zoneId = 'zone-beloved';
      canonicalZoneName = 'Beloved';
      gate = 'Gate C1 - C2';
      tierCode = 'BL';
      padLength = 3;
    } else if (lowerTier.includes('pure')) {
      zoneId = 'zone-pure-love';
      canonicalZoneName = 'Pure Love';
      gate = 'Gate C1 - C2';
      tierCode = 'PL';
      padLength = 3;
    } else if (lowerTier.includes('warm')) {
      zoneId = 'zone-warm-hug';
      canonicalZoneName = 'Warm Hug';
      gate = 'Gate C / Gate D';
      tierCode = 'WH';
      padLength = 4;
    } else if (lowerTier.includes('heartbeat')) {
      zoneId = 'zone-heartbeat';
      canonicalZoneName = 'Heartbeat';
      gate = 'Gate C / Gate D';
      tierCode = 'HB';
      padLength = 4;
    }

    if (isDryRun) {
      console.log(`   [DRY RUN] Would assign ${tierCode} inquiry ID for ${canonicalZoneName} (₹${tierPrice})\n`);
      results.push({
        status: 'DRY_RUN',
        inquiryId: `EKDL-${tierCode}-XXXX`,
        ticketNo,
        couple: `${husbandName} & ${wifeName} ${surname}`,
        phone: cleanHPhone,
        tier: canonicalZoneName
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
      phoneNumber: cleanHPhone,
      husband: {
        name: husbandName,
        phone: cleanHPhone,
        mobile: cleanHPhone,
        email: hEmail
      },
      wife: {
        name: wifeName,
        phone: cleanWPhone,
        mobile: cleanWPhone,
        email: null
      },
      anniversaryDate: anniversary,
      primaryContact: 'husband',
      whatsappOptIn: true,
      whatsappOptInAt: new Date(),
      whatsappConsentSource: 'tickevent_partner_import',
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
      couplePhoto,
      mediaProvider: 'CLOUDINARY',
      status: 'approved',
      ticketingPlatform: 'tickevent',
      externalOrderId: orderNo,
      externalTicketId: ticketNo,
      freeSeatLinkCode: 'tickevent',
      freeSeatLinkName: 'TicketEvent Confirmed Pass (Any Tier)',
      vipLinkCode: 'tickevent',
      vipLinkName: 'TicketEvent Confirmed Pass (Any Tier)',
      vipCategory: tierPrice >= 2999 ? 'VIP_GUEST' : undefined,
      payment: {
        provider: 'tickevent',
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
    let headerImageUrl = couplePhoto;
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
          recipientPhone: cleanHPhone,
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
        console.log(`   ✓ WhatsApp message dispatched to +91${cleanHPhone}`);
      } catch (waErr) {
        console.warn(`   ⚠️ WhatsApp notice for ${cleanHPhone}:`, waErr.message);
      }
    }

    results.push({
      status: 'ONBOARDED',
      inquiryId,
      ticketNo,
      couple: `${husbandName} & ${wifeName} ${surname}`,
      phone: cleanHPhone,
      tier: canonicalZoneName,
      price: tierPrice,
      passUrl: `https://www.ekdujekeliye.in/pass/${inquiryId}`
    });

    console.log(`   ✅ Successfully onboarded as ${inquiryId}!\n`);
  }

  console.log('====================================================');
  console.log('                 ONBOARDING SUMMARY                 ');
  console.log('====================================================');
  console.table(results.map(r => ({
    InquiryID: r.inquiryId,
    Couple: r.couple,
    Phone: r.phone,
    Tier: r.tier,
    TicketNo: r.ticketNo,
    Status: r.status
  })));

  // Sync tickevent free seat link count
  const tickeventCount = await RegModel.countDocuments({
    $or: [
      { ticketingPlatform: 'tickevent' },
      { freeSeatLinkCode: 'tickevent' }
    ],
    isDeleted: { $ne: true }
  });

  await FreeSeatModel.updateOne(
    { code: 'tickevent' },
    { $set: { usedSeats: tickeventCount } }
  );
  await PriFreeSeatModel.updateOne(
    { code: 'tickevent' },
    { $set: { usedSeats: tickeventCount } }
  );
  console.log(`Synced tickevent usedSeats -> ${tickeventCount}`);

  await conn.close();
  console.log('Database connection closed. Operation complete.');
}

main().catch(err => {
  console.error('[Onboard TicketEvent] Fatal Error:', err);
  process.exit(1);
});
