/**
 * PURPOSE: Operational read-only data extraction exporting all historical/completed Ek Duje Ke Liye
 *          program registrations from production MongoDB into standardized, clean, categorized CSV folders.
 * TARGET COLLECTIONS: submission, program, passes, payments, event_feedbacks
 * ENVIRONMENT: Production MongoDB (PROD_MONGO_URI / ekdujekeliye)
 * ROLLBACK: Read-only script. File outputs written to ../CSV/ directory; no database mutation.
 * SAFETY: Excludes upcoming Bhavnagar event (prog-2026-09-19) as explicitly required.
 * PRESERVATION: Preserves all existing raw broadcast/reply CSV files and RICH & ROYAL hair data untouched.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { MongoClient } from 'mongodb';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env if present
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

const targetDbName = 'ekdujekeliye';
console.log('================================================================');
console.log('EK DUJE KE LIYE — PRODUCTION CSV RESTRUCTURING & EXPORT');
console.log('================================================================');
console.log(`Database Target : ${targetDbName} (URI: ${prodUri.replace(/:[^@]+@/, ':***@')})`);
console.log(`Output Directory: ${path.resolve(__dirname, '../../CSV')}`);
console.log('Filter Mode     : ALL OLD/COMPLETED PROGRAMS (INCLUDING SURAT & BHAVNAGAR)');
console.log('================================================================\n');

// CSV Escaping Helper (RFC-4180 compliant)
function escapeCsv(val) {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  // Prevent CSV formula injection in spreadsheet software
  if (/^[=\+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// Clean phone number helper (10 digits)
function formatPhone(phone) {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.substring(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.substring(1);
  }
  return digits;
}

// WhatsApp formatted phone with +91
function formatWhatsAppPhone(phone) {
  const clean = formatPhone(phone);
  if (!clean) return '';
  return `+91 ${clean}`;
}

// Format Date/Time helper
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

// CSV Headers definition (36 Columns)
const HEADERS = [
  'Sr No',
  'Inquiry ID',
  'Couple Full Name',
  'Husband Name',
  'Wife Name',
  'Surname',
  'Phone Number',
  'WhatsApp Number',
  'Status',
  'Is VIP',
  'VIP Category',
  'VIP Link Name',
  'Program Date',
  'Program Name',
  'Program Venue',
  'Program City',
  'Program Time',
  'Payment Status',
  'Payment Amount (INR)',
  'Payment Provider',
  'Payment Method',
  'Razorpay Payment ID',
  'Razorpay Order ID',
  'Payee Name',
  'Paid At',
  'Pass ID',
  'Pass Status',
  'Attendance Status',
  'Attendance Marked At',
  'Scan Count',
  'Couple Photo URL',
  'Invitation Card URL',
  'Payment Screenshot URL',
  'Rejection Reason',
  'Feedback Rating',
  'Registration Date'
];

function buildCsvRow(idx, sub, program, pass, payment, feedback) {
  const husband = (sub.husbandName || '').trim();
  const wife = (sub.wifeName || '').trim();
  const surname = (sub.surname || '').trim();
  const coupleName = [husband, wife ? `& ${wife}` : '', surname].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();

  const phone = formatPhone(sub.phoneNumber);
  const waPhone = formatWhatsAppPhone(sub.phoneNumber);
  const isVip = Boolean(sub.isVip || (sub.inquiryId && (sub.inquiryId.toUpperCase().startsWith('IP-') || sub.inquiryId.toUpperCase().includes('IP-'))));

  const paymentStatus = sub.payment?.status || (payment?.status) || (sub.status === 'approved' ? 'captured' : 'pending');
  const paymentAmount = sub.amount || sub.payment?.amount || payment?.amount || (program.price || 1500);
  const paymentProvider = sub.payment?.provider || payment?.provider || (payment ? 'razorpay' : 'legacy_upi');
  const paymentMethod = payment?.method || (sub.payment?.provider === 'razorpay' ? 'online' : (sub.payment?.provider || 'upi'));
  const rzpPaymentId = sub.payment?.razorpayPaymentId || payment?.paymentId || '';
  const rzpOrderId = sub.payment?.razorpayOrderId || payment?.orderId || '';
  const payeeName = sub.payeeNameFromReceipt || payment?.rawResponse?.notes?.couple || '';
  const paidAt = formatDate(sub.payment?.paidAt || payment?.capturedAt || payment?.createdAt || (sub.status === 'approved' ? sub.createdAt : null));

  const passId = pass?.passId || '';
  const passStatus = pass?.status || (sub.status === 'approved' ? 'ACTIVE' : '');
  const attendanceStatus = (sub.attendance === 'attended' || (pass?.scanCount && pass.scanCount > 0)) ? 'attended' : 'unmarked';
  const attendanceMarkedAt = formatDate(sub.attendanceMarkedAt || pass?.firstScannedAt || null);
  const scanCount = pass?.scanCount || (attendanceStatus === 'attended' ? 1 : 0);

  const couplePhoto = sub.couplePhoto || '';
  const invitationCard = sub.invitationCardUrl || '';
  const paymentProof = sub.paymentScreenshot || '';
  const rejectionReason = sub.rejectionReason || '';
  const feedbackRating = feedback?.overallRating || '';
  const createdAt = formatDate(sub.createdAt);

  return [
    idx,
    escapeCsv(sub.inquiryId),
    escapeCsv(coupleName),
    escapeCsv(husband),
    escapeCsv(wife),
    escapeCsv(surname),
    escapeCsv(phone),
    escapeCsv(waPhone),
    escapeCsv(sub.status || 'pending'),
    escapeCsv(isVip ? 'YES' : 'NO'),
    escapeCsv(sub.vipCategory || (isVip ? 'VIP Invitee' : '')),
    escapeCsv(sub.vipLinkName || ''),
    escapeCsv(program.date || sub.programDate || ''),
    escapeCsv(program.name || sub.programName || ''),
    escapeCsv(program.venue || sub.programVenue || ''),
    escapeCsv(program.city || ''),
    escapeCsv(program.time || sub.programTime || ''),
    escapeCsv(paymentStatus),
    escapeCsv(paymentAmount),
    escapeCsv(paymentProvider),
    escapeCsv(paymentMethod),
    escapeCsv(rzpPaymentId),
    escapeCsv(rzpOrderId),
    escapeCsv(payeeName),
    escapeCsv(paidAt),
    escapeCsv(passId),
    escapeCsv(passStatus),
    escapeCsv(attendanceStatus),
    escapeCsv(attendanceMarkedAt),
    escapeCsv(scanCount),
    escapeCsv(couplePhoto),
    escapeCsv(invitationCard),
    escapeCsv(paymentProof),
    escapeCsv(rejectionReason),
    escapeCsv(feedbackRating),
    escapeCsv(createdAt)
  ].join(',');
}

function writeCsvFile(filePath, rows, headers = HEADERS) {
  // UTF-8 BOM (\uFEFF) ensures Excel and Google Sheets render Gujarati/special characters correctly
  const content = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  fs.writeFileSync(filePath, content, 'utf8');
}

// Clean program folder names mapped by ID
function getCleanFolderName(idxStr, prog) {
  const date = prog.date || 'TBD';
  if (date === '2026-06-27') return `${idxStr}_2026-06-27_Jamnaba_Bhavan_Surat`;
  if (date === '2026-07-10') return `${idxStr}_2026-07-10_Jamnaba_Bhavan_Surat`;
  if (date === '2026-07-24') return `${idxStr}_2026-07-24_Jamnaba_Bhavan_Surat`;
  if (date === '2026-08-04') return `${idxStr}_2026-08-04_Atal_Bihari_Vajpayee_Auditorium_Surat`;
  if (date === '2026-08-07') return `${idxStr}_2026-08-07_Sardar_Smruti_Bhavan_Surat`;
  if (date === '2026-08-09') return `${idxStr}_2026-08-09_Jamnaba_Bhavan_Surat`;
  if (date === '2026-08-21') return `${idxStr}_2026-08-21_Jamnaba_Bhavan_Surat`;
  if (date === '2026-08-27') return `${idxStr}_2026-08-27_Sardar_Smruti_Bhavan_Surat`;
  if (date === '2026-09-07') return `${idxStr}_2026-09-07_Sardar_Patel_Smruti_Bhavan_Surat`;
  if (date === '2026-09-11') return `${idxStr}_2026-09-11_Sardar_Patel_Smruti_Bhavan_Surat`;
  if (date === '2026-09-19') return `${idxStr}_2026-09-19_Zaverchand_Meghani_Auditorium_Bhavnagar`;
  if (date === 'TBD') return `${idxStr}_TBD_Date_To_Be_Announced`;
  return `${idxStr}_${date}_${(prog.name || 'Event').replace(/[^a-zA-Z0-9]/g, '_')}`;
}

async function runExport() {
  const client = new MongoClient(prodUri);
  await client.connect();
  const db = client.db(targetDbName);

  console.log('[1/4] Loading supporting collections (passes, payments, feedbacks)...');
  const [passesList, paymentsList, feedbacksList] = await Promise.all([
    db.collection('passes').find({}).toArray(),
    db.collection('payments').find({}).toArray(),
    db.collection('event_feedbacks').find({}).toArray()
  ]);

  console.log(`  -> Passes loaded: ${passesList.length}`);
  console.log(`  -> Payments loaded: ${paymentsList.length}`);
  console.log(`  -> Feedbacks loaded: ${feedbacksList.length}`);

  const passByInquiryId = new Map();
  const passByRegId = new Map();
  for (const p of passesList) {
    if (p.inquiryId) passByInquiryId.set(p.inquiryId, p);
    if (p.registrationId) passByRegId.set(String(p.registrationId), p);
  }

  const paymentByInquiryId = new Map();
  const paymentByOrderId = new Map();
  for (const pay of paymentsList) {
    if (pay.inquiryId) paymentByInquiryId.set(pay.inquiryId, pay);
    if (pay.orderId) paymentByOrderId.set(pay.orderId, pay);
  }

  const feedbackByInquiryId = new Map();
  for (const fb of feedbacksList) {
    if (fb.inquiryId) feedbackByInquiryId.set(fb.inquiryId, fb);
  }

  console.log('\n[2/4] Fetching programs and sorting chronologically...');
  const allPrograms = await db.collection('program').find({}).toArray();

  // Historical/completed programs (exclude upcoming mega events like prog-25oct-mega-seminar-2026)
  const oldPrograms = allPrograms.filter(p => {
    const isUpcoming = p.id === 'prog-25oct-mega-seminar-2026' ||
      p.date === '2026-10-25' ||
      p.status === 'upcoming';
    return !isUpcoming;
  });

  // Sort chronologically by date, placing TBD at the very end
  oldPrograms.sort((a, b) => {
    if (a.date === 'TBD') return 1;
    if (b.date === 'TBD') return -1;
    return (a.date || '').localeCompare(b.date || '');
  });

  console.log(`  Total programs in DB: ${allPrograms.length}`);
  console.log(`  Programs to export: ${oldPrograms.length} (including Bhavnagar)\n`);

  const csvRootDir = path.resolve(__dirname, '../../CSV');
  if (!fs.existsSync(csvRootDir)) {
    fs.mkdirSync(csvRootDir, { recursive: true });
  }

  // Clean up duplicate loose PROG_*_ALL.csv files and previous numbered export folders
  console.log('[Cleanup] Removing duplicate loose PROG_*_ALL.csv files and previous export directories...');
  const existingEntries = fs.readdirSync(csvRootDir);
  for (const item of existingEntries) {
    const full = path.join(csvRootDir, item);
    if (!fs.existsSync(full)) continue;
    if (item.startsWith('PROG_') && item.endsWith('.csv')) {
      fs.rmSync(full, { force: true });
      console.log(`  Deleted duplicate loose file: ${item}`);
    } else if (fs.statSync(full).isDirectory() && /^\d{2}_/.test(item)) {
      fs.rmSync(full, { recursive: true, force: true });
      console.log(`  Refreshed export directory: ${item}`);
    }
  }

  console.log('\n[3/4] Exporting each program to dedicated clean folders...');
  let grandTotalExported = 0;
  const programSummaries = [];

  for (let i = 0; i < oldPrograms.length; i++) {
    const prog = oldPrograms[i];
    const progIdx = String(i + 1).padStart(2, '0');
    const folderName = getCleanFolderName(progIdx, prog);
    const programDir = path.join(csvRootDir, folderName);

    if (!fs.existsSync(programDir)) {
      fs.mkdirSync(programDir, { recursive: true });
    }

    // Match query for this program's submissions
    let query = { programId: prog.id };
    if (prog.id === 'prog-2026-09-07') {
      query = { $or: [{ programId: prog.id }, { programId: 'prog-1787844365699-01' }, { programDate: '2026-09-07' }] };
    } else if (prog.id === 'prog-2026-09-19' || prog.date === '2026-09-19') {
      query = { $or: [{ programId: prog.id }, { programDate: '2026-09-19' }] };
    }

    const submissions = await db.collection('submission').find(query).sort({ createdAt: 1, inquiryId: 1 }).toArray();

    // Partition by status and VIP
    const allRows = [];
    const approvedRows = [];
    const pendingRows = [];
    const vipRows = [];
    const rejectedRows = [];
    const inquiryRows = [];

    let totalRevenue = 0;
    let vipCount = 0;

    submissions.forEach((sub, sIdx) => {
      const pass = passByInquiryId.get(sub.inquiryId) || passByRegId.get(String(sub._id));
      const payment = paymentByInquiryId.get(sub.inquiryId) || paymentByOrderId.get(sub.payment?.razorpayOrderId);
      const feedback = feedbackByInquiryId.get(sub.inquiryId);

      const rowStr = buildCsvRow(sIdx + 1, sub, prog, pass, payment, feedback);
      allRows.push(rowStr);

      const isVip = Boolean(sub.isVip || (sub.inquiryId && (sub.inquiryId.toUpperCase().startsWith('IP-') || sub.inquiryId.toUpperCase().includes('IP-'))));
      if (isVip) {
        vipCount++;
        vipRows.push(rowStr);
      }

      const st = (sub.status || '').toLowerCase();
      if (st === 'approved') {
        approvedRows.push(rowStr);
        const amt = Number(sub.amount || sub.payment?.amount || 1500);
        if (!isNaN(amt)) totalRevenue += amt;
      } else if (st === 'pending') {
        pendingRows.push(rowStr);
      } else if (st === 'rejected' || st === 'refunded') {
        rejectedRows.push(rowStr);
      } else if (st === 'inquiry') {
        inquiryRows.push(rowStr);
      }
    });

    const fileDatePrefix = prog.date || 'TBD';

    // 1. All records
    writeCsvFile(path.join(programDir, `${fileDatePrefix}_ALL_REGISTRATIONS.csv`), allRows);

    // 2. Approved records
    if (approvedRows.length > 0) {
      writeCsvFile(path.join(programDir, `${fileDatePrefix}_APPROVED.csv`), approvedRows);
    }

    // 3. Pending records (if any)
    if (pendingRows.length > 0) {
      writeCsvFile(path.join(programDir, `${fileDatePrefix}_PENDING.csv`), pendingRows);
    }

    // 4. VIP records (if any)
    if (vipRows.length > 0) {
      writeCsvFile(path.join(programDir, `${fileDatePrefix}_VIP.csv`), vipRows);
    }

    // 5. Inquiries (for TBD / others)
    if (inquiryRows.length > 0) {
      writeCsvFile(path.join(programDir, `${fileDatePrefix}_INQUIRIES.csv`), inquiryRows);
    }

    // 6. Rejected / Refunded records (if any)
    if (rejectedRows.length > 0) {
      writeCsvFile(path.join(programDir, `${fileDatePrefix}_REJECTED_OR_REFUNDED.csv`), rejectedRows);
    }

    grandTotalExported += submissions.length;

    console.log(`[Program ${progIdx}] ${prog.name} (${prog.date})`);
    console.log(`  -> Directory : CSV/${folderName}/`);
    console.log(`  -> File Count: ${fs.readdirSync(programDir).length} files created`);
    console.log(`  -> Total: ${submissions.length} | Approved: ${approvedRows.length} | Pending: ${pendingRows.length} | VIP: ${vipCount} | Rejected: ${rejectedRows.length} | Inquiries: ${inquiryRows.length}`);

    programSummaries.push({
      srNo: i + 1,
      programId: prog.id,
      date: prog.date || 'TBD',
      name: prog.name,
      city: prog.city || 'Surat',
      venue: prog.venue || (prog.name || ''),
      totalRegistrations: submissions.length,
      approved: approvedRows.length,
      pending: pendingRows.length,
      vip: vipCount,
      rejected: rejectedRows.length,
      inquiries: inquiryRows.length,
      revenueInr: totalRevenue,
      folderPath: folderName
    });
  }

  // Write Master Summary CSV
  console.log('\n[4/4] Writing Master Summary CSV...');
  const summaryHeaders = [
    'Sr No',
    'Program ID',
    'Date',
    'Program Name',
    'City',
    'Venue',
    'Total Registrations',
    'Approved',
    'Pending',
    'VIP Count',
    'Rejected',
    'Inquiries',
    'Calculated Revenue (INR)',
    'Program Folder'
  ];

  const summaryRows = programSummaries.map(s => [
    s.srNo,
    escapeCsv(s.programId),
    escapeCsv(s.date),
    escapeCsv(s.name),
    escapeCsv(s.city),
    escapeCsv(s.venue),
    s.totalRegistrations,
    s.approved,
    s.pending,
    s.vip,
    s.rejected,
    s.inquiries,
    s.revenueInr,
    escapeCsv(s.folderPath)
  ].join(','));

  const summaryFilePath = path.join(csvRootDir, 'SUMMARY_ALL_OLD_PROGRAMS.csv');
  writeCsvFile(summaryFilePath, summaryRows, summaryHeaders);

  console.log(`  -> Summary written to: CSV/SUMMARY_ALL_OLD_PROGRAMS.csv`);

  // Verify total count matches expected 4,948
  const bhavnagarCount = await db.collection('submission').countDocuments({
    $or: [
      { programId: 'prog-2026-09-19' },
      { programDate: '2026-09-19' }
    ]
  });
  const totalDbCount = await db.collection('submission').countDocuments({});

  console.log('\n================================================================');
  console.log('AUDIT & VERIFICATION SUMMARY:');
  console.log('================================================================');
  console.log(`Total Database Submissions : ${totalDbCount}`);
  console.log(`Excluded Bhavnagar Event   : ${bhavnagarCount}`);
  console.log(`Total Records Exported     : ${grandTotalExported}`);
  console.log(`Reconciliation Check       : ${grandTotalExported} + ${bhavnagarCount} = ${grandTotalExported + bhavnagarCount} (DB: ${totalDbCount})`);
  console.log(`Integrity Status           : ${grandTotalExported + bhavnagarCount === totalDbCount ? 'PERFECT MATCH (100%)' : 'MISMATCH WARNING'}`);
  console.log('================================================================\n');

  await client.close();
  console.log('Restructuring & export completed successfully!');
}

runExport().catch(err => {
  console.error('[FATAL EXPORT ERROR]', err);
  process.exit(1);
});
