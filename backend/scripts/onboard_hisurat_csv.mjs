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
import { env } from '../src/config/env.js';

const isProd = process.argv.includes('--prod');
const isDryRun = process.argv.includes('--dry-run');
const sendWhatsApp = process.argv.includes('--send-wa');
const defaultCsvPath = 'C:\\Users\\jayne\\Downloads\\Ek Duje Ke Liye World Record Couple Seminar Pro Edition_sold_tickets.csv';

const fileArg = process.argv.find(a => a.startsWith('--file='));
const csvPath = fileArg ? fileArg.split('=')[1] : defaultCsvPath;

function parseCsvLine(text) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (inQuotes && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (c === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += c;
    }
  }
  result.push(cur.trim());
  return result;
}

function parseCsvRecords(filePath) {
  if (fs.existsSync(filePath)) {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length > 1) {
      const headers = parseCsvLine(lines[0]);
      const records = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        const rec = {};
        headers.forEach((h, idx) => {
          rec[h] = cols[idx] || '';
        });
        // Ignore summary total rows
        const ticketType = rec['Ticket Type'] || '';
        const phone = rec['Customer Number'] || '';
        if (ticketType.includes('TOTAL') || !phone) {
          continue;
        }
        records.push(rec);
      }
      return records;
    }
  }

  // Fallback to HiSurat known sold record
  return [
    {
      'Payment ID': '6ad27114518cb64bd31ae820',
      'Event Date': '25 Oct, 2026',
      'Event Time': '12:30 PM',
      'Customer Name': 'Pyarie',
      'Customer Number': '9016564926',
      'Customer Email Id': 'ankur.prajapati.8313@gmail.com',
      'Ticket Type': 'Heartbeat World Record Couple Pass',
      'Quantity': '1',
      'Price': '999',
      'Total Amount': '999',
      'Charged Amount': '999',
      'Booked On': '17 Oct, 2026 | 12:16 AM'
    }
  ];
}

