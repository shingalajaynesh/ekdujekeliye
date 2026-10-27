import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI || 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye?retryWrites=true&w=majority';

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function maskPhone(phone) {
  if (!phone) return '-';
  const cleaned = String(phone).replace(/\D/g, '');
  const ten = cleaned.slice(-10);
  if (ten.length === 10) {
    return `${ten.slice(0, 4)}**${ten.slice(6)}`;
  }
  if (cleaned.length >= 8) {
    return `${cleaned.slice(0, 4)}${'*'.repeat(Math.max(2, cleaned.length - 8))}${cleaned.slice(-4)}`;
  }
  return cleaned;
}

function buildHtml(subs, eventData, isMasked = false) {
  const totalCouples = subs.length;
  const totalGuests = totalCouples * 2;
  const printDateStr = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short'
  });

  let rowsHtml = '';
  subs.forEach((s, index) => {
    const srNo = index + 1;
    const token = escapeHtml(s.inquiryId || '-');
    const husband = escapeHtml(s.husbandName || s.partner1Name || '-');
    const wife = escapeHtml(s.wifeName || s.partner2Name || '-');
    const surname = escapeHtml((s.surname && s.surname !== '.') ? s.surname : '');
    const rawPhone = s.phoneNumber || '-';
    const phone = isMasked ? maskPhone(rawPhone) : escapeHtml(rawPhone);
    const gate = 'Gate B';

    rowsHtml += `
      <tr>
        <td class="col-sr">${srNo}</td>
        <td class="col-token"><strong>${token}</strong></td>
        <td class="col-name">${husband}</td>
        <td class="col-name">${wife}</td>
        <td class="col-surname">${surname}</td>
        <td class="col-phone">${phone}</td>
        <td class="col-gate">${gate}</td>
        <td class="col-check">
          <span class="checkbox"></span>
        </td>
      </tr>`;
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>VVIP Attendee List - Ek Duje Ke Liye</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 4mm 6mm 4mm 6mm;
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
      font-size: 8.5px;
      line-height: 1.1;
      color: #000;
      background: #fff;
    }
    .header {
      border-bottom: 1.5px solid #000;
      padding-bottom: 2px;
      margin-bottom: 2px;
    }
    .header-top {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
    }
    .title {
      font-size: 13px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin: 0;
    }
    .badge-tier {
      display: inline-block;
      font-size: 9px;
      font-weight: 700;
      border: 1.2px solid #000;
      padding: 1px 5px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .meta-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 2px 14px;
      margin-top: 2px;
      font-size: 8.2px;
      color: #222;
    }
    .meta-item strong {
      color: #000;
    }
    .summary-strip {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #f4f4f4;
      border: 1px solid #ccc;
      padding: 1.5px 5px;
      margin-bottom: 2.5px;
      font-size: 7.8px;
      font-weight: 600;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8px;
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
      padding: 2px 3px;
      border: 0.8px solid #333;
      font-size: 7.8px;
      text-transform: uppercase;
      letter-spacing: 0.2px;
    }
    td {
      padding: 1.3px 3px;
      border: 0.8px solid #444;
      vertical-align: middle;
      font-size: 8px;
    }
    tbody tr:nth-child(even) {
      background-color: #fafafa;
    }
    .col-sr {
      width: 18px;
      text-align: center;
      font-weight: 600;
    }
    .col-token {
      width: 80px;
      white-space: nowrap;
      font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
      font-size: 8px;
    }
    .col-name {
      width: 110px;
      font-weight: 500;
    }
    .col-surname {
      width: 85px;
    }
    .col-phone {
      width: 76px;
      white-space: nowrap;
      font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
      font-size: 8px;
    }
    .col-gate {
      width: 44px;
      text-align: center;
      font-weight: 600;
    }
    .col-check {
      width: 40px;
      text-align: center;
    }
    .checkbox {
      display: inline-block;
      width: 9px;
      height: 9px;
      border: 1px solid #000;
      background: #fff;
      vertical-align: middle;
    }
    .footer {
      margin-top: 2.5px;
      display: flex;
      justify-content: space-between;
      font-size: 7.2px;
      color: #555;
      border-top: 1px solid #ccc;
      padding-top: 1.5px;
    }
  </style>
</head>
<body>

  <div class="header">
    <div class="header-top">
      <h1 class="title">${escapeHtml(eventData.name)}</h1>
      <span class="badge-tier">SPECIAL VVIP GUEST LIST</span>
    </div>
    <div class="meta-grid">
      <div class="meta-item"><strong>Date:</strong> Sunday, 25 October 2026 (${escapeHtml(eventData.time)})</div>
      <div class="meta-item"><strong>Venue:</strong> ${escapeHtml(eventData.venue)}</div>
      <div class="meta-item"><strong>Access Gate:</strong> Gate B (Special VVIP Entrance)</div>
    </div>
  </div>

  <div class="summary-strip">
    <div>OFFICIAL GATE CHECK-IN &amp; ATTENDANCE ROSTER</div>
    <div>Total VVIP Couples: <strong>${totalCouples}</strong> (Total Attendees: <strong>${totalGuests}</strong> Persons)</div>
    <div>Printed: <strong>${printDateStr}</strong></div>
  </div>

  <table>
    <thead>
      <tr>
        <th class="col-sr">#</th>
        <th class="col-token">Pass Token</th>
        <th class="col-name">Husband Name</th>
        <th class="col-name">Wife Name</th>
        <th class="col-surname">Surname</th>
        <th class="col-phone">Mobile No.</th>
        <th class="col-gate">Gate</th>
        <th class="col-check">Verified</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="footer">
    <div>Ek Duje Ke Liye &bull; Official Event Operations &bull; Gate B VVIP Desk</div>
    <div>All ${totalCouples} Confirmed VVIP Passes &bull; Strict Entry via Gate B with Photo Verification</div>
  </div>

</body>
</html>`;
}

async function generateVvipPdf() {
  console.log('Connecting to MongoDB...');
  const conn = await mongoose.createConnection(uri).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');

  // Fetch program details
  const prog = await octDb.collection('program').findOne({
    $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'prog-25oct-mega-seminar-2026' }]
  });

  const eventData = {
    name: prog?.name || 'Ek Duje Ke Liye - World Record Couple Seminar',
    date: prog?.date || '2026-10-25',
    time: prog?.time || '1:30 PM',
    venue: prog?.venue || 'Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat'
  };

  // Fetch VVIP submissions
  const subs = await octDb.collection('submission').find({
    status: 'approved',
    isDeleted: { $ne: true },
    $or: [
      { inquiryId: /^EKDL-VVIP/i },
      { zoneId: 'zone-vvip-guest' },
      { freeSeatType: 'VVIP' }
    ]
  }).toArray();

  console.log(`Fetched ${subs.length} VVIP entries.`);

  // Sort sequentially by VVIP number
  subs.sort((a, b) => {
    const numA = parseInt((a.inquiryId || '').replace(/\D/g, '') || '0', 10);
    const numB = parseInt((b.inquiryId || '').replace(/\D/g, '') || '0', 10);
    return numA - numB;
  });

  const downloadsDir = 'C:\\Users\\jayne\\Downloads';
  const workspaceRoot = 'd:\\WEBSITE DEVELOPMENT\\ekdujekeliye';
  const brainDir = 'C:\\Users\\jayne\\.gemini\\antigravity-ide\\brain\\5efb2c22-1a90-4fb6-9f61-87cac90ae557';

  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const browserBinary = fs.existsSync(edgePath) ? edgePath : chromePath;

  // 1. Generate Standard VVIP PDF (Full Mobile Number)
  {
    const html = buildHtml(subs, eventData, false);
    const htmlPath = path.join(workspaceRoot, 'Ek_Duje_Ke_Liye_VVIP_List_25Oct2026.html');
    const pdfPath = path.join(workspaceRoot, 'Ek_Duje_Ke_Liye_VVIP_List_25Oct2026.pdf');
    fs.writeFileSync(htmlPath, html, 'utf-8');

    execSync(`"${browserBinary}" --headless --disable-gpu --run-all-compositor-stages-before-draw --no-pdf-header-footer --print-to-pdf="${pdfPath}" "${htmlPath}"`, {
      stdio: 'inherit'
    });
    fs.copyFileSync(pdfPath, path.join(downloadsDir, 'Ek_Duje_Ke_Liye_VVIP_List_25Oct2026.pdf'));
    if (fs.existsSync(brainDir)) {
      fs.copyFileSync(pdfPath, path.join(brainDir, 'Ek_Duje_Ke_Liye_VVIP_List_25Oct2026.pdf'));
    }
    console.log(`✓ Standard VVIP PDF generated (Full Phone): ${pdfPath}`);
  }

  // 2. Generate Masked VVIP PDF (e.g. 9825**3456)
  {
    const html = buildHtml(subs, eventData, true);
    const htmlPath = path.join(workspaceRoot, 'Ek_Duje_Ke_Liye_VVIP_List_Masked_25Oct2026.html');
    const pdfPath = path.join(workspaceRoot, 'Ek_Duje_Ke_Liye_VVIP_List_Masked_25Oct2026.pdf');
    fs.writeFileSync(htmlPath, html, 'utf-8');

    execSync(`"${browserBinary}" --headless --disable-gpu --run-all-compositor-stages-before-draw --no-pdf-header-footer --print-to-pdf="${pdfPath}" "${htmlPath}"`, {
      stdio: 'inherit'
    });
    fs.copyFileSync(pdfPath, path.join(downloadsDir, 'Ek_Duje_Ke_Liye_VVIP_List_Masked_25Oct2026.pdf'));
    if (fs.existsSync(brainDir)) {
      fs.copyFileSync(pdfPath, path.join(brainDir, 'Ek_Duje_Ke_Liye_VVIP_List_Masked_25Oct2026.pdf'));
    }
    console.log(`✓ Masked VVIP PDF generated (Masked Phone): ${pdfPath}`);
  }

  await conn.close();
}

generateVvipPdf().catch(console.error);
