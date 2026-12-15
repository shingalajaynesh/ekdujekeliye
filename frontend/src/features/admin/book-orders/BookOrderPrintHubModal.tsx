import React from 'react';
import type { BookOrder } from '../../../types/book';
import { PrinterIcon, XIcon } from '../../../components/Icons';

export interface BookOrderPrintHubModalProps {
  isPrintHubOpen: boolean;
  setIsPrintHubOpen: React.Dispatch<React.SetStateAction<boolean>>;
  selectedOrderIds: string[];
  setPrintScope: React.Dispatch<React.SetStateAction<"selected" | "unprinted" | "current_page">>;
  printScope: "selected" | "unprinted" | "current_page";
  stats: { totalOrders: number; archivedDrafts: number; totalCapturedOrders: number; paymentPending: number; unprinted: number; printed: number; totalRevenue: number | undefined; needsDispatch: number; shipped: number; delivered: number; };
  allPagePaidOrders: BookOrder[];
  modalTargetCount: number;
  modalPagesNeeded: number;
  autoMarkPrinted: boolean;
  setAutoMarkPrinted: React.Dispatch<React.SetStateAction<boolean>>;
  isPreparingPrint: boolean;
  handleExecutePrintHub: () => Promise<void>;
}

export function BookOrderPrintHubModal({ isPrintHubOpen, setIsPrintHubOpen, selectedOrderIds, setPrintScope, printScope, stats, allPagePaidOrders, modalTargetCount, modalPagesNeeded, autoMarkPrinted, setAutoMarkPrinted, isPreparingPrint, handleExecutePrintHub }: BookOrderPrintHubModalProps) {
  return (
    <>
      {/* Print & PDF Download Hub Modal */}
      {isPrintHubOpen && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in" onClick={() => setIsPrintHubOpen(false)}>
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92dvh] shadow-2xl border border-stone-200 overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-800 flex items-center justify-center shadow-2xs">
                  <PrinterIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-stone-900 text-sm sm:text-base">
                    4&times;6 ઇંચ શિપિંગ લેબલ પ્રિન્ટ &amp; PDF ડાઉનલોડ
                  </h3>
                  <p className="text-xs text-stone-500 font-medium mt-0.5">
                    સ્ટાન્ડર્ડ Amazon સાઇઝ: 4 &times; 6 ઇંચ (101.6 &times; 152.4 mm) &bull; 1 લેબલ પ્રતિ પેજ
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPrintHubOpen(false)}
                className="w-8 h-8 rounded-full bg-white border border-stone-200 flex items-center justify-center text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto max-h-[75vh] text-xs">
              {/* Step 1: Select Scope */}
              <div>
                <label className="block font-bold text-stone-800 mb-2">
                  1. કયા ઓર્ડર પ્રિન્ટ કરવા છે? (Scope Selection)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={selectedOrderIds.length === 0}
                    onClick={() => setPrintScope('selected')}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${printScope === 'selected'
                      ? 'border-rose-700 bg-rose-50 text-rose-950 ring-2 ring-rose-700/20'
                      : selectedOrderIds.length === 0
                        ? 'border-stone-200 bg-stone-50 text-stone-400 opacity-60 cursor-not-allowed'
                        : 'border-stone-200 bg-white hover:border-stone-300 text-stone-700'
                      }`}
                  >
                    <span className="font-bold block text-xs">પસંદ કરેલા ઓર્ડર</span>
                    <span className="text-[11px] font-mono mt-0.5 block font-bold">
                      {selectedOrderIds.length > 0 ? `${selectedOrderIds.length} ઓર્ડર` : '0 પસંદ (નીચેથી પસંદ કરો)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPrintScope('unprinted')}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${printScope === 'unprinted'
                      ? 'border-amber-600 bg-amber-50 text-amber-950 ring-2 ring-amber-600/20'
                      : 'border-stone-200 bg-white hover:border-stone-300 text-stone-700'
                      }`}
                  >
                    <span className="font-bold block text-xs">તમામ પ્રિન્ટ બાકી</span>
                    <span className="text-[11px] font-mono mt-0.5 block font-bold text-amber-800">
                      {stats.unprinted || 0} ઓર્ડર (Global)
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPrintScope('current_page')}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${printScope === 'current_page'
                      ? 'border-stone-800 bg-stone-100 text-stone-950 ring-2 ring-stone-800/20'
                      : 'border-stone-200 bg-white hover:border-stone-300 text-stone-700'
                      }`}
                  >
                    <span className="font-bold block text-xs">વર્તમાન પેજ (પેઇડ)</span>
                    <span className="text-[11px] font-mono mt-0.5 block font-bold text-stone-600">
                      {allPagePaidOrders.length} ઓર્ડર
                    </span>
                  </button>
                </div>
              </div>

              {/* Step 2: Fixed 4x6 Shipping Label Format */}
              <div>
                <label className="block font-bold text-stone-800 mb-2">
                  2. લેબલ પેપર સાઇઝ (Label Format)
                </label>
                <div className="p-3.5 rounded-xl border border-rose-700 bg-rose-50/70 text-rose-950 flex items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-xs">4 &times; 6 ઇંચ શિપિંગ લેબલ</span>
                      <span className="px-1.5 py-0.5 bg-rose-200/70 text-rose-950 rounded text-[10px] font-bold font-mono">
                        101.6 &times; 152.4 mm (4&Prime; &times; 6&Prime;)
                      </span>
                    </div>
                    <p className="text-[11px] text-rose-900/80 leading-snug">
                      સ્ટાન્ડર્ડ Amazon / થર્મલ કુરિયર લેબલ સાઇઝ (~100 &times; 150 mm). દરેક ઓર્ડર માટે અલગ 1 લેબલ પ્રિન્ટ થશે.
                    </p>
                  </div>
                  <div className="w-9 h-12 border-2 border-rose-800 rounded-md flex flex-col justify-between p-1 shrink-0 bg-white">
                    <div className="h-1.5 bg-rose-800 rounded-xs" />
                    <div className="h-4 border border-rose-300 rounded-xs" />
                    <div className="h-1.5 bg-stone-300 rounded-xs" />
                  </div>
                </div>
              </div>

              {/* Step 3: Calculation & Summary Box */}
              <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="text-stone-500 block text-[11px] font-medium">ગણતરી (Calculation):</span>
                  <div className="font-extrabold text-stone-900 text-xs sm:text-sm mt-0.5">
                    {modalTargetCount} ઓર્ડર &bull; 4&times;6&Prime; લેબલ (1 પ્રતિ પેજ)
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-stone-500 block text-[11px] font-medium">જરૂરી 4&times;6 લેબલ:</span>
                  <span className="font-mono text-base font-black text-rose-700">
                    {modalPagesNeeded} લેબલ
                  </span>
                </div>
              </div>

              {/* Step 4: Auto-mark printed toggle */}
              <div className="flex items-center gap-2 p-3 bg-white border border-stone-200 rounded-xl">
                <input
                  type="checkbox"
                  id="autoMarkPrinted"
                  checked={autoMarkPrinted}
                  onChange={(e) => setAutoMarkPrinted(e.target.checked)}
                  className="w-4 h-4 rounded border-stone-300 text-rose-700 focus:ring-rose-600 cursor-pointer"
                />
                <label htmlFor="autoMarkPrinted" className="text-xs font-semibold text-stone-800 cursor-pointer">
                  પ્રિન્ટ / PDF ડાઉનલોડ થયા પછી આપોઆપ 'પ્રિન્ટેડ' તરીકે માર્ક કરો
                </label>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 sm:p-5 border-t border-stone-200 bg-stone-50 flex items-center justify-between gap-2">
              <span className="text-[11px] text-stone-500 hidden sm:inline">
                પ્રિન્ટ ડાયલોગમાં 'Save as PDF' પસંદ કરીને PDF ડાઉનલોડ કરી શકો છો.
              </span>
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => setIsPrintHubOpen(false)}
                  className="px-4 py-2 bg-white border border-stone-300 text-stone-700 font-bold text-xs rounded-xl cursor-pointer hover:bg-stone-50"
                >
                  કેન્સલ
                </button>
                <button
                  type="button"
                  disabled={isPreparingPrint || modalTargetCount === 0}
                  onClick={handleExecutePrintHub}
                  className="px-5 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-2 transition-all disabled:opacity-50"
                >
                  <PrinterIcon className="w-4 h-4" />
                  <span>
                    {isPreparingPrint
                      ? 'તૈયાર થઈ રહ્યું છે...'
                      : modalTargetCount > 0
                        ? `4×6 પ્રિન્ટ / PDF (${modalTargetCount} લેબલ)`
                        : '4×6 પ્રિન્ટ / PDF'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
