import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env
const envPath = path.join(__dirname, '../.env');
const envContent = fs.readFileSync(envPath, 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const [k, ...v] = line.trim().split('=');
  if (k && !k.startsWith('#')) env[k.trim()] = v.join('=').trim();
});

const uri = env.PROD_MONGO_URI || env.MONGO_URI || 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye?retryWrites=true&w=majority';

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function cleanSurname(surname) {
  if (!surname) return '-';
  const trimmed = String(surname).trim();
  if (/^[\.\-\s]+$/.test(trimmed) || /^\d+$/.test(trimmed) || trimmed === '') {
    return '-';
  }
  return trimmed;
}

function formatFullPhone(phone) {
  if (!phone) return '-';
  const clean = String(phone).replace(/\D/g, '');
  if (clean.length === 10) return clean;
  if (clean.length === 12 && clean.startsWith('91')) return clean.slice(2);
  if (clean.length === 11 && clean.startsWith('0')) return clean.slice(1);
  const last10 = clean.slice(-10);
  if (last10.length === 10) return last10;
  return String(phone).trim() || '-';
}

function getSortRank(name) {
  if (!name) return 3;
  const first = name.charAt(0);
  if (/[a-zA-Z]/.test(first)) return 1; // English A-Z
  if (/[\u0A80-\u0AFF]/.test(first)) return 2; // Gujarati script
  return 3; // Numbers/symbols
}

function getAlphabetGroup(name) {
  if (!name) return '#';
  const first = name.charAt(0).toUpperCase();
  if (/[A-Z]/.test(first)) return first;
  if (/[\u0A80-\u0AFF]/.test(first)) return 'ગુજરાતી';
  return '#';
}

