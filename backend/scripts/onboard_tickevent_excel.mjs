import { env } from '../src/config/env.js';
import mongoose from 'mongoose';
import crypto from 'crypto';
import { execSync } from 'child_process';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { getNextSequence } from '../src/models/Counter.js';
import { qrPassService } from '../src/modules/passes/qrPass.service.js';
import { invitationCardService } from '../src/services/invitationCard.service.js';
import { sendUtilityTemplate } from '../src/integrations/whatsapp/whatsapp.service.js';
import { resolveModelsForEvent, getOct25Database } from '../src/db/megaEventDb.js';
import { formatToDDMMYYYY } from '../src/utils/dateFormat.js';

const isProd = process.argv.includes('--prod');
const isDryRun = process.argv.includes('--dry-run');
const sendWhatsApp = process.argv.includes('--send-wa');
const defaultExcelPath = 'C:\\Users\\jayne\\Downloads\\Ek_Duje_Ke_Liye_Confirmed_Tickets.xlsx';

const fileArg = process.argv.find(a => a.startsWith('--file='));
const excelPath = fileArg ? fileArg.split('=')[1] : defaultExcelPath;

async function extractExcelRecords(path) {
  const output = execSync(`python scripts/read_tickevent_excel.py "${path}"`, {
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

  const mongoUri = isProd ? env.PROD_MONGO_URI : env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('Database URI is not configured.');
  }

  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB.\n');

  const targetProgramId = 'prog-25oct-mega-seminar-2026';
  const { Registration: RegModel, Event: EventModel } = resolveModelsForEvent(targetProgramId);

  const event = await EventModel.findOne({ id: targetProgramId }).lean() || await Event.findOne({ id: targetProgramId }).lean();
  if (!event) {
    throw new Error(`Target event ${targetProgramId} not found in database!`);
  }
  console.log(`Target Event: "${event.name}" (${event.date} at ${event.venue})\n`);

  const rawRecords = await extractExcelRecords(excelPath);
  console.log(`Found ${rawRecords.length} records in 'Confirmed Tickets' sheet.\n`);

  const results = [];

  for (let i = 0; i < rawRecords.length; i++) {
    const row = rawRecords[i];
    const ticketNo = row['Ticket Number'];
    const orderNo = row['Order Number'];
    const tierName = row['Tier Name'];
    const tierPriceStr = row['Tier Price (₹)'] || row['Tier Price'] || '0';
    const tierPrice = parseFloat(tierPriceStr) || 0;
    const husbandName = (row['Husband Name'] || '').trim();
    const wifeName = (row['Wife Name'] || '').trim();
    const surname = (row['Family Surname'] || '').trim();
    const rawHPhone = row['Husband Phone'] || row['Contact Phone'] || '';
    const cleanHPhone = String(rawHPhone).replace(/\D/g, '').slice(-10);
    const rawWPhone = row['Wife Phone'] || '';
    const cleanWPhone = rawWPhone ? String(rawWPhone).replace(/\D/g, '').slice(-10) : null;
    const hEmail = (row['Husband Email'] || row['Contact Email'] || '').trim().toLowerCase() || null;
    const anniversary = (row['Anniversary Date'] || '').trim() || null;
    const couplePhoto = row['Couple Photo Link'] || '/sample_couple.png';

    console.log(`[${i + 1}/${rawRecords.length}] Inspecting: ${husbandName} & ${wifeName} ${surname} (${cleanHPhone}) | Ticket: ${ticketNo} | Tier: ${tierName}`);

    // Check duplicate
    const existing = await RegModel.findOne({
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
    let padLength = 4;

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
      padLength = 3;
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

    // Generate unique Inquiry ID
    const counterKey = `inquiryNumber_${event.id}_${tierCode}`;
    let inquiryId = '';
    for (let attempt = 0; attempt < 50; attempt++) {
      const counterVal = await getNextSequence(counterKey);
      const candidateId = `EKDL-${tierCode}-${String(counterVal).padStart(padLength, '0')}`;
      const duplicate = await RegModel.findOne({ inquiryId: candidateId }).select('_id').lean();
      if (!duplicate) {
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

    // Mirror to Primary collection if needed
    if (RegModel !== Registration) {
      await Registration.findOneAndUpdate(
        { inquiryId: regDoc.inquiryId },
        { $set: regDoc.toObject ? regDoc.toObject() : { ...regDoc } },
        { upsert: true, new: true }
      ).catch(() => {});
    }

    // Mirror to Oct25 database if configured
    try {
      const octDb = getOct25Database();
      if (octDb && octDb.Registration && octDb.Registration !== RegModel) {
        await octDb.Registration.findOneAndUpdate(
          { inquiryId: regDoc.inquiryId },
          { $set: regDoc.toObject ? regDoc.toObject() : { ...regDoc } },
          { upsert: true, new: true }
        ).catch(() => {});
      }
    } catch (e) {}

    // Issue cryptographic pass
    try {
      await qrPassService.ensurePass(regDoc, event);
      console.log(`   ✓ Pass generated: https://www.ekdujekeliye.in/pass/${inquiryId}`);
    } catch (passErr) {
      console.warn(`   ⚠️ Pass notice for ${inquiryId}:`, passErr.message);
    }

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

  await mongoose.disconnect();
  console.log('Database disconnected. Operation complete.');
}

main().catch(err => {
  console.error('[Onboard TicketEvent] Fatal Error:', err);
  process.exit(1);
});
