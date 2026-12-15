import React from 'react';
import { XIcon } from '../../../components/Icons';
import { ScannerPage } from '../../admin/scanner/ScannerPage';

export interface ScannerCameraTestModalProps {
  showTestCamera: boolean;
  setShowTestCamera: React.Dispatch<React.SetStateAction<boolean>>;
}

export function ScannerCameraTestModal({ showTestCamera, setShowTestCamera }: ScannerCameraTestModalProps) {
  return (
    <>
      {/* MODAL 4: Camera Viewfinder Test Modal */}
      {showTestCamera && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-3 sm:p-5">
          <div className="bg-[#FAF9F6] rounded-3xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-4 sm:p-5 shadow-2xl space-y-3 relative">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase text-rose-700">
                Super Admin Test Viewfinder
              </span>
              <button
                type="button"
                onClick={() => setShowTestCamera(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-full hover:bg-stone-200"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <ScannerPage />
          </div>
        </div>
      )}
    </>
  );
}
