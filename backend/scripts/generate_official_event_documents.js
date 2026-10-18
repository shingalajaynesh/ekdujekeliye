import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import QRCode from '../../frontend/node_modules/qrcode/lib/index.js';

const ARTIFACT_DIR = 'C:/Users/jayne/.gemini/antigravity-ide/brain/030c4cd2-a55e-40d6-9201-e78a716a52d2';
const DOWNLOADS_DIR = 'C:/Users/jayne/Downloads';
const SCRATCH_DIR = path.join(ARTIFACT_DIR, 'scratch');

fs.mkdirSync(SCRATCH_DIR, { recursive: true });
fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });

// Load base64 assets
const ekLogoPath = path.resolve('../frontend/public/logo.png');
const manasLogoPath = 'C:/Users/jayne/Downloads/MANAS NEW LOGO.png';
const invitationCardPath = path.resolve('../frontend/public/images/invitation_25oct.png');

const ekLogoBase64 = fs.existsSync(ekLogoPath) ? fs.readFileSync(ekLogoPath).toString('base64') : '';
const manasLogoBase64 = fs.existsSync(manasLogoPath) ? fs.readFileSync(manasLogoPath).toString('base64') : '';
const invitationCardBase64 = fs.existsSync(invitationCardPath) ? fs.readFileSync(invitationCardPath).toString('base64') : '';

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

function compilePdf(htmlContent, fileName) {
  const htmlPath = path.join(SCRATCH_DIR, `${fileName}.html`);
  fs.writeFileSync(htmlPath, htmlContent, 'utf-8');

  const downloadPdfPath = path.join(DOWNLOADS_DIR, `${fileName}.pdf`);
  const artifactPdfPath = path.join(ARTIFACT_DIR, `${fileName}.pdf`);

  const cmd = `"${edgePath}" --headless --disable-gpu --run-all-compositor-stages-before-draw --print-to-pdf="${downloadPdfPath}" --no-margins --print-to-pdf-no-header "${htmlPath}"`;
  execSync(cmd, { stdio: 'inherit' });

  fs.copyFileSync(downloadPdfPath, artifactPdfPath);
  console.log(`✓ Compiled: ${fileName}.pdf`);
  console.log(`   -> Download: ${downloadPdfPath}`);
  console.log(`   -> Artifact: ${artifactPdfPath}`);
  return downloadPdfPath;
}

