import React from 'react';
import { RegistrationCommunicationRow } from '../types';

export const WhatsAppStatusBadge: React.FC<{ status?: string; reasonIfMissing?: string }> = ({
  status,
  reasonIfMissing
}) => {
  const s = (status || '').toUpperCase();
  if (s === 'READ') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-extrabold bg-sky-50 text-sky-700 border border-sky-200">
        READ
      </span>
    );
  }
  if (s === 'DELIVERED') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
        DELIVERED
      </span>
    );
  }
  if (s === 'SENT') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200">
        SENT
      </span>
    );
  }
  if (s === 'QUEUED' || s === 'SCHEDULED' || s === 'PENDING') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200">
        {s}
      </span>
    );
  }
  if (s === 'FAILED') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200">
        FAILED
      </span>
    );
  }
  if (s === 'NOT_REQUIRED') {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-400 border border-slate-200">
        NOT REQUIRED
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold bg-slate-50 text-slate-400 border border-slate-200"
      title={reasonIfMissing || 'Not sent'}
    >
      {reasonIfMissing ? reasonIfMissing.replace(/_/g, ' ') : 'NOT SENT'}
    </span>
  );
};

const SENT_STATUS_STYLE: Record<string, { badge: string; text: string }> = {
  READ: {
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
    text: 'text-sky-800'
  },
  DELIVERED: {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    text: 'text-emerald-800'
  },
  SENT: {
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    text: 'text-blue-800'
  }
};

export const PaymentReminderCell: React.FC<{ row: RegistrationCommunicationRow }> = ({ row }) => {
  const isPaid = row.paymentStatus === 'PAID';
  const rem = row.messages?.paymentReminder;
  const sentCount = rem?.sentCount ?? (rem?.count || 0);
  const status = (rem?.status || '').toUpperCase();
  const lastError = rem?.lastError;
  const attempts = rem?.attempts || [];
  const has24hQueued = attempts.some(
    (a) => a.trigger === 'payment_reminder_24h' && (a.status === 'QUEUED' || a.status === 'SENDING')
  );
  const has24hFailed = attempts.some(
    (a) => a.trigger === 'payment_reminder_24h' && a.status === 'FAILED'
  );

  if (isPaid) {
    if (sentCount > 0) {
      return (
        <div className="space-y-0.5">
          <span
            className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-600 border border-slate-200"
            title={`${sentCount} reminder(s) sent before payment was captured`}
          >
            {sentCount} SENT (PAID)
          </span>
        </div>
      );
    }
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-50 text-slate-400 border border-slate-200">
        NOT REQUIRED
      </span>
    );
  }

  if (status === 'FAILED') {
    return (
      <div className="space-y-0.5" title={lastError || 'Undeliverable on WhatsApp'}>
        <div className="flex items-center gap-1">
          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200">
            FAILED
          </span>
          <span className="text-[9px] font-bold text-slate-500">
            ({sentCount || 1} att.)
          </span>
        </div>
        <span className="text-[9px] text-rose-600 font-medium block truncate max-w-[130px]">
          {lastError ? (lastError.length > 26 ? lastError.slice(0, 26) + '...' : lastError) : 'Not on WhatsApp'}
        </span>
      </div>
    );
  }

  const sentStyle = SENT_STATUS_STYLE[status];
  if (sentStyle) {
    const detailLabel =
      sentCount >= 2
        ? `${sentCount} Sent (10m+24h)`
        : has24hQueued
          ? '1 Sent (10m) • 24h Queued'
          : has24hFailed
            ? '1 Sent (10m) • 24h Failed'
            : '1 Sent (10m)';
    return (
      <div className="space-y-0.5">
        <div className="flex items-center gap-1 flex-wrap">
          <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-extrabold border ${sentStyle.badge}`}>
            {status}
          </span>
          <span className={`text-[9px] font-bold ${sentStyle.text}`}>{detailLabel}</span>
        </div>
      </div>
    );
  }

  if (
    status === 'QUEUED_10M' ||
    status === 'QUEUED_24H' ||
    status === 'QUEUED' ||
    status === 'SCHEDULED'
  ) {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200">
        {status === 'QUEUED_24H' ? 'QUEUED (24h)' : 'QUEUED (10m)'}
      </span>
    );
  }

  if (status === 'WAITING_10M' || status === 'COOLDOWN_10M' || status === 'WAITING' || status === 'PENDING') {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200">
        {status === 'COOLDOWN_10M' ? 'COOLDOWN (10m)' : 'WAITING (10m)'}
      </span>
    );
  }

  if (status === 'NOT_OPEN_YET') {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold bg-slate-50 text-slate-500 border border-slate-200">
        PAYMENT NOT OPEN
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold bg-slate-50 text-slate-400 border border-slate-200"
      title={rem?.reasonIfMissing || 'Not sent'}
    >
      {rem?.reasonIfMissing ? rem.reasonIfMissing.replace(/_/g, ' ') : '0 SENT'}
    </span>
  );
};

export const HealthStatusCell: React.FC<{ row: RegistrationCommunicationRow }> = ({ row }) => {
  const isActionNeeded = row.health === 'ACTION_NEEDED';
  const isWaiting = row.health === 'WAITING' || (row.health as any) === 'PENDING';

  return (
    <div className="space-y-0.5" title={row.healthReason || (isActionNeeded ? 'Attention required' : 'Lifecycle normal')}>
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase ${
          isActionNeeded
            ? 'bg-rose-50 text-rose-800 border border-rose-300'
            : isWaiting
              ? 'bg-amber-50 text-amber-800 border border-amber-300'
              : 'bg-emerald-50 text-emerald-800 border border-emerald-300'
        }`}
      >
        {isActionNeeded ? 'ACTION NEEDED' : isWaiting ? 'WAITING' : 'HEALTHY'}
      </span>
      {row.healthReason && isActionNeeded && (
        <span className="text-[9px] font-medium text-rose-600 block truncate max-w-[130px]">
          {row.healthReason}
        </span>
      )}
    </div>
  );
};
