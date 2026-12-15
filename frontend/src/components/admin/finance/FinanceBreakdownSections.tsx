'use client';

import { DollarSignIcon } from '../../Icons';
import React from 'react';
import { FinanceOverviewData } from '../../../types/finance';

/** Finance page sections 2-4: payment methods and receiving accounts, tiers, accounting rules. */
export const FinanceBreakdownSections = ({ data }: { data: FinanceOverviewData }) => {
  // SECTION 2: PAYMENT METHOD & RECEIVING ACCOUNT BREAKDOWN
  return (
    <>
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
  );
};
