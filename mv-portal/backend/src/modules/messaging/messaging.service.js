import { normalizePhoneForWa } from '../bookings/booking.policy.js';

export const MESSAGE_STAGES = [
  'INQUIRY_SUMMARY',
  'CONFIRM_WITH_PAYMENT',
  'CONFIRM_WITHOUT_PAYMENT',
  'POST_DESIGNER_BRIEF',
  'TECH_RIDER_SHARE',
  'POST_EVENT_GREETING'
];

function formatDatePretty(eventDate) {
  if (!eventDate || eventDate === 'TBD') return 'Date TBA (તારીખ નક્કી કરવાની બાકી)';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return eventDate;
  const [y, m, d] = eventDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

function selectBankAccount(booking, settings, requestedBankId) {
  const accounts = (settings.bankAccounts || []).filter(a => a.isActive !== false);
  const idToUse = requestedBankId || booking.preferredBankAccountId;
  return (
    accounts.find(a => a.id === idToUse) ||
    accounts.find(a => a.isDefault) ||
    accounts[0] ||
    null
  );
}

export function buildBookingMessage({ booking, settings, stage, language = 'gu', bankAccountId = '', includePhotoLink = true }) {
  const lang = ['gu', 'en', 'hi'].includes(language) ? language : 'gu';
  const contactName = booking.contactPerson || booking.organizerName || (lang === 'gu' ? 'સાહેબ' : lang === 'hi' ? 'जी' : 'Sir/Ma\'am');
  const programLabel = booking.programTitle
    ? `${booking.programType} — ${booking.programTitle}`
    : (booking.programType || 'Program');
  const dateStr = formatDatePretty(booking.eventDate);
  const timeStr = booking.isTimeFinal
    ? (booking.timeDisplay || booking.startTime || 'TBD')
    : (lang === 'gu'
      ? 'સમય નક્કી કરવાનો બાકી (Time TBA)'
      : lang === 'hi'
        ? 'समय तय होना बाकी है (Time TBA)'
        : 'Time To Be Finalized (TBA)');
  const locationParts = [booking.venue, booking.venueAddress, booking.city].filter(Boolean);
  const locationStr = locationParts.join(', ') || 'Location TBA';

  const speaker = settings.speakerName || 'Manish Vaghasiya';
  const brand = settings.brandName || 'Manas Life Coach';
  const officePhone = settings.officeInquiryPhone || '';
  const techName = settings.technicalCoordinatorName || 'Technical Coordinator';
  const techPhone = settings.technicalCoordinatorPhone || '';
  const photoLink = settings.photoDriveFolderUrl || '';

  const bank = selectBankAccount(booking, settings, bankAccountId);
  const bankLines = bank
    ? [
        `🏦 *Bank Account Details:*`,
        `• Account Name: ${bank.accountHolderName}`,
        `• Bank: ${bank.bankName}${bank.branchName ? ` (${bank.branchName})` : ''}`,
        `• Account No.: ${bank.accountNumber}`,
        `• IFSC Code: ${bank.ifscCode}`,
        ...(bank.upiId ? [`• UPI ID: ${bank.upiId}`] : [])
      ]
    : [];

  let text = '';

  if (stage === 'INQUIRY_SUMMARY') {
    if (lang === 'gu') {
      text = [
        `નમસ્તે *${contactName}* 🙏`,
        ``,
        `આપણી ${officePhone ? `${officePhone} નંબર પર ` : ''}થયેલ વાતચીત મુજબ *${speaker}* ના કાર્યક્રમની પ્રાથમિક વિગતો નીચે મુજબ છે:`,
        ``,
        `📌 *કાર્યક્રમ:* ${programLabel}`,
        `📅 *તારીખ:* ${dateStr}`,
        `⏰ *સમય:* ${timeStr}`,
        `📍 *સ્થળ:* ${locationStr}`,
        ...(booking.agreedRate > 0 ? [`💰 *ચર્ચા થયેલ ફી:* ${formatINR(booking.totalPayable)} (${booking.transportationMode === 'INCLUDED' ? 'ટ્રાવેલિંગ સમાવિષ્ટ' : 'ટ્રાવેલિંગ અલગ'})`] : []),
        ...(booking.hotelScope === 'ORGANIZER_SCOPE' ? [`🏨 *હોટલ વ્યવસ્થા:* 2 AC રૂમ (5 સભ્યો) અને ભોજન આયોજક તરફથી રહેશે.`] : []),
        ``,
        `તારીખ પાકી (Confirm) કરવા માટે કૃપા કરીને એડવાન્સ પેમેન્ટની વિગત શેર કરશો જી.`,
        ...(includePhotoLink && photoLink ? [``, `📸 *${speaker} ફોટો ગેલેરી લિંક:*`, photoLink] : []),
        ``,
        `આભાર,`,
        `*${brand}*${officePhone ? ` | ${officePhone}` : ''}`
      ].join('\n');
    } else if (lang === 'hi') {
      text = [
        `नमस्ते *${contactName}* 🙏`,
        ``,
        `${officePhone ? `${officePhone} पर ` : ''}हमारी चर्चा के अनुसार *${speaker}* के कार्यक्रम का प्रारंभिक विवरण इस प्रकार है:`,
        ``,
        `📌 *कार्यक्रम:* ${programLabel}`,
        `📅 *दिनांक:* ${dateStr}`,
        `⏰ *समय:* ${timeStr}`,
        `📍 *स्थान:* ${locationStr}`,
        ...(booking.agreedRate > 0 ? [`💰 *चर्चा की गई राशि:* ${formatINR(booking.totalPayable)} (${booking.transportationMode === 'INCLUDED' ? 'ट्रैवल शामिल' : 'ट्रैवल अलग से'})`] : []),
        ``,
        `तिथि कन्फर्म करने हेतु कृपया एडवांस पेमेंट की पुष्टि करें।`,
        ...(includePhotoLink && photoLink ? [``, `📸 *${speaker} फोटो लिंक:*`, photoLink] : []),
        ``,
        `धन्यवाद,`,
        `*${brand}*${officePhone ? ` | ${officePhone}` : ''}`
      ].join('\n');
    } else {
      text = [
        `Namaste *${contactName}* 🙏`,
        ``,
        `As discussed${officePhone ? ` on ${officePhone}` : ''}, here is the program discussion summary for *${speaker}*:`,
        ``,
        `📌 *Program:* ${programLabel}`,
        `📅 *Date:* ${dateStr}`,
        `⏰ *Time:* ${timeStr}`,
        `📍 *Location:* ${locationStr}`,
        ...(booking.agreedRate > 0 ? [`💰 *Discussed Fee:* ${formatINR(booking.totalPayable)} (${booking.transportationMode === 'INCLUDED' ? 'Travel Included' : 'Travel Separate'})`] : []),
        ``,
        `Kindly share advance confirmation to lock this date on our calendar.`,
        ...(includePhotoLink && photoLink ? [``, `📸 *${speaker} Photo Folder:*`, photoLink] : []),
        ``,
        `Warm regards,`,
        `*${brand}*${officePhone ? ` | ${officePhone}` : ''}`
      ].join('\n');
    }
  } else if (stage === 'CONFIRM_WITH_PAYMENT') {
    if (lang === 'gu') {
      text = [
        `નમસ્તે *${contactName}* 🙏`,
        ``,
        `✅ *કાર્યક્રમ બુકિંગ કન્ફર્મેશન (Booking Confirmed)*`,
        `આપનો *${programLabel}* કાર્યક્રમ અમારા કેલેન્ડરમાં સત્તાવાર રીતે કન્ફર્મ કરવામાં આવ્યો છે.`,
        ``,
        `📋 *કાર્યક્રમની વિગત:*`,
        `• આયોજક: ${booking.organizerName || contactName}`,
        `• તારીખ: ${dateStr}`,
        `• સમય: ${timeStr}`,
        `• સ્થળ: ${locationStr}`,
        ...(booking.mapUrl ? [`• Google Map: ${booking.mapUrl}`] : []),
        ``,
        `💳 *પેમેન્ટ વિગતો (Payment Summary):*`,
        `• કુલ નક્કી કરેલ રકમ: ${formatINR(booking.totalPayable)}`,
        `• મળેલ એડવાન્સ / જમા રકમ: ${formatINR(booking.totalReceived)}`,
        `• બાકી રહેતી રકમ (Pending): ${formatINR(booking.pendingBalance)}`,
        ``,
        ...bankLines,
        ``,
        `નોંધ: બાકીની રકમ કાર્યક્રમ શરૂ થતા પહેલાં જમા કરાવવાની રહેશે.`,
        ...(includePhotoLink && photoLink ? [``, `📸 *પોસ્ટર માટે ફોટો લિંક:* ${photoLink}`] : []),
        ``,
        `આભાર સહ,`,
        `*${speaker} | ${brand}*`
      ].join('\n');
    } else if (lang === 'hi') {
      text = [
        `नमस्ते *${contactName}* 🙏`,
        ``,
        `✅ *कार्यक्रम बुकिंग कन्फर्मेशन (Booking Confirmed)*`,
        `आपका *${programLabel}* कार्यक्रम हमारे कैलेंडर में आधिकारिक रूप से कन्फर्म हो गया है।`,
        ``,
        `📋 *कार्यक्रम विवरण:*`,
        `• आयोजक: ${booking.organizerName || contactName}`,
        `• दिनांक: ${dateStr}`,
        `• समय: ${timeStr}`,
        `• स्थान: ${locationStr}`,
        ``,
        `💳 *भुगतान विवरण (Payment Summary):*`,
        `• कुल तय राशि: ${formatINR(booking.totalPayable)}`,
        `• प्राप्त राशि (Advance/Paid): ${formatINR(booking.totalReceived)}`,
        `• शेष राशि (Pending): ${formatINR(booking.pendingBalance)}`,
        ``,
        ...bankLines,
        ``,
        `कृपया शेष राशि कार्यक्रम शुरू होने से पहले जमा करें।`,
        ``,
        `धन्यवाद,`,
        `*${speaker} | ${brand}*`
      ].join('\n');
    } else {
      text = [
        `Namaste *${contactName}* 🙏`,
        ``,
        `✅ *Official Booking Confirmation*`,
        `Your program *${programLabel}* is officially confirmed on our calendar.`,
        ``,
        `📋 *Event Details:*`,
        `• Organizer: ${booking.organizerName || contactName}`,
        `• Date: ${dateStr}`,
        `• Time: ${timeStr}`,
        `• Venue / City: ${locationStr}`,
        ...(booking.mapUrl ? [`• Google Maps: ${booking.mapUrl}`] : []),
        ``,
        `💳 *Payment Summary:*`,
        `• Total Agreed Amount: ${formatINR(booking.totalPayable)}`,
        `• Received Amount: ${formatINR(booking.totalReceived)}`,
        `• Pending Balance: ${formatINR(booking.pendingBalance)}`,
        ``,
        ...bankLines,
        ``,
        `Note: Balance settlement is due before the stage session begins.`,
        ...(includePhotoLink && photoLink ? [``, `📸 *Speaker Photo Bank:* ${photoLink}`] : []),
        ``,
        `Warm regards,`,
        `*${speaker} | ${brand}*`
      ].join('\n');
    }
  } else if (stage === 'CONFIRM_WITHOUT_PAYMENT') {
    if (lang === 'gu') {
      text = [
        `નમસ્તે *${contactName}* 🙏`,
        ``,
        `✅ *કાર્યક્રમ તારીખ કન્ફર્મેશન*`,
        `આપનો *${programLabel}* કાર્યક્રમ *${speaker}* ના કેલેન્ડરમાં સત્તાવાર રીતે કન્ફર્મ થયેલ છે.`,
        ``,
        `📅 *તારીખ:* ${dateStr}`,
        `⏰ *સમય:* ${timeStr}`,
        `🏛️ *આયોજક:* ${booking.organizerName || contactName}`,
        `📍 *સ્થળ:* ${locationStr}`,
        ...(booking.mapUrl ? [`🗺️ *Location:* ${booking.mapUrl}`] : []),
        ...(includePhotoLink && photoLink ? [``, `📸 *ડિઝાઇન / પોસ્ટર માટે ${speaker} ના ફોટા:*`, photoLink] : []),
        ``,
        `આગળની સાઉન્ડ અને LED ટેકનિકલ વિગતો અલગથી મોકલવામાં આવશે.`,
        ``,
        `શુભેચ્છાઓ સહ,`,
        `*${brand}*`
      ].join('\n');
    } else if (lang === 'hi') {
      text = [
        `नमस्ते *${contactName}* 🙏`,
        ``,
        `✅ *कार्यक्रम तिथि कन्फर्मेशन*`,
        `आपका *${programLabel}* कार्यक्रम *${speaker}* के कैलेंडर में आधिकारिक रूप से कन्फर्म हो गया है।`,
        ``,
        `📅 *दिनांक:* ${dateStr}`,
        `⏰ *समय:* ${timeStr}`,
        `🏛️ *आयोजक:* ${booking.organizerName || contactName}`,
        `📍 *स्थान:* ${locationStr}`,
        ...(includePhotoLink && photoLink ? [``, `📸 *पोस्टर के लिए फोटो लिंक:*`, photoLink] : []),
        ``,
        `धन्यवाद,`,
        `*${brand}*`
      ].join('\n');
    } else {
      text = [
        `Namaste *${contactName}* 🙏`,
        ``,
        `✅ *Program Date Confirmation*`,
        `Your *${programLabel}* program is officially confirmed on *${speaker}'s* calendar.`,
        ``,
        `📅 *Date:* ${dateStr}`,
        `⏰ *Time:* ${timeStr}`,
        `🏛️ *Organizer:* ${booking.organizerName || contactName}`,
        `📍 *Venue & City:* ${locationStr}`,
        ...(booking.mapUrl ? [`🗺️ *Maps:* ${booking.mapUrl}`] : []),
        ...(includePhotoLink && photoLink ? [``, `📸 *Speaker Photos for Poster:*`, photoLink] : []),
        ``,
        `Warm regards,`,
        `*${brand}*`
      ].join('\n');
    }
  } else if (stage === 'POST_DESIGNER_BRIEF') {
    const briefTitle = lang === 'gu' ? '🎨 *પોસ્ટ બનાવવા માટેની વિગત (Post Brief)*' : lang === 'hi' ? '🎨 *पोस्टर बनाने का विवरण*' : '🎨 *Poster Design Brief*';
    text = [
      briefTitle,
      ``,
      `• *Program Name:* ${programLabel}`,
      `• *Speaker:* ${speaker}`,
      `• *Date:* ${dateStr}`,
      `• *Time:* ${booking.isTimeFinal ? timeStr : 'Time TBA (સમય બાકી — પોસ્ટરમાં ખાલી રાખવું અથવા TBA મૂકવું)'}`,
      `• *City:* ${booking.city || 'TBD'}`,
      `• *Exact Venue:* ${booking.venue || 'TBD'}`,
      ...(booking.venueAddress ? [`• *Address:* ${booking.venueAddress}`] : []),
      ...(booking.mapUrl ? [`• *Google Map:* ${booking.mapUrl}`] : []),
      `• *Organizer Name:* ${booking.organizerName || contactName}`,
      ...(booking.organizerLogoUrl ? [`• *Organizer Logo:* ${booking.organizerLogoUrl}`] : [`• *Organizer Logo:* Ask organizer if not received`]),
      ...(photoLink ? [`• *Manishbhai Photos Drive:* ${photoLink}`] : []),
      ...(booking.ops?.postNotes ? [`• *Special Notes:* ${booking.ops.postNotes}`] : [])
    ].join('\n');
  } else if (stage === 'TECH_RIDER_SHARE') {
    if (lang === 'gu') {
      text = [
        `નમસ્તે *${contactName}* 🙏`,
        ``,
        `🎧 *${programLabel} (${dateStr}, ${booking.city || ''}) — ટેકનિકલ રાઇડર (Sound, LED & Video/Photo)*`,
        ``,
        `કાર્યક્રમની ઉત્તમ ગુણવત્તા જળવાય તે માટે અમારી બંને ટેકનિકલ PDF ફાઇલો આ મેસેજ સાથે મોકલેલ છે:`,
        `1️⃣ *SOUND REQ (Sound System & Wireless Mic)*`,
        `2️⃣ *LED & VIDEO/PHOTO REQ*`,
        ``,
        `કૃપા કરીને આ બંને PDF તમારા સાઉન્ડ, LED અને કેમેરા વેન્ડરને અગાઉથી મોકલી આપશો.`,
        ...(techPhone ? [`📞 *ટેકનિકલ સંપર્ક:* ${techName} — ${techPhone}`] : []),
        ``,
        `આભાર,`,
        `*${brand}*`
      ].join('\n');
    } else if (lang === 'hi') {
      text = [
        `नमस्ते *${contactName}* 🙏`,
        ``,
        `🎧 *${programLabel} (${dateStr}, ${booking.city || ''}) — टेक्निकल राइडर (Sound, LED व Video/Photo)*`,
        ``,
        `कार्यक्रम की सर्वोत्तम गुणवत्ता हेतु दोनों टेक्निकल PDF इस संदेश के साथ भेजी जा रही हैं:`,
        `1️⃣ *SOUND REQ*`,
        `2️⃣ *LED & VIDEO/PHOTO REQ*`,
        ``,
        `कृपया इन्हें अपने साउंड, LED व कैमरा वेंडर के साथ साझा करें।`,
        ...(techPhone ? [`📞 *टेक्निकल संपर्क:* ${techName} — ${techPhone}`] : []),
        ``,
        `धन्यवाद,`,
        `*${brand}*`
      ].join('\n');
    } else {
      text = [
        `Namaste *${contactName}* 🙏`,
        ``,
        `🎧 *${programLabel} (${dateStr}, ${booking.city || ''}) — Official Technical Riders*`,
        ``,
        `Attached with this message are our two mandatory technical requirement PDFs:`,
        `1️⃣ *Sound Technical Rider*`,
        `2️⃣ *LED, Video & Photography Technical Rider*`,
        ``,
        `Kindly share both PDFs directly with your sound, LED, and camera vendors well in advance.`,
        ...(techPhone ? [`📞 *Technical Coordination:* ${techName} — ${techPhone}`] : []),
        ``,
        `Warm regards,`,
        `*${brand}*`
      ].join('\n');
    }
  } else if (stage === 'POST_EVENT_GREETING') {
    if (lang === 'gu') {
      text = [
        `નમસ્તે *${contactName}* 🙏`,
        ``,
        `✨ *હૃદયપૂર્વક આભાર — ${programLabel}*`,
        `${dateStr} ના રોજ ${booking.city || ''} ખાતે આપના સુંદર આયોજન અને પ્રેમભર્યા આવકાર બદલ *${speaker}* અને સમગ્ર *${brand}* પરિવાર તરફથી ખૂબ ખૂબ આભાર.`,
        ``,
        `અમારો સત્તાવાર આભાર પત્ર (Greeting PDF) આ મેસેજ સાથે જોડેલ છે.`,
        `ભવિષ્યમાં પણ આવા જ સકારાત્મક અને જીવન પરિવર્તનશીલ કાર્યક્રમો માટે સાથે જોડાયેલા રહીશું.`,
        ``,
        `સ્નેહ સહ,`,
        `*${speaker} | ${brand}*`
      ].join('\n');
    } else if (lang === 'hi') {
      text = [
        `नमस्ते *${contactName}* 🙏`,
        ``,
        `✨ *हार्दिक आभार — ${programLabel}*`,
        `${dateStr} को ${booking.city || ''} में शानदार आयोजन और आतिथ्य के लिए *${speaker}* एवं *${brand}* टीम की ओर से हृदय से धन्यवाद।`,
        ``,
        `हमारा आधिकारिक आभार पत्र (Greeting PDF) संलग्न है।`,
        ``,
        `सस्नेह,`,
        `*${speaker} | ${brand}*`
      ].join('\n');
    } else {
      text = [
        `Namaste *${contactName}* 🙏`,
        ``,
        `✨ *Heartfelt Gratitude — ${programLabel}*`,
        `Thank you for the wonderful hospitality and organization of *${programLabel}* on ${dateStr} in ${booking.city || ''}.`,
        ``,
        `Please find our official Appreciation Greeting PDF attached herewith.`,
        ``,
        `Warm regards,`,
        `*${speaker} | ${brand}*`
      ].join('\n');
    }
  }

  const clientWaDigits = normalizePhoneForWa(booking.contactPhone);
  const officeWaDigits = normalizePhoneForWa(officePhone);
  const encoded = encodeURIComponent(text);

  return {
    stage,
    language: lang,
    text,
    clientPhone: clientWaDigits,
    officePhone: officeWaDigits,
    clientWaUrl: clientWaDigits ? `https://wa.me/${clientWaDigits}?text=${encoded}` : `https://wa.me/?text=${encoded}`,
    officeWaUrl: officeWaDigits ? `https://wa.me/${officeWaDigits}?text=${encoded}` : `https://wa.me/?text=${encoded}`
  };
}