async function run() {
  console.log('Connecting to MongoDB...');
  const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');

  // Fetch program details
  const prog = await octDb.collection('program').findOne({
    $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'prog-25oct-mega-seminar-2026' }]
  });

  const eventName = prog?.name || 'Ek Duje Ke Liye - World Record Couple Seminar';
  const eventDate = 'Sunday, 25 October 2026';
  const eventTime = prog?.time || '1:30 PM';
  const eventVenue = prog?.venue || 'Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat';

  console.log('Querying all approved submissions in ekdujekeliye_oct25...');
  const allApproved = await octDb.collection('submission').find({
    status: 'approved',
    isDeleted: { $ne: true }
  }).project({
    husbandName: 1,
    wifeName: 1,
    partner1Name: 1,
    partner2Name: 1,
    surname: 1,
    phoneNumber: 1,
    inquiryId: 1,
    zoneId: 1,
    selectedZoneId: 1,
    freeSeatType: 1
  }).toArray();

  console.log(`Total approved records in DB: ${allApproved.length}`);

  // Strictly exclude VVIP
  const nonVvip = allApproved.filter(s => {
    if (s.inquiryId && s.inquiryId.includes('VVIP')) return false;
    if (s.zoneId === 'zone-vvip-guest') return false;
    if (s.freeSeatType === 'VVIP') return false;
    return true;
  });

  const totalCouples = nonVvip.length;
  const totalAttendees = totalCouples * 2;
  console.log(`Total non-VVIP (5-Tier) couples: ${totalCouples} (${totalAttendees} attendees)`);

  // Sort Name-wise (Alphabetically by Husband Name, then Surname, then Wife Name)
  nonVvip.sort((a, b) => {
    const nameA = (a.husbandName || a.partner1Name || '').trim();
    const nameB = (b.husbandName || b.partner1Name || '').trim();

    const rankA = getSortRank(nameA);
    const rankB = getSortRank(nameB);

    if (rankA !== rankB) return rankA - rankB;

    const cmp = nameA.localeCompare(nameB, 'en', { sensitivity: 'base' });
    if (cmp !== 0) return cmp;

    const surA = (a.surname || '').trim();
    const surB = (b.surname || '').trim();
    const cmpSur = surA.localeCompare(surB, 'en', { sensitivity: 'base' });
    if (cmpSur !== 0) return cmpSur;

    const wifeA = (a.wifeName || a.partner2Name || '').trim();
    const wifeB = (b.wifeName || b.partner2Name || '').trim();
    return wifeA.localeCompare(wifeB, 'en', { sensitivity: 'base' });
  });

  const printTimestamp = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'full',
    timeStyle: 'medium'
  });

  // Build rows
  let rowsHtml = '';
  let currentGroup = '';

  nonVvip.forEach(item => {
    const husband = (item.husbandName || item.partner1Name || '').trim() || '-';
    const wife = (item.wifeName || item.partner2Name || '').trim() || '-';
    const surname = cleanSurname(item.surname);
    const phone = formatFullPhone(item.phoneNumber);

    const group = getAlphabetGroup(husband);
    if (group !== currentGroup) {
      currentGroup = group;
      rowsHtml += `
        <tr class="group-header-row">
          <td colspan="4" class="group-header-cell">
            <span class="group-badge">${escapeHtml(currentGroup)}</span>
          </td>
        </tr>`;
    }

    rowsHtml += `
      <tr>
        <td class="col-husband">${escapeHtml(husband)}</td>
        <td class="col-wife">${escapeHtml(wife)}</td>
        <td class="col-surname">${escapeHtml(surname)}</td>
        <td class="col-phone">${escapeHtml(phone)}</td>
      </tr>`;
  });

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>5 Tiers Alphabetical Attendee List - Ek Duje Ke Liye</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm 8mm 10mm 8mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Nirmala UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 9.2px;
      line-height: 1.25;
      color: #111;
      background: #fff;
    }
    .header-banner {
      border: 1.5px solid #1e293b;
      border-radius: 4px;
      background: #f8fafc;
      padding: 7px 10px;
      margin-bottom: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .header-title-box h1 {
      margin: 0;
      font-size: 14px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: 0.3px;
      text-transform: uppercase;
    }
    .header-title-box .subtitle {
      font-size: 10px;
      font-weight: 700;
      color: #334155;
      margin-top: 2px;
    }
    .header-title-box .details {
      font-size: 8.5px;
      color: #64748b;
      margin-top: 2px;
    }
    .header-stats {
      text-align: right;
      border-left: 1.5px solid #cbd5e1;
      padding-left: 12px;
    }
    .header-stats .stat-val {
      font-size: 14px;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.1;
    }
    .header-stats .stat-lbl {
      font-size: 8.5px;
      font-weight: 600;
      color: #475569;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }
    .header-stats .stat-sub {
      font-size: 8px;
      color: #64748b;
      margin-top: 2px;
    }

    table.directory {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    thead {
      display: table-header-group;
    }
    th {
      background: #1e293b;
      color: #ffffff;
      font-weight: 700;
      font-size: 9px;
      text-align: left;
      padding: 5px 7px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      border: 1px solid #1e293b;
    }
    tbody tr {
      page-break-inside: avoid;
    }
    tbody tr:nth-child(even) {
      background-color: #f8fafc;
    }
    td {
      padding: 3.5px 7px;
      border: 1px solid #e2e8f0;
      vertical-align: middle;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .group-header-row {
      page-break-after: avoid;
      page-break-inside: avoid;
    }
    .group-header-cell {
      background: #f1f5f9 !important;
      padding: 3px 8px !important;
      border-top: 1.5px solid #94a3b8 !important;
      border-bottom: 1.5px solid #cbd5e1 !important;
      border-left: 1px solid #e2e8f0;
      border-right: 1px solid #e2e8f0;
    }
    .group-badge {
      display: inline-block;
      background: #0f172a;
      color: #ffffff;
      font-weight: 800;
      font-size: 9px;
      padding: 1px 7px;
      border-radius: 3px;
      letter-spacing: 0.5px;
    }

    .col-husband {
      width: 29%;
      font-weight: 600;
      color: #0f172a;
    }
    .col-wife {
      width: 29%;
      font-weight: 500;
      color: #1e293b;
    }
    .col-surname {
      width: 22%;
      font-weight: 500;
      color: #334155;
    }
    .col-phone {
      width: 20%;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-weight: 700;
      color: #0f172a;
      letter-spacing: 0.5px;
      text-align: left;
    }
  </style>
</head>
<body>

  <!-- Top Header Banner on Page 1 -->
  <div class="header-banner">
    <div class="header-title-box">
      <h1>${escapeHtml(eventName)}</h1>
      <div class="subtitle">Official Attendee Directory &bull; All 5 Tiers Combined (Alphabetical By Name)</div>
      <div class="details">${eventDate} &bull; ${escapeHtml(eventTime)} &bull; ${escapeHtml(eventVenue)}</div>
    </div>
    <div class="header-stats">
      <div class="stat-val">${totalCouples.toLocaleString('en-IN')} Couples</div>
      <div class="stat-lbl">${totalAttendees.toLocaleString('en-IN')} Total Guests</div>
      <div class="stat-sub">Strictly Non-VVIP &bull; Unmasked Mobile</div>
    </div>
  </div>

  <!-- Attendee Table -->
  <table class="directory">
    <thead>
      <tr>
        <th class="col-husband">Husband Name</th>
        <th class="col-wife">Wife Name</th>
        <th class="col-surname">Surname</th>
        <th class="col-phone">Mobile No.</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

</body>
</html>`;

  // Output file destinations
  const workspaceRoot = 'd:\\WEBSITE DEVELOPMENT\\ekdujekeliye';
  const downloadsDir = 'C:\\Users\\jayne\\Downloads';
  const brainDir = 'C:\\Users\\jayne\\.gemini\\antigravity\\brain\\5efb2c22-1a90-4fb6-9f61-87cac90ae557';

  const htmlFileName = 'Ek_Duje_Ke_Liye_5_Tiers_Namewise_Alphabetical_25Oct2026.html';
  const pdfFileName = 'Ek_Duje_Ke_Liye_5_Tiers_Namewise_Alphabetical_25Oct2026.pdf';

  const htmlPathWorkspace = path.join(workspaceRoot, htmlFileName);
  const pdfPathWorkspace = path.join(workspaceRoot, pdfFileName);
  const pdfPathDownloads = path.join(downloadsDir, pdfFileName);
  const pdfPathBrain = path.join(brainDir, pdfFileName);

  console.log(`Writing HTML to: ${htmlPathWorkspace}`);
  fs.writeFileSync(htmlPathWorkspace, html, 'utf-8');
  console.log(`HTML file size: ${(fs.statSync(htmlPathWorkspace).size / 1024).toFixed(1)} KB`);

  // Headless browser compilation
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const browserBinary = fs.existsSync(edgePath) ? edgePath : chromePath;

  console.log(`Compiling PDF via Headless Browser: ${browserBinary}`);
  const startTime = Date.now();
  try {
    execSync(`"${browserBinary}" --headless --disable-gpu --run-all-compositor-stages-before-draw --no-pdf-header-footer --print-to-pdf="${pdfPathWorkspace}" "${htmlPathWorkspace}"`, {
      stdio: 'inherit'
    });
    const duration = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`✓ PDF successfully compiled in ${duration}s at: ${pdfPathWorkspace}`);

    fs.copyFileSync(pdfPathWorkspace, pdfPathDownloads);
    console.log(`✓ Copied to Downloads: ${pdfPathDownloads}`);

    if (fs.existsSync(brainDir)) {
      fs.copyFileSync(pdfPathWorkspace, pdfPathBrain);
      console.log(`✓ Copied to Brain: ${pdfPathBrain}`);
    }

    const stats = fs.statSync(pdfPathWorkspace);
    console.log(`PDF File Size: ${(stats.size / 1024).toFixed(1)} KB`);
  } catch (err) {
    console.error('Error compiling PDF:', err.message);
  }

  await conn.close();
  console.log('Done.');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});

