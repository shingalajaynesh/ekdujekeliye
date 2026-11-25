import type { BookingStatus } from '@/types/mv';

export function formatINR(amount?: number | null): string {
  if (amount === undefined || amount === null || Number.isNaN(amount)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount);
}

export function todayYmd(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

export function currentMonthKey(): string {
  return todayYmd().slice(0, 7);
}

export function formatDateDisplay(ymd?: string | null): string {
  if (!ymd || ymd === 'TBD') return 'Date TBA';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return ymd;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(date);
}

export function formatDateTimeShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  }).format(d);
}

export const BOOKING_STATUS_META: Record<BookingStatus, { label: string; badgeClass: string; dotClass: string }> = {
  INQUIRY: {
    label: 'Inquiry',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    dotClass: 'bg-sky-500'
  },
  TENTATIVE: {
    label: 'Tentative',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500'
  },
  CONFIRMED: {
    label: 'Confirmed',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-600'
  },
  COMPLETED: {
    label: 'Completed',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    dotClass: 'bg-indigo-600'
  },
  POSTPONED: {
    label: 'Postponed',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    dotClass: 'bg-orange-500'
  },
  LOST_CANCELLED: {
    label: 'Lost / Cancelled',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    dotClass: 'bg-slate-400'
  }
};

export const PAYMENT_STATUS_META: Record<string, { label: string; badgeClass: string }> = {
  UNPAID: { label: 'Unpaid', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
  ADVANCE_PAID: { label: 'Advance Paid', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  PARTIAL: { label: 'Partial', badgeClass: 'bg-yellow-50 text-yellow-800 border-yellow-200' },
  PAID: { label: 'Paid', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  FREE: { label: 'Complimentary', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' }
};

export const POST_STATUS_META: Record<string, { label: string; badgeClass: string }> = {
  NOT_READY: { label: 'Post Pending', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  IN_PROGRESS: { label: 'Designing', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  READY: { label: 'Post Ready', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  SENT: { label: 'Post Sent', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
};
