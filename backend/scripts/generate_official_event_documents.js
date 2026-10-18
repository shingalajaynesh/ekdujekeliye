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

const ekLogoBase64 = fs.existsSync(ekLogoPath) ? fs.readFileSync(ekLogoPath).toString('base64') : '';
const manasLogoBase64 = fs.existsSync(manasLogoPath) ? fs.readFileSync(manasLogoPath).toString('base64') : '';

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

function compilePdf(htmlContent, fileName) {
  const htmlPath = path.join(SCRATCH_DIR, `${fileName}.html`);
  fs.writeFileSync(htmlPath, htmlContent, 'utf-8');

  const downloadPdfPath = path.join(DOWNLOADS_DIR, `${fileName}.pdf`);
  const artifactPdfPath = path.join(ARTIFACT_DIR, `${fileName}.pdf`);

  const cmd = `"${edgePath}" --headless --disable-gpu --run-all-compositor-stages-before-draw --no-pdf-header-footer --print-to-pdf="${downloadPdfPath}" "${htmlPath}"`;
  execSync(cmd, { stdio: 'inherit' });

  fs.copyFileSync(downloadPdfPath, artifactPdfPath);
  console.log(`✓ Compiled: ${fileName}.pdf`);
  console.log(`   -> Download: ${downloadPdfPath}`);
  console.log(`   -> Artifact: ${artifactPdfPath}`);
  return downloadPdfPath;
}

