import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.resolve(__dirname, '../../../assets');
const FONT_LATIN = path.join(ASSETS_DIR, 'fonts', 'NotoSans-Regular.ttf');
const FONT_GU = path.join(ASSETS_DIR, 'fonts', 'NotoSansGujarati-Regular.ttf');
const FONT_HI = path.join(ASSETS_DIR, 'fonts', 'NotoSansDevanagari-Regular.ttf');
const LOGO_PATH = path.join(ASSETS_DIR, 'brand', 'ekdl-logo.png');
const PORTRAIT_PATH = path.join(ASSETS_DIR, 'brand', 'manish-portrait.jpg');

function formatDatePretty(eventDate) {
  if (!eventDate || eventDate === 'TBD') return 'Date To Be Announced';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return eventDate;
  const [y, m, d] = eventDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

export async function renderGreetingPdfBuffer({ booking, settings, type = 'APPRECIATION', lang = 'bilingual' }) {
  const doc = new PDFDocument({ size: 'A4', margin: 36, autoFirstPage: true });
  const chunks = [];
  doc.on('data', c => chunks.push(c));

  const done = new Promise((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  if (fs.existsSync(FONT_LATIN)) doc.registerFont('NotoLatin', FONT_LATIN);
  if (fs.existsSync(FONT_GU)) doc.registerFont('NotoGu', FONT_GU);
  if (fs.existsSync(FONT_HI)) doc.registerFont('NotoHi', FONT_HI);

  const pageW = 595.28;
  const pageH = 841.89;
  const pad = 28;

  // Warm Ivory Card Background + Double Royal Maroon/Gold Border
  doc.rect(0, 0, pageW, pageH).fill('#FAF9F6');
  doc.rect(pad, pad, pageW - pad * 2, pageH - pad * 2).lineWidth(2).stroke('#881337');
  doc.rect(pad + 6, pad + 6, pageW - (pad + 6) * 2, pageH - (pad + 6) * 2).lineWidth(0.8).stroke('#D97706');

  // Top Header Strip
  if (fs.existsSync(LOGO_PATH)) {
    try {
      doc.image(LOGO_PATH, pageW / 2 - 42, 48, { height: 46 });
    } catch { /* ignore */ }
  }

  const brand = settings.brandName || 'Manas Life Coach';
  const speaker = settings.speakerName || 'Manish Vaghasiya';
  const organizer = booking.organizerName || booking.contactPerson || 'Respected Organizer';
  const program = booking.programTitle ? `${booking.programType} — ${booking.programTitle}` : (booking.programType || 'Special Program');
  const dateStr = formatDatePretty(booking.eventDate);
  const cityVenue = [booking.venue, booking.city].filter(Boolean).join(', ') || 'Gujarat';
  const isWelcome = type === 'WELCOME';

  let y = 110;
  doc.font('NotoLatin').fontSize(11).fillColor('#881337').text(
    brand.toUpperCase(),
    60,
    y,
    { width: pageW - 120, align: 'center' }
  );
  y += 22;

  doc.fontSize(20).fillColor('#111827').text(
    isWelcome ? 'OFFICIAL WELCOME & CONFIRMATION' : 'CERTIFICATE OF GRATITUDE & APPRECIATION',
    55,
    y,
    { width: pageW - 110, align: 'center' }
  );
  y = doc.y + 12;

  // Circular/Framed Speaker Portrait
  if (fs.existsSync(PORTRAIT_PATH)) {
    try {
      doc.save();
      doc.circle(pageW / 2, y + 48, 46).clip();
      doc.image(PORTRAIT_PATH, pageW / 2 - 48, y, { width: 96, height: 96 });
      doc.restore();
      doc.circle(pageW / 2, y + 48, 47).lineWidth(2).stroke('#D97706');
      y += 108;
    } catch {
      y += 10;
    }
  }

  // Highlighted Organizer & Program Banner
  doc.rect(58, y, pageW - 116, 78).fill('#FFFDF9').stroke('#F3D0D7');
  doc.font('NotoLatin').fontSize(10).fillColor('#881337').text(
    isWelcome ? 'PROUDLY WELCOMING OUR EVENT PARTNER' : 'PRESENTED WITH HEARTFELT GRATITUDE TO',
    68,
    y + 10,
    { width: pageW - 136, align: 'center' }
  );
  doc.fontSize(15).fillColor('#111827').text(organizer, 68, y + 26, { width: pageW - 136, align: 'center' });
  doc.fontSize(10.5).fillColor('#4b5563').text(
    `${program}  |  ${dateStr}  |  ${cityVenue}`,
    68,
    y + 50,
    { width: pageW - 136, align: 'center' }
  );
  y += 96;

  // Body Text by Language
  const showGu = lang === 'gu' || lang === 'bilingual';
  const showHi = lang === 'hi';
  const showEn = lang === 'en' || lang === 'bilingual';

  if (showGu) {
    const guCopy = isWelcome
      ? `નમસ્તે ${organizer},\n\n"${program}" કાર્યક્રમના સફળ આયોજન માટે આપનો અમારા પરિવારમાં હૃદયપૂર્વક સ્વાગત છે. ${dateStr} ના રોજ ${cityVenue} ખાતે યોજાનારો આ કાર્યક્રમ સમાજ અને પરિવારમાં પ્રેમ, સંસ્કાર અને સકારાત્મક પરિવર્તનની એક અવિસ્મરણીય યાત્રા બની રહેશે તેવી અમને સંપૂર્ણ શ્રદ્ધા છે.`
      : `નમસ્તે ${organizer},\n\n${dateStr} ના રોજ ${cityVenue} ખાતે યોજાયેલ "${program}" કાર્યક્રમના ભવ્ય આયોજન, ઉમદા વ્યવસ્થા અને પ્રેમભર્યા આવકાર બદલ ${speaker} અને ${brand} ટીમ તરફથી આપનો હૃદયપૂર્વક આભાર માનીએ છીએ. આપના સહકારથી હજારો હૃદયો સુધી પ્રેમ અને સમજણનો સંદેશ પહોંચ્યો છે.`;
    doc.font('NotoGu').fontSize(11).fillColor('#1f2937').text(guCopy, 62, y, {
      width: pageW - 124,
      align: 'center',
      lineGap: 4
    });
    y = doc.y + 16;
  }

  if (showHi) {
    const hiCopy = isWelcome
      ? `नमस्ते ${organizer},\n\n"${program}" (${dateStr}, ${cityVenue}) के पावन आयोजन हेतु आपका हार्दिक स्वागत है। हमें पूर्ण विश्वास है कि यह कार्यक्रम समाज व परिवारों में प्रेम, संस्कार और सकारात्मक परिवर्तन का नया अध्याय लिखेगा।`
      : `नमस्ते ${organizer},\n\n${dateStr} को ${cityVenue} में "${program}" के भव्य आयोजन, श्रेष्ठ व्यवस्था और आत्मीय आतिथ्य के लिए ${speaker} एवं ${brand} परिवार की ओर से हार्दिक धन्यवाद एवं आभार।`;
    doc.font('NotoHi').fontSize(11).fillColor('#1f2937').text(hiCopy, 62, y, {
      width: pageW - 124,
      align: 'center',
      lineGap: 4
    });
    y = doc.y + 16;
  }

  if (showEn) {
    const enCopy = isWelcome
      ? `Dear ${organizer},\n\nWe warmly welcome you as our esteemed organizing partner for "${program}" scheduled on ${dateStr} in ${cityVenue}. Together with ${speaker}, we look forward to creating an unforgettable experience of values, harmony, and inspiration.`
      : `Dear ${organizer},\n\nWith deep appreciation, ${speaker} and the ${brand} team thank you for your exceptional hospitality and dedication in organizing "${program}" on ${dateStr} in ${cityVenue}. Your commitment made this gathering truly meaningful and memorable.`;
    doc.font('NotoLatin').fontSize(10.5).fillColor('#374151').text(enCopy, 62, y, {
      width: pageW - 124,
      align: 'center',
      lineGap: 4
    });
    y = doc.y + 16;
  }

  // Official Signature & Seal Footer
  const sigY = 670;
  doc.moveTo(75, sigY).lineTo(240, sigY).lineWidth(0.8).stroke('#9ca3af');
  doc.font('NotoLatin').fontSize(11).fillColor('#111827').text(
    settings.greetingConfig?.signatoryName || speaker,
    75,
    sigY + 8
  );
  doc.fontSize(8.5).fillColor('#881337').text(
    settings.greetingConfig?.signatoryTitle || 'Life Coach, Speaker & Author',
    75,
    sigY + 25
  );

  // Official Stamp bottom-right
  const sx = pageW - 125;
  const sy = sigY + 6;
  doc.circle(sx, sy, 34).lineWidth(1.8).stroke('#881337');
  doc.circle(sx, sy, 29).lineWidth(0.8).stroke('#881337');
  doc.fontSize(6.5).fillColor('#881337').text(brand.toUpperCase(), sx - 30, sy - 12, { width: 60, align: 'center' });
  doc.fontSize(6.5).text('OFFICIAL SEAL', sx - 25, sy + 2, { width: 50, align: 'center' });

  doc.fontSize(8).fillColor('#6b7280').text(
    settings.greetingConfig?.footerText || `${brand}  •  Ref: ${booking.bookingCode}  •  ${settings.brandWebsite || 'mv.ekdujekeliye.in'}`,
    50,
    785,
    { width: pageW - 100, align: 'center' }
  );

  doc.end();
  return done;
}
