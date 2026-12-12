import { Submission } from '../../../types';
import { formatToDDMMYYYY } from '../../../utils/dateFormat';

export type ViewMode = 'all' | 'duplicates' | 'trash';

export type EntryTypeFilter = 'all' | 'regular' | 'vip' | 'team100';

export interface ArchivedViewerState {
  isOpen: boolean;
  loading: boolean;
  viewerUrl: string;
  filename: string;
  registrationId: string;
  fileId?: string;
  driveUrl?: string;
  isAppsScriptConfigured?: boolean;
  error: string | null;
}

export const INITIAL_ARCHIVED_VIEWER: ArchivedViewerState = {
  isOpen: false,
  loading: false,
  viewerUrl: '',
  filename: '',
  registrationId: '',
  error: null
};

export const getCleanDigits = (phone?: string): string => {
  if (!phone) return '';
  return phone.replace(/\D/g, '').slice(-10);
};

export const getDirectWhatsAppUrl = (phone?: string): string => {
  const digits = getCleanDigits(phone);
  if (!digits) return '#';
  return `https://wa.me/91${digits}`;
};

export const formatSubmissionTime = (dateStr?: string): string => {
  if (!dateStr) return 'N/A';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return 'N/A';
    return d.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return 'N/A';
  }
};

export interface CoupleContactInfo {
  cleanPrimary: string;
  hasTwoDistinctNumbers: boolean;
  husbandPhone: string;
  wifePhone: string;
}

export const isMissingCouplePhoto = (sub: Partial<Submission>): boolean => {
  const photo = sub.couplePhoto ? String(sub.couplePhoto).trim() : '';
  const thumb = sub.photoThumbnailUrl ? String(sub.photoThumbnailUrl).trim() : '';

  if (!photo && !thumb) return true;
  if (photo.includes('sample_couple') || photo.includes('missing_couple')) return true;
  if (thumb.includes('sample_couple') || thumb.includes('missing_couple')) return true;
  if (photo.length < 5 && thumb.length < 5) return true;
  return false;
};

export const getBestContactPhone = (sub: Partial<Submission>, preferredPhone?: string): string => {
  const cleanPref = getCleanDigits(preferredPhone);
  if (cleanPref && cleanPref.length === 10) return cleanPref;

  const cleanPrimary = getCleanDigits(sub.phoneNumber);
  if (cleanPrimary && cleanPrimary.length === 10) return cleanPrimary;

  const cleanHusband = getCleanDigits(sub.husband?.phone || sub.husband?.mobile);
  if (cleanHusband && cleanHusband.length === 10) return cleanHusband;

  const cleanWife = getCleanDigits(sub.wife?.phone || sub.wife?.mobile);
  if (cleanWife && cleanWife.length === 10) return cleanWife;

  const cleanFallback = getCleanDigits((sub as any)?.phone || (sub as any)?.mobile);
  if (cleanFallback && cleanFallback.length === 10) return cleanFallback;

  return '';
};

export const getCoupleContactInfo = (sub: Submission): CoupleContactInfo => {
  const cleanPrimary = getCleanDigits(sub.phoneNumber);
  const cleanHusband = getCleanDigits(sub.husband?.phone || sub.husband?.mobile);
  const cleanWife = getCleanDigits(sub.wife?.phone || sub.wife?.mobile);

  const distinctWife = Boolean(cleanWife && cleanWife !== cleanPrimary && cleanWife !== cleanHusband);
  const distinctHusband = Boolean(cleanHusband && cleanHusband !== cleanPrimary && cleanHusband !== cleanWife);

  const hasTwo = Boolean(
    (cleanHusband && cleanWife && cleanHusband !== cleanWife) ||
    distinctWife ||
    (distinctHusband && cleanWife)
  );

  const husbandPhone = cleanHusband || cleanPrimary || cleanWife;
  const wifePhone = cleanWife || (distinctHusband ? cleanPrimary : (cleanHusband || cleanPrimary));

  return {
    cleanPrimary,
    hasTwoDistinctNumbers: Boolean(hasTwo && cleanHusband && cleanWife && cleanHusband !== cleanWife),
    husbandPhone,
    wifePhone
  };
};

