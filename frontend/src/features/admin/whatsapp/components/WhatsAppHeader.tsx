import React, { useState, useEffect } from 'react';
import {
  WhatsappIcon,
  ActivityIcon,
  MessageCircleIcon,
  FileTextIcon,
  ClockIcon,
  BarChart3Icon
} from '../../../../components/Icons';
import { whatsappApi } from '../../../../services/admin/whatsappApi';
import { useAdmin } from '../../context/AdminContext';
import { WhatsAppSubTab } from '../types';

interface WhatsAppHeaderProps {
  activeTab: WhatsAppSubTab;
  onSelectTab: (tab: WhatsAppSubTab) => void;
  isActive?: boolean;
}

export const WhatsAppHeader: React.FC<WhatsAppHeaderProps> = ({
  activeTab,
  onSelectTab,
  isActive = true
}) => {
  const { hasFeature } = useAdmin();
  const canAccessInbox = hasFeature('whatsapp_inbox');
  const [inboxUnreadCount, setInboxUnreadCount] = useState(0);

  const fetchInboxStats = async () => {
    if (!canAccessInbox) return;
    try {
      const res = await whatsappApi.getConversationStats();
      if (res.success && res.stats) {
        setInboxUnreadCount(res.stats.unreadCount || 0);
      }
    } catch {}
  };

  useEffect(() => {
    if (!isActive || !canAccessInbox) return;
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
  }, [isActive, canAccessInbox]);

  const isCompactMobileInbox = activeTab === 'inbox';

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl p-2.5 sm:p-5 shadow-xs border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4">
      <div className={`items-center gap-3 ${isCompactMobileInbox ? 'hidden md:flex' : 'flex'}`}>
        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center shadow-xs flex-shrink-0">
          <WhatsappIcon className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base sm:text-xl font-black tracking-tight text-slate-900">
              WhatsApp Telemetry &amp; Support Hub
            </h1>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold uppercase flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
              Cloud API v26.0
            </span>
          </div>
          <p className="hidden sm:block text-xs text-slate-500 font-medium mt-0.5">
            Live delivery ledger, automated queue monitor, two-way support chat, and broadcast engine.
          </p>
        </div>
      </div>

      {/* Tab Buttons */}
      <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-2xl border border-slate-200 overflow-x-auto scrollbar-none w-full lg:w-auto">
        <button
          type="button"
          onClick={() => onSelectTab('dashboard')}
          className={`px-3 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 flex-shrink-0 justify-center min-h-[38px] ${
            activeTab === 'dashboard'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <ActivityIcon className="w-3.5 h-3.5" />
          <span>Dashboard</span>
        </button>
        {canAccessInbox && (
          <button
            type="button"
            onClick={() => onSelectTab('inbox')}
            className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 flex-shrink-0 justify-center min-h-[38px] ${
              activeTab === 'inbox'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <MessageCircleIcon className="w-3.5 h-3.5" />
            <span>Support Inbox</span>
            {inboxUnreadCount > 0 && (
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black shadow-2xs ${
                activeTab === 'inbox' ? 'bg-white text-rose-700' : 'bg-rose-600 text-white'
              }`}>
                {inboxUnreadCount}
              </span>
            )}
          </button>
        )}
        <button
          type="button"
          onClick={() => onSelectTab('analytics')}
          className={`order-3 px-3 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 flex-shrink-0 justify-center min-h-[38px] ${
            activeTab === 'analytics'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <BarChart3Icon className="w-3.5 h-3.5" />
          <span>Deep Analytics</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('templates')}
          className={`order-4 px-3 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 flex-shrink-0 justify-center min-h-[38px] ${
            activeTab === 'templates'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <FileTextIcon className="w-3.5 h-3.5" />
          <span>Templates</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('logs')}
          className={`order-5 px-3 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 flex-shrink-0 justify-center min-h-[38px] ${
            activeTab === 'logs'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <ClockIcon className="w-3.5 h-3.5" />
          <span>Logs</span>
        </button>
      </div>
    </div>
  );
};
