import React from 'react';
import type { AdminBookOrdersResponse } from '../../../services/admin/bookOrdersAdminApi';
import type { BookOrder } from '../../../types/book';
import { BookOrderMobileCardList } from './components/BookOrderMobileCardList';
import { buildBookWhatsAppUrl } from './bookOrderShared';
import { BookOrdersDesktopTable } from './BookOrdersDesktopTable';
import { ChevronLeftIcon, ChevronRightIcon } from '../../../components/Icons';

export interface BookOrdersListSectionProps {
  loading: boolean;
  data: AdminBookOrdersResponse | null;
  searchQuery: string;
  statusFilter: string;
  setStatusFilter: React.Dispatch<React.SetStateAction<string>>;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  dateRange: string;
  setLocalSearch: React.Dispatch<React.SetStateAction<string>>;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  setDateRange: React.Dispatch<React.SetStateAction<string>>;
  setStartDate: React.Dispatch<React.SetStateAction<string>>;
  setEndDate: React.Dispatch<React.SetStateAction<string>>;
  sortBy: "createdAt" | "orderId" | "customerName" | "city" | "amount" | "status" | "print";
  handleSortToggle: (field: "createdAt" | "orderId" | "customerName" | "city" | "amount" | "status" | "print") => void;
  sortOrder: "asc" | "desc";
  selectedOrderIds: string[];
  handleToggleSelectOrder: (orderId: string) => void;
  copyToClipboard: (text: string, id: string, customToast?: string | undefined) => Promise<void>;
  setWhatsappModalOrder: React.Dispatch<React.SetStateAction<BookOrder | null>>;
  openFulfillModal: (order: BookOrder) => void;
  setPrintOrder: React.Dispatch<React.SetStateAction<BookOrder | null>>;
  handleTogglePrintStatus: (orderIds: string[], isPrinted: boolean) => Promise<void>;
  handleDiscardDraft: (order: BookOrder) => Promise<void>;
  canFulfillOrders: boolean;
  isAllPageSelected: boolean;
  handleSelectAllOnPage: () => void;
  paginationTotal: number;
  showingFrom: number;
  showingTo: number;
  paginationTotalPages: number;
  paginationPage: number;
  isSearching: boolean;
}

