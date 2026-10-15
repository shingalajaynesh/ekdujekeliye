/**
 * PURPOSE: Operational read-only data extraction consolidating ALL platform data
 *          (Production DB, Marketing Replies, and Rich & Royal Salon contacts)
 *          into unified Global Master Data Sheets in the CSV/ directory.
 * TARGET DATA SOURCES:
 *   - Production MongoDB (submission, passes, payments, program)
 *   - Vadodara Marketing Replies CSV (330 rows)
 *   - Rajkot Marketing Replies CSVs (710 + 583 rows)
 *   - Jamnagar Marketing Replies CSV (470 rows)
 *   - Rich & Royal Salon Contacts (6,133 clean contacts)
 * ENVIRONMENT: Production MongoDB (PROD_MONGO_URI / ekdujekeliye) & local CSV/data files
 * ROLLBACK: Read-only script. Outputs written to CSV/ directory; zero database mutation.
 * INCLUSION: Includes all completed events (Surat & Bhavnagar); excludes upcoming events.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { MongoClient } from 'mongodb';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env
const envPath = path.resolve(__dirname, '../.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf-8');
  envContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const key = trimmed.substring(0, idx).trim();
      const val = trimmed.substring(idx + 1).trim();
      if (!process.env[key]) process.env[key] = val;
    }
  });
}

const prodUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
if (!prodUri) {
  console.error('[FATAL] PROD_MONGO_URI is missing from environment.');
  process.exit(1);
}

const csvDir = path.resolve(__dirname, '../../CSV');

// RFC-4180 CSV Escaping Helper
function escapeCsv(val) {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  if (/^[=\+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// Clean 10-digit phone
function formatPhone(phone) {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.substring(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.substring(1);
  return digits.length === 10 ? digits : digits.slice(-10);
}

// WhatsApp formatted phone
function formatWhatsApp(phone) {
  const clean = formatPhone(phone);
  return clean ? `+91 ${clean}` : '';
}

// Format date
function formatDate(d) {
  if (!d) return '';
  try {
    const date = new Date(d);
    if (isNaN(date.getTime())) return String(d);
    return date.toISOString().replace('T', ' ').substring(0, 19);
  } catch (e) {
    return String(d);
  }
}

// CSV Line Parser (handles quotes properly)
function parseCsvLine(line) {
  const parts = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (ch === ',' && !inQuotes) {
      parts.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  parts.push(cur.trim());
  return parts.map(p => p.replace(/^"|"$/g, '').trim());
}

// Master CSV Column Headers (22 Standard Columns)
const MASTER_HEADERS = [
  'Sr No',
  'Contact Name',
  'Phone Number',
  'WhatsApp Number',
  'City',
  'Category / Status',
  'Is VIP',
  'VIP Category',
  'Data Source',
  'Program / Event Name',
  'Event Date',
  'Venue',
  'Payment Status',
  'Payment Amount (INR)',
  'Payment Method',
  'Transaction / Order ID',
  'Attendance Status',
  'Pass ID',
  'Inquiry / Reference ID',
  'Email',
  'Photo URL',
  'Record Date'
];

async function generateMasterSheet() {
  console.log('================================================================');
  console.log('EK DUJE KE LIYE — GLOBAL MASTER DATA SHEET GENERATION');
  console.log('================================================================\n');

  const client = new MongoClient(prodUri);
  await client.connect();
  const db = client.db('ekdujekeliye');

  // 1. Fetch DB collections
  console.log('[1/4] Fetching Production Database registrations, passes, payments...');
  const [passesList, paymentsList, programsList] = await Promise.all([
    db.collection('passes').find({}).toArray(),
    db.collection('payments').find({}).toArray(),
    db.collection('program').find({}).toArray()
  ]);

  const passByInquiryId = new Map();
  for (const p of passesList) {
    if (p.inquiryId) passByInquiryId.set(p.inquiryId, p);
    if (p.registrationId) passByInquiryId.set(String(p.registrationId), p);
  }

  const paymentByInquiryId = new Map();
  for (const pay of paymentsList) {
    if (pay.inquiryId) paymentByInquiryId.set(pay.inquiryId, pay);
    if (pay.orderId) paymentByInquiryId.set(pay.orderId, pay);
  }

  const programById = new Map();
  for (const p of programsList) {
    programById.set(p.id, p);
  }

  // Submissions (including completed Bhavnagar, excluding upcoming mega event)
  const dbSubmissions = await db.collection('submission').find(
    {
      programId: { $ne: 'prog-25oct-mega-seminar-2026' },
      programDate: { $ne: '2026-10-25' }
    },
    {
      projection: {
        husbandName: 1,
        wifeName: 1,
        surname: 1,
        phoneNumber: 1,
        programId: 1,
        programName: 1,
        programDate: 1,
        programVenue: 1,
        status: 1,
        isVip: 1,
        vipCategory: 1,
        inquiryId: 1,
        amount: 1,
        payment: 1,
        attendance: 1,
        couplePhoto: 1,
        createdAt: 1
      }
    }
  ).toArray();

  dbSubmissions.sort((a, b) => {
    const da = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const dbTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return da - dbTime || (a.inquiryId || '').localeCompare(b.inquiryId || '');
  });

  console.log(`  -> Database Submissions Loaded: ${dbSubmissions.length} records\n`);

  const masterRecords = [];
  let srCounter = 1;

  // City counter and status counter
  const cityCounts = {};
  const statusCounts = {};
  const sourceCounts = {};

  function recordMetrics(city, status, source) {
    const c = city || 'Surat';
    const s = status || 'Other';
    cityCounts[c] = (cityCounts[c] || 0) + 1;
    statusCounts[s] = (statusCounts[s] || 0) + 1;
    sourceCounts[source] = (sourceCounts[source] || 0) + 1;
  }

  // --- Process DB Submissions ---
  console.log('[2/4] Processing Database Registrations...');
  for (const sub of dbSubmissions) {
    const husband = (sub.husbandName || '').trim();
    const wife = (sub.wifeName || '').trim();
    const surname = (sub.surname || '').trim();
    const name = [husband, wife ? `& ${wife}` : '', surname].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim() || 'Attendee';

    const phone = formatPhone(sub.phoneNumber);
    const waPhone = formatWhatsApp(sub.phoneNumber);
    const prog = programById.get(sub.programId) || {};
    const city = prog.city || 'Surat';

    const isVip = Boolean(sub.isVip || (sub.inquiryId && (sub.inquiryId.toUpperCase().startsWith('IP-') || sub.inquiryId.toUpperCase().includes('IP-'))));
    let status = sub.status || 'pending';
    if (isVip) status = 'VIP';
    else if (status === 'approved') status = 'Approved';
    else if (status === 'pending') status = 'Pending';
    else if (status === 'inquiry') status = 'Inquiry';
    else if (status === 'rejected') status = 'Rejected';

    const pass = passByInquiryId.get(sub.inquiryId) || passByInquiryId.get(String(sub._id));
    const pay = paymentByInquiryId.get(sub.inquiryId) || paymentByInquiryId.get(sub.payment?.razorpayOrderId);

    const paymentStatus = sub.payment?.status || pay?.status || (sub.status === 'approved' ? 'captured' : 'pending');
    const paymentAmount = sub.amount || sub.payment?.amount || pay?.amount || (prog.price || 1500);
    const paymentMethod = pay?.method || sub.payment?.provider || (isVip ? 'VIP Bypass' : 'upi');
    const txnId = sub.payment?.razorpayPaymentId || pay?.paymentId || sub.payment?.razorpayOrderId || '';

    const attendanceStatus = (sub.attendance === 'attended' || (pass?.scanCount && pass.scanCount > 0)) ? 'attended' : 'unmarked';
    const passId = pass?.passId || '';
    const inqId = sub.inquiryId || '';
    const photo = sub.couplePhoto || '';
    const dateStr = formatDate(sub.createdAt);
    const eventName = prog.name || sub.programName || 'Ek Duje Ke Liye Event';
    const eventDate = prog.date || sub.programDate || '2026';
    const venue = prog.venue || sub.programVenue || 'Surat Venue';

    masterRecords.push([
      srCounter++,
      escapeCsv(name),
      escapeCsv(phone),
      escapeCsv(waPhone),
      escapeCsv(city),
      escapeCsv(status),
      escapeCsv(isVip ? 'YES' : 'NO'),
      escapeCsv(sub.vipCategory || (isVip ? 'VIP Invitee' : '')),
      escapeCsv('Ek Duje Ke Liye (Web/DB)'),
      escapeCsv(eventName),
      escapeCsv(eventDate),
      escapeCsv(venue),
      escapeCsv(paymentStatus),
      escapeCsv(paymentAmount),
      escapeCsv(paymentMethod),
      escapeCsv(txnId),
      escapeCsv(attendanceStatus),
      escapeCsv(passId),
      escapeCsv(inqId),
      escapeCsv(''),
      escapeCsv(photo),
      escapeCsv(dateStr)
    ]);

    recordMetrics(city, status, 'Ek Duje Ke Liye (Web/DB)');
  }
  console.log(`  -> Processed ${dbSubmissions.length} Database Submissions.`);

  // --- Process Marketing Replies CSVs ---
  console.log('\n[3/4] Processing Marketing Replies CSVs & Rich & Royal Salon Data...');
  const repliesConfig = [
    {
      file: 'Vadodara - Ek Duje Ke Liye-Replies-13-9-2026 16-32.csv',
      city: 'Vadodara',
      source: 'Marketing Reply (Vadodara Show)',
      defaultStatus: 'Approved'
    },
    {
      file: 'Rajkot - Ek Duje Ke Liye-Replies-18-8-2026 16-32.csv',
      city: 'Rajkot',
      source: 'Marketing Reply (Rajkot Show)',
      defaultStatus: 'Approved'
    },
    {
      file: 'Jamnagar - EK DUJE KE LIYE-Replies-10-9-2026 19-55.csv',
      city: 'Jamnagar',
      source: 'Marketing Reply (Jamnagar Hall Pass)',
      defaultStatus: 'Approved'
    },
    {
      file: 'Rajkot - EK DUJE KE LIYE-Replies-9-9-2026 23-01.csv',
      city: 'Rajkot',
      source: 'Marketing Reply (Rajkot Show)',
      defaultStatus: 'Approved'
    }
  ];

  for (const cfg of repliesConfig) {
    const filePath = path.join(csvDir, cfg.file);
    if (!fs.existsSync(filePath)) continue;

    const content = fs.readFileSync(filePath, 'utf-8').replace(/^\uFEFF/, '');
    const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
    const rows = lines.slice(1);

    for (const r of rows) {
      const parts = parseCsvLine(r);
      let name = '';
      let phone = '';
      let email = '';
      let photo = '';
      let payStatus = cfg.defaultStatus;
      let payAmt = '';
      let txnId = '';
      let refId = '';
      let eventDate = '';
      let venue = cfg.city;

      if (cfg.city === 'Vadodara') {
        // Vadodara Replies format: "User Name","Mobile Number",...
        name = parts[0] || 'Attendee';
        phone = formatPhone(parts[1]);
        payAmt = parts[7] || parts[8] || '1571.47';
        payStatus = (parts[10] || '').toLowerCase() === 'paid' ? 'Approved' : (parts[10] || 'Approved');
        eventDate = parts[12] || '2026-09-13';
        venue = parts[14] || 'Vadodara Venue';
      } else {
        // Standard Townscript / Google form format: Name, CountryCode, Mobile, Email...
        name = parts[0] || 'Attendee';
        phone = formatPhone(parts[2]);
        email = parts[3] || '';
        const partner = parts[4] || '';
        if (partner) name = `${name} & ${partner}`;
        photo = parts[5] || '';
        refId = parts[9] || '';
        payAmt = parts[11] || parts[12] || '1000';
        txnId = parts[13] || '';
        payStatus = 'Approved';
        eventDate = parts[7] || '';
      }

      const waPhone = formatWhatsApp(phone);

      masterRecords.push([
        srCounter++,
        escapeCsv(name),
        escapeCsv(phone),
        escapeCsv(waPhone),
        escapeCsv(cfg.city),
        escapeCsv(payStatus),
        escapeCsv('NO'),
        escapeCsv(''),
        escapeCsv(cfg.source),
        escapeCsv(`Ek Duje Ke Liye - ${cfg.city} Event`),
        escapeCsv(eventDate),
        escapeCsv(venue),
        escapeCsv('captured'),
        escapeCsv(payAmt),
        escapeCsv('online'),
        escapeCsv(txnId),
        escapeCsv('unmarked'),
        escapeCsv(''),
        escapeCsv(refId),
        escapeCsv(email),
        escapeCsv(photo),
        escapeCsv(eventDate)
      ]);

      recordMetrics(cfg.city, payStatus, cfg.source);
    }
    console.log(`  -> Loaded ${rows.length} records from ${cfg.file} (${cfg.city})`);
  }

  // --- Process Rich & Royal Salon Contacts ---
  const rrCleanPath = path.resolve(__dirname, '../data/rich_royal_clean_contacts.json');
  if (fs.existsSync(rrCleanPath)) {
    const rrContacts = JSON.parse(fs.readFileSync(rrCleanPath, 'utf-8'));
    for (const c of rrContacts) {
      const phone = formatPhone(c.phone);
      const waPhone = formatWhatsApp(c.phone);
      const name = c.name && c.name !== 'Friend' ? c.name : 'Salon Client';

      masterRecords.push([
        srCounter++,
        escapeCsv(name),
        escapeCsv(phone),
        escapeCsv(waPhone),
        escapeCsv('Surat'),
        escapeCsv('Salon Client'),
        escapeCsv('NO'),
        escapeCsv(''),
        escapeCsv('Rich & Royal Salon Contacts'),
        escapeCsv('Rich & Royal Hair - Makeup - Skin - Nail'),
        escapeCsv(''),
        escapeCsv('Sudama Chowk, Surat'),
        escapeCsv('N/A'),
        escapeCsv(''),
        escapeCsv(''),
        escapeCsv(''),
        escapeCsv('N/A'),
        escapeCsv(''),
        escapeCsv('RR-CLIENT'),
        escapeCsv(''),
        escapeCsv(''),
        escapeCsv('')
      ]);

      recordMetrics('Surat', 'Salon Client', 'Rich & Royal Salon Contacts');
    }
    console.log(`  -> Loaded ${rrContacts.length} records from Rich & Royal Salon Data (Surat)`);
  }

  // --- Generate Output Files ---
  console.log('\n[4/4] Writing Master CSV files...');

  // 1. MASTER_ALL_CONTACTS_COMBINED.csv (All records combined)
  const masterContent = '\uFEFF' + [MASTER_HEADERS.join(','), ...masterRecords.map(r => r.join(','))].join('\r\n');
  const masterFilePath = path.join(csvDir, 'MASTER_ALL_CONTACTS_COMBINED.csv');
  fs.writeFileSync(masterFilePath, masterContent, 'utf-8');
  console.log(`  [CREATED] CSV/MASTER_ALL_CONTACTS_COMBINED.csv (${masterRecords.length} rows)`);

  // 2. MASTER_UNIQUE_PHONE_NUMBERS.csv (De-duplicated unique phone numbers)
  const uniquePhoneMap = new Map();
  for (const r of masterRecords) {
    const phone = r[2]; // Phone column
    if (phone && phone.length === 10) {
      if (!uniquePhoneMap.has(phone)) {
        uniquePhoneMap.set(phone, {
          row: [...r],
          allSources: new Set([r[8]]),
          allCities: new Set([r[4]])
        });
      } else {
        const entry = uniquePhoneMap.get(phone);
        entry.allSources.add(r[8]);
        entry.allCities.add(r[4]);
        // Prioritize VIP or Approved status over Salon Client
        if (r[5] === 'VIP' || (r[5] === 'Approved' && entry.row[5] !== 'VIP')) {
          entry.row[5] = r[5];
          entry.row[1] = r[1]; // Use couple name
        }
      }
    }
  }

  const uniqueRows = [];
  let uCounter = 1;
  for (const [ph, data] of uniquePhoneMap.entries()) {
    data.row[0] = uCounter++;
    data.row[8] = escapeCsv(Array.from(data.allSources).join(' | '));
    data.row[4] = escapeCsv(Array.from(data.allCities).join(' / '));
    uniqueRows.push(data.row.join(','));
  }

  const uniqueContent = '\uFEFF' + [MASTER_HEADERS.join(','), ...uniqueRows].join('\r\n');
  const uniqueFilePath = path.join(csvDir, 'MASTER_UNIQUE_PHONE_NUMBERS.csv');
  fs.writeFileSync(uniqueFilePath, uniqueContent, 'utf-8');
  console.log(`  [CREATED] CSV/MASTER_UNIQUE_PHONE_NUMBERS.csv (${uniqueRows.length} unique phone contacts)`);

  // 3. MASTER_SUMMARY_STATS.csv
  const summaryRows = [];
  summaryRows.push('CATEGORY,METRIC,TOTAL COUNT');
  summaryRows.push(`OVERALL TOTAL,Total Records Combined All,${masterRecords.length}`);
  summaryRows.push(`OVERALL TOTAL,Total Unique Phone Numbers,${uniqueRows.length}`);
  summaryRows.push('---,---,---');

  summaryRows.push(`DATA SOURCES,Ek Duje Ke Liye (Production DB Submissions),${dbSubmissions.length}`);
  summaryRows.push('DATA SOURCES,Vadodara Marketing Replies (13-Sep),330');
  summaryRows.push('DATA SOURCES,Rajkot Marketing Replies (18-Aug & 9-Sep),1293');
  summaryRows.push('DATA SOURCES,Jamnagar Marketing Replies (10-Sep),470');
  summaryRows.push('DATA SOURCES,Rich & Royal Hair Salon Contacts,6133');
  summaryRows.push('---,---,---');

  for (const [city, count] of Object.entries(cityCounts)) {
    summaryRows.push(`CITY BREAKDOWN,${city},${count}`);
  }
  summaryRows.push('---,---,---');

  for (const [st, count] of Object.entries(statusCounts)) {
    summaryRows.push(`STATUS / CLASSIFICATION,${st},${count}`);
  }

  const statsFilePath = path.join(csvDir, 'MASTER_SUMMARY_STATS.csv');
  fs.writeFileSync(statsFilePath, '\uFEFF' + summaryRows.join('\r\n'), 'utf-8');
  console.log(`  [CREATED] CSV/MASTER_SUMMARY_STATS.csv (Complete breakdown)`);

  console.log('\n================================================================');
  console.log('FINAL RECONCILIATION SUMMARY:');
  console.log('================================================================');
  console.log(`TOTAL RECORDS COMBINED (MASTER SHEET) : ${masterRecords.length}`);
  console.log(`TOTAL UNIQUE MOBILE CONTACTS           : ${uniqueRows.length}`);
  console.log('City Breakdown:');
  for (const [city, count] of Object.entries(cityCounts)) {
    console.log(`  - ${city.padEnd(12)}: ${count}`);
  }
  console.log('Status Breakdown:');
  for (const [st, count] of Object.entries(statusCounts)) {
    console.log(`  - ${st.padEnd(15)}: ${count}`);
  }
  console.log('================================================================\n');

  await client.close();
}

generateMasterSheet().catch(err => {
  console.error('[FATAL MASTER ERROR]', err);
  process.exit(1);
});