async function run() {
  console.log('Generating Official Ek Duje Ke Liye Event Documents...');

  // Generate QR Code Data URL
  const qrDataUrl = await QRCode.toDataURL('https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026', {
    margin: 1,
    width: 250,
    color: { dark: '#991b1b', light: '#ffffff' }
  });

  // =========================================================================
  // DOCUMENT 1: PROGRAM PLAN / ITINERARY PDF (Manish નું પ્રોગ્રામ નું આખું આયોજન pdf)
  // =========================================================================
  const programPlanHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Ek Duje Ke Liye - Official Program Schedule & Itinerary</title>
<style>
  @page {
    size: A4;
    margin: 14mm 16mm 14mm 16mm;
  }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #1e293b;
    margin: 0;
    padding: 0;
    background: #ffffff;
    font-size: 11pt;
    line-height: 1.5;
  }
  .page {
    page-break-after: always;
    position: relative;
    padding-bottom: 20px;
  }
  .page:last-child {
    page-break-after: avoid;
  }
  .header-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 3px solid #be123c;
    padding-bottom: 12px;
    margin-bottom: 18px;
  }
  .logos-wrap {
    display: flex;
    align-items: center;
    gap: 15px;
  }
  .logo-img { height: 48px; object-fit: contain; }
  .header-meta {
    text-align: right;
    font-size: 8.5pt;
    color: #64748b;
    line-height: 1.35;
  }
  .header-meta strong { color: #0f172a; font-size: 9.5pt; }
  
  .hero-banner {
    background: linear-gradient(135deg, #881337 0%, #be123c 60%, #e11d48 100%);
    color: #ffffff;
    border-radius: 12px;
    padding: 20px 24px;
    margin-bottom: 20px;
    box-shadow: 0 4px 12px rgba(190, 18, 60, 0.15);
  }
  .hero-tag {
    display: inline-block;
    background: #fde047;
    color: #854d0e;
    font-size: 8pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 1px;
    padding: 3px 10px;
    border-radius: 999px;
    margin-bottom: 8px;
  }
  .hero-title {
    font-size: 22pt;
    font-weight: 900;
    letter-spacing: -0.5px;
    line-height: 1.15;
    margin: 0 0 6px 0;
  }
  .hero-subtitle {
    font-size: 12pt;
    font-weight: 500;
    opacity: 0.95;
    margin: 0 0 12px 0;
  }
  .hero-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    background: rgba(0, 0, 0, 0.18);
    border-radius: 8px;
    padding: 10px 14px;
    margin-top: 10px;
    font-size: 9pt;
  }
  .hero-grid div span { display: block; font-size: 7.5pt; opacity: 0.8; text-transform: uppercase; }
  .hero-grid div strong { font-size: 10.5pt; font-weight: 700; }

  h2.section-heading {
    font-size: 13pt;
    font-weight: 800;
    color: #881337;
    border-left: 4px solid #be123c;
    padding-left: 10px;
    margin: 18px 0 12px 0;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .timeline-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 20px;
    font-size: 9.5pt;
  }
  .timeline-table th {
    background: #f8fafc;
    color: #475569;
    font-size: 8pt;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    font-weight: 700;
    padding: 8px 10px;
    border-bottom: 2px solid #e2e8f0;
    text-align: left;
  }
  .timeline-table td {
    padding: 10px 10px;
    border-bottom: 1px solid #f1f5f9;
    vertical-align: top;
  }
  .timeline-table tr:hover { background: #fff1f2; }
  .time-badge {
    background: #fef2f2;
    color: #be123c;
    border: 1px solid #fecdd3;
    padding: 3px 8px;
    border-radius: 6px;
    font-weight: 700;
    font-size: 8.5pt;
    white-space: nowrap;
    display: inline-block;
  }
  .session-title {
    font-weight: 800;
    color: #0f172a;
    font-size: 10.5pt;
    margin-bottom: 3px;
  }
  .session-sub {
    font-size: 8.8pt;
    color: #475569;
    line-height: 1.4;
  }

  .card-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-bottom: 16px;
  }
  .card-box {
    background: #fafafa;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 12px 14px;
    font-size: 9pt;
  }
  .card-box h4 {
    margin: 0 0 6px 0;
    color: #881337;
    font-size: 10.5pt;
    font-weight: 800;
  }
  .card-box p { margin: 0; color: #475569; line-height: 1.4; }

  .tiers-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 15px;
    font-size: 9pt;
  }
  .tiers-table th {
    background: #881337;
    color: #ffffff;
    font-size: 8pt;
    text-transform: uppercase;
    padding: 8px 10px;
    text-align: left;
  }
  .tiers-table td {
    padding: 8px 10px;
    border-bottom: 1px solid #e2e8f0;
  }
  .tiers-table tr:nth-child(even) { background: #fdf2f4; }
  .tier-price { font-weight: 800; color: #be123c; font-size: 10.5pt; }

  .footer-strip {
    border-top: 1px solid #e2e8f0;
    padding-top: 10px;
    margin-top: 25px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 8pt;
    color: #94a3b8;
  }
  .footer-strip strong { color: #475569; }

  .guinness-highlight {
    background: #fffbeb;
    border: 1.5px dashed #f59e0b;
    border-radius: 10px;
    padding: 14px 18px;
    margin: 14px 0;
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .guinness-badge {
    background: #00205B;
    color: #fde047;
    font-size: 8pt;
    font-weight: 900;
    text-align: center;
    padding: 8px 12px;
    border-radius: 8px;
    line-height: 1.2;
    flex-shrink: 0;
    text-transform: uppercase;
  }
  .guinness-text {
    font-size: 9.5pt;
    color: #78350f;
    line-height: 1.4;
  }
  .guinness-text strong { color: #451a03; }
</style>
</head>
<body>

<!-- PAGE 1: Overview & Schedule -->
<div class="page">
  <div class="header-bar">
    <div class="logos-wrap">
      ${ekLogoBase64 ? `<img src="data:image/png;base64,${ekLogoBase64}" class="logo-img" alt="Ek Duje Ke Liye">` : `<strong style="font-size:16pt; color:#881337;">EK DUJE KE LIYE</strong>`}
      ${manasLogoBase64 ? `<img src="data:image/png;base64,${manasLogoBase64}" class="logo-img" alt="Manas Life Coach">` : ''}
    </div>
    <div class="header-meta">
      <strong>MANAS LIFE COACH</strong><br>
      Empowering Relationships • Inspiring Lives<br>
      GSTIN: 24AYRPV0463D1Z9 | Surat, Gujarat
    </div>
  </div>

  <div class="hero-banner">
    <div class="hero-tag">Official Program Planning & Event Docket</div>
    <h1 class="hero-title">EK DUJE KE LIYE — PRO EDITION</h1>
    <div class="hero-subtitle">Grand Couple Relationship Seminar by <strong>Mr. Manish Vaghasiya</strong></div>
    <div class="hero-grid">
      <div><span>Event Date</span><strong>25 Oct 2026 (Sunday)</strong></div>
      <div><span>Time Window</span><strong>1:30 PM – 6:00 PM</strong></div>
      <div><span>Venue</span><strong>Indoor Stadium, Surat</strong></div>
      <div><span>Target Couples</span><strong>3,350+ (6,700 People)</strong></div>
    </div>
  </div>

  <div class="guinness-highlight">
    <div class="guinness-badge">
      WORLD RECORD<br>ATTEMPT
    </div>
    <div class="guinness-text">
      <strong>Historic World Record Milestone:</strong> Officially attempting the record for the <em>"Largest Relationship & Couple Seminar Under One Roof"</em> with 3,350+ verified married couples in attendance at Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat.
    </div>
  </div>

  <h2 class="section-heading">Detailed Event Agenda & Minute-to-Minute Timeline</h2>

  <table class="timeline-table">
    <thead>
      <tr>
        <th style="width: 130px;">Time Window</th>
        <th>Program Segment & Operational Flow</th>
        <th style="width: 140px;">Format & Focus</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><span class="time-badge">12:30 PM – 01:30 PM</span></td>
        <td>
          <div class="session-title">Grand Couple Red Carpet Entry & Verification</div>
          <div class="session-sub">Couple arrival, automated high-speed QR code pass scanning across 4 designated gate zones, physical security check, and distribution of official couple commemorative welcome kits.</div>
        </td>
        <td><strong>Gate Entry</strong><br><small style="color:#64748b;">All 4 Gate Arenas</small></td>
      </tr>
      <tr>
        <td><span class="time-badge">01:30 PM – 02:00 PM</span></td>
        <td>
          <div class="session-title">Inaugural Ceremony & World Record Induction</div>
          <div class="session-sub">Traditional auspicious Deep Pragtya (lighting of lamp), audio-visual introduction of Ek Duje Ke Liye journey, dignitary felicitations, and official World Record headcount adjudication briefing.</div>
        </td>
        <td><strong>Opening Stage</strong><br><small style="color:#64748b;">AV & Protocol</small></td>
      </tr>
      <tr>
        <td><span class="time-badge">02:00 PM – 03:30 PM</span></td>
        <td>
          <div class="session-title">Session 1: "સંબંધોની સુગંધ — સમજના તાંતણે બંધાયેલું દાંપત્ય"</div>
          <div class="session-sub">Lead address by <strong>Mr. Manish Vaghasiya</strong>: Decoding marital chemistry, bridging gender communication gaps, dismantling ego in daily disputes, resolving familial stress, and cultivating emotional empathy.</div>
        </td>
        <td><strong>Keynote Module</strong><br><small style="color:#64748b;">Mr. Manish Vaghasiya</small></td>
      </tr>
      <tr>
        <td><span class="time-badge">03:30 PM – 03:55 PM</span></td>
        <td>
          <div class="session-title">Live Couple Engagement — "The 5-Minute Heart-to-Heart"</div>
          <div class="session-sub">Interactive guided synchronization activity: Couples engage in guided eye-contact reconnection, mutual appreciation exchange, and resolving unspoken grievances through practical psychological tools.</div>
        </td>
        <td><strong>Interactive Mass Activity</strong><br><small style="color:#64748b;">All 3,350+ Couples</small></td>
      </tr>
      <tr>
        <td><span class="time-badge">03:55 PM – 05:15 PM</span></td>
        <td>
          <div class="session-title">Session 2: "એક દૂજે કે લિયે — આજીવન પ્રેમ, વિશ્વાસ અને સુમેળ"</div>
          <div class="session-sub">Advanced relationship transformation: Re-igniting romance after years of marriage, aligning financial & life goals, collaborative parenting dynamics, overcoming digital distractions, and building unbreakable trust.</div>
        </td>
        <td><strong>Keynote Module</strong><br><small style="color:#64748b;">Mr. Manish Vaghasiya</small></td>
      </tr>
      <tr>
        <td><span class="time-badge">05:15 PM – 05:45 PM</span></td>
        <td>
          <div class="session-title">The Grand Couple Promise Ceremony & Official Affirmation</div>
          <div class="session-sub">Mass solemn couple pledge & vow renewal under synchronized ambient lighting. Official adjudication committee executes certified couple count for the historic World Record milestone.</div>
        </td>
        <td><strong>Record Affirmation</strong><br><small style="color:#64748b;">Official Adjudication</small></td>
      </tr>
      <tr>
        <td><span class="time-badge">05:45 PM – 06:00 PM</span></td>
        <td>
          <div class="session-title">Grand Finale, Citations, Media Briefing & National Anthem</div>
          <div class="session-sub">Presentation of official recognition citations, partner acknowledgements, press & media highlights, vote of thanks, and closing with the National Anthem.</div>
        </td>
        <td><strong>Grand Finale</strong><br><small style="color:#64748b;">Auditorium Stage</small></td>
      </tr>
    </tbody>
  </table>

  <div class="footer-strip">
    <div>Ek Duje Ke Liye Pro Edition • Official Program Itinerary • Confidential & Privileged</div>
    <div>Page 1 of 2</div>
  </div>
</div>

<!-- PAGE 2: Structure, Categories & Operational Specifications -->
<div class="page">
  <div class="header-bar">
    <div class="logos-wrap">
      ${ekLogoBase64 ? `<img src="data:image/png;base64,${ekLogoBase64}" class="logo-img" alt="Ek Duje Ke Liye">` : `<strong style="font-size:16pt; color:#881337;">EK DUJE KE LIYE</strong>`}
      ${manasLogoBase64 ? `<img src="data:image/png;base64,${manasLogoBase64}" class="logo-img" alt="Manas Life Coach">` : ''}
    </div>
    <div class="header-meta">
      <strong>MANAS LIFE COACH</strong><br>
      Venue: Pandit Dindayal Upadhyay Indoor Stadium, Surat<br>
      Helpline: +91 99780 78989 / +91 92742 36995
    </div>
  </div>

  <h2 class="section-heading">Keynote Speaker Profile — Mr. Manish Vaghasiya</h2>
  <div class="card-grid" style="grid-template-columns: 1fr;">
    <div class="card-box" style="background:#fdf2f4; border-color:#fecdd3;">
      <p style="font-size: 9.5pt; color: #334155; line-height: 1.5;">
        <strong>Mr. Manish Vaghasiya</strong> is one of Gujarat's most celebrated relationship counselors, life coaches, and family dynamic speakers. Having touched more than <strong>50,000+ lives</strong> across auditorium tours in Surat, Ahmedabad, Rajkot, Vadodara, Jamnagar, and Bhavnagar, his signature program <em>"Ek Duje Ke Liye"</em> combines psychological depth, practical wisdom, humor, and relatable Gujarati family traditions to empower marriages with enduring harmony and love.
      </p>
    </div>
  </div>

  <h2 class="section-heading">Official Seating Categories & Couple Deliverables</h2>

  <table class="tiers-table">
    <thead>
      <tr>
        <th style="width: 140px;">Category</th>
        <th style="width: 100px;">Price (Couple)</th>
        <th style="width: 130px;">Seating Zone</th>
        <th>Included Deliverables & Privileges</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Forever Love</strong></td>
        <td><span class="tier-price">₹4,999</span></td>
        <td>VVIP Front Row</td>
        <td>VVIP Front Seating, Personal Stage Interaction with Manish Vaghasiya, Exclusive Couple Photo with MV, Book, Photo Frame, Golden Rose, Love Candle, Premium Gift, Planner, Hanuman Chalisa, Pen, Bag, Promise &amp; Thank You Cards.</td>
      </tr>
      <tr>
        <td><strong>Beloved</strong></td>
        <td><span class="tier-price">₹3,499</span></td>
        <td>Prime Executive</td>
        <td>Prime Front View Seating, Stage Interaction with MV, Book, Photo Frame, Golden Rose, Love Candle, Couple Gift, Relationship Workbook, Hanuman Chalisa, Pen, Bag, Promise &amp; Thank You Cards.</td>
      </tr>
      <tr>
        <td><strong>Pure Love</strong></td>
        <td><span class="tier-price">₹2,999</span></td>
        <td>Special Arena View</td>
        <td>Ground Special Seating, Couple Kit, Relationship Workbook, Golden Rose, Hanuman Chalisa, Pen, Bag, Promise &amp; Thank You Cards.</td>
      </tr>
      <tr>
        <td><strong>Warm Hug</strong></td>
        <td><span class="tier-price">₹1,499</span></td>
        <td>Lower Stadium View</td>
        <td>Lower Bowl Tier Seating, Couple Kit, Workbook, Pen, Couple Bag, Promise Card.</td>
      </tr>
      <tr>
        <td><strong>Heartbeat</strong></td>
        <td><span class="tier-price">₹999</span></td>
        <td>Grand Stadium Tier</td>
        <td>Upper Bowl Stadium Seating, Entry Pass for Couple (2 Persons), Official Couple Kit, Promise Card.</td>
      </tr>
    </tbody>
  </table>

  <h2 class="section-heading">Technical, Infrastructure & Safety Framework</h2>
  <div class="card-grid">
    <div class="card-box">
      <h4>Visual & Audio Engineering</h4>
      <p>50-foot 4K Ultra-HD LED Stage Display, twin delay LED relay walls for upper bowl views, line-array concert audio acoustic tuning tailored specifically for Pandit Dindayal Upadhyay Indoor Stadium's dome.</p>
    </div>
    <div class="card-box">
      <h4>Automated Digital Check-In</h4>
      <p>Custom AES-256 encrypted digital QR passes scanned via high-speed offline-capable scanner application. Redundant check-in nodes ensuring zero wait time across 4 gate complexes.</p>
    </div>
    <div class="card-box">
      <h4>Security & Volunteer Workforce</h4>
      <p>100+ trained Team Ambassadors and VIP concierges, dedicated security guards at all emergency exits, metal detector portals, and SMC traffic bandobast coordination.</p>
    </div>
    <div class="card-box">
      <h4>Medical & Emergency Standby</h4>
      <p>Surat Municipal Corporation certified emergency exits, on-site paramedic station with 108 emergency ambulance standby, and comprehensive fire safety clearance.</p>
    </div>
  </div>

  <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:12px 16px; margin-top:14px; display:flex; justify-content:space-between; align-items:center;">
    <div>
      <strong style="color:#0f172a; font-size:10pt;">Official Online Booking & Digital Pass Gateway:</strong><br>
      <span style="color:#be123c; font-weight:700; font-size:9.5pt;">https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026</span><br>
      <small style="color:#64748b;">Helpline: +91 99780 78989 | +91 92742 36995 | +91 99049 36995</small>
    </div>
    <div style="text-align:right;">
      <img src="${qrDataUrl}" style="height:64px; width:64px;" alt="QR Code">
    </div>
  </div>

  <div class="footer-strip">
    <div>Ek Duje Ke Liye Pro Edition • Official Program Itinerary • Surat 2026</div>
    <div>Page 2 of 2</div>
  </div>
</div>

</body>
</html>`;

  // =========================================================================
  // DOCUMENT 2: VENUE BOOKING CONFIRMATION DOCUMENT (બુકિંગ place confirmation document)
  // =========================================================================
  const venueConfirmationHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Venue Allotment & Confirmation - Pandit Dindayal Upadhyay Indoor Stadium</title>
<style>
  @page {
    size: A4;
    margin: 16mm 18mm 16mm 18mm;
  }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #1e293b;
    margin: 0;
    padding: 0;
    background: #ffffff;
    font-size: 11pt;
    line-height: 1.5;
  }
  .header-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 3px solid #be123c;
    padding-bottom: 12px;
    margin-bottom: 24px;
  }
  .logos-wrap {
    display: flex;
    align-items: center;
    gap: 15px;
  }
  .logo-img { height: 50px; object-fit: contain; }
  .header-meta {
    text-align: right;
    font-size: 8.5pt;
    color: #64748b;
    line-height: 1.35;
  }
  .header-meta strong { color: #0f172a; font-size: 10pt; }

  .cert-title-box {
    text-align: center;
    margin-bottom: 24px;
    padding: 12px;
    background: #fdf2f4;
    border: 1px solid #fecdd3;
    border-radius: 8px;
  }
  .cert-title {
    font-size: 16pt;
    font-weight: 900;
    color: #881337;
    margin: 0 0 4px 0;
    letter-spacing: 0.5px;
  }
  .cert-subtitle {
    font-size: 9.5pt;
    color: #be123c;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1px;
    margin: 0;
  }

  .meta-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 20px;
    font-size: 9.5pt;
  }
  .meta-table td {
    padding: 6px 10px;
    vertical-align: top;
  }
  .meta-label {
    width: 140px;
    font-weight: 700;
    color: #475569;
  }
  .meta-val {
    font-weight: 600;
    color: #0f172a;
  }

  .details-table {
    width: 100%;
    border-collapse: collapse;
    margin: 20px 0;
    font-size: 9.5pt;
  }
  .details-table th {
    background: #881337;
    color: #ffffff;
    font-size: 8.5pt;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    padding: 10px 12px;
    text-align: left;
  }
  .details-table td {
    padding: 10px 12px;
    border-bottom: 1px solid #e2e8f0;
    color: #334155;
  }
  .details-table tr:nth-child(even) { background: #f8fafc; }

  .callout-box {
    background: #f8fafc;
    border-left: 4px solid #be123c;
    padding: 12px 16px;
    border-radius: 0 8px 8px 0;
    font-size: 9.5pt;
    color: #334155;
    margin: 20px 0;
    line-height: 1.5;
  }

  .sign-section {
    margin-top: 45px;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
  }
  .seal-box {
    border: 2px dashed #cbd5e1;
    border-radius: 8px;
    padding: 14px 20px;
    text-align: center;
    color: #64748b;
    font-size: 8.5pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1px;
    width: 190px;
  }
  .sign-box {
    text-align: right;
    font-size: 9pt;
    color: #475569;
  }
  .sign-box strong { color: #0f172a; font-size: 10pt; }

  .footer-bar {
    border-top: 1px solid #e2e8f0;
    padding-top: 10px;
    margin-top: 35px;
    font-size: 8pt;
    color: #94a3b8;
    text-align: center;
  }
</style>
</head>
<body>

  <div class="header-bar">
    <div class="logos-wrap">
      ${ekLogoBase64 ? `<img src="data:image/png;base64,${ekLogoBase64}" class="logo-img" alt="Ek Duje Ke Liye">` : `<strong style="font-size:16pt; color:#881337;">EK DUJE KE LIYE</strong>`}
      ${manasLogoBase64 ? `<img src="data:image/png;base64,${manasLogoBase64}" class="logo-img" alt="Manas Life Coach">` : ''}
    </div>
    <div class="header-meta">
      <strong>MANAS LIFE COACH</strong><br>
      Operations & Logistics Directorate<br>
      GSTIN: 24AYRPV0463D1Z9 | Surat, Gujarat
    </div>
  </div>

  <div class="cert-title-box">
    <div class="cert-title">VENUE ALLOTMENT & CONFIRMATION CERTIFICATE</div>
    <div class="cert-subtitle">Official Premises Reservation & Compliance Document</div>
  </div>

  <table class="meta-table">
    <tr>
      <td class="meta-label">Reference No:</td>
      <td class="meta-val">MLC/EDKL-SURAT/2026/VCONF-1025</td>
      <td class="meta-label">Date of Issue:</td>
      <td class="meta-val">18 October 2026</td>
    </tr>
    <tr>
      <td class="meta-label">Event Name:</td>
      <td class="meta-val"><strong>EK DUJE KE LIYE — PRO EDITION</strong></td>
      <td class="meta-label">Milestone:</td>
      <td class="meta-val">World Record Official Attempt</td>
    </tr>
    <tr>
      <td class="meta-label">Organizer:</td>
      <td class="meta-val">Manas Life Coach (Lead Speaker: Mr. Manish Vaghasiya)</td>
      <td class="meta-label">Target Audience:</td>
      <td class="meta-val">3,350+ Couples (6,700 Attendees)</td>
    </tr>
  </table>

  <div class="callout-box">
    <strong>To Whomsoever It May Concern / Event Regulatory Authorities / Partners:</strong><br>
    This official document confirms that the prestigious premises of <strong>Pandit Dindayal Upadhyay Indoor Stadium</strong>, situated at Athwalines, Surat, Gujarat, has been officially scheduled, reserved, and allocated for hosting the mega seminar <strong>"Ek Duje Ke Liye — Pro Edition"</strong>.
  </div>

  <table class="details-table">
    <thead>
      <tr>
        <th style="width: 200px;">Confirmed Parameter</th>
        <th>Official Specifications & Booking Terms</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Confirmed Venue</strong></td>
        <td><strong>Pandit Dindayal Upadhyay Indoor Stadium</strong><br><span style="color:#64748b;">Athwalines, Near Kargil Chowk, Surat, Gujarat - 395007</span></td>
      </tr>
      <tr>
        <td><strong>Governing Authority</strong></td>
        <td>Surat Municipal Corporation (SMC) — Cultural & Sports Facilities Division</td>
      </tr>
      <tr>
        <td><strong>Event Date</strong></td>
        <td><strong>Sunday, 25 October 2026</strong></td>
      </tr>
      <tr>
        <td><strong>Occupancy Window</strong></td>
        <td><strong>07:00 AM to 11:00 PM IST</strong> (Setup & Soundcheck: 07:00 AM – 12:30 PM | Public Entry: 12:30 PM | Program: 01:30 PM – 06:00 PM | Teardown: 06:30 PM – 11:00 PM)</td>
      </tr>
      <tr>
        <td><strong>Allocated Capacity</strong></td>
        <td><strong>7,500+ Seating Capacity</strong> (Arranged for 3,350+ couple pairs, central stage layout, 5 tiered zones: Forever Love, Beloved, Pure Love, Warm Hug, Heartbeat).</td>
      </tr>
      <tr>
        <td><strong>Infrastructure Allotted</strong></td>
        <td>Fully Air-Conditioned Central Dome Arena, Elevated Stage, 2 Green Rooms, VVIP Lounge, 4 Dedicated Public Access Gates, Press Enclosure, and Parking Facilities.</td>
      </tr>
      <tr>
        <td><strong>Compliance & Clearances</strong></td>
        <td>Compliant with SMC Regulations, Surat City Police Bandobast protocol, Traffic Management Plan, Fire Safety Standards, and Emergency Medical 108 Standby.</td>
      </tr>
    </tbody>
  </table>

  <p style="font-size: 9pt; color: #475569; line-height: 1.5; margin-top: 15px;">
    All production contractors, acoustic engineers, media agencies, security contingents, and participating guests are advised to adhere to venue entry protocols. Entry is strictly regulated via authenticated digital QR passes issued by the Ek Duje Ke Liye portal.
  </p>

  <div class="sign-section">
    <div class="seal-box">
      OFFICIAL SEAL<br>
      <span style="font-size:7pt; color:#94a3b8;">MANAS LIFE COACH<br>SURAT, GUJARAT</span>
    </div>
    <div class="sign-box">
      For <strong>MANAS LIFE COACH</strong><br><br><br>
      <strong>Authorized Signatory</strong><br>
      Director — Event Operations & Logistics<br>
      Contact: +91 99780 78989 / +91 92742 36995
    </div>
  </div>

  <div class="footer-bar">
    Official Venue Booking Confirmation Document • Ek Duje Ke Liye • Pandit Dindayal Upadhyay Indoor Stadium, Surat<br>
    Portal: www.ekdujekeliye.in | Support: support@ekdujekeliye.in | Helpline: +91 99780 78989
  </div>

</body>
</html>`;

  // =========================================================================
  // DOCUMENT 3: EVENT LEAFLET / BROCHURE (Leaflets)
  // =========================================================================
  const leafletHtml = `<!DOCTYPE html>
<html lang="gu">
<head>
<meta charset="UTF-8">
<title>Ek Duje Ke Liye - Official Leaflet & Event Flyer</title>
<style>
  @page {
    size: A4;
    margin: 10mm 12mm 10mm 12mm;
  }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Gujarati", Helvetica, Arial, sans-serif;
    color: #1e293b;
    margin: 0;
    padding: 0;
    background: #ffffff;
    font-size: 10.5pt;
    line-height: 1.45;
  }
  .flyer-border {
    border: 3px solid #be123c;
    border-radius: 14px;
    padding: 16px 20px;
    background: #ffffff;
    position: relative;
    min-height: 980px;
  }
  .flyer-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 2px solid #fecdd3;
    padding-bottom: 10px;
    margin-bottom: 12px;
  }
  .logo-group {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .logo-img { height: 46px; object-fit: contain; }

  .badge-ribbon {
    background: #00205B;
    color: #fde047;
    font-size: 8pt;
    font-weight: 900;
    padding: 6px 14px;
    border-radius: 999px;
    text-transform: uppercase;
    letter-spacing: 1px;
    box-shadow: 0 2px 6px rgba(0,32,91,0.25);
  }

  .headline-banner {
    background: linear-gradient(135deg, #881337 0%, #be123c 50%, #e11d48 100%);
    color: #ffffff;
    border-radius: 12px;
    text-align: center;
    padding: 16px 20px;
    margin-bottom: 14px;
    box-shadow: 0 4px 14px rgba(190,18,60,0.2);
  }
  .headline-pre {
    color: #fef08a;
    font-size: 11pt;
    font-weight: 700;
    margin-bottom: 4px;
  }
  .headline-main {
    font-size: 26pt;
    font-weight: 900;
    letter-spacing: -0.5px;
    line-height: 1.1;
    margin: 0 0 6px 0;
  }
  .headline-sub {
    font-size: 13pt;
    font-weight: 600;
    color: #ffffff;
    margin: 0;
  }

  .event-details-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    margin-bottom: 14px;
  }
  .detail-card {
    background: #fdf2f4;
    border: 1.5px solid #fecdd3;
    border-radius: 10px;
    padding: 10px 12px;
    text-align: center;
  }
  .detail-card span {
    display: block;
    font-size: 8pt;
    font-weight: 800;
    text-transform: uppercase;
    color: #be123c;
    margin-bottom: 2px;
  }
  .detail-card strong {
    font-size: 11pt;
    color: #0f172a;
    display: block;
  }

  .why-attend-section {
    background: #fffbeb;
    border: 1.5px solid #fde68a;
    border-radius: 10px;
    padding: 12px 16px;
    margin-bottom: 14px;
  }
  .why-title {
    font-size: 11.5pt;
    font-weight: 900;
    color: #92400e;
    margin: 0 0 8px 0;
  }
  .why-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    font-size: 9.5pt;
    color: #451a03;
  }
  .why-item {
    display: flex;
    align-items: flex-start;
    gap: 6px;
  }
  .why-bullet {
    color: #d97706;
    font-weight: 900;
    font-size: 11pt;
    line-height: 1;
  }

  .pricing-boxes {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 6px;
    margin-bottom: 14px;
  }
  .tier-box {
    border: 1.5px solid #e2e8f0;
    border-radius: 8px;
    padding: 8px 6px;
    text-align: center;
    background: #ffffff;
  }
  .tier-box.featured {
    border-color: #be123c;
    background: #fff1f2;
  }
  .tier-box-name {
    font-size: 8.5pt;
    font-weight: 800;
    color: #475569;
    text-transform: uppercase;
    margin-bottom: 2px;
  }
  .tier-box.featured .tier-box-name { color: #881337; }
  .tier-box-price {
    font-size: 12pt;
    font-weight: 900;
    color: #be123c;
  }
  .tier-box-seat {
    font-size: 7.5pt;
    color: #64748b;
    margin-top: 2px;
  }

  .cta-section {
    background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
    color: #ffffff;
    border-radius: 12px;
    padding: 14px 18px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;
  }
  .cta-text h3 {
    margin: 0 0 4px 0;
    font-size: 13pt;
    color: #fde047;
    font-weight: 900;
  }
  .cta-text p {
    margin: 0 0 6px 0;
    font-size: 9pt;
    color: #cbd5e1;
  }
  .cta-link {
    color: #38bdf8;
    font-weight: 700;
    font-size: 9.5pt;
    word-break: break-all;
  }
  .cta-qr {
    background: #ffffff;
    padding: 4px;
    border-radius: 8px;
    flex-shrink: 0;
  }
  .cta-qr img {
    height: 72px;
    width: 72px;
    display: block;
  }

  .helpline-bar {
    text-align: center;
    font-size: 10pt;
    font-weight: 800;
    color: #be123c;
    background: #fdf2f4;
    border-radius: 8px;
    padding: 8px;
    border: 1px dashed #fecdd3;
  }

  .speaker-section {
    display: flex;
    gap: 14px;
    align-items: center;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 10px 14px;
    margin-bottom: 12px;
  }
  .speaker-info h4 {
    margin: 0 0 3px 0;
    color: #881337;
    font-size: 11pt;
    font-weight: 900;
  }
  .speaker-info p {
    margin: 0;
    font-size: 8.8pt;
    color: #475569;
    line-height: 1.35;
  }
</style>
</head>
<body>

<div class="flyer-border">
  <div class="flyer-header">
    <div class="logo-group">
      ${ekLogoBase64 ? `<img src="data:image/png;base64,${ekLogoBase64}" class="logo-img" alt="Ek Duje Ke Liye">` : `<strong style="font-size:15pt; color:#881337;">EK DUJE KE LIYE</strong>`}
      ${manasLogoBase64 ? `<img src="data:image/png;base64,${manasLogoBase64}" class="logo-img" alt="Manas Life Coach">` : ''}
    </div>
    <div class="badge-ribbon">
      ★ WORLD RECORD ATTEMPT ★
    </div>
  </div>

  <div class="headline-banner">
    <div class="headline-pre">✨ ઐતિહાસિક અવસર — દાંપત્ય જીવન પર સોનેરી સમજ આપતો સેમિનાર ✨</div>
    <h1 class="headline-main">એક દૂજે કે લિયે (PRO EDITION)</h1>
    <div class="headline-sub">3,350+ Couples સાથે ભારતનો સૌથી વિશાળ દામ્પત્ય સેમિનાર</div>
  </div>

  <div class="event-details-grid">
    <div class="detail-card">
      <span>તારીખ (Event Date)</span>
      <strong>25 ઑક્ટોબર 2026</strong>
      <small style="color:#64748b;">(રવિવાર - Sunday)</small>
    </div>
    <div class="detail-card">
      <span>સમય (Time)</span>
      <strong>બપોરે 1:30 થી સાંજે 6:00</strong>
      <small style="color:#64748b;">(Gate Opens: 12:30 PM)</small>
    </div>
    <div class="detail-card">
      <span>સ્થળ (Venue)</span>
      <strong>ઇન્ડોર સ્ટેડિયમ, સુરત</strong>
      <small style="color:#64748b;">(અઠવાલાઇન્સ, સુરત)</small>
    </div>
  </div>

  <div class="speaker-section">
    <div class="speaker-info">
      <h4>મુખ્ય વક્તા: મનીષ વઘાસિયા (Renowned Life & Relationship Coach)</h4>
      <p>
        જેમણે ગુજરાતભરમાં 50,000+ થી વધુ પરિવારો અને કપલ્સના જીવનમાં પ્રેમ, સમજણ અને સકારાત્મક ઉર્જાનો સંચાર કર્યો છે. હાસ્ય, મનોરંજન અને ગંભીર પારિવારિક સત્યો સાથે દાંપત્ય જીવનને મઘમઘતું બનાવવાનો અદ્ભુત અનુભવ!
      </p>
    </div>
  </div>

  <div class="why-attend-section">
    <div class="why-title">આ સેમિનારમાં દરેક કપલે કેમ અવશ્ય હાજરી આપવી જોઈએ?</div>
    <div class="why-grid">
      <div class="why-item"><span class="why-bullet">✔</span> રોજિંદા વાદ-વિવાદ, તણાવ અને ઇગોને ઓગાળીને પ્રેમના સંબંધને મજબૂત કરવાની કળા.</div>
      <div class="why-item"><span class="why-bullet">✔</span> એકબીજાના સ્વભાવને સમજીને જીવનભર એકબીજાના સાચા સાથી બનવાની સોનેરી સમજ.</div>
      <div class="why-item"><span class="why-bullet">✔</span> લાઈવ કપલ એક્ટિવિટી, રોમાન્સનું પુનર્જીવન અને દિલથી દિલનું કનેક્શન.</div>
      <div class="why-item"><span class="why-bullet">✔</span> 3,350+ કપલ્સ સાથે વર્લ્ડ રેકોર્ડના ઐતિહાસિક પળના સાક્ષી બનવાની તક.</div>
    </div>
  </div>

  <div style="font-size: 9pt; font-weight:800; color:#881337; text-transform:uppercase; margin-bottom:6px; letter-spacing:0.5px;">
    5 અધિકૃત બેઠક કેટેગરીઝ (Couple Pass Pricing):
  </div>

  <div class="pricing-boxes">
    <div class="tier-box featured">
      <div class="tier-box-name">Forever Love</div>
      <div class="tier-box-price">₹4,999</div>
      <div class="tier-box-seat">VVIP Front Row<br>Photo with MV</div>
    </div>
    <div class="tier-box featured">
      <div class="tier-box-name">Beloved</div>
      <div class="tier-box-price">₹3,499</div>
      <div class="tier-box-seat">Prime Executive<br>Stage Interaction</div>
    </div>
    <div class="tier-box">
      <div class="tier-box-name">Pure Love</div>
      <div class="tier-box-price">₹2,999</div>
      <div class="tier-box-seat">Special Arena<br>Couple Kit</div>
    </div>
    <div class="tier-box">
      <div class="tier-box-name">Warm Hug</div>
      <div class="tier-box-price">₹1,499</div>
      <div class="tier-box-seat">Lower Stadium<br>Couple Kit</div>
    </div>
    <div class="tier-box">
      <div class="tier-box-name">Heartbeat</div>
      <div class="tier-box-price">₹999</div>
      <div class="tier-box-seat">Upper Bowl<br>Official Entry</div>
    </div>
  </div>

  <div class="cta-section">
    <div class="cta-text">
      <h3>ઓનલાઇન પાસ બુકિંગ શરૂ છે! (Limited Couple Passes)</h3>
      <p>આજે જ તમારો અને તમારા જીવનસાથીનો પાસ બુક કરો અથવા તમારા Nears & Dears ને શેર કરો.</p>
      <div class="cta-link">https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026</div>
    </div>
    <div class="cta-qr">
      <img src="${qrDataUrl}" alt="Scan to Book">
    </div>
  </div>

  <div class="helpline-bar">
    📞 બુકિંગ અને વધુ માહિતી માટે હેલ્પલાઇન: 99780 78989 | 92742 36995 | 99049 36995
  </div>
</div>

</body>
</html>`;

  // =========================================================================
  // DOCUMENT 4: OFFICIAL ENGLISH LETTERHEAD (English માં લેટર પેડ)
  // =========================================================================
  const letterheadHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Official English Letterhead - Manas Life Coach</title>
<style>
  @page {
    size: A4;
    margin: 0;
  }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #1e293b;
    margin: 0;
    padding: 0;
    background: #ffffff;
    font-size: 11pt;
    line-height: 1.6;
    height: 100vh;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .letterhead-container {
    padding: 16mm 20mm 16mm 20mm;
    flex: 1;
    display: flex;
    flex-direction: column;
    position: relative;
  }

  /* Header Section */
  .lh-header {
    border-bottom: 2.5px solid #be123c;
    padding-bottom: 14px;
    margin-bottom: 25px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .lh-brand-left {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .lh-logo {
    height: 52px;
    object-fit: contain;
  }
  .lh-brand-titles {
    display: flex;
    flex-direction: column;
  }
  .lh-org-name {
    font-size: 16pt;
    font-weight: 900;
    color: #881337;
    letter-spacing: 0.5px;
    line-height: 1.1;
  }
  .lh-org-tagline {
    font-size: 8.5pt;
    font-weight: 600;
    color: #be123c;
    letter-spacing: 1px;
    text-transform: uppercase;
    margin-top: 2px;
  }

  .lh-header-right {
    text-align: right;
    font-size: 8.5pt;
    color: #64748b;
    line-height: 1.35;
  }
  .lh-header-right strong {
    color: #0f172a;
    font-size: 9.5pt;
  }

  .accent-bar {
    height: 3px;
    background: linear-gradient(90deg, #be123c 0%, #f59e0b 50%, #be123c 100%);
    margin-top: -24px;
    margin-bottom: 24px;
    border-radius: 2px;
  }

  /* Metadata Reference Bar */
  .lh-meta-bar {
    display: flex;
    justify-content: space-between;
    font-size: 9.5pt;
    color: #475569;
    margin-bottom: 30px;
    padding-bottom: 8px;
    border-bottom: 1px dashed #e2e8f0;
  }

  /* Watermark in center */
  .watermark {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    opacity: 0.04;
    width: 320px;
    pointer-events: none;
    z-index: 0;
  }

  /* Letter Body Area */
  .lh-content-area {
    flex: 1;
    z-index: 1;
    color: #334155;
    font-size: 10.5pt;
  }

  .placeholder-guide {
    border: 1.5px dashed #cbd5e1;
    border-radius: 8px;
    padding: 24px;
    background: #f8fafc;
    color: #64748b;
    font-size: 9.5pt;
    line-height: 1.6;
    margin-top: 10px;
  }
  .placeholder-guide strong {
    color: #0f172a;
  }

  /* Signatory section */
  .lh-signatory {
    margin-top: 50px;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    z-index: 1;
  }
  .lh-stamp-area {
    border: 1.5px dashed #cbd5e1;
    border-radius: 6px;
    width: 160px;
    height: 70px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 7.5pt;
    font-weight: 700;
    color: #94a3b8;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .lh-signature-block {
    text-align: right;
    font-size: 9pt;
    color: #475569;
  }
  .lh-signature-block strong {
    color: #0f172a;
    font-size: 10.5pt;
  }

  /* Footer Strip */
  .lh-footer {
    border-top: 2px solid #be123c;
    padding-top: 10px;
    margin-top: 30px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 8pt;
    color: #64748b;
  }
  .lh-footer-left {
    line-height: 1.4;
  }
  .lh-footer-right {
    text-align: right;
    line-height: 1.4;
  }
  .lh-footer strong {
    color: #be123c;
  }
</style>
</head>
<body>

<div class="letterhead-container">
  <!-- Header -->
  <div class="lh-header">
    <div class="lh-brand-left">
      ${ekLogoBase64 ? `<img src="data:image/png;base64,${ekLogoBase64}" class="lh-logo" alt="Ek Duje Ke Liye">` : ''}
      ${manasLogoBase64 ? `<img src="data:image/png;base64,${manasLogoBase64}" class="lh-logo" alt="Manas Logo">` : ''}
      <div class="lh-brand-titles">
        <span class="lh-org-name">MANAS LIFE COACH</span>
        <span class="lh-org-tagline">Ek Duje Ke Liye • Relationship & Life Transformation</span>
      </div>
    </div>
    <div class="lh-header-right">
      <strong>GSTIN:</strong> 24AYRPV0463D1Z9<br>
      <strong>State:</strong> Gujarat (Code: 24)<br>
      <strong>Founder:</strong> Mr. Manish Vaghasiya
    </div>
  </div>

  <div class="accent-bar"></div>

  <!-- Meta Reference -->
  <div class="lh-meta-bar">
    <div><strong>Ref No:</strong> MLC/EDKL/2026/_______</div>
    <div><strong>Date:</strong> ____ / ____ / 2026</div>
  </div>

  ${ekLogoBase64 ? `<img src="data:image/png;base64,${ekLogoBase64}" class="watermark" alt="Watermark">` : ''}

  <!-- Body Content Area -->
  <div class="lh-content-area">
    <div class="placeholder-guide">
      <strong>OFFICIAL EXECUTIVE LETTERHEAD TEMPLATE — MANAS LIFE COACH</strong><br><br>
      This printable corporate letterhead is formatted for official correspondence, event communications, sponsor proposals, authority submissions, and partnership certifications regarding <strong>Ek Duje Ke Liye</strong> programs led by <strong>Mr. Manish Vaghasiya</strong>.<br><br>
      <strong>Standard Organization Coordinates:</strong>
      <ul style="margin: 6px 0 0 16px; padding: 0;">
        <li><strong>Headquarters:</strong> Surat, Gujarat, India</li>
        <li><strong>Official Event Portal:</strong> https://www.ekdujekeliye.in</li>
        <li><strong>Direct Communications Desk:</strong> support@ekdujekeliye.in | manaslifecoach@gmail.com</li>
        <li><strong>Official Helpline Numbers:</strong> +91 99780 78989 / +91 92742 36995 / +91 99049 36995</li>
      </ul>
    </div>
  </div>

  <!-- Signatory Block -->
  <div class="lh-signatory">
    <div class="lh-stamp-area">
      Official Seal / Stamp
    </div>
    <div class="lh-signature-block">
      For <strong>MANAS LIFE COACH</strong><br><br><br>
      <strong>Mr. Manish Vaghasiya / Authorized Signatory</strong><br>
      Founder &amp; Lead Life Coach
    </div>
  </div>

  <!-- Footer -->
  <div class="lh-footer">
    <div class="lh-footer-left">
      <strong>MANAS LIFE COACH</strong> • Surat, Gujarat, India<br>
      Helpline: +91 99780 78989 | +91 92742 36995 | Email: manaslifecoach@gmail.com
    </div>
    <div class="lh-footer-right">
      <strong>Ek Duje Ke Liye</strong> is a flagship initiative of Manas Life Coach.<br>
      Official Web: <strong>www.ekdujekeliye.in</strong>
    </div>
  </div>
</div>

</body>
</html>`;

  // Compile all 4 PDFs
  compilePdf(programPlanHtml, 'EkDujeKeLiye_Program_Plan_Surat_25Oct2026');
  compilePdf(venueConfirmationHtml, 'EkDujeKeLiye_Venue_Booking_Confirmation_Indoor_Stadium');
  compilePdf(leafletHtml, 'EkDujeKeLiye_Leaflet_Brochure_Surat_25Oct2026');
  compilePdf(letterheadHtml, 'EkDujeKeLiye_Official_Letterhead_English');

  console.log('\nAll 4 PDFs generated successfully in Downloads & Artifacts directory!');
}

run().catch(err => {
  console.error('Fatal error generating documents:', err);
  process.exit(1);
});
