import { Submission } from '../../../types';

export type ViewMode = 'all' | 'duplicates' | 'trash';

export type EntryTypeFilter = 'all' | 'regular' | 'vip';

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

export const getWhatsAppMessageUrl = (sub: Submission): string => {
  const digits = getCleanDigits(sub.phoneNumber);
  if (!digits) return '#';
  const isPaid = sub.payment?.status === 'captured' || sub.status === 'approved';
  const text = isPaid
    ? `નમસ્તે ${sub.husbandName} & ${sub.wifeName}, એક દુજે કે લિયે સેમિનાર (${sub.inquiryId}) માટે તમારું કપલ રજીસ્ટ્રેશન કન્ફર્મ થયેલ છે.\n\nતમારો ડિજિટલ એન્ટ્રી પાસ: https://www.ekdujekeliye.in/pass/${sub.inquiryId}\n\nતમારું પર્સનલાઇઝ્ડ ઇન્વિટેશન કાર્ડ: https://www.ekdujekeliye.in/invitation/${sub.inquiryId}`
    : `નમસ્તે ${sub.husbandName} & ${sub.wifeName}, એક દુજે કે લિયે સેમિનાર (${sub.inquiryId}) માટે તમારું રજીસ્ટ્રેશન પેન્ડિંગ છે. પેમેન્ટ પૂર્ણ કરવા માટે કૃપા કરીને આ લિંક પર ક્લિક કરો: https://www.ekdujekeliye.in/payment/${sub.inquiryId}`;
  return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
};