export const getWhatsAppMessageUrl = (sub: Submission, targetPhone?: string): string => {
  const digits = getCleanDigits(targetPhone || sub.phoneNumber);
  if (!digits) return '#';
  const isPaid = sub.payment?.status === 'captured' || sub.status === 'approved';
  const customerName = `${sub.husbandName || sub.husband?.name || ''} & ${sub.wifeName || sub.wife?.name || ''}`.trim() || 'કપલ';
  const eventName = sub.programName || 'એક દુજે કે લિયે સેમિનાર';
  const eventDate = sub.programDate ? formatToDDMMYYYY(sub.programDate) : '25-10-2026';
  const eventTime = sub.programTime || '8:30 PM';
  const venue = sub.zoneName ? `${sub.zoneName}, Surat` : 'Surat';
  const feeAmount = `₹${sub.payment?.amount !== undefined ? sub.payment.amount : 1500}`;

  const text = isPaid
    ? `નમસ્તે ${customerName},
એક દુજે કે લિયે સેમિનાર (${sub.inquiryId}) માટે તમારું કપલ રજીસ્ટ્રેશન કન્ફર્મ થયેલ છે. 🎉

🎫 તમારો ડિજિટલ એન્ટ્રી પાસ:
https://www.ekdujekeliye.in/pass/${sub.inquiryId}
(આ ડિજિટલ પાસ સેમિનારના દિવસે એન્ટ્રી વખતે ગેટ પર બતાવવાનો રહેશે.)

💌 તમારું પર્સનલાઇઝ્ડ ઇન્વિટેશન કાર્ડ:
https://www.ekdujekeliye.in/invitation/${sub.inquiryId}

📲 સ્પેશિયલ વિનંતી:
તમારું પર્સનલાઇઝ્ડ ઇન્વિટેશન કાર્ડ ડાઉનલોડ કરીને તમારા સોશિયલ મીડિયા (ઇન્સ્ટાગ્રામ) પર સ્ટોરી મૂકવા વિનંતી.
સાથે @ekdujekeliye01 અને @manaslifecoach ને ટેગ / મેન્શન કરશો જેથી અમે તમને ફરીથી રિમેન્શન કરી શકીએ! 📸✨

— ટીમ એક દુજે કે લિયે`
    : `નમસ્તે ${customerName},

એક દુજે કે લિયે સેમિનારમાં આપનું હાર્દિક સ્વાગત છે. આપનું ${eventName} માટેનું રજીસ્ટ્રેશન સફળતાપૂર્વક સ્વીકારવામાં આવ્યું છે.
(Welcome to Ek Duje Ke Liye. Your registration for ${eventName} has been received.)

📌 રજીસ્ટ્રેશન વિગત (Details):
• Registration ID: ${sub.inquiryId}
• Date (તારીખ): ${eventDate}
• Time (સમય): ${eventTime}
• Venue (સ્થળ): ${venue}
• Fee (ફી): ${feeAmount}

આપનો કપલ પાસ કન્ફર્મ કરવા માટે કૃપા કરીને નીચે આપેલી લિંક પર ક્લિક કરીને પેમેન્ટ પૂર્ણ કરવા નમ્ર વિનંતી છે.
👉 https://www.ekdujekeliye.in/payment/${sub.inquiryId}
(Kindly complete your payment using the link above to confirm your couple pass.)

આભાર (Thank You),
એક દુજે કે લિયે (Ek Duje Ke Liye)`;
  return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
};

export const getPhotoUploadPageUrl = (inquiryId: string): string => {
  return `https://www.ekdujekeliye.in/photo/${encodeURIComponent(String(inquiryId || '').trim())}`;
};

export const getMissingPhotoWhatsAppUrl = (sub: Submission, targetPhone?: string): string => {
  const digits = getBestContactPhone(sub, targetPhone);
  if (!digits || digits.length < 10) return '#';
  const customerName = `${sub.husbandName || sub.husband?.name || ''} & ${sub.wifeName || sub.wife?.name || ''}`.trim() || 'કપલ';

  const text = `નમસ્તે ${customerName},

એક દુજે કે લિયે સેમિનાર (${sub.inquiryId}) માટે તમારું રજીસ્ટ્રેશન નોંધાયેલ છે.

સેમિનારના ડિજિટલ એન્ટ્રી પાસ અને પર્સનલાઇઝ્ડ ઇન્વિટેશન કાર્ડ માટે તમારો કપલ ફોટો જરૂરી છે.

કૃપા કરીને નીચે આપેલ લિંક પર ક્લિક કરીને તમારો સારો કપલ ફોટો અપલોડ કરવા નમ્ર વિનંતી છે:
${getPhotoUploadPageUrl(sub.inquiryId)}

આભાર,
— ટીમ એક દુજે કે લિયે`;

  return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
};

export const isVipRegistration = (sub: Partial<Submission>): boolean => {
  const s = sub as any;
  if (s.freeSeatLinkId || s.freeSeatLinkCode || s.freeSeatType) {
    return false;
  }
  return Boolean(
    sub.isVip ||
    (sub.inquiryId && /(?:^|-)IP-/i.test(sub.inquiryId)) ||
    (sub.inquiryId && /(?:^|-)VIP-/i.test(sub.inquiryId)) ||
    sub.payment?.provider === 'manual_invite'
  );
};

export const isPaidRegistration = (sub: Partial<Submission>): boolean => {
  return (
    sub.payment?.status === 'captured' ||
    sub.status === 'approved' ||
    isVipRegistration(sub)
  );
};

export const copyTextSafely = async (text: string): Promise<boolean> => {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for non-secure or restricted contexts
  }
  try {
    if (typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    }
  } catch {
    return false;
  }
  return false;
};

