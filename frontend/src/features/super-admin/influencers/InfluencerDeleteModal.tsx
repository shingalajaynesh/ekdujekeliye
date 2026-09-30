'use client';

import React from 'react';
import { InfluencerVideoItem } from '../../../types/influencer';
import { Trash2Icon, XIcon } from '../../../components/Icons';

interface InfluencerDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  item: InfluencerVideoItem | null;
  deleting: boolean;
}

export const InfluencerDeleteModal: React.FC<InfluencerDeleteModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  item,
  deleting
}) => {
  if (!isOpen || !item) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4 text-slate-800"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
      >
        <div className="flex items-center justify-between">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center flex-shrink-0">
            <Trash2Icon className="w-5 h-5" />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
            aria-label="Close"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        <div>
          <h3 id="delete-dialog-title" className="text-base font-extrabold text-slate-900">
            Delete Influencer Record?
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            Are you sure you want to remove <strong>{item.name}</strong> from the invitation video list? This action cannot be undone.
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            શું તમે ખરેખર આ ઇન્ફ્લુએન્સર રેકોર્ડ ડિલીટ કરવા માંગો છો?
          </p>
        </div>

        <div className="pt-2 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="px-4 py-2 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {deleting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Deleting...</span>
              </>
            ) : (
              <>
                <Trash2Icon className="w-3.5 h-3.5" />
                <span>Confirm Delete</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
