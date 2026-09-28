'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { useAdmin } from '../../../features/admin/context/AdminContext';
import { AdminSidebar } from './AdminSidebar';
import { AdminTopbar } from './AdminTopbar';
import { AdminBottomNav } from './AdminBottomNav';
import { AdminQuickActionSheet } from './AdminQuickActionSheet';

interface AdminLayoutProps {
  children: React.ReactNode;
  isSuperAdmin?: boolean;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  children,
  isSuperAdmin = false
}) => {
  const { role } = useAdmin();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [quickActionsOpen, setQuickActionsOpen] = useState(false);

  return (
    <div className="flex bg-[#F8FAFC] min-h-screen text-slate-800 antialiased overflow-x-hidden w-full relative">
      {/* Dynamic Nav Sidebar (Shared between Normal, Staff, and Super Admin) */}
      <AdminSidebar
        mobileOpen={mobileSidebarOpen}
        setMobileOpen={setMobileSidebarOpen}
        isSuperAdmin={isSuperAdmin}
      />

      {/* Main Workspace Area */}
      <div className="flex-grow lg:pl-64 flex flex-col min-h-screen w-full min-w-0">
        {/* Test Environment Safety Banner */}
        {process.env.NODE_ENV !== 'production' && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-bold text-amber-900 tracking-wide flex items-center justify-center gap-2 z-20">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse flex-shrink-0" />
            <span>TEST ENVIRONMENT — Isolated Database (No Real Payments)</span>
          </div>
        )}

        {/* Mobile & Tablet Sticky Top Header */}
        <header className="lg:hidden bg-white border-b border-slate-200 px-4 py-2.5 flex justify-between items-center z-30 sticky top-0 shadow-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <Image src="/logo.png" alt="Logo" width={120} height={28} style={{ width: 'auto' }} className="h-7 w-auto object-contain flex-shrink-0" />
            <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
              <span className="font-extrabold text-slate-900 text-xs tracking-tight block truncate">
                {isSuperAdmin ? 'EDKL EventOS' : 'Ek Duje Ke Liye'}
              </span>
              <span
                className={`text-[9px] px-1.5 py-0.5 border font-extrabold rounded-md uppercase tracking-wider flex-shrink-0 ${
                  isSuperAdmin
                    ? 'bg-purple-50 border-purple-200 text-purple-700'
                    : role === 'staff'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {isSuperAdmin ? 'Super Admin' : role === 'staff' ? 'Staff Desk' : 'Admin'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            className="p-2 bg-slate-100 border border-slate-200 hover:bg-slate-200 active:bg-slate-300 text-slate-700 rounded-xl transition-all cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
            aria-label="Toggle Navigation Menu"
          >
            {mobileSidebarOpen ? (
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </header>

        {/* Content View Container with Mobile Bottom Bar Clearance */}
        <main className="p-3 sm:p-5 md:p-6 lg:p-8 space-y-6 flex-grow overflow-y-auto max-w-[1600px] mx-auto w-full min-w-0 pb-24 lg:pb-8">
          <AdminTopbar isSuperAdmin={isSuperAdmin} />
          <div className="w-full min-w-0">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Application Fixed Bottom Navigation Bar (md:hidden) */}
      <AdminBottomNav
        onOpenQuickActions={() => setQuickActionsOpen(true)}
        onOpenFullMenu={() => setMobileSidebarOpen(true)}
        isSuperAdmin={isSuperAdmin}
      />

      {/* Mobile Application Quick Action Bottom Sheet (md:hidden) */}
      <AdminQuickActionSheet
        isOpen={quickActionsOpen}
        onClose={() => setQuickActionsOpen(false)}
        onOpenFullMenu={() => setMobileSidebarOpen(true)}
        isSuperAdmin={isSuperAdmin}
      />
    </div>
  );
};