export function BookOrdersListSection({ loading, data, searchQuery, statusFilter, setStatusFilter, setPage, dateRange, setLocalSearch, setSearchQuery, setDateRange, setStartDate, setEndDate, sortBy, handleSortToggle, sortOrder, selectedOrderIds, handleToggleSelectOrder, copyToClipboard, setWhatsappModalOrder, openFulfillModal, setPrintOrder, handleTogglePrintStatus, handleDiscardDraft, canFulfillOrders, isAllPageSelected, handleSelectAllOnPage, paginationTotal, showingFrom, showingTo, paginationTotalPages, paginationPage, isSearching }: BookOrdersListSectionProps) {
  return (
    <>
      {/* Orders List (Mobile Cards < lg, Desktop Table >= lg) */}
      <div className="bg-white rounded-2xl border border-stone-200/90 shadow-2xs overflow-hidden">
        {loading && !data ? (
          <div className="p-12 text-center text-xs font-semibold text-stone-500 space-y-2">
            <div className="w-6 h-6 border-2 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p>ઓર્ડર ડેટા લોડ થઈ રહ્યો છે...</p>
          </div>
        ) : !data || data.orders.length === 0 ? (
          <div className="p-10 text-center text-xs font-medium text-stone-500 space-y-3">
            <p>
              {searchQuery
                ? `"${searchQuery}" માટે કોઈ પુસ્તક ઓર્ડર મળ્યો નથી.`
                : 'કોઈ પુસ્તક ઓર્ડર મળ્યો નથી.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {searchQuery && statusFilter !== 'all' && statusFilter !== 'archived' && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('payment_pending');
                    setPage(1);
                  }}
                  className="px-3.5 py-2 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-xl cursor-pointer"
                >
                  પેમેન્ટ બાકી લીડ્સમાં શોધો
                </button>
              )}
              {(searchQuery || statusFilter !== 'paid' || dateRange !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalSearch('');
                    setSearchQuery('');
                    setStatusFilter('paid');
                    setDateRange('all');
                    setStartDate('');
                    setEndDate('');
                    setPage(1);
                  }}
                  className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold rounded-xl cursor-pointer"
                >
                  બધા ફિલ્ટર સાફ કરો (Reset Filters)
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Mobile Sort Controls (< lg) */}
            <div className="lg:hidden px-3.5 py-2.5 bg-stone-50 border-b border-stone-200 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar text-[11px]">
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-bold text-stone-500">Sort:</span>
                {([
                  { key: 'createdAt', label: 'તારીખ' },
                  { key: 'orderId', label: 'Order ID' },
                  { key: 'customerName', label: 'નામ (A-Z)' },
                  { key: 'city', label: 'શહેર (A-Z)' },
                  { key: 'amount', label: 'રકમ / બુક' },
                  { key: 'status', label: 'સ્ટેટસ' },
                  { key: 'print', label: 'પ્રિન્ટ' }
                ] as const).map((opt) => {
                  const active = sortBy === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handleSortToggle(opt.key)}
                      className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap cursor-pointer inline-flex items-center gap-1 border transition-colors ${
                        active
                          ? 'bg-rose-700 text-white border-rose-700'
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <span className="font-mono">{sortOrder === 'asc' ? '↑' : '↓'}</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mobile & Tablet Card List */}
            <BookOrderMobileCardList
              orders={data.orders}
              selectedOrderIds={selectedOrderIds}
              onToggleSelect={handleToggleSelectOrder}
              onCopy={(txt, lbl) => copyToClipboard(txt, txt, lbl)}
              onOpenWhatsAppModal={(ord) => setWhatsappModalOrder(ord)}
              onOpenFulfillModal={openFulfillModal}
              onOpenPrintModal={(ord) => setPrintOrder(ord)}
              onTogglePrintStatus={handleTogglePrintStatus}
              onDiscardDraft={handleDiscardDraft}
              canFulfill={canFulfillOrders}
              getWhatsAppPaymentPendingUrl={(ord) => buildBookWhatsAppUrl('PAYMENT_PENDING', ord)}
              getWhatsAppStatusUrl={(ord) =>
                buildBookWhatsAppUrl(
                  ord.fulfillment?.status === 'delivered'
                    ? 'ORDER_DELIVERED'
                    : ord.fulfillment?.status === 'shipped'
                      ? 'ORDER_DISPATCHED'
                      : 'ORDER_CONFIRMED',
                  ord
                )
              }
            />

            <BookOrdersDesktopTable
              isAllPageSelected={isAllPageSelected}
              handleSelectAllOnPage={handleSelectAllOnPage}
              sortBy={sortBy}
              sortOrder={sortOrder}
              handleSortToggle={handleSortToggle}
              data={data}
              selectedOrderIds={selectedOrderIds}
              handleToggleSelectOrder={handleToggleSelectOrder}
              copyToClipboard={copyToClipboard}
              setWhatsappModalOrder={setWhatsappModalOrder}
              handleTogglePrintStatus={handleTogglePrintStatus}
              canFulfillOrders={canFulfillOrders}
              handleDiscardDraft={handleDiscardDraft}
              openFulfillModal={openFulfillModal}
              setPrintOrder={setPrintOrder}
            />

            {/* Pagination Footer */}
            {paginationTotal > 0 && (
              <div className="px-4 py-3 border-t border-stone-200 bg-stone-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                <span className="text-stone-600 font-medium">
                  Showing <strong className="font-mono text-stone-900">{showingFrom}–{showingTo}</strong> of{' '}
                  <strong className="font-mono text-stone-900">{paginationTotal}</strong> orders
                </span>
                {paginationTotalPages > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={paginationPage <= 1 || isSearching}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="min-h-[38px] px-3 py-1.5 bg-white border border-stone-200 hover:bg-stone-100 text-stone-800 font-bold rounded-xl inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ChevronLeftIcon className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>
                    <span className="px-2.5 font-mono font-bold text-stone-700">
                      {paginationPage} / {paginationTotalPages}
                    </span>
                    <button
                      type="button"
                      disabled={paginationPage >= paginationTotalPages || isSearching}
                      onClick={() => setPage((p) => Math.min(paginationTotalPages, p + 1))}
                      className="min-h-[38px] px-3 py-1.5 bg-white border border-stone-200 hover:bg-stone-100 text-stone-800 font-bold rounded-xl inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <span>Next</span>
                      <ChevronRightIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