async function run() {
  console.log('Generating Advanced Corporate English Event Documents (NO PRICING)...');
  console.log(' - REMOVED ALL PRICING, RUPEE SYMBOLS, FEES, AND COST WORDS');
  console.log(' - Focused purely on Admission Categories, Enclosures, and Privileges');
  console.log(' - Professional executive corporate design (Deep Oxford Navy & Burgundy, zero gradients)');
  console.log(' - 100% Advanced Professional English');
  console.log(' - Couple count: strictly 3,000+ Couples');
  console.log(' - Phone number: strictly +91 82003 02328');
  console.log(' - Zero browser header/footer URLs\n');

  // Generate QR Code Data URL for registration
  const qrDataUrl = await QRCode.toDataURL('https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026', {
    margin: 1,
    width: 250,
    color: { dark: '#0f2444', light: '#ffffff' }
  });

  // =========================================================================
  // DOCUMENT 1: PROGRAM PLAN / ITINERARY (Advanced Corporate English, NO PRICING)
  // =========================================================================
  const programPlanHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Ek Duje Ke Liye - Executive Program Dossier & Schedule</title>
<style>
  @page {
    size: A4;
    margin: 0;
  }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    color: #1e293b;
    margin: 0;
    padding: 0;
    background: #ffffff;
    font-size: 9.5pt;
    line-height: 1.45;
  }
  .page {
    width: 210mm;
    min-height: 297mm;
    padding: 14mm 16mm 14mm 16mm;
    page-break-after: always;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .page:last-child {
    page-break-after: avoid;
  }

  /* Header */
  .header-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 2px solid #0f2444;
    padding-bottom: 10px;
    margin-bottom: 14px;
  }
  .logos-wrap {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .logo-img { height: 42px; object-fit: contain; }
  .header-org {
    display: flex;
    flex-direction: column;
  }
  .header-org-name {
    font-size: 13pt;
    font-weight: 800;
    color: #0f2444;
    letter-spacing: 0.5px;
  }
  .header-org-sub {
    font-size: 7.5pt;
    color: #7a1b2a;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.8px;
  }
  .header-meta {
    text-align: right;
    font-size: 8pt;
    color: #475569;
    line-height: 1.35;
  }
  .header-meta strong { color: #0f2444; font-size: 9pt; }

  /* Title Card */
  .title-card {
    background: #0f2444;
    color: #ffffff;
    border-radius: 6px;
    padding: 16px 20px;
    margin-bottom: 14px;
  }
  .title-badge {
    display: inline-block;
    background: #7a1b2a;
    color: #ffffff;
    font-size: 7.5pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1px;
    padding: 3px 10px;
    border-radius: 4px;
    margin-bottom: 8px;
  }
  .title-heading {
    font-size: 19pt;
    font-weight: 800;
    letter-spacing: -0.3px;
    line-height: 1.15;
    margin: 0 0 4px 0;
  }
  .title-sub {
    font-size: 10.5pt;
    font-weight: 400;
    color: #cbd5e1;
    margin: 0 0 12px 0;
  }
  .metrics-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 4px;
    padding: 8px 12px;
    font-size: 8.5pt;
  }
  .metrics-grid div span {
    display: block;
    font-size: 7pt;
    color: #94a3b8;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .metrics-grid div strong {
    font-size: 9.5pt;
    font-weight: 700;
    color: #ffffff;
  }

  /* Record Statement */
  .record-statement {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-left: 4px solid #7a1b2a;
    border-radius: 4px;
    padding: 10px 14px;
    margin-bottom: 14px;
    font-size: 8.8pt;
    color: #334155;
    line-height: 1.45;
  }
  .record-statement strong { color: #0f2444; }

  /* Headings */
  h2.section-heading {
    font-size: 11pt;
    font-weight: 800;
    color: #0f2444;
    border-bottom: 1.5px solid #0f2444;
    padding-bottom: 4px;
    margin: 14px 0 10px 0;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  /* Schedule Table */
  .schedule-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 10px;
    font-size: 8.8pt;
  }
  .schedule-table th {
    background: #0f2444;
    color: #ffffff;
    font-size: 7.5pt;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    font-weight: 700;
    padding: 7px 10px;
    text-align: left;
  }
  .schedule-table td {
    padding: 8px 10px;
    border-bottom: 1px solid #e2e8f0;
    vertical-align: top;
  }
  .schedule-table tr:nth-child(even) { background: #f8fafc; }
  .time-col {
    width: 130px;
    font-weight: 700;
    color: #7a1b2a;
    font-size: 8.5pt;
    white-space: nowrap;
  }
  .session-title {
    font-weight: 700;
    color: #0f2444;
    font-size: 9.2pt;
    margin-bottom: 2px;
  }
  .session-desc {
    color: #475569;
    font-size: 8.2pt;
    line-height: 1.35;
  }
  .format-tag {
    font-size: 8pt;
    font-weight: 600;
    color: #334155;
    background: #e2e8f0;
    padding: 2px 6px;
    border-radius: 3px;
    display: inline-block;
  }

  /* Grid boxes */
  .grid-two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-bottom: 12px;
  }
  .box-card {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    padding: 10px 12px;
    font-size: 8.5pt;
  }
  .box-card h4 {
    margin: 0 0 4px 0;
    color: #0f2444;
    font-size: 9.2pt;
    font-weight: 700;
  }
  .box-card p { margin: 0; color: #475569; line-height: 1.35; }

  /* Tiers Table (NO PRICING) */
  .tiers-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 12px;
    font-size: 8.5pt;
  }
  .tiers-table th {
    background: #0f2444;
    color: #ffffff;
    font-size: 7.5pt;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    padding: 7px 10px;
    text-align: left;
  }
  .tiers-table td {
    padding: 8px 10px;
    border-bottom: 1px solid #e2e8f0;
    vertical-align: top;
  }
  .tiers-table tr:nth-child(even) { background: #f8fafc; }
  .enclosure-badge {
    display: inline-block;
    background: #e2e8f0;
    color: #0f2444;
    font-weight: 700;
    font-size: 7.8pt;
    padding: 2px 8px;
    border-radius: 3px;
    border: 1px solid #cbd5e1;
    white-space: nowrap;
  }

  /* Registration strip */
  .reg-strip {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    padding: 10px 14px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 8px;
  }
  .reg-strip-text strong { color: #0f2444; font-size: 9.5pt; }
  .reg-strip-text span { color: #7a1b2a; font-weight: 700; font-size: 8.8pt; }
  .reg-strip-text small { color: #64748b; font-size: 8pt; display: block; }
</style>
</head>
<body>

<!-- PAGE 1: Executive Overview & Detailed Schedule -->
<div class="page">
  <div>
    <!-- Corporate Header -->
    <div class="header-bar">
      <div class="logos-wrap">
        ${ekLogoBase64 ? `<img src="data:image/png;base64,${ekLogoBase64}" class="logo-img" alt="Ek Duje Ke Liye">` : ''}
        ${manasLogoBase64 ? `<img src="data:image/png;base64,${manasLogoBase64}" class="logo-img" alt="Manas Life Coach">` : ''}
        <div class="header-org">
          <span class="header-org-name">MANAS LIFE COACH</span>
          <span class="header-org-sub">Executive Event Operations & Strategic Conclaves</span>
        </div>
      </div>
      <div class="header-meta">
        <strong>Corporate Identification:</strong> 24AYRPV0463D1Z9<br>
        Direct Desk: support@ekdujekeliye.in<br>
        Official Helpline: +91 82003 02328
      </div>
    </div>

    <!-- Title Card -->
    <div class="title-card">
      <div class="title-badge">Official Conclave Dossier & Operational Itinerary</div>
      <h1 class="title-heading">EK DUJE KE LIYE — PRO EDITION</h1>
      <div class="title-sub">Premier Relationship Conclave & Masterclass led by <strong>Mr. Manish Vaghasiya</strong></div>
      <div class="metrics-grid">
        <div><span>Conclave Date</span><strong>25 October 2026</strong></div>
        <div><span>Operational Hours</span><strong>01:30 PM – 06:00 PM</strong></div>
        <div><span>Official Venue</span><strong>Indoor Stadium, Surat</strong></div>
        <div><span>Certified Audience</span><strong>3,000+ Couples</strong></div>
      </div>
    </div>

    <!-- Record Statement -->
    <div class="record-statement">
      <strong>Official World Record Adjudication Scope:</strong> This conclave is convened to establish a verified World Record for the <em>"Largest Dedicated Couple & Relationship Transformation Conclave Under One Single Arena Roof"</em>, gathering <strong>3,000+ married couples</strong> at Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat.
    </div>

    <!-- Detailed Schedule -->
    <h2 class="section-heading">Comprehensive Operational Itinerary & Session Flow</h2>

    <table class="schedule-table">
      <thead>
        <tr>
          <th style="width: 140px;">Time Window</th>
          <th>Conclave Segment & Program Execution</th>
          <th style="width: 130px;">Operational Format</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="time-col">12:30 PM – 01:30 PM</td>
          <td>
            <div class="session-title">Delegate Arrival, Red Carpet Reception & Digital Verification</div>
            <div class="session-desc">Couple ingress via 4 designated arena gates, high-speed AES-256 encrypted QR credential scanning, security clearance, and presentation of the commemorative welcome kits.</div>
          </td>
          <td><span class="format-tag">Gate Ingress</span></td>
        </tr>
        <tr>
          <td class="time-col">01:30 PM – 02:00 PM</td>
          <td>
            <div class="session-title">Inaugural Protocol & World Record Adjudication Induction</div>
            <div class="session-desc">Auspicious ceremonial lamp lighting, retrospective audio-visual chronicle of the Ek Duje Ke Liye mission, felicitation of dignitaries, and briefing on certified record enumeration protocols.</div>
          </td>
          <td><span class="format-tag">Plenary Stage</span></td>
        </tr>
        <tr>
          <td class="time-col">02:00 PM – 03:30 PM</td>
          <td>
            <div class="session-title">Plenary Session I: "Architecting Marital Synergy & Emotional Chemistry"</div>
            <div class="session-desc">Keynote discourse by <strong>Mr. Manish Vaghasiya</strong>: Decoding marital psychology, identifying and neutralizing interpersonal triggers, effective conflict de-escalation, and fostering empathetic daily dialogue.</div>
          </td>
          <td><span class="format-tag">Keynote Address</span></td>
        </tr>
        <tr>
          <td class="time-col">03:30 PM – 03:55 PM</td>
          <td>
            <div class="session-title">Interactive Workshop: The Bilateral Marital Reconnection Framework</div>
            <div class="session-desc">Synchronized arena exercise: 3,000+ couples participate simultaneously in structured bilateral appreciation, active listening protocols, and guided interpersonal reconciliation exercises.</div>
          </td>
          <td><span class="format-tag">Mass Workshop</span></td>
        </tr>
        <tr>
          <td class="time-col">03:55 PM – 05:15 PM</td>
          <td>
            <div class="session-title">Plenary Session II: "Enduring Partnership: Trust, Purpose & Long-Term Harmony"</div>
            <div class="session-desc">Transformational masterclass: Sustaining romantic intimacy across decades, aligning mutual financial and personal aspirations, collaborative parenting, and building resilient trust in modern marital life.</div>
          </td>
          <td><span class="format-tag">Keynote Address</span></td>
        </tr>
        <tr>
          <td class="time-col">05:15 PM – 05:45 PM</td>
          <td>
            <div class="session-title">The Solemn Couple Affirmation Ceremony & Official Record Certification</div>
            <div class="session-desc">Unified couple reaffirmation vow ceremony under choreographed arena lighting. Independent audit observers and adjudicators execute final certified headcount validation.</div>
          </td>
          <td><span class="format-tag">World Record Audit</span></td>
        </tr>
        <tr>
          <td class="time-col">05:45 PM – 06:00 PM</td>
          <td>
            <div class="session-title">Conclave Valedictory, Honors Presentation & National Anthem</div>
            <div class="session-desc">Presentation of commemorative honors, acknowledgment of patrons and organizational partners, formal press briefing, and conclusion with the National Anthem.</div>
          </td>
          <td><span class="format-tag">Valedictory</span></td>
        </tr>
      </tbody>
    </table>
  </div>
</div>

<!-- PAGE 2: Keynote Profile, Categories & Technical Framework (NO PRICING) -->
<div class="page">
  <div>
    <!-- Corporate Header -->
    <div class="header-bar">
      <div class="logos-wrap">
        ${ekLogoBase64 ? `<img src="data:image/png;base64,${ekLogoBase64}" class="logo-img" alt="Ek Duje Ke Liye">` : ''}
        ${manasLogoBase64 ? `<img src="data:image/png;base64,${manasLogoBase64}" class="logo-img" alt="Manas Life Coach">` : ''}
        <div class="header-org">
          <span class="header-org-name">MANAS LIFE COACH</span>
          <span class="header-org-sub">Institutional Operations & Strategic Conclaves</span>
        </div>
      </div>
      <div class="header-meta">
        Pandit Dindayal Upadhyay Indoor Stadium, Surat<br>
        Helpline: +91 82003 02328
      </div>
    </div>

    <!-- Speaker Profile -->
    <h2 class="section-heading">Keynote Speaker Profile — Mr. Manish Vaghasiya</h2>
    <div class="box-card" style="margin-bottom: 12px;">
      <p style="font-size: 8.8pt; color: #334155; line-height: 1.5;">
        <strong>Mr. Manish Vaghasiya</strong> is a prominent Life Coach, family counselor, and keynote speaker whose transformative work has positively impacted over <strong>50,000+ individuals and families</strong> across Gujarat. Through his celebrated initiative <em>"Ek Duje Ke Liye"</em>, he translates complex behavioral and psychological paradigms into practical, relatable strategies. His sessions combine deep emotional insight, observational humor, and actionable methodologies that help married couples build enduring, harmonious partnerships.
      </p>
    </div>

    <!-- Tiers Table: 100% Devoid of Pricing -->
    <h2 class="section-heading">Official Delegate Admission Categories & Privileges</h2>

    <table class="tiers-table">
      <thead>
        <tr>
          <th style="width: 150px;">Admission Category</th>
          <th style="width: 140px;">Arena Enclosure</th>
          <th>Included Privileges & Commemorative Deliverables</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong style="color: #0f2444; font-size: 9.2pt;">Forever Love</strong></td>
          <td><span class="enclosure-badge">VVIP Front Row</span></td>
          <td>VVIP Front Seating, Personal Interaction with Mr. Manish Vaghasiya, Exclusive Couple Photo Session, Ek Duje Ke Liye Book, Couple Photo Frame, Commemorative Golden Rose, Love Candle, Premium Gift, Planner, Pen, Bag, Promise &amp; Thank You Cards.</td>
        </tr>
        <tr>
          <td><strong style="color: #0f2444; font-size: 9.2pt;">Beloved</strong></td>
          <td><span class="enclosure-badge">Prime Executive</span></td>
          <td>Prime Front View Seating, Stage Interaction with Mr. Manish Vaghasiya, Ek Duje Ke Liye Book, Photo Frame, Commemorative Golden Rose, Love Candle, Couple Gift, Relationship Workbook, Pen, Bag, Promise &amp; Thank You Cards.</td>
        </tr>
        <tr>
          <td><strong style="color: #0f2444; font-size: 9.2pt;">Pure Love</strong></td>
          <td><span class="enclosure-badge">Special Arena</span></td>
          <td>Special Ground Arena Seating, Official Couple Welcome Kit, Relationship Workbook, Commemorative Golden Rose, Pen, Bag, Promise &amp; Thank You Cards.</td>
        </tr>
        <tr>
          <td><strong style="color: #0f2444; font-size: 9.2pt;">Warm Hug</strong></td>
          <td><span class="enclosure-badge">Lower Bowl</span></td>
          <td>Lower Bowl Arena Seating, Official Couple Kit, Relationship Workbook, Pen, Couple Bag, Promise Card.</td>
        </tr>
        <tr>
          <td><strong style="color: #0f2444; font-size: 9.2pt;">Heartbeat</strong></td>
          <td><span class="enclosure-badge">Grand Stadium</span></td>
          <td>Upper Bowl Stadium Seating, Verified Couple Entry Pass (2 Persons), Commemorative Kit, Promise Card.</td>
        </tr>
      </tbody>
    </table>

    <!-- Technical Infrastructure -->
    <h2 class="section-heading">Technical, Infrastructure & Life-Safety Framework</h2>

    <div class="grid-two">
      <div class="box-card">
        <h4>Acoustic & Visual Engineering</h4>
        <p>50-foot 4K Ultra-HD central stage display, delay relay walls for elevated sightlines, and line-array concert audio acoustic tuning tailored specifically for Pandit Dindayal Upadhyay Indoor Stadium's dome.</p>
      </div>
      <div class="box-card">
        <h4>Encrypted Gate Verification</h4>
        <p>High-speed offline-capable QR scanners deployed across 4 security gates. AES-256 signed digital passes ensure zero duplicate entries and rapid crowd ingress.</p>
      </div>
      <div class="box-card">
        <h4>Conclave Stewards & Security</h4>
        <p>100+ trained Team Ambassadors and VIP concierges, dedicated security stewards at all emergency exits, metal detector portals, and coordinated traffic management with city authorities.</p>
      </div>
      <div class="box-card">
        <h4>Emergency Preparedness</h4>
        <p>Surat Municipal Corporation certified emergency exit pathways, on-site paramedic emergency station with 108 ambulance on active standby, and verified fire safety compliance.</p>
      </div>
    </div>

    <!-- Registration Gateway -->
    <div class="reg-strip">
      <div class="reg-strip-text">
        <strong>Official Enrollment & Digital Credential Portal:</strong><br>
        <span>https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026</span>
        <small>Official Conclave Helpline: +91 82003 02328 | Email: support@ekdujekeliye.in</small>
      </div>
      <div>
        <img src="${qrDataUrl}" style="height:56px; width:56px; display:block;" alt="Enrollment QR">
      </div>
    </div>
  </div>
</div>

</body>
</html>`;

  // =========================================================================
  // DOCUMENT 2: VENUE BOOKING CONFIRMATION (Advanced Corporate English, NO PRICING)
  // =========================================================================
  const venueConfirmationHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Official Premises Reservation & Allocation Confirmation</title>
<style>
  @page {
    size: A4;
    margin: 0;
  }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    color: #1e293b;
    margin: 0;
    padding: 0;
    background: #ffffff;
    font-size: 9.5pt;
    line-height: 1.45;
  }
  .page-container {
    width: 210mm;
    min-height: 297mm;
    padding: 14mm 16mm 14mm 16mm;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  /* Header */
  .header-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 2px solid #0f2444;
    padding-bottom: 10px;
    margin-bottom: 16px;
  }
  .logos-wrap {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .logo-img { height: 42px; object-fit: contain; }
  .header-org-name {
    font-size: 13pt;
    font-weight: 800;
    color: #0f2444;
    letter-spacing: 0.5px;
  }
  .header-org-sub {
    font-size: 7.5pt;
    color: #7a1b2a;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    display: block;
  }
  .header-meta {
    text-align: right;
    font-size: 8pt;
    color: #475569;
    line-height: 1.35;
  }
  .header-meta strong { color: #0f2444; font-size: 9pt; }

  /* Cert Title */
  .cert-title-card {
    background: #0f2444;
    color: #ffffff;
    border-radius: 4px;
    padding: 12px 16px;
    text-align: center;
    margin-bottom: 16px;
  }
  .cert-title-text {
    font-size: 14pt;
    font-weight: 800;
    letter-spacing: 0.5px;
    margin: 0 0 2px 0;
  }
  .cert-sub-text {
    font-size: 8pt;
    font-weight: 600;
    color: #94a3b8;
    text-transform: uppercase;
    letter-spacing: 1px;
    margin: 0;
  }

  /* Meta Table */
  .meta-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 14px;
    font-size: 9pt;
  }
  .meta-table td {
    padding: 5px 8px;
    vertical-align: top;
  }
  .meta-label {
    width: 135px;
    font-weight: 700;
    color: #475569;
  }
  .meta-val {
    font-weight: 600;
    color: #0f172a;
  }

  /* Statement */
  .statement-box {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-left: 4px solid #7a1b2a;
    border-radius: 4px;
    padding: 10px 14px;
    font-size: 9pt;
    color: #334155;
    margin-bottom: 14px;
    line-height: 1.45;
  }
  .statement-box strong { color: #0f2444; }

  /* Table */
  .specs-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 14px;
    font-size: 8.8pt;
  }
  .specs-table th {
    background: #0f2444;
    color: #ffffff;
    font-size: 7.5pt;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    padding: 7px 10px;
    text-align: left;
  }
  .specs-table td {
    padding: 7px 10px;
    border-bottom: 1px solid #e2e8f0;
    color: #334155;
  }
  .specs-table tr:nth-child(even) { background: #f8fafc; }
  .param-title {
    font-weight: 700;
    color: #0f2444;
  }

  /* Compliance paragraph */
  .compliance-text {
    font-size: 8.5pt;
    color: #475569;
    line-height: 1.45;
    margin-top: 10px;
  }

  /* Signature */
  .signature-block {
    text-align: right;
    margin-top: 35px;
    font-size: 9pt;
    color: #475569;
  }
  .signature-block strong { color: #0f2444; font-size: 9.5pt; }
</style>
</head>
<body>

<div class="page-container">
  <div>
    <!-- Header -->
    <div class="header-bar">
      <div class="logos-wrap">
        ${ekLogoBase64 ? `<img src="data:image/png;base64,${ekLogoBase64}" class="logo-img" alt="Ek Duje Ke Liye">` : ''}
        ${manasLogoBase64 ? `<img src="data:image/png;base64,${manasLogoBase64}" class="logo-img" alt="Manas Life Coach">` : ''}
        <div>
          <span class="header-org-name">MANAS LIFE COACH</span>
          <span class="header-org-sub">Operations & Logistics Directorate</span>
        </div>
      </div>
      <div class="header-meta">
        <strong>Corporate Identification:</strong> 24AYRPV0463D1Z9<br>
        Direct Desk: support@ekdujekeliye.in<br>
        Surat, Gujarat, India
      </div>
    </div>

    <!-- Title Card -->
    <div class="cert-title-card">
      <div class="cert-title-text">OFFICIAL PREMISES RESERVATION & ALLOCATION CONFIRMATION</div>
      <div class="cert-sub-text">Venue Allocation & Municipal Compliance Certificate</div>
    </div>

    <!-- Reference Meta -->
    <table class="meta-table">
      <tr>
        <td class="meta-label">Document Ref No:</td>
        <td class="meta-val">MLC/EDKL-SURAT/2026/VCONF-1025</td>
        <td class="meta-label">Date of Issuance:</td>
        <td class="meta-val">18 October 2026</td>
      </tr>
      <tr>
        <td class="meta-label">Conclave Title:</td>
        <td class="meta-val"><strong>EK DUJE KE LIYE — PRO EDITION</strong></td>
        <td class="meta-label">Milestone Scope:</td>
        <td class="meta-val">World Record Official Attempt</td>
      </tr>
      <tr>
        <td class="meta-label">Convening Entity:</td>
        <td class="meta-val">Manas Life Coach (Keynote Speaker: Mr. Manish Vaghasiya)</td>
        <td class="meta-label">Designated Quota:</td>
        <td class="meta-val"><strong>3,000+ Couples</strong></td>
      </tr>
    </table>

    <!-- Statement -->
    <div class="statement-box">
      <strong>To Whomsoever It May Concern / Municipal Authorities / Corporate Partners:</strong><br>
      This certified document validates that the premier civic auditorium and sports facility, <strong>Pandit Dindayal Upadhyay Indoor Stadium</strong>, located at Athwalines, Surat, Gujarat, has been formally scheduled, reserved, and allocated for hosting <strong>"Ek Duje Ke Liye — Pro Edition"</strong>.
    </div>

    <!-- Specifications Table -->
    <table class="specs-table">
      <thead>
        <tr>
          <th style="width: 180px;">Parameter</th>
          <th>Official Allocation & Specification Terms</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="param-title">Designated Venue</td>
          <td><strong>Pandit Dindayal Upadhyay Indoor Stadium</strong><br><span style="color:#64748b;">Athwalines, Near Kargil Chowk, Surat, Gujarat - 395007</span></td>
        </tr>
        <tr>
          <td class="param-title">Governing Authority</td>
          <td>Surat Municipal Corporation (SMC) — Cultural & Sports Facilities Division</td>
        </tr>
        <tr>
          <td class="param-title">Reserved Date</td>
          <td><strong>Sunday, 25 October 2026</strong></td>
        </tr>
        <tr>
          <td class="param-title">Operational Window</td>
          <td><strong>07:00 AM to 11:00 PM IST</strong> (Setup & Calibration: 07:00 AM – 12:30 PM | Public Ingress: 12:30 PM | Program Hours: 01:30 PM – 06:00 PM | Teardown: 06:30 PM – 11:00 PM)</td>
        </tr>
        <tr>
          <td class="param-title">Allocated Seating</td>
          <td><strong>Configured for 3,000+ Couples</strong> across central ground and tiered stadium bowl seating (Forever Love, Beloved, Pure Love, Warm Hug, Heartbeat).</td>
        </tr>
        <tr>
          <td class="param-title">Allocated Infrastructure</td>
          <td>Central Air-Conditioned Arena Dome, Main Elevated Stage, 2 Green Rooms, VVIP Corporate Lounge, 4 Dedicated Public Ingress Gates, Press Gallery, and Parking Complex.</td>
        </tr>
        <tr>
          <td class="param-title">Life-Safety Compliance</td>
          <td>Adherent to SMC Civic Regulations, Surat City Police Bandobast protocol, Traffic Management Plan, Fire Safety Clearances, and On-site Emergency Medical Standby.</td>
        </tr>
      </tbody>
    </table>

    <div class="compliance-text">
      All production vendors, acoustic personnel, media partners, security contingents, and registered delegates are required to adhere to standard municipal venue entry protocols. Entry is strictly regulated via authenticated digital QR passes issued through the official portal.
    </div>

    <!-- Clean Signature Block -->
    <div class="signature-block">
      For <strong>MANAS LIFE COACH</strong><br><br><br><br>
      <strong>Authorized Signatory</strong><br>
      Director — Event Operations & Logistics<br>
      Helpline: +91 82003 02328
    </div>
  </div>
</div>

</body>
</html>`;

  // =========================================================================
  // DOCUMENT 3: EVENT LEAFLET / BROCHURE (Advanced Corporate English, NO PRICING, Strictly 1 Page)
  // =========================================================================
  const leafletHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Ek Duje Ke Liye - Executive Conclave Prospectus</title>
<style>
  @page {
    size: A4;
    margin: 0;
  }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    color: #1e293b;
    margin: 0;
    padding: 0;
    background: #ffffff;
    font-size: 9.5pt;
    line-height: 1.4;
  }
  .page-wrapper {
    width: 210mm;
    height: 297mm;
    padding: 10mm 12mm 10mm 12mm;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .brochure-container {
    border: 2px solid #0f2444;
    border-radius: 8px;
    padding: 14px 16px;
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    box-sizing: border-box;
    background: #ffffff;
  }

  /* Header */
  .brochure-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1.5px solid #0f2444;
    padding-bottom: 8px;
    margin-bottom: 10px;
  }
  .logo-group {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .logo-img { height: 40px; object-fit: contain; }
  .header-title-box {
    display: flex;
    flex-direction: column;
  }
  .header-brand {
    font-size: 12pt;
    font-weight: 800;
    color: #0f2444;
    letter-spacing: 0.5px;
  }
  .header-tag {
    font-size: 7pt;
    color: #7a1b2a;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.8px;
  }
  .badge-tag {
    background: #0f2444;
    color: #ffffff;
    font-size: 7.5pt;
    font-weight: 700;
    padding: 5px 12px;
    border-radius: 4px;
    text-transform: uppercase;
    letter-spacing: 0.8px;
  }

  /* Hero Banner */
  .hero-box {
    background: #0f2444;
    color: #ffffff;
    border-radius: 6px;
    text-align: center;
    padding: 12px 16px;
    margin-bottom: 10px;
  }
  .hero-pre {
    color: #94a3b8;
    font-size: 8pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 2px;
  }
  .hero-title {
    font-size: 20pt;
    font-weight: 800;
    letter-spacing: -0.3px;
    line-height: 1.1;
    margin: 0 0 3px 0;
  }
  .hero-sub {
    font-size: 10pt;
    font-weight: 400;
    color: #cbd5e1;
    margin: 0;
  }

  /* Fast Facts Grid */
  .facts-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin-bottom: 10px;
  }
  .fact-card {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    padding: 8px 10px;
    text-align: center;
  }
  .fact-card span {
    display: block;
    font-size: 7pt;
    font-weight: 700;
    text-transform: uppercase;
    color: #7a1b2a;
    margin-bottom: 2px;
    letter-spacing: 0.5px;
  }
  .fact-card strong {
    font-size: 9.5pt;
    color: #0f172a;
    display: block;
  }

  /* Speaker Block */
  .speaker-box {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    padding: 8px 12px;
    margin-bottom: 10px;
  }
  .speaker-box h4 {
    margin: 0 0 2px 0;
    color: #0f2444;
    font-size: 9.5pt;
    font-weight: 700;
  }
  .speaker-box p {
    margin: 0;
    font-size: 8.2pt;
    color: #475569;
    line-height: 1.35;
  }

  /* Pillars */
  .pillars-box {
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    padding: 9px 12px;
    margin-bottom: 10px;
  }
  .pillars-title {
    font-size: 9pt;
    font-weight: 800;
    color: #0f2444;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin: 0 0 6px 0;
  }
  .pillars-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    font-size: 8.2pt;
    color: #334155;
  }
  .pillar-item {
    display: flex;
    align-items: flex-start;
    gap: 6px;
  }
  .pillar-bullet {
    color: #7a1b2a;
    font-weight: 800;
    font-size: 9pt;
    line-height: 1;
  }

  /* Enclosures Grid (NO PRICING) */
  .enclosure-label {
    font-size: 8.5pt;
    font-weight: 800;
    color: #0f2444;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 5px;
  }
  .tiers-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 5px;
    margin-bottom: 10px;
  }
  .tier-cell {
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    padding: 7px 5px;
    text-align: center;
    background: #ffffff;
  }
  .tier-cell.highlight {
    border-color: #0f2444;
    background: #f8fafc;
  }
  .tier-name {
    font-size: 7.2pt;
    font-weight: 800;
    color: #0f2444;
    text-transform: uppercase;
    margin-bottom: 2px;
  }
  .tier-zone {
    font-size: 8pt;
    font-weight: 700;
    color: #7a1b2a;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    margin-bottom: 2px;
  }
  .tier-desc {
    font-size: 6.8pt;
    color: #64748b;
    line-height: 1.25;
  }

  /* CTA */
  .cta-banner {
    background: #0f2444;
    color: #ffffff;
    border-radius: 6px;
    padding: 9px 12px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
  }
  .cta-info h3 {
    margin: 0 0 2px 0;
    font-size: 10pt;
    color: #ffffff;
    font-weight: 800;
  }
  .cta-info p {
    margin: 0 0 3px 0;
    font-size: 7.8pt;
    color: #cbd5e1;
  }
  .cta-url {
    color: #93c5fd;
    font-weight: 700;
    font-size: 8pt;
    word-break: break-all;
  }
  .cta-qr-box {
    background: #ffffff;
    padding: 2px;
    border-radius: 4px;
    flex-shrink: 0;
  }
  .cta-qr-box img {
    height: 52px;
    width: 52px;
    display: block;
  }

  /* Helpline bar */
  .helpline-box {
    text-align: center;
    font-size: 9pt;
    font-weight: 700;
    color: #0f2444;
    background: #f8fafc;
    border-radius: 4px;
    padding: 6px;
    border: 1px solid #cbd5e1;
  }
</style>
</head>
<body>

<div class="page-wrapper">
  <div class="brochure-container">
    <div>
      <!-- Header -->
      <div class="brochure-header">
        <div class="logo-group">
          ${ekLogoBase64 ? `<img src="data:image/png;base64,${ekLogoBase64}" class="logo-img" alt="Ek Duje Ke Liye">` : ''}
          ${manasLogoBase64 ? `<img src="data:image/png;base64,${manasLogoBase64}" class="logo-img" alt="Manas Life Coach">` : ''}
          <div class="header-title-box">
            <span class="header-brand">EK DUJE KE LIYE</span>
            <span class="header-tag">Manas Life Coach Flagship Conclave</span>
          </div>
        </div>
        <div class="badge-tag">
          Official World Record Conclave
        </div>
      </div>

      <!-- Hero Banner -->
      <div class="hero-box">
        <div class="hero-pre">Historic Relationship & Life Transformation Conclave</div>
        <h1 class="hero-title">EK DUJE KE LIYE (PRO EDITION)</h1>
        <div class="hero-sub">India's Premier Couples Conclave Gathering <strong>3,000+ Married Couples</strong></div>
      </div>

      <!-- Fast Facts -->
      <div class="facts-grid">
        <div class="fact-card">
          <span>Date</span>
          <strong>25 October 2026</strong>
          <small style="color:#64748b; font-size:7.5pt;">(Sunday)</small>
        </div>
        <div class="fact-card">
          <span>Time Window</span>
          <strong>01:30 PM – 06:00 PM</strong>
          <small style="color:#64748b; font-size:7.5pt;">(Ingress Opens: 12:30 PM)</small>
        </div>
        <div class="fact-card">
          <span>Official Venue</span>
          <strong>Indoor Stadium, Surat</strong>
          <small style="color:#64748b; font-size:7.5pt;">(Athwalines, Surat)</small>
        </div>
      </div>

      <!-- Keynote Speaker -->
      <div class="speaker-box">
        <h4>Keynote Masterclass: Mr. Manish Vaghasiya (Eminent Life & Relationship Coach)</h4>
        <p>
          Renowned mentor who has impacted over 50,000+ individuals and families across Gujarat. His masterclass combines behavioral psychology, actionable relationship frameworks, and engaging wisdom to revitalize marriages with lasting trust and harmony.
        </p>
      </div>

      <!-- Pillars -->
      <div class="pillars-box">
        <div class="pillars-title">Core Pillars of the Conclave:</div>
        <div class="pillars-grid">
          <div class="pillar-item"><span class="pillar-bullet">▪</span> Neutralizing emotional triggers, daily friction, and ego disputes.</div>
          <div class="pillar-item"><span class="pillar-bullet">▪</span> Mastering bilateral communication, active listening, and empathy.</div>
          <div class="pillar-item"><span class="pillar-bullet">▪</span> Guided live couple reconnect exercise: renewing intimacy and trust.</div>
          <div class="pillar-item"><span class="pillar-bullet">▪</span> Witnessing the official World Record affirmation with 3,000+ couples.</div>
        </div>
      </div>

      <!-- Seating Enclosures (NO PRICING) -->
      <div class="enclosure-label">Official Delegate Seating Enclosures & Categories:</div>
      <div class="tiers-grid">
        <div class="tier-cell highlight">
          <div class="tier-name">Forever Love</div>
          <div class="tier-zone">VVIP Front Row</div>
          <div class="tier-desc">Photo with MV &amp; Stage Interaction</div>
        </div>
        <div class="tier-cell highlight">
          <div class="tier-name">Beloved</div>
          <div class="tier-zone">Prime Executive</div>
          <div class="tier-desc">Front View &amp; Stage Interaction</div>
        </div>
        <div class="tier-cell">
          <div class="tier-name">Pure Love</div>
          <div class="tier-zone">Special Arena</div>
          <div class="tier-desc">Ground Arena &amp; Welcome Kit</div>
        </div>
        <div class="tier-cell">
          <div class="tier-name">Warm Hug</div>
          <div class="tier-zone">Lower Bowl</div>
          <div class="tier-desc">Bowl Seating &amp; Welcome Kit</div>
        </div>
        <div class="tier-cell">
          <div class="tier-name">Heartbeat</div>
          <div class="tier-zone">Grand Stadium</div>
          <div class="tier-desc">Upper Stadium Couple Entry</div>
        </div>
      </div>

      <!-- CTA -->
      <div class="cta-banner">
        <div class="cta-info">
          <h3>Official Delegate Registration & Pass Issuance Open</h3>
          <p>Reserve your verified couple credential pass through the official portal.</p>
          <div class="cta-url">https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026</div>
        </div>
        <div class="cta-qr-box">
          <img src="${qrDataUrl}" alt="Booking QR">
        </div>
      </div>
    </div>

    <!-- Helpline -->
    <div class="helpline-box">
      Official Conclave Helpline: <strong>+91 82003 02328</strong> | Portal: <strong>www.ekdujekeliye.in</strong>
    </div>
  </div>
</div>

</body>
</html>`;

  // =========================================================================
  // DOCUMENT 4: OFFICIAL ENGLISH LETTERHEAD (Corporate Clean, 100% Blank Middle, NO PRICING)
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
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    color: #1e293b;
    margin: 0;
    padding: 0;
    background: #ffffff;
    font-size: 11pt;
    line-height: 1.6;
  }
  .letterhead-container {
    width: 210mm;
    height: 297mm;
    padding: 14mm 18mm 14mm 18mm;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    background: #ffffff;
  }

  /* Header */
  .lh-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 2px solid #0f2444;
    padding-bottom: 12px;
    margin-bottom: 16px;
  }
  .lh-brand-left {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .lh-logo {
    height: 46px;
    object-fit: contain;
  }
  .lh-brand-titles {
    display: flex;
    flex-direction: column;
  }
  .lh-org-name {
    font-size: 15pt;
    font-weight: 800;
    color: #0f2444;
    letter-spacing: 0.5px;
    line-height: 1.1;
  }
  .lh-org-tagline {
    font-size: 7.8pt;
    font-weight: 700;
    color: #7a1b2a;
    letter-spacing: 0.8px;
    text-transform: uppercase;
    margin-top: 2px;
  }

  .lh-header-right {
    text-align: right;
    font-size: 8.2pt;
    color: #475569;
    line-height: 1.35;
  }
  .lh-header-right strong {
    color: #0f2444;
    font-size: 9pt;
  }

  /* Reference bar */
  .lh-meta-bar {
    display: flex;
    justify-content: space-between;
    font-size: 9.5pt;
    color: #475569;
    padding-bottom: 8px;
    border-bottom: 1px solid #e2e8f0;
  }

  /* 100% Completely Blank Middle Content Area */
  .lh-content-area {
    flex: 1;
    background: transparent;
  }

  /* Signatory Block */
  .lh-signatory {
    display: flex;
    justify-content: flex-end;
    align-items: flex-end;
    margin-bottom: 25px;
  }
  .lh-signature-block {
    text-align: right;
    font-size: 9pt;
    color: #475569;
  }
  .lh-signature-block strong {
    color: #0f2444;
    font-size: 10pt;
  }

  /* Footer */
  .lh-footer {
    border-top: 1.5px solid #0f2444;
    padding-top: 10px;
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
    color: #0f2444;
  }
</style>
</head>
<body>

<div class="letterhead-container">
  <!-- Top Region -->
  <div>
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
        <strong>Corporate Identification:</strong> 24AYRPV0463D1Z9<br>
        <strong>Jurisdiction:</strong> Gujarat (State Code: 24)<br>
        <strong>Founder & Mentor:</strong> Mr. Manish Vaghasiya
      </div>
    </div>

    <!-- Meta Reference -->
    <div class="lh-meta-bar">
      <div><strong>Ref No:</strong> MLC/EDKL/2026/_______</div>
      <div><strong>Date:</strong> ____ / ____ / 2026</div>
    </div>
  </div>

  <!-- Middle Content Area: 100% Pure Blank White Space -->
  <div class="lh-content-area"></div>

  <!-- Bottom Region -->
  <div>
    <!-- Signatory Block -->
    <div class="lh-signatory">
      <div class="lh-signature-block">
        For <strong>MANAS LIFE COACH</strong><br><br><br><br>
        <strong>Mr. Manish Vaghasiya / Authorized Signatory</strong><br>
        Founder &amp; Lead Life Coach
      </div>
    </div>

    <!-- Footer -->
    <div class="lh-footer">
      <div class="lh-footer-left">
        <strong>MANAS LIFE COACH</strong> • Surat, Gujarat, India<br>
        Helpline: +91 82003 02328 | Email: manaslifecoach@gmail.com
      </div>
      <div class="lh-footer-right">
        <strong>Ek Duje Ke Liye</strong> is an institutional initiative of Manas Life Coach.<br>
        Official Web: <strong>www.ekdujekeliye.in</strong>
      </div>
    </div>
  </div>
</div>

</body>
</html>`;

  // Compile all 4 PDFs with Microsoft Edge headless
  compilePdf(programPlanHtml, 'EkDujeKeLiye_Program_Plan_Surat_25Oct2026');
  compilePdf(venueConfirmationHtml, 'EkDujeKeLiye_Venue_Booking_Confirmation_Indoor_Stadium');
  compilePdf(leafletHtml, 'EkDujeKeLiye_Leaflet_Brochure_Surat_25Oct2026');
  compilePdf(letterheadHtml, 'EkDujeKeLiye_Official_Letterhead_English');

  console.log('\nAll 4 PDFs regenerated with ZERO PRICING & Executive Corporate Styling!');
}

run().catch(err => {
  console.error('Fatal error generating documents:', err);
  process.exit(1);
});
