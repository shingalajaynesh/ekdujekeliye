'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '../../config';
import { apiClient } from '../../services/apiClient';
import { DollarSignIcon, DownloadIcon, RefreshCwIcon } from '../Icons';
import { FinanceOverviewData } from '../../types/finance';
import toast from 'react-hot-toast';
import { FinanceTransactionsSection } from './finance/FinanceTransactionsSection';
import { FinanceBreakdownSections } from './finance/FinanceBreakdownSections';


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

          <FinanceTransactionsSection data={data} />

          <FinanceBreakdownSections data={data} />
        </>
      ) : null}
    </div>
  );
};
