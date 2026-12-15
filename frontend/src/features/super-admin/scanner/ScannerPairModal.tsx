import React from 'react';
import type { ScannerStationData } from '../../admin/scanner/types';
import { XIcon, CopyIcon } from '../../../components/Icons';

export interface ScannerPairModalProps {
  showPairModal: boolean;
  pairingStation: ScannerStationData | null;
  setShowPairModal: React.Dispatch<React.SetStateAction<boolean>>;
  pairingQrUrl: string;
  pairingFullUrl: string;
  handleCopyPairingUrl: () => Promise<void>;
}

export function ScannerPairModal({ showPairModal, pairingStation, setShowPairModal, pairingQrUrl, pairingFullUrl, handleCopyPairingUrl }: ScannerPairModalProps) {
  return (
    <>
      {/* MODAL 1: Pair Security Guard Phone (Large QR & Copy Link) */}
      {showPairModal && pairingStation && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPairModal(false);
          }}
        >
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 sm:p-6 shadow-2xl space-y-4 text-center animate-in fade-in-50 duration-150 my-auto max-h-[90vh] overflow-y-auto border border-stone-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-rose-600">
                Security Guard Phone Pairing
              </span>
              <button
                type="button"
                onClick={() => setShowPairModal(false)}
                className="text-stone-400 hover:text-stone-700 p-1.5 rounded-xl hover:bg-stone-100 transition-colors cursor-pointer"
                title="Close (Esc)"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-black text-stone-900">
                Garuda #{String(pairingStation.stationNumber).padStart(2, '0')}
              </h3>
              <p className="text-xs text-stone-500 font-medium">
                {pairingStation.gate} &bull; {pairingStation.allowedTiers.join(', ') || 'All Tiers'}
              </p>
            </div>

            {/* QR Code Container */}
            <div className="p-4 bg-stone-50 rounded-2xl border-2 border-stone-200 inline-block shadow-inner">
              {pairingQrUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={pairingQrUrl}
                  alt="Pairing QR"
                  className="w-56 h-56 object-contain mx-auto rounded-lg"
                />
              ) : (
                <div className="w-56 h-56 flex items-center justify-center text-xs text-stone-400">
                  Generating QR...
                </div>
              )}
            </div>

            {/* Station PIN & Guard Phone Display */}
            <div className="bg-amber-50 border border-amber-200/90 rounded-2xl p-3 text-center space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 block">
                Guard Mobile &amp; Security PIN
              </span>
              <div className="flex items-center justify-center gap-4">
                {pairingStation.operatorPhone ? (
                  <div>
                    <span className="text-[10px] text-amber-700 block font-bold">Mobile #</span>
                    <span className="text-sm font-black font-mono tracking-wider text-amber-950 block">
                      {pairingStation.operatorPhone}
                    </span>
                  </div>
                ) : (
                  <div>
                    <span className="text-[10px] text-amber-700 block font-bold">Mobile #</span>
                    <span className="text-xs text-rose-600 block font-bold">
                      Not Assigned
                    </span>
                  </div>
                )}
                <div className="border-l border-amber-200 pl-4">
                  <span className="text-[10px] text-amber-700 block font-bold">PIN</span>
                  <span className="text-xl font-black font-mono tracking-widest text-amber-950 block">
                    {pairingStation.pin || '----'}
                  </span>
                </div>
              </div>
              <span className="text-[10px] text-amber-700 block pt-0.5">
                Guard can enter their mobile &amp; PIN directly at <span className="font-mono font-bold">/0703/garuda</span>
              </span>
            </div>

            <p className="text-[11px] text-stone-600 leading-snug">
              Have the security guard scan this QR code or open the link below. It opens the gate login screen where they must enter their 4-digit PIN to unlock.
            </p>

            {/* Direct Copy URL Strip */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block text-left">
                Guard Login Link (Opens Login Screen Only):
              </span>
              <div className="flex gap-1.5 items-center">
                <input
                  type="text"
                  readOnly
                  value={pairingFullUrl}
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                  className="flex-1 bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-2 text-[11px] font-mono text-stone-800 truncate"
                />
                <button
                  type="button"
                  onClick={handleCopyPairingUrl}
                  className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white font-extrabold rounded-xl text-xs flex items-center gap-1 transition-all cursor-pointer shadow-xs whitespace-nowrap"
                >
                  <CopyIcon className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
