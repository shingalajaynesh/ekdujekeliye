'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import toast from 'react-hot-toast';
import {
  CalendarDays,
  ClipboardList,
  PhoneCall,
  IndianRupee,
  FileSpreadsheet,
  Settings,
  Download,
  ExternalLink,
  LogOut,
  Menu,
  X,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { downloadProtectedPdf } from '@/services/mvApi';

export function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    user,
    settings,
    loading,
    error,
    logout,
    canSeeFinanceSummary,
    canViewInvoices,
    refreshAll
  } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { href: '/', label: 'Calendar & Slots', icon: CalendarDays, show: true },
    { href: '/bookings', label: 'Bookings & Ops', icon: ClipboardList, show: true },
    { href: '/inquiries', label: 'Inquiries & Leads', icon: PhoneCall, show: true },
    { href: '/finance', label: 'Cash / Bank / Angadiya', icon: IndianRupee, show: canSeeFinanceSummary },
    { href: '/invoices', label: 'GST & Non-GST Bills', icon: FileSpreadsheet, show: canViewInvoices },
    { href: '/settings', label: 'Masters & Team', icon: Settings, show: true }
  ].filter((item) => item.show);

  const handleDownloadRider = async (kind: 'sound' | 'led') => {
    try {
      const path = kind === 'sound' ? '/api/documents/riders/sound.pdf' : '/api/documents/riders/led.pdf';
      const fallback = kind === 'sound' ? 'SOUND_REQ_Manish_Vaghasiya.pdf' : 'LED_VIDEO_PHOTO_REQ_Manish_Vaghasiya.pdf';
      await downloadProtectedPdf(path, fallback);
      toast.success(`Downloaded ${kind === 'sound' ? 'Sound Rider' : 'LED / Video Rider'} PDF`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to download rider PDF');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-9 w-9 rounded-full border-2 border-[#881337] border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-slate-600">Loading private operations workspace...</p>
        </div>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] px-4">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm text-center space-y-4">
          <ShieldCheck className="mx-auto h-10 w-10 text-[#881337]" />
          <div className="space-y-1">
            <h1 className="text-lg font-semibold text-slate-900">Session Verification Required</h1>
            <p className="text-sm text-slate-600">{error || 'Please sign in again to access this private portal.'}</p>
          </div>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="min-h-[40px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Retry
            </button>
            <Link
              href="/login"
              className="min-h-[40px] inline-flex items-center rounded-xl bg-[#881337] px-4 py-2 text-sm font-medium text-white hover:bg-[#9f1239]"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200/80">
      <div>
        <div className="px-5 py-5 border-b border-slate-100">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#881337]">
                Private Ops Workspace
              </p>
              <h1 className="text-base font-bold text-slate-900 leading-tight mt-0.5">
                {settings?.portalTitle || 'MV Program Office'}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          {settings?.officeInquiryPhone && (
            <p className="mt-2 text-xs text-slate-500">
              {settings.officeInquiryLabel || 'Inquiry Desk'}:{' '}
              <span className="font-mono font-medium text-slate-700">{settings.officeInquiryPhone}</span>
            </p>
          )}
        </div>

        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`min-h-[42px] flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#881337] text-white shadow-sm'
                    : 'text-slate-700 hover:bg-rose-50/70 hover:text-[#881337]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="px-4 py-3 border-t border-slate-100 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Universal Tech Riders
          </p>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => void handleDownloadRider('sound')}
              className="min-h-[40px] flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <span>Sound Rider PDF</span>
              <Download className="h-3.5 w-3.5 text-slate-500" />
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadRider('led')}
              className="min-h-[40px] flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <span>LED & Video Rider PDF</span>
              <Download className="h-3.5 w-3.5 text-slate-500" />
            </button>
            {settings?.photoDriveFolderUrl && (
              <a
                href={settings.photoDriveFolderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50/50 px-3 py-2 text-xs font-medium text-[#881337] hover:bg-rose-100/60"
              >
                <span>Speaker Photo Folder</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="p-4 border-t border-slate-100 bg-slate-50/60">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{user.fullName}</p>
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              {user.role.replace('_', ' ')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-rose-50 hover:text-[#881337]"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full shadow-xl">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-3 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-200 text-slate-700"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="text-center min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">
              {settings?.portalTitle || 'MV Program Office'}
            </p>
            <p className="truncate text-[11px] text-slate-500">{user.fullName}</p>
          </div>
          <div className="w-10" />
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
