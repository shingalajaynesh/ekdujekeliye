import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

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
  console.log('Generating Official Appointment Letter on Executive English Letterhead...');
  console.log(' - Source: C:\\Users\\jayne\\Downloads\\Appointment Letter.docx');
  console.log(' - Exact wording preserved 100% without alterations');
  console.log(' - Corporate Executive Letterhead design with Deep Oxford Navy & Burgundy accents\n');

  // Exact letterhead HTML embedding the Appointment Letter word-for-word
  const appointmentLetterHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Appointment Letter - World Record Event Advisor</title>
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
    font-size: 10.5pt;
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
    margin-bottom: 14px;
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

  /* Body Content Area */
  .lh-content-area {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    padding-top: 20px;
  }

  .recipient-block {
    font-size: 10pt;
    line-height: 1.5;
    color: #1e293b;
    margin-bottom: 20px;
  }
  .recipient-name {
    font-size: 11pt;
    font-weight: 800;
    color: #0f2444;
    letter-spacing: 0.3px;
  }
  .recipient-company {
    font-weight: 700;
    color: #334155;
  }

  .subject-box {
    margin: 12px 0 20px 0;
    padding: 8px 12px;
    background: #f8fafc;
    border-left: 3.5px solid #0f2444;
    border-radius: 0 4px 4px 0;
  }
  .subject-text {
    font-weight: 800;
    font-size: 10.5pt;
    color: #0f2444;
    letter-spacing: 0.4px;
  }

  .body-paragraph {
    font-size: 10.5pt;
    line-height: 1.75;
    color: #1e293b;
    text-align: justify;
    margin: 0 0 35px 0;
  }

  .signatory-block {
    margin-top: 20px;
    font-size: 10pt;
    color: #1e293b;
    line-height: 1.5;
  }
  .signatory-name {
    font-size: 11.5pt;
    font-weight: 800;
    color: #0f2444;
  }
  .signatory-title {
    font-size: 10pt;
    color: #475569;
    font-weight: 600;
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
      <div><strong>Ref No:</strong> MLC/EDKL/2026/APPT-01</div>
      <div><strong>Date.</strong> 17, October, 2026</div>
    </div>
  </div>

  <!-- Middle Content Area: Exact Appointment Letter Content from DOCX -->
  <div class="lh-content-area">
    <div class="recipient-block">
      To,<br>
      <span class="recipient-name">Mr. ASHWIN SUDANI</span><br>
      <span class="recipient-company">[ AXIOM HR MANAGEMENT ]</span><br>
      210-209, Vikas Shoppers,<br>
      Opp. Rushikesh Township,<br>
      Vraj Chowk - Sarthana Road,<br>
      Simada, Surat - 395006
    </div>

    <div class="subject-box">
      <span class="subject-text">SUBJECT: APPOINTMENT LETTER FOR WORLD RECORD EVENT ADVISOR</span>
    </div>

    <p class="body-paragraph">
      I, Manish Vaghasiya, Speaker, Surat, Gujarat would like to attempt a World Record. For this purpose, we would like to take your honorary service and confirm you "Ashwinbhai Sudani" as our World Record Event Management Consultant. Record title: "Couple Seminar: Ek Duje Ke Liye".
    </p>

    <div class="signatory-block">
      <br><br><br>
      <span class="signatory-name">Manish Vaghasiya</span><br>
      <span class="signatory-title">Speaker</span>
    </div>
  </div>

  <!-- Bottom Region: Corporate Footer -->
  <div>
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

  // Compile both filenames so user has exact files
  compilePdf(appointmentLetterHtml, 'EkDujeKeLiye_Appointment_Letter_Ashwin_Sudani');
  compilePdf(appointmentLetterHtml, 'EkDujeKeLiye_Official_Letterhead_English');

  console.log('\nAppointment Letter compiled successfully on Executive English Letterhead!');
}

run().catch(err => {
  console.error('Fatal error generating appointment letter:', err);
  process.exit(1);
});