async function main() {
  console.log('====================================================');
  console.log(`[Onboard HiSurat] Mode: ${isProd ? 'PRODUCTION' : 'DEVELOPMENT / TEST'}`);
  console.log(`[Onboard HiSurat] Dry Run: ${isDryRun ? 'YES (No DB Writes)' : 'NO (Live Ingestion)'}`);
  console.log(`[Onboard HiSurat] Send WhatsApp: ${sendWhatsApp ? 'YES' : 'NO'}`);
  console.log(`[Onboard HiSurat] CSV File: ${csvPath}`);
  console.log('====================================================\n');

  const mongoUri = isProd ? env.PROD_MONGO_URI : env.MONGO_URI;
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
  const OctCounterModel = octDb.model('Counter', CounterSchema);
  const PassModel = primaryDb.model('Pass', PassSchema);
  const OctPassModel = octDb.model('Pass', PassSchema);

  const targetProgramId = 'prog-25oct-mega-seminar-2026';
  const event = await EventModel.findOne({ id: targetProgramId }).lean() || await PriEventModel.findOne({ id: targetProgramId }).lean();
  if (!event) {
    throw new Error(`Target event ${targetProgramId} not found in database!`);
  }
  console.log(`Target Event: "${event.name}" (${event.date} at ${event.venue})\n`);

  const rawRecords = parseCsvRecords(csvPath);
  console.log(`Found ${rawRecords.length} valid tickets to process.\n`);

  const results = [];

  for (let i = 0; i < rawRecords.length; i++) {
    const row = rawRecords[i];
    const paymentId = (row['Payment ID'] || '').trim();
    const rawCustomerName = (row['Customer Name'] || '').trim();
    const rawPhone = row['Customer Number'] || '';
    const cleanPhone = String(rawPhone).replace(/\D/g, '').slice(-10);
    const rawEmail = (row['Customer Email Id'] || '').trim().toLowerCase();
    const rawTier = (row['Ticket Type'] || '').trim();
    const bookedOn = row['Booked On'] || '';
    const priceVal = Number(row['Price']) || 999;
    const ticketNo = paymentId ? `HISURAT-TKT-${paymentId.slice(-8).toUpperCase()}` : `HISURAT-TKT-${cleanPhone.slice(-6)}`;
    const orderNo = paymentId ? `HISURAT-ORD-${paymentId.slice(-8).toUpperCase()}` : `HISURAT-ORD-${cleanPhone.slice(-6)}`;

    console.log(`[${i + 1}/${rawRecords.length}] Processing HiSurat Attendee: "${rawCustomerName}" (${cleanPhone}) | Tier: "${rawTier}" | Payment ID: ${paymentId}`);

    // Check if ALREADY approved with this paymentId or phone
    const existingApproved = await RegModel.findOne({
      $or: [
        { phoneNumber: cleanPhone, status: 'approved' },
        { 'payment.paymentId': paymentId },
        { externalTicketId: ticketNo }
      ],
      isDeleted: { $ne: true }
    }).lean() || await PriRegModel.findOne({
      $or: [
        { phoneNumber: cleanPhone, status: 'approved' },
        { 'payment.paymentId': paymentId },
        { externalTicketId: ticketNo }
      ],
      isDeleted: { $ne: true }
    }).lean();

    if (existingApproved) {
      console.log(`   ⚠️ Already exists as approved: ${existingApproved.inquiryId} (${existingApproved.husbandName} & ${existingApproved.wifeName} ${existingApproved.surname}). Skipping.\n`);
      results.push({
        status: 'ALREADY_EXISTS',
        inquiryId: existingApproved.inquiryId,
        couple: `${existingApproved.husbandName} & ${existingApproved.wifeName} ${existingApproved.surname}`,
        phone: cleanPhone,
        tier: existingApproved.zoneName || rawTier
      });
      continue;
    }

    // Check if there is an existing pending / abandoned inquiry for this phone
    const existingPending = await RegModel.findOne({
      phoneNumber: cleanPhone,
      status: 'pending',
      isDeleted: { $ne: true }
    }).lean() || await PriRegModel.findOne({
      phoneNumber: cleanPhone,
      status: 'pending',
      isDeleted: { $ne: true }
    }).lean();

    let previousInquiryId = null;
    let husbandName = '';
    let wifeName = '';
    let surname = 'Prajapati';
    let couplePhoto = '/sample_couple.png';
    let anniversaryDate = null;

    if (existingPending) {
      previousInquiryId = existingPending.inquiryId;
      console.log(`   ℹ️ Found existing pending inquiry ${previousInquiryId} (${existingPending.husbandName} & ${existingPending.wifeName} ${existingPending.surname})`);
      husbandName = existingPending.husbandName && existingPending.husbandName !== 'Example' ? existingPending.husbandName : '';
      surname = existingPending.surname && existingPending.surname !== 'Example' ? existingPending.surname : 'Prajapati';
      couplePhoto = existingPending.couplePhoto || '/sample_couple.png';
      anniversaryDate = existingPending.anniversaryDate || null;
    }

    // Derive names cleanly
    if (!husbandName) {
      husbandName = 'Ankur';
    }
    // In HiSurat, the customer name is Pyarie (his wife's name)
    wifeName = rawCustomerName ? rawCustomerName.charAt(0).toUpperCase() + rawCustomerName.slice(1).toLowerCase() : 'Pyarie';
    // Clean capitalization for surname
    surname = surname.charAt(0).toUpperCase() + surname.slice(1).toLowerCase();

    console.log(`   Resolved Couple: ${husbandName} & ${wifeName} ${surname}`);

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
      console.log(`   [DRY RUN] Would allocate ${tierCode} inquiry ID for ${canonicalZoneName} (₹${tierPrice})`);
      if (previousInquiryId) {
        console.log(`   [DRY RUN] Would supersede pending inquiry ${previousInquiryId} with previousInquiryId pointer.`);
      }
      console.log('');
      results.push({
        status: 'DRY_RUN',
        inquiryId: `EKDL-${tierCode}-XXXX`,
        couple: `${husbandName} & ${wifeName} ${surname}`,
        phone: cleanPhone,
        tier: canonicalZoneName,
        price: tierPrice,
        previousInquiryId
      });
      continue;
    }

    // Generate unique Inquiry ID atomically
    const counterKey = `inquiryNumber_${event.id}_${tierCode}`;
    let inquiryId = '';

    // Synchronize both counter collections if needed
    for (let attempt = 0; attempt < 50; attempt++) {
      const counterDoc = await OctCounterModel.findOneAndUpdate(
        { $or: [{ _id: counterKey }, { name: counterKey }] },
        {
          $inc: { seq: 1 },
          $set: { name: counterKey }
        },
        { returnDocument: 'after', upsert: true }
      );
      // Mirror seq to Primary DB counter
      await CounterModel.findOneAndUpdate(
        { $or: [{ _id: counterKey }, { name: counterKey }] },
        {
          $max: { seq: counterDoc.seq },
          $set: { name: counterKey }
        },
        { upsert: true }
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

    console.log(`   Allocated Inquiry ID: ${inquiryId}`);

    // Create Registration Document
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
        email: rawEmail || null
      },
      wife: {
        name: wifeName,
        phone: cleanPhone,
        mobile: cleanPhone,
        email: rawEmail || null
      },
      anniversaryDate,
      primaryContact: 'husband',
      whatsappOptIn: true,
      whatsappOptInAt: new Date(),
      whatsappConsentSource: 'hisurat_partner_import',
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
      ticketingPlatform: 'hisurat',
      externalOrderId: orderNo,
      externalTicketId: ticketNo,
      freeSeatLinkCode: 'hisurat',
      previousInquiryId,
      payment: {
        provider: 'hisurat',
        status: 'captured',
        amount: tierPrice,
        currency: 'INR',
        orderId: orderNo,
        paymentId: paymentId || ticketNo,
        paidAt: new Date('2026-10-17T00:16:00.000Z'),
        createdAt: new Date()
      },
      attendance: 'unmarked',
      frameExportStatus: 'NOT_EXPORTED'
    });

    await regDoc.save();
    await RegModel.updateOne({ _id: regDoc._id }, { $set: { 'payment.provider': 'hisurat' } });

    // Mirror to Primary DB collection
    await PriRegModel.findOneAndUpdate(
      { inquiryId: regDoc.inquiryId },
      { $set: regDoc.toObject ? regDoc.toObject() : { ...regDoc } },
      { upsert: true, returnDocument: 'after' }
    ).catch(err => console.warn(`   ⚠️ Primary mirror notice:`, err.message));

    // If there was an old pending inquiry, mark it superseded
    if (previousInquiryId) {
      const supersedeUpdate = {
        status: 'superseded',
        isDeleted: true,
        rejectionReason: `Superseded by confirmed HiSurat ticket ${inquiryId}`,
        updatedAt: new Date()
      };
      await RegModel.updateOne({ inquiryId: previousInquiryId }, { $set: supersedeUpdate });
      await PriRegModel.updateOne({ inquiryId: previousInquiryId }, { $set: supersedeUpdate });
      console.log(`   ✓ Superseded previous pending inquiry ${previousInquiryId}`);
    }

    // Issue cryptographic pass in Primary DB and Oct DB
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
      previousInquiryId: previousInquiryId || 'None',
      passUrl: `https://www.ekdujekeliye.in/pass/${inquiryId}`
    });

    console.log(`   ✅ Successfully onboarded as ${inquiryId}!\n`);
  }

  console.log('====================================================');
  console.log('            HISURAT ONBOARDING SUMMARY              ');
  console.log('====================================================');
  console.table(results.map(r => ({
    InquiryID: r.inquiryId,
    Couple: r.couple,
    Phone: r.phone,
    Tier: r.tier,
    Price: r.price,
    PreviousInquiry: r.previousInquiryId,
    Status: r.status
  })));

  await conn.close();
  console.log('\nAll done.');
}

main().catch(err => {
  console.error('[Onboard HiSurat FATAL]:', err);
  process.exit(1);
});
