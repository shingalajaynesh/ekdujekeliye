import React, { useState, useEffect } from 'react';
import {
  WhatsappIcon,
  ActivityIcon,
  MessageCircleIcon,
  FileTextIcon,
  ClockIcon
} from '../../../../components/Icons';
import { whatsappApi } from '../../../../services/admin/whatsappApi';
import { WhatsAppSubTab } from '../types';

interface WhatsAppHeaderProps {
  activeTab: WhatsAppSubTab;
  onSelectTab: (tab: WhatsAppSubTab) => void;
}

export const WhatsAppHeader: React.FC<WhatsAppHeaderProps> = ({ activeTab, onSelectTab }) => {
  const [inboxUnreadCount, setInboxUnreadCount] = useState(0);

  const fetchInboxStats = async () => {
    try {
      const res = await whatsappApi.getConversationStats();
      if (res.success && res.stats) {
        setInboxUnreadCount(res.stats.unreadCount || 0);
      }
    } catch (_) {}
  };

  useEffect(() => {
    fetchInboxStats();
    const interval = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        fetchInboxStats();
      }
    }, 15000);
    const onStatsEvent = (evt: Event) => {
      const detail = (evt as CustomEvent<{ unreadCount?: number }>).detail;
      if (detail && typeof detail.unreadCount === 'number') {
        setInboxUnreadCount(detail.unreadCount);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') fetchInboxStats();
    };
    window.addEventListener('whatsapp-inbox-stats-updated', onStatsEvent);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener('whatsapp-inbox-stats-updated', onStatsEvent);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="flex items-center gap-3.5">
        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center shadow-xs flex-shrink-0">
          <WhatsappIcon className="w-6 h-6" />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-slate-900">
              WhatsApp Telemetry &amp; Support Hub
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold uppercase flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
              Cloud API v26.0
            </span>
          </div>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Live delivery ledger, automated queue monitor, two-way support chat, and broadcast engine.
          </p>
        </div>
      </div>

      {/* Tab Buttons */}
      <div className="flex items-center gap-1.5 bg-slate-100 p-1.5 rounded-2xl border border-slate-200 self-start md:self-auto overflow-x-auto scrollbar-none w-full md:w-auto">
        <button
          type="button"
          onClick={() => onSelectTab('dashboard')}
          className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 flex-1 md:flex-none justify-center ${
            activeTab === 'dashboard'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <ActivityIcon className="w-3.5 h-3.5" />
          <span>Event Dashboard</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('inbox')}
          className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 flex-1 md:flex-none justify-center ${
            activeTab === 'inbox'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <MessageCircleIcon className="w-3.5 h-3.5" />
          <span>Support Inbox</span>
          {inboxUnreadCount > 0 && (
            <span className="px-1.5 py-0.2 bg-white text-rose-700 rounded-full text-[10px] font-black shadow-xs">
              {inboxUnreadCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('templates')}
          className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 flex-1 md:flex-none justify-center ${
            activeTab === 'templates'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <FileTextIcon className="w-3.5 h-3.5" />
          <span>Templates &amp; Sandbox</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('logs')}
          className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 flex-1 md:flex-none justify-center ${
            activeTab === 'logs'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <ClockIcon className="w-3.5 h-3.5" />
          <span>Live Audit Logs</span>
        </button>
      </div>
    </div>
  );
};
