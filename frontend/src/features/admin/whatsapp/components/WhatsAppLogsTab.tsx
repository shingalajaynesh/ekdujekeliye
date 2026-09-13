import React from 'react';
import { SearchIcon, RefreshCwIcon } from '../../../../components/Icons';
import { LuxurySelect } from '../../../../components/LuxurySelect';
import { WhatsappLogItem } from '../types';
import { WhatsAppStatusBadge } from './WhatsAppStatusBadge';

interface WhatsAppLogsTabProps {
  filteredLogs: WhatsappLogItem[];
  loadingLogs: boolean;
  onRefreshLogs: () => void;
  logSearch: string;
  onSearchChange: (val: string) => void;
  logStatusFilter: string;
  onStatusFilterChange: (val: string) => void;
}

export const WhatsAppLogsTab: React.FC<WhatsAppLogsTabProps> = ({
  filteredLogs,
  loadingLogs,
  onRefreshLogs,
  logSearch,
  onSearchChange,
  logStatusFilter,
  onStatusFilterChange
}) => {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-xs sm:text-sm font-black text-slate-900">
            Meta Delivery Webhook Activity Ledger
          </h3>
          <p className="text-xs text-slate-500 font-medium">
            Real-time status updates received directly from Meta Graph API webhook listeners.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <SearchIcon className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={logSearch}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search logs..."
              className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div className="w-[140px]">
            <LuxurySelect
              value={logStatusFilter}
              onChange={(val) => onStatusFilterChange(val)}
              options={[
                { value: 'ALL', label: 'Status: All' },
                { value: 'SENT', label: 'SENT', badge: 'SENT' },
                { value: 'DELIVERED', label: 'DELIVERED', badge: 'DLVD' },
                { value: 'READ', label: 'READ', badge: 'READ' },
                { value: 'FAILED', label: 'FAILED', badge: 'FAIL' }
              ]}
              placeholder="Status..."
              variant="card"
              size="sm"
            />
          </div>

          <button
            type="button"
            onClick={onRefreshLogs}
            disabled={loadingLogs}
            className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold border border-slate-200 cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCwIcon className={`w-3.5 h-3.5 ${loadingLogs ? 'animate-spin text-rose-600' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto touch-scroll">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider bg-slate-50/70">
              <th className="py-2.5 px-3">Time</th>
              <th className="py-2.5 px-3">Recipient Phone</th>
              <th className="py-2.5 px-3">Inquiry ID</th>
              <th className="py-2.5 px-3">Template</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3">Meta Message ID</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
            {filteredLogs.map((log) => (
              <tr key={log._id} className="hover:bg-slate-50/60 transition-colors">
                <td className="py-2.5 px-3 text-[11px] text-slate-500 font-mono">
                  {new Date(log.createdAt).toLocaleString('en-IN')}
                </td>
                <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{log.recipientPhone}</td>
                <td className="py-2.5 px-3 font-mono font-extrabold text-rose-700">{log.inquiryId || '-'}</td>
                <td className="py-2.5 px-3 font-mono text-slate-700">{log.templateName}</td>
                <td className="py-2.5 px-3">
                  <WhatsAppStatusBadge status={log.status} />
                </td>
                <td className="py-2.5 px-3 font-mono text-[10px] text-slate-400 truncate max-w-[180px]">
                  {log.providerMessageId || '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
