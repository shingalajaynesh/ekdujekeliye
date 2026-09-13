'use client';

import React from 'react';
import { AlertTriangleIcon, DownloadIcon } from '../../../../components/Icons';
import { ArchivedViewerState } from '../types';

interface ArchivedDriveModalProps {
  archivedViewer: ArchivedViewerState;
  onClose: () => void;
}

export const ArchivedDriveModal: React.FC<ArchivedDriveModalProps> = ({
  archivedViewer,
  onClose
}) => {
  if (!archivedViewer.isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-500 animate-pulse" />
            <span className="font-bold text-sm text-white">
              Archived Original — {archivedViewer.registrationId}
            </span>
            <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-sky-950 text-sky-400 border border-sky-800">
              Google Drive Private Archive
            </span>
          </div>
          <div className="flex items-center gap-2">
            {archivedViewer.driveUrl && (
              <a
                href={archivedViewer.driveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded-lg cursor-pointer flex items-center gap-1.5 transition-colors shadow-xs"
              >
                <span>Open in Drive</span>
                <span>↗</span>
              </a>
            )}
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white px-2.5 py-1 text-sm font-bold rounded-lg hover:bg-slate-800 cursor-pointer flex items-center gap-1"
            >
              <span>Close</span>
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-[420px] flex items-center justify-center p-6 bg-slate-950/50">
          {archivedViewer.loading ? (
            <div className="flex flex-col items-center gap-2 text-slate-400 text-xs">
              <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
              <span>Locating Google Drive archive...</span>
            </div>
          ) : archivedViewer.error ? (
            <div className="text-center p-6 bg-rose-950/40 border border-rose-800/60 rounded-xl text-rose-300 max-w-md">
              <AlertTriangleIcon className="w-8 h-8 text-rose-400 mx-auto mb-2" />
              <h4 className="font-bold text-sm text-rose-200 mb-1">Archived Original Unavailable</h4>
              <p className="text-xs text-rose-400">{archivedViewer.error}</p>
            </div>
          ) : archivedViewer.isAppsScriptConfigured && archivedViewer.viewerUrl.startsWith('https://script.google.com') ? (
            <iframe
              src={archivedViewer.viewerUrl}
              title={`Archived Photo ${archivedViewer.registrationId}`}
              className="w-full h-[650px] border-0 rounded-xl bg-transparent"
              sandbox="allow-scripts allow-same-origin allow-popups"
            />
          ) : (
            <div className="flex flex-col items-center justify-center max-w-lg w-full bg-slate-900/90 border border-slate-700/60 rounded-2xl p-8 text-center shadow-xl">
              <div className="w-16 h-16 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center mb-4 text-sky-400">
                <svg className="w-9 h-9" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM19 18H6c-2.21 0-4-1.79-4-4 0-2.05 1.53-3.76 3.56-3.97l1.07-.11.5-.95C8.08 7.14 9.94 6 12 6c2.62 0 4.88 1.86 5.39 4.43l.3 1.5 1.53.11c1.56.1 2.78 1.41 2.78 2.96 0 1.65-1.35 3-3 3z"/>
                </svg>
              </div>
              <h3 className="text-lg font-bold text-white mb-1">
                {archivedViewer.filename || `Photo ${archivedViewer.registrationId}`}
              </h3>
              <p className="text-xs text-slate-400 mb-6">
                Registration ID: <span className="font-mono text-sky-400 font-semibold">{archivedViewer.registrationId}</span> • Securely archived in Google Drive
              </p>
              <div className="flex flex-col sm:flex-row gap-3 w-full justify-center">
                {archivedViewer.driveUrl && (
                  <a
                    href={archivedViewer.driveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-2.5 bg-sky-600 hover:bg-sky-500 text-white text-sm font-bold rounded-xl cursor-pointer flex items-center justify-center gap-2 transition-all shadow-md hover:shadow-sky-500/20 active:scale-95"
                  >
                    <span>Open Original in Google Drive</span>
                    <span>↗</span>
                  </a>
                )}
                <a
                  href={`/api/admin/media/${encodeURIComponent(archivedViewer.registrationId)}/download`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 text-sm font-bold rounded-xl cursor-pointer flex items-center justify-center gap-2 transition-all active:scale-95"
                >
                  <DownloadIcon className="w-4 h-4" />
                  <span>Download Original</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
