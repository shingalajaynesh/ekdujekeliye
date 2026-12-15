import React from 'react';
import type { OrganizerAgreement } from '../../../services/admin/organizerAgreementApi';

export interface OrganizerAgreementsListProps {
  loading: boolean;
  agreements: OrganizerAgreement[];
  openCreateModal: () => void;
  setSelectedAgreementForSig: React.Dispatch<React.SetStateAction<OrganizerAgreement | null>>;
  handleCopyLink: (code: string) => void;
  handleWhatsAppShare: (item: OrganizerAgreement) => void;
  openEditModal: (item: OrganizerAgreement) => void;
  handleDelete: (id: string, name: string) => Promise<void>;
}

export function OrganizerAgreementsList({ loading, agreements, openCreateModal, setSelectedAgreementForSig, handleCopyLink, handleWhatsAppShare, openEditModal, handleDelete }: OrganizerAgreementsListProps) {
  return (
    <>
      {/* Agreements Table / Cards */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-stone-200">
          <div className="w-8 h-8 border-3 border-rose-800 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-stone-500 text-xs sm:text-sm font-medium">Loading agreements...</p>
        </div>
      ) : agreements.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-stone-200 space-y-3">
          <div className="w-12 h-12 bg-rose-50 text-rose-800 rounded-full flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h3 className="text-base font-bold text-stone-800">No Organizer Agreements Found</h3>
          <p className="text-stone-500 text-xs max-w-md mx-auto">
            Create an agreement link for upcoming events or adjust search filter.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold rounded-xl shadow-xs"
          >
            + Create First Agreement
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {agreements.map((item) => (
            <div
              key={item._id}
              className="bg-white rounded-2xl border border-stone-200/90 hover:border-rose-300 p-4 sm:p-5 shadow-xs transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              {/* Main Info */}
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold bg-stone-100 text-stone-700 px-2 py-0.5 rounded-md border border-stone-200">
                    {item.agreementCode}
                  </span>

                  {item.status === 'AGREED' ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                      Signed & Agreed
                    </span>
                  ) : item.status === 'VIEWED' ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-blue-100 text-blue-800 border border-blue-200 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                      Viewed ({item.viewCount}x)
                    </span>
                  ) : item.status === 'SENT' ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
                      Sent (Unopened)
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-stone-100 text-stone-600 border border-stone-200">
                      Draft
                    </span>
                  )}

                  <span className="text-xs text-stone-400">
                    Created {item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN') : ''}
                  </span>
                </div>

                <div>
                  <h3 className="text-base sm:text-lg font-bold text-stone-900 truncate">
                    {item.programName} — <span className="text-rose-800">{item.eventCity}</span>
                  </h3>
                  <p className="text-xs text-stone-600 font-medium">
                    Organizer: <strong className="text-stone-800">{item.organizerName}</strong>
                    {item.organizerRepresentative && ` (${item.organizerRepresentative})`}
                    {item.organizerPhone && ` • ${item.organizerPhone}`}
                  </p>
                </div>

                <div className="flex items-center gap-3 text-xs text-stone-500 flex-wrap">
                  <span>Date: {item.eventDate} ({item.eventTime})</span>
                  <span>Venue: {item.eventVenue}</span>
                  <span className="font-semibold text-rose-800">
                    Fee: ₹{Number(item.manishVaghasiyaFee || 0).toLocaleString('en-IN')}
                  </span>
                  <span>
                    Adv: <strong className="text-emerald-700">₹{Number(item.advancePayment || 0).toLocaleString('en-IN')}</strong>
                  </span>
                  <span>
                    Bal: <strong className="text-rose-700">₹{Number(item.remainingPayment || 0).toLocaleString('en-IN')}</strong>
                  </span>
                </div>

                {/* If Agreed: Signatory details */}
                {item.status === 'AGREED' && (
                  <div className="mt-2 p-2.5 bg-emerald-50 border border-emerald-200/80 rounded-xl text-xs flex items-center justify-between gap-2">
                    <div className="text-emerald-900">
                      Signed by: <strong>{item.agreedSignatoryName}</strong> ({item.agreedSignatoryDesignation})
                      {item.agreedAt && ` on ${new Date(item.agreedAt).toLocaleString('en-IN')}`}
                    </div>
                    {item.agreedSignatorySignature && (
                      <button
                        type="button"
                        onClick={() => setSelectedAgreementForSig(item)}
                        className="text-emerald-700 font-bold hover:underline flex-shrink-0"
                      >
                        View Signature
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 flex-wrap self-end lg:self-center border-t lg:border-t-0 pt-3 lg:pt-0 w-full lg:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => handleCopyLink(item.agreementCode)}
                  className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-bold transition-colors flex items-center gap-1"
                  title="Copy shareable link"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  Copy Link
                </button>

                <button
                  type="button"
                  onClick={() => handleWhatsAppShare(item)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1 shadow-xs"
                  title="Share directly via WhatsApp"
                >
                  WhatsApp
                </button>

                <a
                  href={`/organizer-agreement/${item.agreementCode}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 rounded-lg text-xs font-bold transition-colors flex items-center gap-1"
                >
                  Open Form ↗
                </a>

                <button
                  type="button"
                  onClick={() => openEditModal(item)}
                  className="px-2.5 py-1.5 text-stone-500 hover:text-stone-800 hover:bg-stone-100 rounded-lg text-xs font-semibold"
                  title="Edit parameters"
                >
                  Edit
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(item._id, item.organizerName)}
                  className="px-2.5 py-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg text-xs font-semibold"
                  title="Delete"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
