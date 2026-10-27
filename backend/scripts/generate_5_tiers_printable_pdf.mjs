import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const envContent = fs.readFileSync('.env', 'utf-8');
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

function extractNumericToken(inquiryId) {
  if (!inquiryId) return 0;
  const match = String(inquiryId).match(/(\d+)$/);
  return match ? parseInt(match[1], 10) : 0;
}

// Masking: ONLY first 2 digits and last 2 digits show (e.g. 98******56)
function maskPhoneFirstLast2(phone) {
  if (!phone) return '-';
  const clean = String(phone).replace(/\D/g, '');
  const ten = clean.slice(-10);
  if (ten.length === 10) {
    return `${ten.slice(0, 2)}******${ten.slice(-2)}`;
  }
  if (clean.length >= 6) {
    return `${clean.slice(0, 2)}${'*'.repeat(clean.length - 4)}${clean.slice(-2)}`;
  }
  return clean;
}

async function run() {
  console.log('Connecting to MongoDB...');
  const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');

  // Fetch event details
  const prog = await octDb.collection('program').findOne({
    $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'prog-25oct-mega-seminar-2026' }]
  });

  const eventName = prog?.name || 'Ek Duje Ke Liye - World Record Couple Seminar';
  const eventDate = prog?.date || '2026-10-25';
  const eventTime = prog?.time || '1:30 PM';
  const eventVenue = prog?.venue || 'Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat';

  // Fetch all approved non-deleted submissions
  console.log('Fetching all approved attendees in ekdujekeliye_oct25...');
  const allApproved = await octDb.collection('submission').find({
    status: 'approved',
    isDeleted: { $ne: true }
  }).toArray();

  console.log(`Total approved in DB: ${allApproved.length}`);

  // Exclude VVIP explicitly
  const nonVvip = allApproved.filter(s => {
    if (s.inquiryId && s.inquiryId.includes('VVIP')) return false;
    if (s.zoneId === 'zone-vvip-guest') return false;
    if (s.freeSeatType === 'VVIP') return false;
    return true;
  });

  console.log(`Total 5-Tier Non-VVIP attendees: ${nonVvip.length}`);

  // 5 Tiers in descending price order (4999 -> 3499 -> 2999 -> 1499 -> 999)
  const tiers = [
    {
      price: '₹4,999',
      id: 'forever-love',
      name: 'Forever Love Couple Pass',
      shortName: 'Forever Love',
      prefix: 'FL',
      defaultGate: 'Gate C1 - C2 / Gate B1',
      filter: (s) => (s.inquiryId && s.inquiryId.includes('-FL-')) || s.zoneId === 'zone-forever-love' || s.selectedZoneId === 'zone-forever-love'
    },
    {
      price: '₹3,499',
      id: 'beloved',
      name: 'Beloved Couple Pass',
      shortName: 'Beloved',
      prefix: 'BL',
      defaultGate: 'Gate C1 - C2 / Gate B1',
      filter: (s) => (s.inquiryId && s.inquiryId.includes('-BL-')) || s.zoneId === 'zone-beloved' || s.selectedZoneId === 'zone-beloved'
    },
    {
      price: '₹2,999',
      id: 'pure-love',
      name: 'Pure Love Couple Pass',
      shortName: 'Pure Love',
      prefix: 'PL',
      defaultGate: 'Gate C1 - C2 / Gate B1',
      filter: (s) => (s.inquiryId && s.inquiryId.includes('-PL-')) || s.zoneId === 'zone-pure-love' || s.selectedZoneId === 'zone-pure-love'
    },
    {
      price: '₹1,499',
      id: 'warm-hug',
      name: 'Warm Hug Couple Pass',
      shortName: 'Warm Hug',
      prefix: 'WH',
      defaultGate: 'Gate C / Gate D',
      filter: (s) => (s.inquiryId && s.inquiryId.includes('-WH-')) || s.zoneId === 'zone-warm-hug' || s.selectedZoneId === 'zone-warm-hug'
    },
    {
      price: '₹999',
      id: 'heartbeat',
      name: 'Heartbeat Couple Pass',
      shortName: 'Heartbeat',
      prefix: 'HB',
      defaultGate: 'Gate C / Gate D',
      filter: (s) => (s.inquiryId && s.inquiryId.includes('-HB-')) || s.zoneId === 'zone-heartbeat' || s.selectedZoneId === 'zone-heartbeat'
    }
  ];

  const assignedSet = new Set();
  const tierBuckets = [];

  for (const tier of tiers) {
    const matched = nonVvip.filter(s => {
      if (assignedSet.has(s._id.toString())) return false;
      if (tier.filter(s)) {
        assignedSet.add(s._id.toString());
        return true;
      }
      return false;
    });

    matched.sort((a, b) => extractNumericToken(a.inquiryId) - extractNumericToken(b.inquiryId));

    tierBuckets.push({
      ...tier,
      items: matched,
      totalCouples: matched.length,
      totalPersons: matched.length * 2
    });
  }

  // Check leftovers
  const leftovers = nonVvip.filter(s => !assignedSet.has(s._id.toString()));
  if (leftovers.length > 0) {
    console.warn(`Leftover records not matched: ${leftovers.length}`);
    leftovers.sort((a, b) => extractNumericToken(a.inquiryId) - extractNumericToken(b.inquiryId));
    tierBuckets.push({
      price: 'N/A',
      id: 'other',
      name: 'General Admitted Attendees',
      shortName: 'General',
      prefix: 'GEN',
      defaultGate: 'Gate C / Gate D',
      items: leftovers,
      totalCouples: leftovers.length,
      totalPersons: leftovers.length * 2
    });
  }

  const grandTotalCouples = nonVvip.length;
  const grandTotalAttendees = grandTotalCouples * 2;
  const printTimestamp = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'full',
    timeStyle: 'medium'
  });

  console.log('\n--- 5-Tier Summary ---');
  tierBuckets.forEach(b => {
    console.log(` • [${b.shortName}] (${b.prefix} | ${b.price}): ${b.totalCouples} couples (${b.totalPersons} persons)`);
  });
  console.log(`GRAND TOTAL (5 Tiers): ${grandTotalCouples} Couples (${grandTotalAttendees} Persons)\n`);

  let html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>5 Tiers Attendance Roster (4999, 3499, 2999, 1499, 999) - Ek Duje Ke Liye</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm 8mm 10mm 8mm;
      @bottom-right {
        content: counter(page);
      }
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Nirmala UI", Roboto, Arial, sans-serif;
      font-size: 10px;
      line-height: 1.2;
      color: #000;
      background: #fff;
    }
    .cover-page {
      page-break-after: always;
      padding-top: 15px;
    }
    .cover-header {
      border-bottom: 2.5px solid #000;
      padding-bottom: 12px;
      margin-bottom: 15px;
    }
    .main-title {
      font-size: 20px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin: 0 0 6px 0;
    }
    .sub-title {
      font-size: 13px;
      font-weight: 700;
      color: #333;
      margin: 0 0 8px 0;
    }
    .meta-box {
      background: #f7f7f7;
      border: 1px solid #ccc;
      padding: 10px 14px;
      margin-bottom: 20px;
      font-size: 11px;
      line-height: 1.5;
    }
    .meta-box strong {
      color: #000;
    }
    .toc-title {
      font-size: 13px;
      font-weight: 800;
      text-transform: uppercase;
      border-bottom: 1.5px solid #000;
      padding-bottom: 4px;
      margin: 15px 0 10px 0;
    }
    .toc-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
      font-size: 11px;
    }
    .toc-table th {
      background: #e8e8e8;
      font-weight: 700;
      text-align: left;
      padding: 7px 10px;
      border: 1px solid #444;
      text-transform: uppercase;
      font-size: 10px;
    }
    .toc-table td {
      padding: 7px 10px;
      border: 1px solid #555;
    }
    .toc-table tr.total-row {
      background: #eee;
      font-weight: 800;
    }
    .security-notice {
      border: 1px dashed #666;
      background: #fdfdfd;
      padding: 10px 14px;
      font-size: 10px;
      line-height: 1.45;
      color: #333;
      margin-top: 25px;
    }

    /* Tier Sections */
    .tier-section {
      page-break-before: always;
    }
    .tier-header {
      background: #f0f0f0;
      border: 1.5px solid #000;
      padding: 6px 10px;
      margin-bottom: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .tier-title {
      font-size: 13px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin: 0;
    }
    .tier-meta {
      font-size: 10px;
      font-weight: 700;
      color: #222;
    }
    table.roster {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.5px;
      margin-bottom: 12px;
    }
    thead {
      display: table-header-group;
    }
    tr {
      page-break-inside: avoid;
    }
    th {
      background: #e8e8e8;
      color: #000;
      font-weight: 700;
      text-align: left;
      padding: 4px 5px;
      border: 1px solid #333;
      font-size: 9px;
      text-transform: uppercase;
    }
    td {
      padding: 3.2px 5px;
      border: 1px solid #444;
      vertical-align: middle;
    }
    tbody tr:nth-child(even) {
      background-color: #fafafa;
    }
    .col-sr {
      width: 32px;
      text-align: center;
      font-weight: 600;
    }
    .col-token {
      width: 90px;
      white-space: nowrap;
      font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
      font-weight: 700;
    }
    .col-husband {
      width: 110px;
      font-weight: 500;
    }
    .col-wife {
      width: 110px;
      font-weight: 500;
    }
    .col-surname {
      width: 90px;
    }
    .col-phone {
      width: 82px;
      white-space: nowrap;
      font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
      font-weight: 600;
      letter-spacing: 0.5px;
    }
    .col-gate {
      width: 75px;
      font-weight: 600;
      font-size: 8.5px;
    }
    .col-check {
      width: 45px;
      text-align: center;
    }
    .checkbox {
      display: inline-block;
      width: 12px;
      height: 12px;
      border: 1.2px solid #000;
      background: #fff;
    }
  </style>
</head>
<body>

  <!-- Cover & Executive Summary Page -->
  <div class="cover-page">
    <div class="cover-header">
      <h1 class="main-title">${escapeHtml(eventName)}</h1>
      <div class="sub-title">Official Gate Attendance Roster (5 Main Tiers: ₹4999, ₹3499, ₹2999, ₹1499, ₹999)</div>
    </div>

    <div class="meta-box">
      <div><strong>Event Date &amp; Time:</strong> Sunday, 25 October 2026 &bull; ${escapeHtml(eventTime)}</div>
      <div><strong>Official Venue:</strong> ${escapeHtml(eventVenue)}</div>
      <div><strong>Total Confirmed 5-Tier Attendees:</strong> <strong>${grandTotalCouples} Couples</strong> (${grandTotalAttendees} Persons)</div>
      <div><strong>Scope:</strong> All 5 Main Admission Tiers (VVIP Excluded)</div>
      <div><strong>Phone Masking Standard:</strong> Only First 2 &amp; Last 2 Digits Visible (e.g. <code>98******56</code>)</div>
      <div><strong>Generated:</strong> ${printTimestamp}</div>
    </div>

    <div class="toc-title">5 Tiers Summary &amp; Designated Gates</div>
    <table class="toc-table">
      <thead>
        <tr>
          <th>#</th>
          <th>Pass Tier / Category</th>
          <th>Price</th>
          <th>Prefix</th>
          <th>Designated Gate</th>
          <th style="text-align: right;">Couples</th>
          <th style="text-align: right;">Attendees</th>
        </tr>
      </thead>
      <tbody>`;

  tierBuckets.forEach((b, idx) => {
    html += `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${escapeHtml(b.name)}</strong></td>
          <td><span style="font-weight: 700;">${b.price}</span></td>
          <td><code>${escapeHtml(b.prefix)}</code></td>
          <td>${escapeHtml(b.defaultGate)}</td>
          <td style="text-align: right; font-weight: 700;">${b.totalCouples}</td>
          <td style="text-align: right;">${b.totalPersons}</td>
        </tr>`;
  });

  html += `
        <tr class="total-row">
          <td colspan="5" style="text-align: right; text-transform: uppercase;">Grand Total (5 Tiers):</td>
          <td style="text-align: right; font-size: 12px;">${grandTotalCouples}</td>
          <td style="text-align: right; font-size: 12px;">${grandTotalAttendees}</td>
        </tr>
      </tbody>
    </table>

    <div class="security-notice">
      <strong>INSTRUCTIONS FOR GATE ENTRY &amp; VOLUNTEER STAFF:</strong><br>
      1. Mobile numbers are masked showing <strong>only the first 2 and last 2 digits</strong> (e.g. <code>98******56</code>) to protect attendee privacy while allowing seamless physical check-in verification.<br>
      2. Verify attendees by asking for their Pass Token or confirming their mobile number's first and last digits.<br>
      3. Tick the <strong>[ ]</strong> checkbox upon physical badge/wristband verification and entry.
    </div>
  </div>`;

  // Each Tier Section
  tierBuckets.forEach((bucket, bIdx) => {
    html += `
  <div class="tier-section">
    <div class="tier-header">
      <h2 class="tier-title">TIER ${bIdx + 1}: ${escapeHtml(bucket.name)} (${bucket.prefix} &bull; ${bucket.price})</h2>
      <div class="tier-meta">
        ${bucket.totalCouples} Couples (${bucket.totalPersons} Persons) &bull; Gate: ${escapeHtml(bucket.defaultGate)}
      </div>
    </div>

    <table class="roster">
      <thead>
        <tr>
          <th class="col-sr">#</th>
          <th class="col-token">Pass Token</th>
          <th class="col-husband">Husband Name</th>
          <th class="col-wife">Wife Name</th>
          <th class="col-surname">Surname</th>
          <th class="col-phone">Mobile</th>
          <th class="col-gate">Gate</th>
          <th class="col-check">Entry</th>
        </tr>
      </thead>
      <tbody>`;

    bucket.items.forEach((item, itemIdx) => {
      const sr = itemIdx + 1;
      const token = escapeHtml(item.inquiryId || '-');
      const husband = escapeHtml(item.husbandName || item.partner1Name || '-');
      const wife = escapeHtml(item.wifeName || item.partner2Name || '-');
      const surname = escapeHtml((item.surname && item.surname !== '.') ? item.surname : '');
      const maskedPhone = maskPhoneFirstLast2(item.phoneNumber);
      const gate = escapeHtml(item.gate || item.assignedGate || bucket.defaultGate);

      html += `
        <tr>
          <td class="col-sr">${sr}</td>
          <td class="col-token">${token}</td>
          <td class="col-husband">${husband}</td>
          <td class="col-wife">${wife}</td>
          <td class="col-surname">${surname}</td>
          <td class="col-phone">${maskedPhone}</td>
          <td class="col-gate">${gate}</td>
          <td class="col-check"><span class="checkbox"></span></td>
        </tr>`;
    });

    html += `
      </tbody>
    </table>
  </div>`;
  });

  html += `
</body>
</html>`;

  // Output paths
  const downloadsDir = 'C:\\Users\\jayne\\Downloads';
  const workspaceRoot = 'd:\\WEBSITE DEVELOPMENT\\ekdujekeliye';
  const brainDir = 'C:\\Users\\jayne\\.gemini\\antigravity-ide\\brain\\5efb2c22-1a90-4fb6-9f61-87cac90ae557';

  const htmlFileName = 'Ek_Duje_Ke_Liye_5_Tiers_Roster_25Oct2026.html';
  const pdfFileName = 'Ek_Duje_Ke_Liye_5_Tiers_Roster_25Oct2026.pdf';

  const htmlPathWorkspace = path.join(workspaceRoot, htmlFileName);
  const pdfPathWorkspace = path.join(workspaceRoot, pdfFileName);
  const pdfPathDownloads = path.join(downloadsDir, pdfFileName);
  const pdfPathBrain = path.join(brainDir, pdfFileName);

  console.log(`Writing HTML to: ${htmlPathWorkspace}`);
  fs.writeFileSync(htmlPathWorkspace, html, 'utf-8');
  console.log(`HTML size: ${(fs.statSync(htmlPathWorkspace).size / 1024).toFixed(1)} KB`);

  // Browser compile
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const browserBinary = fs.existsSync(edgePath) ? edgePath : chromePath;

  console.log(`Compiling PDF via Headless: ${browserBinary}`);
  const startTime = Date.now();
  try {
    execSync(`"${browserBinary}" --headless --disable-gpu --run-all-compositor-stages-before-draw --no-pdf-header-footer --print-to-pdf="${pdfPathWorkspace}" "${htmlPathWorkspace}"`, {
      stdio: 'inherit'
    });
    const duration = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`PDF compiled in ${duration}s at: ${pdfPathWorkspace}`);

    fs.copyFileSync(pdfPathWorkspace, pdfPathDownloads);
    console.log(`✓ Copied to Downloads: ${pdfPathDownloads}`);

    if (fs.existsSync(brainDir)) {
      fs.copyFileSync(pdfPathWorkspace, pdfPathBrain);
      console.log(`✓ Copied to Artifacts: ${pdfPathBrain}`);
    }

    const stats = fs.statSync(pdfPathWorkspace);
    console.log(`PDF File Size: ${(stats.size / 1024).toFixed(1)} KB`);
  } catch (err) {
    console.error('Error compiling PDF:', err.message);
  }

  await conn.close();
}

run().catch(console.error);
