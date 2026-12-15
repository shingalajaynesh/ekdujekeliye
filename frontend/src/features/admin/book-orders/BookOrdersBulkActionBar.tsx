import React from 'react';
import type { BookOrder } from '../../../types/book';
import { PrinterIcon, TruckIcon, CheckCircleIcon, RefreshCwIcon } from '../../../components/Icons';

export interface BookOrdersBulkActionBarProps {
  selectedOrderIds: string[];
  setPrintScope: React.Dispatch<React.SetStateAction<"selected" | "unprinted" | "current_page">>;
  setIsPrintHubOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isSuperAdmin: boolean;
  allPageOrders: BookOrder[];
  setBulkNandanInitialOrders: React.Dispatch<React.SetStateAction<BookOrder[]>>;
  setIsBulkNandanOpen: React.Dispatch<React.SetStateAction<boolean>>;
  canFulfillOrders: boolean;
  handleTogglePrintStatus: (orderIds: string[], isPrinted: boolean) => Promise<void>;
  setSelectedOrderIds: React.Dispatch<React.SetStateAction<string[]>>;
}

export function BookOrdersBulkActionBar({ selectedOrderIds, setPrintScope, setIsPrintHubOpen, isSuperAdmin, allPageOrders, setBulkNandanInitialOrders, setIsBulkNandanOpen, canFulfillOrders, handleTogglePrintStatus, setSelectedOrderIds }: BookOrdersBulkActionBarProps) {
  return (
    <>
      {/* Canonical Bulk Action Bar (When Orders are Selected) */}
      {selectedOrderIds.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in">
          <div className="text-xs font-bold text-rose-950 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-rose-600" />
            <span>
              {selectedOrderIds.length} ઓર્ડર પસંદ કરેલ ({selectedOrderIds.length} લેબલ &bull; 4&times;6")
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setPrintScope('selected');
                setIsPrintHubOpen(true);
              }}
              className="px-3.5 py-2 bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-1.5 transition-colors"
              title="Open 4x6 shipping label print options for selected orders"
            >
              <PrinterIcon className="w-3.5 h-3.5" />
              <span>4&times;6 પ્રિન્ટ / PDF સેટિંગ્સ</span>
            </button>

            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => {
                  const selectedPaid = allPageOrders.filter(
                    (o) => selectedOrderIds.includes(o.orderId) && o.payment?.status === 'captured'
                  );
                  setBulkNandanInitialOrders(selectedPaid);
                  setIsBulkNandanOpen(true);
                }}
                className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                title="Assign Nandan Courier tracking numbers to all selected orders"
              >
                <TruckIcon className="w-3.5 h-3.5" />
                <span>Nandan Courier ડિસ્પેચ ({selectedOrderIds.length})</span>
              </button>
            )}

            {canFulfillOrders && (
              <>
                <button
                  type="button"
                  onClick={() => handleTogglePrintStatus(selectedOrderIds, true)}
                  className="px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-1 transition-colors"
                  title="Mark all selected orders as Printed"
                >
                  <CheckCircleIcon className="w-3.5 h-3.5" />
                  <span>પ્રિન્ટેડ માર્ક કરો</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleTogglePrintStatus(selectedOrderIds, false)}
                  className="px-3 py-2 bg-white border border-stone-300 hover:bg-stone-50 text-stone-700 font-bold text-xs rounded-xl cursor-pointer inline-flex items-center gap-1 transition-colors"
                  title="પ્રિન્ટરમાં ખામી થઈ હોય તો ફરી પ્રિન્ટ બાકી કતારમાં લાવો"
                >
                  <RefreshCwIcon className="w-3.5 h-3.5 text-stone-500" />
                  <span>ફરી પ્રિન્ટ બાકી કરો</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setSelectedOrderIds([])}
              className="px-3 py-2 bg-white border border-stone-300 hover:bg-stone-50 text-stone-600 font-bold text-xs rounded-xl cursor-pointer transition-colors"
            >
              પસંદગી રદ
            </button>
          </div>
        </div>
      )}
    </>
  );
}
