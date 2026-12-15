import React from 'react';
import { WhatsappConversationItem } from '@/services/admin/whatsappApi';
import { Program } from '@/types/event';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { ConversationListItem } from './ConversationListItem';
import { LuxurySelect } from '@/components/LuxurySelect';
import {
  SearchIcon,
  RefreshCwIcon,
  PlusIcon,
  MessageSquareIcon,
  XIcon,
  ActivityIcon,
  FilterIcon
} from '@/components/Icons';

interface ChatListSidebarProps {
  conversations: WhatsappConversationItem[];
  selectedConvId: string | null;
  onSelectConversation: (conv: WhatsappConversationItem) => void;
  loading: boolean;
  /** Set when the last list load failed. */
  loadError?: string | null;
  loadingMore: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  syncing: boolean;
  events: Program[];
  search: string;
  onSearchChange: (search: string) => void;
  filter: 'all' | 'unread' | 'inbound' | 'open' | 'window_open' | 'window_expired' | 'window_expiring_soon' | 'unassigned' | 'closed';
  onFilterChange: (filter: 'all' | 'unread' | 'inbound' | 'open' | 'window_open' | 'window_expired' | 'window_expiring_soon' | 'unassigned' | 'closed') => void;
  selectedEventId: string;
  onEventChange: (eventId: string) => void;
  onNewChatClick: () => void;
  onSyncHistorical: () => void;
  onRefresh: () => void;
  onMarkAllRead?: (opts?: { olderThanHours?: number; closeOld?: boolean }) => void;
  unreadTotal: number;
  openTotal?: number;
  totalChats: number;
}

