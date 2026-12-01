'use client';

import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { useAdmin } from '../../../features/admin/context/AdminContext';
import { AdminSection } from '../../../types';
import { safeLocalStorage, safeSessionStorage } from '../../../utils/safeStorage';

interface AdminQuickActionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenFullMenu: () => void;
  isSuperAdmin?: boolean;
}

// Consistent, high-fidelity luxury icons (1.75 strokeWidth)
const QrScanIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 7V5a2 2 0 0 1 2-2h2" />
    <path d="M17 3h2a2 2 0 0 1 2 2v2" />
    <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
    <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
    <line x1="7" y1="12" x2="17" y2="12" />
    <rect width="6" height="6" x="9" y="9" rx="1" />
  </svg>
);

const UsersDirectoryIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const VipRibbonIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="8" r="5" />
    <path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.204 0l-3.58 2.687a.5.5 0 0 1-.81-.47l1.514-8.526" />
  </svg>
);

const ChatBubbleIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
  </svg>
);

const SyncArrowsIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
    <path d="M16 21h5v-5" />
  </svg>
);

const FinanceCardIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <rect width="20" height="14" x="2" y="5" rx="2" />
    <line x1="2" y1="10" x2="22" y2="10" />
    <path d="M6 15h2" />
    <path d="M10 15h4" />
  </svg>
);

const ShieldStaffIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

const EventTicketIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
    <path d="M13 5v2" />
    <path d="M13 17v2" />
    <path d="M13 11v2" />
  </svg>
);

const SettingsCogIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

const BookOrderIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
  </svg>
);

const LogOutDoorIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);

