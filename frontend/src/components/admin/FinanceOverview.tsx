'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { API_BASE_URL } from '../../config';
import { apiClient } from '../../services/apiClient';
import { DollarSignIcon, DownloadIcon, RefreshCwIcon } from '../Icons';
import { FinanceOverviewData, VerifiedTransactionItem, PendingTransactionItem, UnmatchedCreditItem } from '../../types/finance';
import toast from 'react-hot-toast';
import { formatToDDMMYYYY } from '../../utils/dateFormat';

// Inline Icons for rich self-contained UI
const SearchIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const PhoneCallIcon = ({ className = 'w-3.5 h-3.5' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
  </svg>
);

const WhatsAppIcon = ({ className = 'w-3.5 h-3.5' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm5.8 14.15c-.24.67-1.39 1.28-1.92 1.34-.5.06-1.12.08-3.41-.85-2.02-.82-3.32-2.88-3.42-3.01-.1-.13-2.45-3.26-2.45-6.22 0-2.96 1.55-4.41 2.1-5.01.55-.6 1.2-.75 1.6-.75.4 0 .8.01 1.15.02.37.01.87-.14 1.36 1.04.5 1.2 1.7 4.16 1.85 4.46.15.3.25.65.05 1.05-.2.4-.3.65-.6.99-.3.35-.63.77-.9 1.04-.3.3-.61.63-.26 1.23.35.6 1.56 2.57 3.35 4.16 2.3 2.05 4.24 2.68 4.84 2.98.6.3.95.25 1.3-.15.35-.4 1.5-1.75 1.9-2.35.4-.6.8-.5 1.35-.3.55.2 3.5 1.65 4.1 1.95.6.3 1 .45 1.15.7.15.25.15 1.45-.09 2.12z"/>
  </svg>
);

const CopyIcon = ({ className = 'w-3.5 h-3.5' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
  </svg>
);

const CheckIcon = ({ className = 'w-3.5 h-3.5' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export const FinanceOverview = ({
  authPassword,
  selectedProgramId
}: {
  authPassword: string;
  selectedProgramId?: string;
}) => {
  const [data, setData] = useState<FinanceOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'razorpay' | 'phonepe' | 'bank_of_baroda' | 'equitas' | 'cash' | 'pending' | 'unmatched' | 'rejected'>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fetchFinance = useCallback(async (showLoading = false) => {
    try {
      if (showLoading) setLoading(true);
      const endpoint = selectedProgramId && selectedProgramId !== 'all'
        ? `/api/finance/overview?programId=${encodeURIComponent(selectedProgramId)}`
        : '/api/finance/overview';

      const result = await apiClient<any>(endpoint, {
        authPassword: authPassword || undefined,
        skipCache: true
      });
      const raw = result.summary || result;

      const gross = raw.totalCapturedRevenue ?? raw.grossRevenue ?? 0;
      const refunds = raw.totalRefunds ?? 0;
      const net = raw.netRevenue ?? (gross - refunds);
      const couples = raw.approvedCouples ?? raw.totalTransactions ?? 0;
      const avg = couples > 0 ? Math.round(gross / couples) : 0;
      const pendingVal = raw.pendingExpectedValue ?? raw.pendingAmount ?? 0;
      const pendingCouples = raw.pendingCouples ?? raw.pendingTransactionsCount ?? 0;

      setData({
        grossRevenue: gross,
        totalRefunds: refunds,
        netRevenue: net,
        totalTransactions: couples,
        averageTicketValue: avg,
        pendingTransactionsCount: pendingCouples,
        pendingAmount: pendingVal,
        totalRegistrations: raw.totalRegistrations,
        rejectedCount: raw.rejectedCount,
        rejectedAmount: raw.rejectedAmount,
        overallPotentialAmount: raw.overallPotentialAmount || (gross + pendingVal),
        eventBreakdown: raw.eventBreakdown || [],
        methods: raw.methods,
        tiers: raw.tiers,
        unmatchedStatementCredits: raw.unmatchedStatementCredits,
        verifiedTransactions: raw.verifiedTransactions || raw.recentVerifiedTransactions || [],
        pendingTransactions: raw.pendingTransactions || [],
        rejectedTransactions: raw.rejectedTransactions || [],
        recentVerifiedTransactions: raw.recentVerifiedTransactions,
        reconciliationRules: raw.reconciliationRules,
        lastReconciledAt: raw.lastReconciledAt
      });
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error fetching financial summary.');
    } finally {
      setLoading(false);
    }
  }, [authPassword, selectedProgramId]);

  useEffect(() => {
    fetchFinance();
  }, [fetchFinance]);

  const handleCopy = (text: string, label: string, key: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success(`Copied ${label}: ${text}`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const [downloadingDirectPdf, setDownloadingDirectPdf] = useState(false);

  // Audit PDFs are built live for the event picked in the top bar (or all events in your access).
  const scopeQuery = selectedProgramId && selectedProgramId !== 'all' ? `&programId=${encodeURIComponent(selectedProgramId)}` : '';
  const fileNameFrom = (res: Response, fallback: string) =>
    res.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] || fallback;

  const handleDownloadOfficialAuditPdf = async () => {
    try {
      setDownloadingPdf(true);
      const token = authPassword || (typeof window !== 'undefined' ? (
        sessionStorage.getItem('edkl_krishna_token') ||
        localStorage.getItem('edkl_krishna_token') ||
        sessionStorage.getItem('edkl_vidura_token') ||
        localStorage.getItem('edkl_vidura_token') ||
        sessionStorage.getItem('edkl_karna_token') ||
        localStorage.getItem('edkl_karna_token') ||
        sessionStorage.getItem('krishnaPassword') ||
        sessionStorage.getItem('superAdminPassword') ||
        localStorage.getItem('edkl_staff_token') ||
        sessionStorage.getItem('edkl_staff_token') ||
        ''
      ) : '');
      const url = `${API_BASE_URL}/api/finance/audit-pdf?type=full${scopeQuery}${token ? `&auth_token=${encodeURIComponent(token)}` : ''}`;
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!res.ok) throw new Error(res.status === 403 ? 'You do not have access to this event.' : 'Could not build the audit PDF. Please try again.');
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = fileNameFrom(res, 'EkDujeKeLiye_Finance_Audit.pdf');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
      toast.success('Audit PDF downloaded.');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error downloading audit PDF.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadDirectAuditPdf = async () => {
    try {
      setDownloadingDirectPdf(true);
      const token = authPassword || (typeof window !== 'undefined' ? (
        sessionStorage.getItem('edkl_krishna_token') ||
        localStorage.getItem('edkl_krishna_token') ||
        sessionStorage.getItem('edkl_vidura_token') ||
        localStorage.getItem('edkl_vidura_token') ||
        sessionStorage.getItem('edkl_karna_token') ||
        localStorage.getItem('edkl_karna_token') ||
        sessionStorage.getItem('krishnaPassword') ||
        sessionStorage.getItem('superAdminPassword') ||
        localStorage.getItem('edkl_staff_token') ||
        sessionStorage.getItem('edkl_staff_token') ||
        ''
      ) : '');
      const url = `${API_BASE_URL}/api/finance/audit-pdf?type=direct${scopeQuery}${token ? `&auth_token=${encodeURIComponent(token)}` : ''}`;
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!res.ok) throw new Error(res.status === 403 ? 'You do not have access to this event.' : 'Could not build the direct audit PDF. Please try again.');
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = fileNameFrom(res, 'EkDujeKeLiye_Finance_Audit_Direct.pdf');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
      toast.success('Direct collections PDF downloaded.');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error downloading direct audit PDF.');
    } finally {
      setDownloadingDirectPdf(false);
    }
  };


  const handleExportCSV = () => {
    if (!data) return;
    const rows = [
      ['EK DUJE KE LIYE - FINANCIAL AUDIT & RECONCILIATION LEDGER'],
      ['Database', 'ekdujekeliye_oct25'],
      ['Reconciliation Date', new Date().toISOString()],
      ['\n--- EXECUTIVE KPI TOTALS ---', ''],
      ['Gross Verified Revenue (INR)', String(data.grossRevenue)],
      ['Total Approved Couples', String(data.totalTransactions)],
      ['Active Pending Pipeline (INR)', String(data.pendingAmount)],
      ['Active Pending Inquiries', String(data.pendingTransactionsCount)],
      ['Voided / Quarantined Inquiries', String(data.rejectedCount || 0)],
      ['\n--- PAYMENT GATEWAYS & RECEIVING ACCOUNTS ---', '']
    ];

    if (data.methods) {
      for (const [, v] of Object.entries(data.methods)) {
        if (v) rows.push([v.label, `${v.count} txns | INR ${v.amount} (${v.share}%)`]);
      }
    }

    if (data.verifiedTransactions && data.verifiedTransactions.length > 0) {
      rows.push(['\n--- ITEMIZED APPROVED REGISTRATIONS (100% RECONCILED) ---', '']);
      rows.push(['Inquiry ID', 'Couple Names', 'Phone Number', 'Ticket Tier', 'Gate', 'Amount (INR)', 'Channel', 'UTR / Payment ID', 'Paid Date']);
      for (const item of data.verifiedTransactions) {
        const displayChannel = item.methodKey === 'cash'
          ? (item.collectorName ? `Cash (Team 100: ${item.collectorName})` : 'Cash & Team 100')
          : item.method;
        const displayRef = item.methodKey === 'cash'
          ? (item.collectorName ? `Cash Handover (${item.collectorName})` : 'CASH HANDOVER')
          : (item.utr || item.paymentId || '');
        rows.push([
          item.inquiryId,
          `"${item.coupleName}"`,
          `'${item.phone}'`,
          item.tier,
          item.gate || 'N/A',
          String(item.amount),
          displayChannel,
          `'${displayRef}'`,
          item.paidAt ? new Date(item.paidAt).toLocaleString('en-IN') : ''
        ]);
      }
    }

    if (data.pendingTransactions && data.pendingTransactions.length > 0) {
      rows.push(['\n--- ACTIVE PENDING INQUIRIES ---', '']);
      rows.push(['Inquiry ID', 'Couple Names', 'Phone Number', 'Ticket Tier', 'Expected Fee (INR)', 'Registered Date']);
      for (const item of data.pendingTransactions) {
        rows.push([
          item.inquiryId,
          `"${item.coupleName}"`,
          `'${item.phone}'`,
          item.tier,
          String(item.amount),
          item.createdAt ? new Date(item.createdAt).toLocaleString('en-IN') : ''
        ]);
      }
    }

    if (data.unmatchedStatementCredits && data.unmatchedStatementCredits.length > 0) {
      rows.push(['\n--- UNMATCHED BANK STATEMENT CREDITS (SUSPENSE LEDGER) ---', '']);
      rows.push(['Date', 'Bank Account', 'Credit Amount (INR)', 'Bank UTR', 'Payer & Narration']);
      for (const u of data.unmatchedStatementCredits) {
        rows.push([u.date, u.bank, String(u.amount), `'${u.utr}'`, `"${u.payer} - ${u.particulars}"`]);
      }
    }

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + rows.map(r => r.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `EkDujeKeLiye_Financial_Audit_Ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Complete Financial Audit CSV exported successfully!');
  };

  // Filtered Verified Transactions
  const filteredVerified = useMemo(() => {
    if (!data?.verifiedTransactions) return [];
    let list = data.verifiedTransactions;

    if (activeTab === 'razorpay') list = list.filter(i => i.methodKey === 'razorpay');
    else if (activeTab === 'phonepe') list = list.filter(i => i.methodKey === 'phonepe');
    else if (activeTab === 'bank_of_baroda') list = list.filter(i => i.methodKey === 'bank_of_baroda');
    else if (activeTab === 'equitas') list = list.filter(i => i.methodKey === 'equitas');
    else if (activeTab === 'cash') list = list.filter(i => i.methodKey === 'cash');

    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase().trim();
    return list.filter(i =>
      i.inquiryId?.toLowerCase().includes(q) ||
      i.coupleName?.toLowerCase().includes(q) ||
      i.phone?.includes(q) ||
      i.utr?.toLowerCase().includes(q) ||
      i.paymentId?.toLowerCase().includes(q) ||
      i.tier?.toLowerCase().includes(q) ||
      i.method?.toLowerCase().includes(q) ||
      i.collectorName?.toLowerCase().includes(q)
    );
  }, [data?.verifiedTransactions, activeTab, searchQuery]);

  // Filtered Pending Transactions
  const filteredPending = useMemo(() => {
    if (!data?.pendingTransactions) return [];
    let list = data.pendingTransactions;
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase().trim();
    return list.filter(i =>
      i.inquiryId?.toLowerCase().includes(q) ||
      i.coupleName?.toLowerCase().includes(q) ||
      i.phone?.includes(q) ||
      i.tier?.toLowerCase().includes(q)
    );
  }, [data?.pendingTransactions, searchQuery]);

  // Filtered Unmatched Credits
  const filteredUnmatched = useMemo(() => {
    if (!data?.unmatchedStatementCredits) return [];
    let list = data.unmatchedStatementCredits;
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase().trim();
    return list.filter(u =>
      u.utr?.toLowerCase().includes(q) ||
      u.payer?.toLowerCase().includes(q) ||
      u.particulars?.toLowerCase().includes(q) ||
      u.bank?.toLowerCase().includes(q) ||
      String(u.amount).includes(q)
    );
  }, [data?.unmatchedStatementCredits, searchQuery]);

  // Filtered Rejected Inquiries
  const filteredRejected = useMemo(() => {
    if (!data?.rejectedTransactions) return [];
    let list = data.rejectedTransactions;
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase().trim();
    return list.filter(i =>
      i.inquiryId?.toLowerCase().includes(q) ||
      i.coupleName?.toLowerCase().includes(q) ||
      i.phone?.includes(q) ||
      i.tier?.toLowerCase().includes(q)
    );
  }, [data?.rejectedTransactions, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 bg-white border border-slate-200 p-4 sm:p-5 lg:p-6 rounded-2xl shadow-xs min-w-0 w-full">
        <div className="min-w-0 flex-1 w-full">
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 uppercase tracking-wide">
              Live Production Reconciled (100% Settled)
            </span>
            {data?.lastReconciledAt && (
              <span className="text-[10px] text-slate-400 font-medium">
                Synced: {new Date(data.lastReconciledAt).toLocaleTimeString('en-IN')}
              </span>
            )}
          </div>
          <h2 className="text-base sm:text-lg md:text-xl font-extrabold text-slate-900 flex flex-wrap items-center gap-2 leading-tight break-words">
            <DollarSignIcon className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            <span>Financial Ledger &amp; Live Revenue Hub</span>
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-1 font-medium leading-normal break-words">
            Multi-way settlement verification across Razorpay, PhonePe TrueUPI, Bank of Baroda (<code className="font-mono text-[10px] text-amber-700 font-bold">22670200000015</code>), Equitas Bank (<code className="font-mono text-[10px] text-teal-700 font-bold">209265378494</code>), and Team 100 Cash Handover.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap sm:flex-nowrap">
          <button
            onClick={handleDownloadOfficialAuditPdf}
            disabled={downloadingPdf}
            className="flex-1 sm:flex-none px-3.5 py-2.5 min-h-[40px] bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50 font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap"
            title="Download Authoritative Official Audit Report PDF (All Gateways)"
          >
            <DownloadIcon className="w-4 h-4 text-white flex-shrink-0" />
            <span>{downloadingPdf ? 'Downloading PDF...' : 'Full Audit PDF'}</span>
          </button>
          <button
            onClick={handleDownloadDirectAuditPdf}
            disabled={downloadingDirectPdf}
            className="flex-1 sm:flex-none px-3.5 py-2.5 min-h-[40px] bg-purple-600 hover:bg-purple-700 text-white disabled:opacity-50 font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap"
            title="Download Direct Collections Audit PDF (PhonePe + 2 Banks Only, Strictly Excluding Razorpay)"
          >
            <DownloadIcon className="w-4 h-4 text-white flex-shrink-0" />
            <span>{downloadingDirectPdf ? 'Downloading...' : 'Direct (Excl. Razorpay) PDF'}</span>
          </button>
          <button
            onClick={handleExportCSV}
            disabled={!data}
            className="flex-1 sm:flex-none px-3.5 py-2.5 min-h-[40px] bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 disabled:opacity-50 font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap"
            title="Export Complete Financial Ledger to Excel (.csv)"
          >
            <DownloadIcon className="w-4 h-4 text-emerald-700 flex-shrink-0" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={() => fetchFinance(true)}
            disabled={loading}
            className="p-2.5 min-h-[40px] min-w-[40px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all cursor-pointer flex items-center justify-center border border-slate-200"
            title="Refresh Live Financial Ledger"
          >
            <RefreshCwIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading && !data ? (
        <div className="p-12 text-center text-slate-500 font-medium text-xs">
          Computing multi-gateway financial ledger from live database &amp; bank statements...
        </div>
      ) : error ? (
        <div className="p-4 sm:p-6 bg-red-50 border border-red-200 rounded-2xl text-red-700 text-xs font-bold">
          {error}
        </div>
      ) : data ? (
        <>
          {/* Top 5 KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4 lg:gap-5">
            <div className="p-4 sm:p-5 lg:p-6 bg-emerald-50/60 border border-emerald-200 rounded-2xl space-y-1 shadow-xs">
              <span className="text-[11px] sm:text-xs font-bold text-emerald-700 uppercase tracking-wider block">Gross Verified Revenue</span>
              <span className="text-2xl sm:text-3xl font-extrabold text-emerald-800 block truncate">₹{data.grossRevenue.toLocaleString('en-IN')}</span>
              <span className="text-[10px] sm:text-[11px] text-emerald-600 font-semibold block truncate">From {data.totalTransactions} approved couple passes (100% Settled)</span>
            </div>

            <div className="p-4 sm:p-5 lg:p-6 bg-amber-50/60 border border-amber-200 rounded-2xl space-y-1 shadow-xs">
              <span className="text-[11px] sm:text-xs font-bold text-amber-700 uppercase tracking-wider block">Active Pending Pipeline</span>
              <span className="text-2xl sm:text-3xl font-extrabold text-amber-800 block truncate">₹{data.pendingAmount.toLocaleString('en-IN')}</span>
              <span className="text-[10px] sm:text-[11px] text-amber-600 font-semibold block truncate">{data.pendingTransactionsCount} inquiries awaiting payment</span>
            </div>

            <div className="p-4 sm:p-5 lg:p-6 bg-blue-50/60 border border-blue-200 rounded-2xl space-y-1 shadow-xs">
              <span className="text-[11px] sm:text-xs font-bold text-blue-700 uppercase tracking-wider block">Razorpay Gateway</span>
              <span className="text-2xl sm:text-3xl font-extrabold text-blue-800 block truncate">
                ₹{(data.methods?.razorpay?.amount || 0).toLocaleString('en-IN')}
              </span>
              <span className="text-[10px] sm:text-[11px] text-blue-600 font-semibold block truncate">
                {data.methods?.razorpay?.count || 0} verified credits ({data.methods?.razorpay?.share || 0}% share)
              </span>
            </div>

            <div className="p-4 sm:p-5 lg:p-6 bg-purple-50/60 border border-purple-200 rounded-2xl space-y-1 shadow-xs">
              <span className="text-[11px] sm:text-xs font-bold text-purple-700 uppercase tracking-wider block">PhonePe &amp; Bank Accounts</span>
              <span className="text-2xl sm:text-3xl font-extrabold text-purple-800 block truncate">
                ₹{((data.methods?.phonepe?.amount || 0) + (data.methods?.bank_of_baroda?.amount || 0) + (data.methods?.equitas?.amount || 0)).toLocaleString('en-IN')}
              </span>
              <span className="text-[10px] sm:text-[11px] text-purple-600 font-semibold block truncate">
                {(data.methods?.phonepe?.count || 0) + (data.methods?.bank_of_baroda?.count || 0) + (data.methods?.equitas?.count || 0)} direct verified credits
              </span>
            </div>

            <div className="p-4 sm:p-5 lg:p-6 bg-amber-50/80 border border-amber-300 rounded-2xl space-y-1 shadow-xs">
              <span className="text-[11px] sm:text-xs font-bold text-amber-800 uppercase tracking-wider block">Cash &amp; Team 100</span>
              <span className="text-2xl sm:text-3xl font-extrabold text-amber-900 block truncate">
                ₹{(data.methods?.cash?.amount || 0).toLocaleString('en-IN')}
              </span>
              <span className="text-[10px] sm:text-[11px] text-amber-700 font-semibold block truncate">
                {data.methods?.cash?.count || 0} cash credits ({data.methods?.cash?.share || 0}% share)
              </span>
            </div>
          </div>

          {/* ================= SECTION 1: LIVE INTERACTIVE TRANSACTION & INQUIRY MANAGER ================= */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <span>1. Live Reconciled Transaction Ledger &amp; Couple Manager</span>
                  <span className="bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                    {data.totalTransactions} Reconciled
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  Search by mobile phone, couple name, inquiry ID, or bank UTR. Click WhatsApp or Call to manage attendees live.
                </p>
              </div>

              {/* Live Search Input */}
              <div className="relative w-full md:w-72">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search phone, name, UTR, pass..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-semibold no-scrollbar">
              <button
                onClick={() => setActiveTab('all')}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === 'all'
                    ? 'bg-slate-900 text-white font-bold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All Approved ({data.totalTransactions})
              </button>
              <button
                onClick={() => setActiveTab('razorpay')}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === 'razorpay'
                    ? 'bg-blue-600 text-white font-bold'
                    : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                }`}
              >
                Razorpay ({data.methods?.razorpay?.count || 0})
              </button>
              <button
                onClick={() => setActiveTab('phonepe')}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === 'phonepe'
                    ? 'bg-purple-600 text-white font-bold'
                    : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
                }`}
              >
                PhonePe ({data.methods?.phonepe?.count || 0})
              </button>
              <button
                onClick={() => setActiveTab('bank_of_baroda')}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === 'bank_of_baroda'
                    ? 'bg-amber-600 text-white font-bold'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                Bank of Baroda ({data.methods?.bank_of_baroda?.count || 0})
              </button>
              <button
                onClick={() => setActiveTab('equitas')}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === 'equitas'
                    ? 'bg-teal-600 text-white font-bold'
                    : 'bg-teal-50 text-teal-800 hover:bg-teal-100'
                }`}
              >
                Equitas Bank ({data.methods?.equitas?.count || 0})
              </button>
              <button
                onClick={() => setActiveTab('cash')}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                  activeTab === 'cash'
                    ? 'bg-amber-600 text-white font-bold'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                <DollarSignIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Cash &amp; Team 100 ({data.methods?.cash?.count || 0})</span>
              </button>
              <button
                onClick={() => setActiveTab('pending')}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === 'pending'
                    ? 'bg-amber-500 text-white font-bold'
                    : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                }`}
              >
                Pending Inquiries ({data.pendingTransactionsCount})
              </button>
              <button
                onClick={() => setActiveTab('unmatched')}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === 'unmatched'
                    ? 'bg-rose-600 text-white font-bold'
                    : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
                }`}
              >
                Unmatched Bank Credits ({data.unmatchedStatementCredits?.length || 0})
              </button>
              {data.rejectedCount ? (
                <button
                  onClick={() => setActiveTab('rejected')}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                    activeTab === 'rejected'
                      ? 'bg-slate-700 text-white font-bold'
                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                  }`}
                >
                  Voided ({data.rejectedCount})
                </button>
              ) : null}
            </div>

            {/* TAB CONTENT: Verified / Approved Transactions */}
            {['all', 'razorpay', 'phonepe', 'bank_of_baroda', 'equitas', 'cash'].includes(activeTab) && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-slate-600 text-[11px] uppercase tracking-wider font-bold">
                      <th className="py-2 px-3 w-10">#</th>
                      <th className="py-2 px-3">Inquiry / Pass ID</th>
                      <th className="py-2 px-3">Couple Names</th>
                      <th className="py-2 px-3">Live Mobile Phone</th>
                      <th className="py-2 px-3">Tier &amp; Zone</th>
                      <th className="py-2 px-3 text-right">Settled Fee</th>
                      <th className="py-2 px-3">Channel</th>
                      <th className="py-2 px-3">Bank UTR / Txn Ref</th>
                      <th className="py-2 px-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {filteredVerified.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-8 text-center text-slate-400 font-medium">
                          No matching verified transactions found for &ldquo;{searchQuery}&rdquo;.
                        </td>
                      </tr>
                    ) : (
                      filteredVerified.map((item, idx) => {
                        const cleanPhone = (item.phone || '').replace(/\D/g, '').slice(-10);
                        const isBob = item.methodKey === 'bank_of_baroda';
                        const isEq = item.methodKey === 'equitas';
                        const isRzp = item.methodKey === 'razorpay';
                        const isPhonePe = item.methodKey === 'phonepe';
                        const isCash = item.methodKey === 'cash';

                        return (
                          <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-2 px-3 text-slate-400 font-mono text-[10px]">{idx + 1}</td>
                            <td className="py-2 px-3 font-mono font-bold text-slate-900">
                              <div className="flex items-center gap-1">
                                <span>{item.inquiryId}</span>
                                <button
                                  onClick={() => handleCopy(item.inquiryId, 'Inquiry ID', `inq_${idx}`)}
                                  className="text-slate-300 hover:text-slate-600 transition-colors"
                                  title="Copy Inquiry ID"
                                >
                                  {copiedKey === `inq_${idx}` ? <CheckIcon className="w-3 h-3 text-emerald-600" /> : <CopyIcon className="w-3 h-3" />}
                                </button>
                              </div>
                            </td>
                            <td className="py-2 px-3 font-semibold text-slate-900">{item.coupleName}</td>
                            <td className="py-2 px-3">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-slate-700 font-semibold">{item.phone || 'N/A'}</span>
                                {cleanPhone && (
                                  <>
                                    <a
                                      href={`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Namaste ${item.coupleName}, regards from Ek Duje Ke Liye! Your pass ${item.inquiryId} for ${(() => { const ev = data.eventBreakdown?.find((e) => e.eventId === item.eventId); return ev ? `${ev.name}${ev.date ? ` on ${formatToDDMMYYYY(ev.date)}` : ''}` : 'the seminar'; })()} is confirmed.`)}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-1 rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-800 transition-colors"
                                      title="Open WhatsApp chat with couple"
                                    >
                                      <WhatsAppIcon className="w-3 h-3" />
                                    </a>
                                    <a
                                      href={`tel:+91${cleanPhone}`}
                                      className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                                      title="Call couple"
                                    >
                                      <PhoneCallIcon className="w-3 h-3" />
                                    </a>
                                    <button
                                      onClick={() => handleCopy(item.phone, 'Phone', `phone_${idx}`)}
                                      className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                                      title="Copy Phone Number"
                                    >
                                      {copiedKey === `phone_${idx}` ? <CheckIcon className="w-3 h-3 text-emerald-600" /> : <CopyIcon className="w-3 h-3" />}
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                            <td className="py-2 px-3">
                              <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800">
                                {item.tier}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-right font-extrabold text-slate-900">
                              ₹{item.amount.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2 px-3">
                              {isCash ? (
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-50 border border-amber-300 text-amber-950 shadow-2xs whitespace-nowrap"
                                  title={item.collectorName ? `Cash collected by ${item.collectorName}` : 'Cash Payment'}
                                >
                                  <span className="inline-flex items-center gap-1 text-amber-700">
                                    <DollarSignIcon className="w-3 h-3 shrink-0" />
                                    <span>CASH</span>
                                  </span>
                                  {item.collectorName && (
                                    <span className="truncate max-w-[120px] font-black text-amber-900">: {item.collectorName.toUpperCase()}</span>
                                  )}
                                </span>
                              ) : (
                                <span
                                  className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                    isRzp ? 'bg-blue-100 text-blue-900' :
                                    isPhonePe ? 'bg-purple-100 text-purple-900' :
                                    isBob ? 'bg-amber-100 text-amber-900' :
                                    isEq ? 'bg-teal-100 text-teal-900' :
                                    'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {isBob ? 'BOB Direct UPI' : isEq ? 'Equitas Bank' : isPhonePe ? 'PhonePe UPI' : isRzp ? 'Razorpay' : item.method}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px]">
                              {isCash ? (
                                <div className="flex items-center gap-1">
                                  <span className="font-semibold text-amber-900 text-[10px] uppercase bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                    {item.collectorName ? `HANDOVER: ${item.collectorName}` : 'CASH HANDOVER'}
                                  </span>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1">
                                  <span className="truncate max-w-[130px] font-semibold text-slate-800" title={item.utr || item.paymentId}>
                                    {item.utr || item.paymentId || 'VERIFIED'}
                                  </span>
                                  {(item.utr || item.paymentId) && (
                                    <button
                                      onClick={() => handleCopy(item.utr || item.paymentId || '', 'Bank UTR', `utr_${idx}`)}
                                      className="text-slate-300 hover:text-slate-600 transition-colors"
                                      title="Copy Bank UTR"
                                    >
                                      {copiedKey === `utr_${idx}` ? <CheckIcon className="w-3 h-3 text-emerald-600" /> : <CopyIcon className="w-3 h-3" />}
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-3 text-right">
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                <CheckIcon className="w-2.5 h-2.5" />
                                <span>Reconciled</span>
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB CONTENT: Pending Inquiries */}
            {activeTab === 'pending' && (
              <div className="overflow-x-auto space-y-3">
                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center justify-between">
                  <span><strong>{filteredPending.length} active pending inquiries</strong> awaiting attendee payment settlement. Click WhatsApp to follow up.</span>
                  <span className="font-extrabold text-amber-900">Total: ₹{data.pendingAmount.toLocaleString('en-IN')}</span>
                </div>
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-slate-600 text-[11px] uppercase tracking-wider font-bold">
                      <th className="py-2 px-3 w-10">#</th>
                      <th className="py-2 px-3">Inquiry ID</th>
                      <th className="py-2 px-3">Couple Names</th>
                      <th className="py-2 px-3">Live Mobile Phone</th>
                      <th className="py-2 px-3">Selected Tier</th>
                      <th className="py-2 px-3 text-right">Expected Fee</th>
                      <th className="py-2 px-3">Registered At</th>
                      <th className="py-2 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {filteredPending.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-slate-400 font-medium">
                          No pending inquiries found matching &ldquo;{searchQuery}&rdquo;.
                        </td>
                      </tr>
                    ) : (
                      filteredPending.map((item, idx) => {
                        const cleanPhone = (item.phone || '').replace(/\D/g, '').slice(-10);
                        return (
                          <tr key={idx} className="hover:bg-amber-50/30 transition-colors">
                            <td className="py-2 px-3 text-slate-400 font-mono text-[10px]">{idx + 1}</td>
                            <td className="py-2 px-3 font-mono font-bold text-slate-900">{item.inquiryId}</td>
                            <td className="py-2 px-3 font-semibold text-slate-900">{item.coupleName}</td>
                            <td className="py-2 px-3 font-mono font-semibold text-slate-700">
                              <div className="flex items-center gap-1.5">
                                <span>{item.phone || 'N/A'}</span>
                                {cleanPhone && (
                                  <a
                                    href={`tel:+91${cleanPhone}`}
                                    className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
                                    title="Call couple"
                                  >
                                    <PhoneCallIcon className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                            </td>
                            <td className="py-2 px-3">
                              <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900">
                                {item.tier}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-right font-extrabold text-slate-900">₹{item.amount.toLocaleString('en-IN')}</td>
                            <td className="py-2 px-3 text-slate-500 text-[10px]">
                              {item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN') : 'N/A'}
                            </td>
                            <td className="py-2 px-3 text-right">
                              {cleanPhone && (
                                <a
                                  href={`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Namaste ${item.coupleName}! Regards from Ek Duje Ke Liye team. We noticed your couple seminar inquiry (${item.inquiryId}) is pending payment of ₹${item.amount}. Please complete payment here: https://ekdujekeliye.in/pay/${item.inquiryId} to confirm your seat.`)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] shadow-2xs transition-colors"
                                >
                                  <WhatsAppIcon className="w-3 h-3" />
                                  <span>Send Reminder</span>
                                </a>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB CONTENT: Unmatched Bank Credits */}
            {activeTab === 'unmatched' && (
              <div className="overflow-x-auto space-y-3">
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center justify-between">
                  <span><strong>{filteredUnmatched.length} direct statement credits</strong> in Vishwas Trading accounts (BOB &amp; Equitas) matching ticket prices awaiting inquiry matching.</span>
                  <span className="font-extrabold text-rose-900">
                    Suspense Sum: ₹{filteredUnmatched.reduce((acc, c) => acc + Number(c.amount || 0), 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-slate-600 text-[11px] uppercase tracking-wider font-bold">
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Receiving Account</th>
                      <th className="py-2 px-3 text-right">Credit Amount</th>
                      <th className="py-2 px-3">Bank UTR / Ref</th>
                      <th className="py-2 px-3">Payer &amp; Narration</th>
                      <th className="py-2 px-3 text-right">Quick Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {filteredUnmatched.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400 font-medium">
                          No unmatched bank credits found matching &ldquo;{searchQuery}&rdquo;.
                        </td>
                      </tr>
                    ) : (
                      filteredUnmatched.map((u, idx) => {
                        const isBob = u.bank.includes('Baroda');
                        return (
                          <tr key={idx} className="hover:bg-rose-50/20 transition-colors">
                            <td className="py-2 px-3 text-slate-600 font-mono text-[11px]">{u.date}</td>
                            <td className="py-2 px-3">
                              <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold ${isBob ? 'bg-amber-100 text-amber-900' : 'bg-teal-100 text-teal-900'}`}>
                                {isBob ? 'Bank of Baroda (...0015)' : 'Equitas Bank (...8494)'}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-right font-extrabold text-slate-900">₹{u.amount.toLocaleString('en-IN')}</td>
                            <td className="py-2 px-3 font-mono font-bold text-slate-800">
                              <div className="flex items-center gap-1">
                                <span>{u.utr}</span>
                                <button
                                  onClick={() => handleCopy(u.utr, 'UTR', `unmatched_utr_${idx}`)}
                                  className="text-slate-300 hover:text-slate-600"
                                  title="Copy UTR"
                                >
                                  {copiedKey === `unmatched_utr_${idx}` ? <CheckIcon className="w-3 h-3 text-emerald-600" /> : <CopyIcon className="w-3 h-3" />}
                                </button>
                              </div>
                            </td>
                            <td className="py-2 px-3 max-w-sm">
                              <div className="font-bold text-slate-900">{u.payer}</div>
                              <div className="text-[10px] text-slate-500 truncate" title={u.particulars}>{u.particulars}</div>
                            </td>
                            <td className="py-2 px-3 text-right">
                              <button
                                onClick={() => {
                                  setActiveTab('pending');
                                  setSearchQuery(u.payer.split(' ')[0] || '');
                                }}
                                className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px]"
                                title="Search pending inquiries for this payer"
                              >
                                Find in Pending
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB CONTENT: Rejected / Voided Inquiries */}
            {activeTab === 'rejected' && (
              <div className="overflow-x-auto space-y-3">
                <div className="p-3 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-700 flex items-center justify-between">
                  <span><strong>{filteredRejected.length} voided / cancelled inquiries</strong> quarantined from recognized revenue (₹0 recognized).</span>
                  <span className="font-extrabold text-slate-800">Excluded from Pipeline</span>
                </div>
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-slate-600 text-[11px] uppercase tracking-wider font-bold">
                      <th className="py-2 px-3 w-10">#</th>
                      <th className="py-2 px-3">Inquiry ID</th>
                      <th className="py-2 px-3">Couple Names</th>
                      <th className="py-2 px-3">Phone</th>
                      <th className="py-2 px-3">Tier</th>
                      <th className="py-2 px-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {filteredRejected.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="py-2 px-3 text-slate-400 font-mono text-[10px]">{idx + 1}</td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">{item.inquiryId}</td>
                        <td className="py-2 px-3 font-semibold text-slate-900">{item.coupleName}</td>
                        <td className="py-2 px-3 font-mono">{item.phone}</td>
                        <td className="py-2 px-3">{item.tier}</td>
                        <td className="py-2 px-3 text-right">
                          <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-800">
                            VOIDED
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ================= SECTION 2: PAYMENT METHOD & RECEIVING ACCOUNT BREAKDOWN ================= */}
          {data.methods && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                    2. Settlement Channel &amp; Payment Gateway Breakdown
                  </h3>
                  <p className="text-xs text-slate-500">Live verified settlement ledger organized by gateway and bank account</p>
                </div>
                <span className="text-xs font-bold text-slate-400">Total Approved: {data.totalTransactions} Couples</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-slate-600 text-[11px] uppercase tracking-wider font-bold">
                      <th className="py-2.5 px-3">Payment Channel</th>
                      <th className="py-2.5 px-3">Settlement Account / Gateway</th>
                      <th className="py-2.5 px-3 text-right">Approved Txns</th>
                      <th className="py-2.5 px-3 text-right">Revenue Received</th>
                      <th className="py-2.5 px-3 text-right">Revenue Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {data.methods.razorpay && (
                      <tr className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-bold text-blue-700">Razorpay Payment Gateway</td>
                        <td className="py-2.5 px-3 text-slate-500">API / Webhook settlement (Dedicated)</td>
                        <td className="py-2.5 px-3 text-right font-semibold">{data.methods.razorpay.count}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-900">₹{data.methods.razorpay.amount.toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-3 text-right font-medium text-slate-500">{data.methods.razorpay.share}%</td>
                      </tr>
                    )}
                    {data.methods.phonepe && (
                      <tr className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-bold text-purple-700">PhonePe TrueUPI</td>
                        <td className="py-2.5 px-3 text-slate-500">prod.trueupi.me / PhonePe QR Gateway</td>
                        <td className="py-2.5 px-3 text-right font-semibold">{data.methods.phonepe.count}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-900">₹{data.methods.phonepe.amount.toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-3 text-right font-medium text-slate-500">{data.methods.phonepe.share}%</td>
                      </tr>
                    )}
                    {data.methods.bank_of_baroda && (
                      <tr className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-bold text-amber-700">Bank of Baroda Direct UPI / QR</td>
                        <td className="py-2.5 px-3 text-slate-500">A/C: <code className="bg-slate-100 px-1 py-0.5 rounded text-[10px]">22670200000015</code> (Vishwas Trading)</td>
                        <td className="py-2.5 px-3 text-right font-semibold">{data.methods.bank_of_baroda.count}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-900">₹{data.methods.bank_of_baroda.amount.toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-3 text-right font-medium text-slate-500">{data.methods.bank_of_baroda.share}%</td>
                      </tr>
                    )}
                    {data.methods.equitas && (
                      <tr className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-bold text-teal-700">Equitas Small Finance Bank</td>
                        <td className="py-2.5 px-3 text-slate-500">A/C: <code className="bg-slate-100 px-1 py-0.5 rounded text-[10px]">209265378494</code> (Vishwas Trading / PhonePe)</td>
                        <td className="py-2.5 px-3 text-right font-semibold">{data.methods.equitas.count}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-900">₹{data.methods.equitas.amount.toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-3 text-right font-medium text-slate-500">{data.methods.equitas.share}%</td>
                      </tr>
                    )}
                    {data.methods.cash && (
                      <tr className="hover:bg-amber-50/40">
                        <td className="py-2.5 px-3 font-bold text-amber-800 flex items-center gap-1.5">
                          <DollarSignIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>Team 100 Ambassador Cash</span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-500">Physical Cash Handover &amp; Ambassador Roster Verified</td>
                        <td className="py-2.5 px-3 text-right font-semibold">{data.methods.cash.count}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-amber-900">₹{data.methods.cash.amount.toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-3 text-right font-medium text-amber-700">{data.methods.cash.share}%</td>
                      </tr>
                    )}
                    <tr className="bg-slate-50/80 font-extrabold text-slate-900 border-t-2 border-slate-300">
                      <td className="py-3 px-3">TOTAL VERIFIED SETTLEMENTS</td>
                      <td className="py-3 px-3 text-slate-500 font-bold">ALL 5 RECEIVING CHANNELS</td>
                      <td className="py-3 px-3 text-right text-emerald-700">{data.totalTransactions}</td>
                      <td className="py-3 px-3 text-right text-emerald-700 text-sm">₹{data.grossRevenue.toLocaleString('en-IN')}</td>
                      <td className="py-3 px-3 text-right">100.0%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= SECTION 3: TICKET TIER & CATEGORY PRICING ================= */}
          {data.tiers && data.tiers.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                    3. Ticket Tier &amp; Category Pricing Breakdown
                  </h3>
                  <p className="text-xs text-slate-500">Live breakdown across VIP, Premium, and Standard seminar zones</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-slate-600 text-[11px] uppercase tracking-wider font-bold">
                      <th className="py-2.5 px-3">Zone / Tier Name</th>
                      <th className="py-2.5 px-3 text-right">Pass Price</th>
                      <th className="py-2.5 px-3 text-right">Approved Passes</th>
                      <th className="py-2.5 px-3 text-right">Approved Revenue</th>
                      <th className="py-2.5 px-3 text-right">Pending Inquiries</th>
                      <th className="py-2.5 px-3 text-right">Pending Potential</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {data.tiers.map((t, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-bold text-slate-900">{t.name}</td>
                        <td className="py-2.5 px-3 text-right text-slate-500">₹{t.unitPrice.toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-3 text-right">
                          <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800">
                            {t.approvedCount}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-emerald-700">₹{t.approvedAmount.toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-3 text-right">
                          <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800">
                            {t.pendingCount}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-medium text-slate-600">₹{t.pendingAmount.toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                    <tr className="bg-slate-50/80 font-extrabold text-slate-900 border-t-2 border-slate-300">
                      <td className="py-3 px-3">TOTAL TIERS</td>
                      <td className="py-3 px-3 text-right text-slate-400">-</td>
                      <td className="py-3 px-3 text-right text-emerald-700">{data.totalTransactions}</td>
                      <td className="py-3 px-3 text-right text-emerald-700 text-sm">₹{data.grossRevenue.toLocaleString('en-IN')}</td>
                      <td className="py-3 px-3 text-right text-amber-700">{data.pendingTransactionsCount}</td>
                      <td className="py-3 px-3 text-right text-amber-700 text-sm">₹{data.pendingAmount.toLocaleString('en-IN')}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= SECTION 4: STRICT ACCOUNTING PRINCIPLES ================= */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs text-xs space-y-2 text-slate-600">
            <h4 className="font-extrabold text-slate-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <span>Strict Financial Accounting Principles &amp; Invariants</span>
            </h4>
            <ul className="list-disc pl-5 space-y-1 text-[11px] text-slate-600">
              <li><strong>Double-Entry Tripartite Matching:</strong> Every approved couple is verified across the authoritative bank statement, gateway callback, and internal immutable payment ledger.</li>
              <li><strong>Strict UTR Idempotency:</strong> Every UPI transaction ID / UTR is uniquely mapped. No duplicate or multi-claim usage is permitted.</li>
              <li><strong>Zero Speculative Revenue (GAAP/IFRS Conservatism):</strong> Unmatched bank credits remain isolated in the suspense ledger until verified against attendee identity. Pending registrations are strictly excluded from recognized revenue.</li>
              <li><strong>Production &amp; Test Isolation:</strong> Direct bank statements and live gateway accounts are strictly segregated from test credentials and fail closed.</li>
            </ul>
          </div>
        </>
      ) : null}
    </div>
  );
};