export const ChatListSidebar: React.FC<ChatListSidebarProps> = ({
  conversations,
  selectedConvId,
  onSelectConversation,
  loading,
  loadError = null,
  loadingMore,
  hasMore,
  onLoadMore,
  syncing,
  events,
  search,
  onSearchChange,
  filter,
  onFilterChange,
  selectedEventId,
  onEventChange,
  onNewChatClick,
  onSyncHistorical,
  onRefresh,
  onMarkAllRead,
  unreadTotal,
  openTotal = 0,
  totalChats
}) => {
  const [confirmClearOld, setConfirmClearOld] = React.useState(false);
  const [showSlotFilter, setShowSlotFilter] = React.useState(false);

  const eventShortLabels = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const evt of events) {
      const formatted = formatToDDMMYYYY(evt.date);
      const shortDate = formatted && formatted.length >= 5 ? formatted.slice(0, 5).replace('-', '/') : (evt.city || 'Event');
      if (evt.id) map.set(evt.id, shortDate);
      if ((evt as any)._id) map.set(String((evt as any)._id), shortDate);
    }
    return map;
  }, [events]);

  const eventSelectOptions = [
    { value: 'all', label: 'All Inquiries & Events' },
    { value: 'leads', label: 'General & Marketing Replies' },
    ...events.map(evt => ({
      value: evt.id || (evt as any)._id,
      label: evt.name,
      badge: formatToDDMMYYYY(evt.date) || 'TBA',
      sublabel: evt.venue
    }))
  ];

  const isSlotFiltered = selectedEventId !== 'all';

  return (
    <div className="flex flex-col h-full w-full bg-[#FAF9F6] select-none overflow-hidden">
      {/* Top Bar: Profile & Action Controls */}
      <div className="px-3 py-2.5 sm:p-3.5 bg-[#F5F2EB] border-b border-stone-200 flex items-center justify-between gap-2 flex-shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#881337] text-white flex items-center justify-center font-black text-xs shadow-xs flex-shrink-0">
            ED
          </div>
          <div className="min-w-0">
            <h3 className="font-extrabold text-stone-900 text-xs sm:text-sm flex items-center gap-1.5">
              <span className="truncate">Recent Chats</span>
              {unreadTotal > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#881337] text-white font-extrabold text-[10px] animate-pulse flex-shrink-0">
                  {unreadTotal}
                </span>
              )}
            </h3>
            <p className="text-[10px] text-stone-500 font-medium truncate">
              Sorted by latest message
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            type="button"
            onClick={onNewChatClick}
            className="px-2.5 py-1.5 bg-[#881337] hover:bg-[#70102d] text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer min-h-[36px]"
            title="Start Chat / Check Number"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>New</span>
          </button>

          <button
            type="button"
            onClick={onSyncHistorical}
            disabled={syncing}
            className="p-2 text-stone-600 hover:text-stone-900 hover:bg-stone-200/60 rounded-xl transition-all cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
            title="Sync & Link Conversations"
          >
            <ActivityIcon className={`w-4 h-4 ${syncing ? 'animate-spin text-[#881337]' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="p-2 text-stone-600 hover:text-stone-900 hover:bg-stone-200/60 rounded-xl transition-all cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
            title="Refresh Inbox"
          >
            <RefreshCwIcon className={`w-4 h-4 ${loading ? 'animate-spin text-[#881337]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Search Bar & Compact Filters */}
      <div className="p-2 sm:p-2.5 bg-white border-b border-stone-200 space-y-2 flex-shrink-0">
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={e => onSearchChange(e.target.value)}
              placeholder="Search name, phone, EK-ID..."
              className="w-full pl-9 pr-8 py-2 bg-[#FAF9F6] rounded-xl text-base lg:text-xs font-medium text-stone-900 focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#881337] border border-stone-200 transition-all placeholder:text-stone-400"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-1"
                aria-label="Clear search"
              >
                <XIcon className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowSlotFilter(prev => !prev)}
            className={`px-2.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1 flex-shrink-0 cursor-pointer transition-colors min-h-[40px] lg:min-h-0 ${
              showSlotFilter || isSlotFiltered
                ? 'bg-rose-50 border-rose-300 text-[#881337]'
                : 'bg-[#FAF9F6] border-stone-200 text-stone-600 hover:bg-stone-100'
            }`}
            title="Filter by seminar slot"
          >
            <FilterIcon className="w-3.5 h-3.5" />
            <span className="text-[11px]">{isSlotFiltered ? (eventShortLabels.get(selectedEventId) || 'Slot') : 'Slot'}</span>
          </button>
        </div>

        {/* Collapsible Seminar Slot Filter */}
        {(showSlotFilter || isSlotFiltered) && (
          <div className="w-full">
            <LuxurySelect
              value={selectedEventId}
              onChange={val => onEventChange(val)}
              options={eventSelectOptions}
              placeholder="Filter by Seminar Slot..."
              searchable
              variant="subtle"
              size="sm"
            />
          </div>
        )}

        {/* Status Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none text-[11px]">
          {[
            { id: 'all', label: `All (${totalChats})` },
            { id: 'unread', label: `Unread (${unreadTotal})`, highlight: unreadTotal > 0 },
            { id: 'open', label: `Open (${openTotal})` },
            { id: 'window_open', label: '24h Active' },
            { id: 'inbound', label: 'Replies' },
            { id: 'closed', label: 'Resolved' }
          ].map(chip => (
            <button
              key={chip.id}
              onClick={() => onFilterChange(chip.id as any)}
              className={`px-2.5 py-1 rounded-full font-bold whitespace-nowrap transition-all cursor-pointer min-h-[30px] ${
                filter === chip.id
                  ? 'bg-[#881337] text-white shadow-xs'
                  : chip.highlight
                  ? 'bg-rose-50 text-[#881337] border border-rose-200 hover:bg-rose-100'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Quick Backlog Cleanup Bar when many unread threads accumulate */}
        {unreadTotal > 0 && onMarkAllRead && (
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-rose-50/70 border border-rose-200/80 rounded-xl text-[10px]">
            <span className="font-bold text-rose-900 truncate">
              {unreadTotal.toLocaleString()} unread chats
            </span>
            {!confirmClearOld ? (
              <button
                type="button"
                onClick={() => setConfirmClearOld(true)}
                className="font-extrabold text-[#881337] hover:underline whitespace-nowrap cursor-pointer"
              >
                Clear Unread Backlog
              </button>
            ) : (
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onMarkAllRead({ olderThanHours: 48, closeOld: true });
                    setConfirmClearOld(false);
                  }}
                  className="px-2 py-0.5 rounded-lg bg-[#881337] text-white font-bold cursor-pointer"
                >
                  &gt;48h Read
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onMarkAllRead({ olderThanHours: 0, closeOld: false });
                    setConfirmClearOld(false);
                  }}
                  className="px-2 py-0.5 rounded-lg bg-slate-800 text-white font-bold cursor-pointer"
                >
                  All Read
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearOld(false)}
                  className="px-1.5 py-0.5 text-stone-600 font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* WhatsApp Conversations Scroll List */}
      <div className="flex-1 overflow-y-auto touch-scroll p-2 space-y-1.5 min-h-0">
        {loading && conversations.length === 0 ? (
          <div className="p-8 text-center text-stone-400 text-xs space-y-2">
            <RefreshCwIcon className="w-5 h-5 mx-auto animate-spin text-[#881337]" />
            <span>Loading WhatsApp conversations...</span>
          </div>
        ) : conversations.length === 0 && loadError ? (
          <div role="alert" className="m-2 p-4 text-center text-xs space-y-2 rounded-xl border border-amber-200 bg-amber-50">
            <p className="font-bold text-amber-900">Could not load conversations · વાતચીત લોડ થઈ નથી</p>
            <p className="text-[11px] text-amber-800">This does not mean the inbox is empty. ({loadError})</p>
            <button
              type="button"
              onClick={onRefresh}
              className="min-h-[40px] px-4 rounded-xl bg-white border border-amber-300 text-amber-900 font-bold hover:bg-amber-100 cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : conversations.length === 0 ? (
          <div className="p-8 text-center text-stone-400 text-xs space-y-2">
            <div className="w-10 h-10 rounded-full bg-stone-100 flex items-center justify-center mx-auto text-stone-400">
              <MessageSquareIcon className="w-5 h-5" />
            </div>
            <p className="font-bold text-stone-700">No conversations in this view</p>
            <p className="text-[11px] text-stone-500 max-w-xs mx-auto">
              Select <strong>&quot;All Inquiries &amp; Events&quot;</strong> or click <strong>&quot;+ New Chat&quot;</strong> to search any number.
            </p>
          </div>
        ) : (
          <>
            {conversations.map(conv => (
              <ConversationListItem
                key={conv._id}
                conversation={conv}
                isSelected={selectedConvId === conv._id}
                onSelect={onSelectConversation}
                eventBadgeLabel={conv.eventId ? (eventShortLabels.get(conv.eventId) || conv.inquiryId) : conv.inquiryId}
              />
            ))}

            {/* Load More Historical Chats */}
            {hasMore && (
              <div className="pt-2 pb-3 px-1 text-center">
                <button
                  type="button"
                  onClick={onLoadMore}
                  disabled={loadingMore}
                  className="w-full py-2 bg-white hover:bg-stone-50 text-stone-700 rounded-xl font-bold text-xs border border-stone-200 shadow-2xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {loadingMore ? (
                    <>
                      <RefreshCwIcon className="w-3.5 h-3.5 animate-spin text-[#881337]" />
                      <span>Loading more conversations...</span>
                    </>
                  ) : (
                    <span>Load More (Showing {conversations.length} of {totalChats})</span>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
