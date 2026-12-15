import React from 'react';
import type { OrganizerAgreement } from '../../../services/admin/organizerAgreementApi';

export interface OrganizerAgreementSignatureModalProps {
  selectedAgreementForSig: OrganizerAgreement | null;
  setSelectedAgreementForSig: React.Dispatch<React.SetStateAction<OrganizerAgreement | null>>;
}

export function OrganizerAgreementSignatureModal({ selectedAgreementForSig, setSelectedAgreementForSig }: OrganizerAgreementSignatureModalProps) {
  return (
    <>
      {/* VIEW DIGITAL SIGNATURE MODAL */}
      {selectedAgreementForSig && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                Captured Digital Signature
              </h3>
              <button
                type="button"
                onClick={() => setSelectedAgreementForSig(null)}
                className="w-7 h-7 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-500 hover:text-stone-800 flex items-center justify-center transition-colors"
                aria-label="Close"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600">
              <div>
                Signatory: <strong className="text-slate-900">{selectedAgreementForSig.agreedSignatoryName}</strong>
              </div>
              <div>
                Designation: <strong className="text-slate-900">{selectedAgreementForSig.agreedSignatoryDesignation}</strong>
              </div>
              <div>
                Signed At: <strong className="text-slate-900">
                  {selectedAgreementForSig.agreedAt ? new Date(selectedAgreementForSig.agreedAt).toLocaleString('en-IN') : 'N/A'}
                </strong>
              </div>
              {selectedAgreementForSig.agreedIpAddress && (
                <div className="font-mono text-[11px] text-slate-400">
                  IP: {selectedAgreementForSig.agreedIpAddress}
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedAgreementForSig.agreedSignatorySignature}
                alt="Signature"
                className="max-h-28 w-auto object-contain"
              />
            </div>

            <button
              type="button"
              onClick={() => setSelectedAgreementForSig(null)}
              className="w-full py-2 bg-slate-900 text-white rounded-xl text-xs font-bold"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
