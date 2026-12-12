'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import {
  CameraIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  LinkIcon,
  SearchIcon,
  WhatsappIcon,
  XIcon
} from '../../../../components/Icons';
import { registrationsApi } from '../../../../services/admin/registrationsApi';
import { Submission } from '../../../../types';
import { Program } from '../../../../types/event';
import {
  copyTextSafely,
  getBestContactPhone,
  getCoupleContactInfo,
  getMissingPhotoWhatsAppUrl,
  getPhotoUploadPageUrl
} from '../types';

interface PhotoLinksModalProps {
  isOpen: boolean;
  onClose: () => void;
  programId: string;
  programs: Program[];
}

export const PhotoLinksModal: React.FC<PhotoLinksModalProps> = ({
  isOpen,
  onClose,
  programId,
  programs
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<Submission[]>([]);
  const [scopeFilter, setScopeFilter] = useState<'approved' | 'all'>('approved');
  const [search, setSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const activeProgramName = useMemo(() => {
    if (!programId || programId === 'all') return 'All Seminar Events';
    return programs.find((p) => p.id === programId || p.slug === programId)?.name || programId;
  }, [programId, programs]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    setError(null);

    registrationsApi
      .getSubmissions({
        programId: programId && programId !== 'all' ? programId : undefined,
        photo: 'missing',
        page: 1,
        limit: 1000
      })
      .then((res) => {
        if (!active) return;
        setItems(res.submissions || []);
      })
      .catch((err: any) => {
        if (!active) return;
        setError(err?.message || 'Failed to load missing photo registrations.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, programId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const approvedCount = useMemo(
    () => items.filter((s) => s.status === 'approved').length,
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((sub) => {
      if (scopeFilter === 'approved' && sub.status !== 'approved') return false;
      if (!q) return true;
      const coupleName = `${sub.husbandName || ''} ${sub.wifeName || ''} ${sub.surname || ''}`.toLowerCase();
      return (
        String(sub.inquiryId || '').toLowerCase().includes(q) ||
        coupleName.includes(q) ||
        String(sub.phoneNumber || '').includes(q)
      );
    });
  }, [items, scopeFilter, search]);

  if (!isOpen) return null;

  const handleCopySingle = async (inquiryId: string) => {
    const url = getPhotoUploadPageUrl(inquiryId);
    const ok = await copyTextSafely(url);
    if (ok) {
      setCopiedKey(inquiryId);
      toast.success(`Copied photo upload link for ${inquiryId}`);
      setTimeout(() => setCopiedKey((prev) => (prev === inquiryId ? null : prev)), 2000);
    } else {
      toast.error('Clipboard copy failed.');
    }
  };

  const handleCopyAllLinks = async () => {
    if (filteredItems.length === 0) return;
    const lines = filteredItems.map((sub) => {
      const couple = `${sub.husbandName || ''} & ${sub.wifeName || ''} ${sub.surname || ''}`.trim();
      const phone = getBestContactPhone(sub) || sub.phoneNumber || '';
      return `${sub.inquiryId} | ${couple}${phone ? ` (${phone})` : ''} | ${getPhotoUploadPageUrl(sub.inquiryId)}`;
    });
    const ok = await copyTextSafely(lines.join('\n'));
    if (ok) {
      setCopiedKey('ALL');
      toast.success(`Copied ${filteredItems.length} photo upload links`);
      setTimeout(() => setCopiedKey((prev) => (prev === 'ALL' ? null : prev)), 2500);
    } else {
      toast.error('Clipboard copy failed.');
    }
  };

  const handleDownloadCsv = () => {
    if (filteredItems.length === 0) return;
    const rows = [
      ['Token ID', 'Couple Name', 'Status', 'Tier', 'Mobile', 'Photo Upload Link', 'WhatsApp Request Link'],
      ...filteredItems.map((sub) => {
        const couple = `${sub.husbandName || ''} & ${sub.wifeName || ''} ${sub.surname || ''}`.trim();
        const phone = getBestContactPhone(sub) || sub.phoneNumber || '';
        return [
          sub.inquiryId,
          `"${couple.replace(/"/g, '""')}"`,
          sub.status,
          `"${(sub.zoneName || 'Standard').replace(/"/g, '""')}"`,
          `'${phone}`,
          `"${getPhotoUploadPageUrl(sub.inquiryId)}"`,
          `"${getMissingPhotoWhatsAppUrl(sub, phone)}"`
        ];
      })
    ];
    const csv = '\uFEFF' + rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Photo_Links_${activeProgramName.replace(/[^a-zA-Z0-9_-]+/g, '_')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast.success(`Exported ${filteredItems.length} photo links CSV`);
  };

  const modalContent = (
    <div
      className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 z-[90] overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-3xl max-w-4xl w-full p-4 sm:p-6 pb-[max(env(safe-area-inset-bottom),1rem)] sm:pb-6 shadow-2xl border border-slate-200 my-auto text-slate-800 h-[100dvh] sm:h-auto sm:max-h-[90dvh] flex flex-col gap-3.5 sm:gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
              <CameraIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                Missing Couple Photo Links
              </h2>
              <p className="text-[11px] text-slate-500 font-medium truncate">
                {activeProgramName} &bull; Share direct <code className="font-mono">/photo/&lt;Token&gt;</code> upload links
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo links dialog"
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer shrink-0"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Scope Pills + Search + Bulk Copy/CSV */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setScopeFilter('approved')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer flex items-center gap-1.5 ${
                scopeFilter === 'approved'
                  ? 'bg-[#881337] text-white border-[#881337]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>Approved Only</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-black/15">
                {approvedCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setScopeFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer flex items-center gap-1.5 ${
                scopeFilter === 'all'
                  ? 'bg-[#881337] text-white border-[#881337]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>All Missing</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-black/15">
                {items.length}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAllLinks}
              disabled={filteredItems.length === 0}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl border border-slate-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {copiedKey === 'ALL' ? <CheckIcon className="w-3.5 h-3.5 text-emerald-600" /> : <CopyIcon className="w-3.5 h-3.5" />}
              <span>Copy All ({filteredItems.length})</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={filteredItems.length === 0}
              className="px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <DownloadIcon className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="relative">
          <SearchIcon className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by Token ID, name, or phone..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base md:text-xs font-medium text-slate-800 focus:outline-none focus:border-[#881337]"
          />
        </div>

        <div className="flex-1 min-h-[220px] overflow-y-auto border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {loading ? (
            <div className="p-8 text-center text-xs font-semibold text-slate-500">
              Loading missing photo links...
            </div>
          ) : error ? (
            <div className="p-8 text-center text-xs font-bold text-rose-700">{error}</div>
          ) : filteredItems.length === 0 ? (
            <div className="p-8 text-center text-xs font-semibold text-emerald-700">
              All matching couples already have uploaded photos.
            </div>
          ) : (
            filteredItems.map((sub) => {
              const { hasTwoDistinctNumbers, husbandPhone, wifePhone } = getCoupleContactInfo(sub);
              const couple = `${sub.husbandName || ''} & ${sub.wifeName || ''} ${sub.surname || ''}`.trim();
              const photoUrl = getPhotoUploadPageUrl(sub.inquiryId);
              return (
                <div
                  key={sub.inquiryId}
                  className="p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50/70"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-extrabold text-slate-900">{sub.inquiryId}</span>
                      <span
                        className={`text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded border ${
                          sub.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {sub.status}
                      </span>
                      {sub.zoneName && (
                        <span className="text-[10px] font-semibold text-slate-500">{sub.zoneName}</span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-slate-800 truncate">{couple || 'Couple'}</p>
                    <p className="text-[11px] text-slate-500 font-mono truncate">
                      {photoUrl} &bull; {getBestContactPhone(sub) || sub.phoneNumber || 'No Phone'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopySingle(sub.inquiryId)}
                      className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] rounded-xl border border-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === sub.inquiryId ? (
                        <CheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <LinkIcon className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedKey === sub.inquiryId ? 'Copied' : 'Copy Link'}</span>
                    </button>

                    <a
                      href={`/photo/${encodeURIComponent(sub.inquiryId)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 font-bold text-[11px] rounded-xl border border-slate-200 flex items-center gap-1"
                    >
                      <ExternalLinkIcon className="w-3.5 h-3.5" />
                      <span>Open</span>
                    </a>

                    <a
                      href={getMissingPhotoWhatsAppUrl(sub, husbandPhone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] rounded-xl flex items-center gap-1"
                      title={`Send Photo Upload Link on WhatsApp (${husbandPhone || 'Primary'})`}
                    >
                      <WhatsappIcon className="w-3.5 h-3.5" />
                      <span>{hasTwoDistinctNumbers ? 'Send H' : 'WhatsApp'}</span>
                    </a>

                    {hasTwoDistinctNumbers && wifePhone && (
                      <a
                        href={getMissingPhotoWhatsAppUrl(sub, wifePhone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[11px] rounded-xl flex items-center gap-1"
                        title={`Send Photo Upload Link to Wife (${wifePhone})`}
                      >
                        <WhatsappIcon className="w-3.5 h-3.5" />
                        <span>Send W</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
