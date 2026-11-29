import React from 'react';
import {
  LayoutDashboardIcon,
  CameraIcon,
  UsersIcon,
  CrownIcon,
  SparklesIcon,
  AwardIcon,
  TicketIcon,
  BookOpenIcon,
  TrophyIcon,
  LinkIcon,
  TagIcon,
  MessageCircleIcon,
  MessageSquareIcon,
  SendIcon,
  StarIcon,
  ActivityIcon,
  ImageIcon,
  FileTextIcon,
  VideoIcon,
  DollarSignIcon,
  SettingsIcon,
  ArchiveIcon,
  CheckCircleIcon,
  RefreshCwIcon,
  ShieldCheckIcon
} from '../../../../components/Icons';

export const FEATURE_ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  LayoutDashboardIcon,
  CameraIcon,
  UsersIcon,
  CrownIcon,
  SparklesIcon,
  AwardIcon,
  TicketIcon,
  BookOpenIcon,
  TrophyIcon,
  LinkIcon,
  TagIcon,
  MessageCircleIcon,
  MessageSquareIcon,
  SendIcon,
  StarIcon,
  ActivityIcon,
  ImageIcon,
  FileTextIcon,
  VideoIcon,
  DollarSignIcon,
  SettingsIcon,
  ArchiveIcon,
  CheckCircleIcon,
  RefreshCwIcon,
  ShieldCheckIcon
};

export function getFeatureIcon(iconName?: string): React.FC<{ className?: string }> {
  if (!iconName) return SparklesIcon;
  return FEATURE_ICON_MAP[iconName] || SparklesIcon;
}

/**
 * Convert an ISO timestamp string into an Asia/Kolkata `YYYY-MM-DDTHH:mm` value
 * suitable for <input type="datetime-local" />.
 */
export function isoToIstDateTimeInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(d);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const hour = map.hour === '24' ? '00' : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

/**
 * Parse a `YYYY-MM-DDTHH:mm` string entered in IST (`+05:30`) back to UTC ISO string.
 */
export function istDateTimeInputToIso(val?: string | null): string | null {
  if (!val || !val.trim()) return null;
  const trimmed = val.trim();
  const hasOffset = /[zZ]|[+-]\d{2}:\d{2}$/.test(trimmed);
  const d = new Date(hasOffset ? trimmed : `${trimmed}:00+05:30`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function formatIstDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(d);
}

export function formatRemainingDuration(targetIso?: string | null): string {
  if (!targetIso) return '';
  const ms = new Date(targetIso).getTime() - Date.now();
  if (ms <= 0) return 'Expired';
  const totalMins = Math.floor(ms / 60000);
  if (totalMins < 60) return `${totalMins}m left`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs < 24) return `${hrs}h ${mins}m left`;
  const days = Math.floor(hrs / 24);
  const remHrs = hrs % 24;
  return `${days}d ${remHrs}h left`;
}