export const AdminQuickActionSheet: React.FC<AdminQuickActionSheetProps> = ({
  isOpen,
  onClose,
  onOpenFullMenu,
  isSuperAdmin = false
}) => {
  const {
    activeSection,
    setActiveSection,
    selectedProgramId,
    setSelectedProgramId,
    programs,
    refreshPrograms,
    role,
    logout,
    currentUser,
    hasFeature
  } = useAdmin();

  const hasFinance = isSuperAdmin || hasFeature('finance');
  const hasVip = isSuperAdmin || hasFeature('vip_passes');
  const hasRegistrations = isSuperAdmin || hasFeature('registrations');
  const hasBookOrders = isSuperAdmin || hasFeature('book_orders');
  const hasWhatsAppInbox = isSuperAdmin || hasFeature('whatsapp_inbox');
  const hasWhatsAppStatus = isSuperAdmin || hasFeature('whatsapp');
  const hasScanner = isSuperAdmin || hasFeature('scanner');
  const hasFreeSeats = isSuperAdmin || hasFeature('free_seats');
  const hasVvipGuests = !isSuperAdmin && hasFeature('vvip_guests');
  const hasSettings = isSuperAdmin || hasFeature('settings');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showEventPicker, setShowEventPicker] = useState(false);

  if (!isOpen) return null;

  const currentEvent = programs.find((p) => p.id === selectedProgramId);
  const currentEventName = selectedProgramId === 'all'
    ? 'All Events Scope'
    : currentEvent?.name || currentEvent?.shortName || 'Current Event';

  const handleNavigate = (section: AdminSection) => {
    setActiveSection(section);
    onClose();
  };

  const handleSyncRefresh = async () => {
    try {
      setIsRefreshing(true);
      await refreshPrograms();
      toast.success('Event records synchronized with server');
    } catch {
      toast.error('Sync failed. Please check network connection.');
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex flex-col justify-end lg:hidden animate-fade-in"
      onClick={onClose}
      aria-modal="true"
      role="dialog"
    >
      <div
        className="bg-white rounded-t-3xl border-t border-stone-200/90 shadow-2xl p-4 sm:p-5 max-h-[88vh] overflow-y-auto pb-[max(env(safe-area-inset-bottom),24px)] w-full text-stone-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle Grab Handle */}
        <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto mb-3" />

        {/* Clean Executive Header */}
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-extrabold text-stone-900 tracking-tight">
                Menu & Operations
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded border border-stone-200 bg-stone-100 text-stone-700 uppercase tracking-wider">
                {isSuperAdmin ? 'Krishna' : role === 'staff' ? 'Karna' : 'Vidura'}
              </span>
            </div>
            <p className="text-[11px] text-stone-500 font-medium truncate mt-0.5">
              Rapid venue tools & complete system navigation
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-xl transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer"
            aria-label="Close Menu"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Executive Active Event Card */}
        <div className="mt-3.5 p-3 bg-stone-50 border border-stone-200/90 rounded-2xl">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-white border border-stone-200 text-stone-700 flex items-center justify-center flex-shrink-0 shadow-2xs">
                <EventTicketIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-stone-400 block">
                  Active Event Scope
                </span>
                <p className="text-xs font-bold text-stone-900 truncate">
                  {currentEventName}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowEventPicker(!showEventPicker)}
              className="px-2.5 py-1.5 text-xs font-bold bg-white border border-stone-200 hover:border-stone-400 text-stone-700 rounded-xl shadow-2xs flex-shrink-0 cursor-pointer active:scale-95 transition-all"
            >
              {showEventPicker ? 'Done' : 'Switch'}
            </button>
          </div>

          {/* Event Picker Dropdown (Expandable) */}
          {showEventPicker && (
            <div className="mt-2.5 pt-2.5 border-t border-stone-200/70 space-y-1 max-h-48 overflow-y-auto">
              {role !== 'staff' && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProgramId('all');
                    setShowEventPicker(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-between ${
                    selectedProgramId === 'all'
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'bg-white text-stone-700 hover:bg-stone-100 border border-stone-200/80'
                  }`}
                >
                  <span>All Events (Reporting Scope)</span>
                  {selectedProgramId === 'all' && (
                    <span className="text-[10px] uppercase font-black">Active</span>
                  )}
                </button>
              )}
              {programs.map((p) => {
                const isSelected = selectedProgramId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedProgramId(p.id);
                      setShowEventPicker(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'bg-[#881337] text-white shadow-xs'
                        : 'bg-white text-stone-700 hover:bg-stone-100 border border-stone-200/80'
                    }`}
                  >
                    <span className="truncate pr-2">{p.name || p.shortName}</span>
                    {isSelected && (
                      <span className="text-[10px] uppercase font-black flex-shrink-0">Active</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Section: Rapid Venue Actions (Monochrome & Refined) */}
        <div className="mt-4">
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-stone-400 block mb-2 px-1">
            Quick Venue Actions
          </span>
          <div className="grid grid-cols-2 gap-2">
            {/* Gate Scanner (hidden when disabled for Vidura / Karna) */}
            {hasScanner && (
              <button
                type="button"
                onClick={() => handleNavigate('scanner')}
                className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] cursor-pointer flex items-start gap-2.5 ${
                  activeSection === 'scanner'
                    ? 'bg-stone-100 border-stone-800 ring-1 ring-stone-800'
                    : 'bg-white border-stone-200 hover:border-stone-400 shadow-2xs'
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-stone-100 border border-stone-200 text-stone-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <QrScanIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-stone-900 truncate">
                    Gate Scanner
                  </p>
                  <span className="text-[10px] font-medium text-stone-500 block truncate">
                    Scan QR tickets
                  </span>
                </div>
              </button>
            )}

            {/* Registrations Directory */}
            {hasRegistrations && (
              <button
                type="button"
                onClick={() => handleNavigate('registrations')}
                className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] cursor-pointer flex items-start gap-2.5 ${
                  activeSection === 'registrations'
                    ? 'bg-stone-100 border-stone-800 ring-1 ring-stone-800'
                    : 'bg-white border-stone-200 hover:border-stone-400 shadow-2xs'
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-stone-100 border border-stone-200 text-stone-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <UsersDirectoryIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-stone-900 truncate">
                    Registrations
                  </p>
                  <span className="text-[10px] font-medium text-stone-500 block truncate">
                    Search & verify entries
                  </span>
                </div>
              </button>
            )}

            {/* VIP Entry Desk */}
            {hasVip && (
              <button
                type="button"
                onClick={() => handleNavigate('vip_passes')}
                className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] cursor-pointer flex items-start gap-2.5 ${
                  activeSection === 'vip_passes'
                    ? 'bg-stone-100 border-stone-800 ring-1 ring-stone-800'
                    : 'bg-white border-stone-200 hover:border-stone-400 shadow-2xs'
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-stone-100 border border-stone-200 text-stone-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <VipRibbonIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-stone-900 truncate">
                    VIP Passes
                  </p>
                  <span className="text-[10px] font-medium text-stone-500 block truncate">
                    Priority passes & links
                  </span>
                </div>
              </button>
            )}

            {/* Single Chat / WhatsApp Quick Action (Inbox takes precedence over Status so never duplicated) */}
            {hasWhatsAppInbox ? (
              <button
                type="button"
                onClick={() => handleNavigate('whatsapp_inbox')}
                className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] cursor-pointer flex items-start gap-2.5 ${
                  activeSection === 'whatsapp_inbox'
                    ? 'bg-stone-100 border-stone-800 ring-1 ring-stone-800'
                    : 'bg-white border-stone-200 hover:border-stone-400 shadow-2xs'
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-stone-100 border border-stone-200 text-stone-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <ChatBubbleIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-stone-900 truncate">
                    Support Inbox
                  </p>
                  <span className="text-[10px] font-medium text-stone-500 block truncate">
                    Live support chat
                  </span>
                </div>
              </button>
            ) : hasWhatsAppStatus ? (
              <button
                type="button"
                onClick={() => handleNavigate('whatsapp')}
                className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] cursor-pointer flex items-start gap-2.5 ${
                  activeSection === 'whatsapp'
                    ? 'bg-stone-100 border-stone-800 ring-1 ring-stone-800'
                    : 'bg-white border-stone-200 hover:border-stone-400 shadow-2xs'
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-stone-100 border border-stone-200 text-stone-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <ChatBubbleIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-stone-900 truncate">
                    WhatsApp Status
                  </p>
                  <span className="text-[10px] font-medium text-stone-500 block truncate">
                    Delivery logs &amp; templates
                  </span>
                </div>
              </button>
            ) : null}

            {/* Live Server Attendance Sync */}
            <button
              type="button"
              onClick={handleSyncRefresh}
              disabled={isRefreshing}
              className="p-3 rounded-2xl border bg-white border-stone-200 hover:border-stone-400 shadow-2xs text-left transition-all active:scale-[0.98] cursor-pointer flex items-start gap-2.5 disabled:opacity-50"
            >
              <div className="w-8 h-8 rounded-xl bg-stone-100 border border-stone-200 text-stone-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                <SyncArrowsIcon className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-stone-900 truncate">
                  {isRefreshing ? 'Syncing...' : 'Sync Attendance'}
                </p>
                <span className="text-[10px] font-medium text-stone-500 block truncate">
                  Sync gates with cloud
                </span>
              </div>
            </button>

            {/* Book Orders */}
            {hasBookOrders && (
              <button
                type="button"
                onClick={() => handleNavigate('book_orders')}
                className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] cursor-pointer flex items-start gap-2.5 ${
                  activeSection === 'book_orders'
                    ? 'bg-stone-100 border-stone-800 ring-1 ring-stone-800'
                    : 'bg-white border-stone-200 hover:border-stone-400 shadow-2xs'
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-stone-100 border border-stone-200 text-stone-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <BookOrderIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-stone-900 truncate">
                    Book Orders
                  </p>
                  <span className="text-[10px] font-medium text-stone-500 block truncate">
                    Orders, slips &amp; Razorpay
                  </span>
                </div>
              </button>
            )}

            {/* Free Seats Links */}
            {hasFreeSeats && (
              <button
                type="button"
                onClick={() => handleNavigate('free_seats')}
                className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] cursor-pointer flex items-start gap-2.5 ${
                  activeSection === 'free_seats'
                    ? 'bg-stone-100 border-stone-800 ring-1 ring-stone-800'
                    : 'bg-white border-stone-200 hover:border-stone-400 shadow-2xs'
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-stone-100 border border-stone-200 text-stone-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <EventTicketIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-stone-900 truncate">
                    Free Seats Links
                  </p>
                  <span className="text-[10px] font-medium text-stone-500 block truncate">
                    Manage guest links &amp; couples
                  </span>
                </div>
              </button>
            )}

            {/* Special VVIP Guests (when enabled separately from Free Seats) */}
            {!hasFreeSeats && hasVvipGuests && (
              <button
                type="button"
                onClick={() => handleNavigate('vvip_guests')}
                className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] cursor-pointer flex items-start gap-2.5 ${
                  activeSection === 'vvip_guests'
                    ? 'bg-stone-100 border-stone-800 ring-1 ring-stone-800'
                    : 'bg-white border-stone-200 hover:border-stone-400 shadow-2xs'
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-stone-100 border border-stone-200 text-stone-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <VipRibbonIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-stone-900 truncate">
                    VVIP Guests
                  </p>
                  <span className="text-[10px] font-medium text-stone-500 block truncate">
                    Special VVIP 50 links
                  </span>
                </div>
              </button>
            )}

            {/* System Settings */}
            {hasSettings && (
              <button
                type="button"
                onClick={() => handleNavigate('settings')}
                className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] cursor-pointer flex items-start gap-2.5 ${
                  activeSection === 'settings'
                    ? 'bg-stone-100 border-stone-800 ring-1 ring-stone-800'
                    : 'bg-white border-stone-200 hover:border-stone-400 shadow-2xs'
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-stone-100 border border-stone-200 text-stone-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <SettingsCogIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-stone-900 truncate">
                    Settings
                  </p>
                  <span className="text-[10px] font-medium text-stone-500 block truncate">
                    Venue config & gates
                  </span>
                </div>
              </button>
            )}
          </div>
        </div>

        {/* Section: Super Admin / Finance Modules */}
        {(isSuperAdmin || hasFinance) && (
          <div className="mt-4 pt-3 border-t border-stone-100">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-stone-400 block mb-2 px-1">
              {isSuperAdmin ? 'Krishna Management' : 'Financial Management'}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {hasFinance && (
                <button
                  type="button"
                  onClick={() => handleNavigate('finance')}
                  className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] cursor-pointer flex items-start gap-2.5 ${
                    activeSection === 'finance'
                      ? 'bg-stone-100 border-stone-800 ring-1 ring-stone-800'
                      : 'bg-white border-stone-200 hover:border-stone-400 shadow-2xs'
                  }`}
                >
                  <div className="w-8 h-8 rounded-xl bg-stone-100 border border-stone-200 text-stone-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <FinanceCardIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-stone-900 truncate">
                      Finance
                    </p>
                    <span className="text-[10px] font-medium text-stone-500 block truncate">
                      Revenue & fees
                    </span>
                  </div>
                </button>
              )}

              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => handleNavigate('staff')}
                  className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] cursor-pointer flex items-start gap-2.5 ${
                    activeSection === 'staff'
                      ? 'bg-stone-100 border-stone-800 ring-1 ring-stone-800'
                      : 'bg-white border-stone-200 hover:border-stone-400 shadow-2xs'
                  }`}
                >
                  <div className="w-8 h-8 rounded-xl bg-stone-100 border border-stone-200 text-stone-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <ShieldStaffIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-stone-900 truncate">
                      Karna Team
                    </p>
                    <span className="text-[10px] font-medium text-stone-500 block truncate">
                      Manage gate logins
                    </span>
                  </div>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Section: User Profile & Session Type */}
        {(() => {
          const userPhone = currentUser?.phone || (() => {
            if (typeof window !== 'undefined') {
              return safeLocalStorage.getItem('edkl_staff_phone') || null;
            }
            return null;
          })();

          const userName = currentUser?.name || (() => {
            if (typeof window !== 'undefined') {
              return safeLocalStorage.getItem('edkl_staff_name') || null;
            }
            return null;
          })();

          const isMobileLogin = Boolean(userPhone);

          const formattedPhone = userPhone
            ? (() => {
                const digits = String(userPhone).replace(/\D/g, '').slice(-10);
                return digits.length === 10
                  ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
                  : String(userPhone);
              })()
            : null;

          const roleTitle = isSuperAdmin || role === 'superadmin' ? 'Krishna' : role === 'staff' ? 'Karna' : 'Vidura';

          const avatarInitials = isMobileLogin && userName
            ? userName
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((w: string) => w[0].toUpperCase())
                .join('') || (isSuperAdmin ? 'KR' : role === 'staff' ? 'KA' : 'VI')
            : (isSuperAdmin ? 'KR' : role === 'staff' ? 'KA' : 'VI');

          return (
            <div className="mt-3.5 p-2.5 bg-stone-50 border border-stone-200/90 rounded-2xl flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 shadow-2xs ${
                    isSuperAdmin
                      ? 'bg-purple-100 border border-purple-300 text-purple-800'
                      : role === 'staff'
                      ? 'bg-emerald-100 border border-emerald-300 text-emerald-800'
                      : 'bg-rose-100 border border-rose-200 text-rose-700'
                  }`}
                >
                  {avatarInitials}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-xs font-bold text-stone-900 truncate">
                      {userName || roleTitle}
                    </p>
                    <span
                      className={`text-[8.5px] font-black uppercase px-1.5 py-0.2 rounded border ${
                        isSuperAdmin
                          ? 'bg-purple-100 border-purple-200 text-purple-700'
                          : role === 'staff'
                          ? 'bg-emerald-100 border-emerald-200 text-emerald-700'
                          : 'bg-rose-100 border-rose-200 text-rose-700'
                      }`}
                    >
                      {isSuperAdmin ? 'Krishna' : role === 'staff' ? 'Karna' : 'Vidura'}
                    </span>
                  </div>
                  {isMobileLogin && formattedPhone ? (
                    <span className="text-[10px] font-mono text-stone-600 font-semibold block truncate">
                      {formattedPhone} • Mobile OTP
                    </span>
                  ) : (
                    <span className="text-[10px] text-amber-800 font-medium block">
                      Static Password Login
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Section: Full Navigation Drawer Trigger & Sign Out */}
        <div className="mt-3 pt-3 border-t border-stone-100 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFullMenu();
            }}
            className="flex-1 py-2.5 px-3 bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer min-h-[44px]"
          >
            <svg className="w-4 h-4 text-stone-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            <span>All Sections</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              logout();
            }}
            className="py-2.5 px-3.5 bg-rose-50 hover:bg-rose-100 text-[#881337] border border-rose-200 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px]"
            title="Sign out of management console"
          >
            <LogOutDoorIcon className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
