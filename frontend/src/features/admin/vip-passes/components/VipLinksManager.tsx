'use client';

import React from 'react';
import {
  SparklesIcon,
  TicketIcon,
  ExternalLinkIcon,
  WhatsappIcon,
  EditIcon,
  TrashIcon
} from '@/components/Icons';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { VipCategory, VipLinkItem, VIP_TIER_PRESETS } from '../types';

interface VipLinksManagerProps {
  programs: Array<{ id: string; name?: string; date?: string }>;
  selectedProgramId: string;
  vipLinks: VipLinkItem[];
  loadingLinks: boolean;
  togglingLinkId: string | null;
  deletingLinkId: string | null;
  copiedLinkCode: string | null;
  onOpenPresetModal: (presetId: VipCategory) => void;
  onOpenCreateModal: () => void;
  onOpenEditModal: (link: VipLinkItem) => void;
  onToggleStatus: (link: VipLinkItem) => void;
  onDeleteLink: (link: VipLinkItem) => void;
  onCopyLink: (code: string) => void;
  canManageLinks?: boolean;
}

export function VipLinksManager({
  programs,
  selectedProgramId,
  vipLinks,
  loadingLinks,
  togglingLinkId,
  deletingLinkId,
  copiedLinkCode,
  onOpenPresetModal,
  onOpenCreateModal,
  onOpenEditModal,
  onToggleStatus,
  onDeleteLink,
  onCopyLink,
  canManageLinks = true
}: VipLinksManagerProps) {
  const activeProg = programs.find((p) => p.id === selectedProgramId);
  const totalAllocatedSeats = vipLinks.reduce((acc, l) => acc + (l.maxSeats || 0), 0);
  const totalUsedSeats = vipLinks.reduce((acc, l) => acc + (l.usedSeats || 0), 0);
  const totalApprovedInLinks = vipLinks.reduce((acc, l) => acc + (l.approvedSeats || 0), 0);

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
      {/* Header: Event Context & Overall Quota Bar */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-amber-500/10 via-amber-100/30 to-rose-500/10 border-b border-amber-200/60 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 bg-amber-600 text-white text-[10px] font-black uppercase rounded-full tracking-wider flex items-center gap-1 shadow-2xs">
              <SparklesIcon className="w-3 h-3 text-white" />
              <span>VIP &amp; Sponsor Links</span>
            </span>
            <span className="text-xs font-black text-slate-900">
              {activeProg ? `${activeProg.name} (${formatToDDMMYYYY(activeProg.date)})` : 'All Event Slots'}
            </span>
            <span className="text-[11px] text-slate-500 font-bold">
              &bull; {vipLinks.length} Active Links
            </span>
          </div>
          <p className="text-xs text-slate-600 font-medium">
            Multi-tier sponsor passes &amp; guest invite links. Share specific links with sponsors or trustees with controlled seat quotas.
          </p>
        </div>

        {/* Summary Stats Pill */}
        <div className="flex items-center gap-3 bg-white/90 backdrop-blur-xs border border-amber-200/80 rounded-xl px-3.5 py-2 shadow-2xs">
          <div className="text-center">
            <div className="text-[10px] uppercase font-extrabold text-slate-400">Total Quota</div>
            <div className="text-xs font-black text-slate-900">
              {totalAllocatedSeats > 0 ? `${totalAllocatedSeats} Seats` : 'Unlimited'}
            </div>
          </div>
          <div className="w-px h-6 bg-slate-200" />
          <div className="text-center">
            <div className="text-[10px] uppercase font-extrabold text-amber-600">Registered</div>
            <div className="text-xs font-black text-amber-700">{totalUsedSeats}</div>
          </div>
          <div className="w-px h-6 bg-slate-200" />
          <div className="text-center">
            <div className="text-[10px] uppercase font-extrabold text-emerald-600">Approved</div>
            <div className="text-xs font-black text-emerald-700">{totalApprovedInLinks}</div>
          </div>
        </div>
      </div>

      {/* Quick 1-Click Tier Presets Toolbar */}
      {canManageLinks && (
        <div className="p-3.5 sm:p-4 bg-slate-50/70 border-b border-slate-200/70">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <TicketIcon className="w-3.5 h-3.5 text-amber-500" />
              <span>1-Click Generate Tier Link:</span>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {VIP_TIER_PRESETS.map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() =>
                    tier.id === 'CUSTOM' ? onOpenCreateModal() : onOpenPresetModal(tier.id)
                  }
                  className={`px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all shadow-2xs hover:scale-102 active:scale-95 flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    tier.id === 'TITLE_SPONSOR'
                      ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600'
                      : tier.id === 'POWERED_BY'
                      ? 'bg-purple-600 hover:bg-purple-700 text-white border-purple-700'
                      : tier.id === 'CO_POWERED_BY'
                      ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-700'
                      : tier.id === 'SUPPORTED_BY'
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                      : tier.id === 'VIP_GUEST'
                      ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-700'
                      : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                  }`}
                  title={tier.description}
                >
                  <span>+ {tier.label}</span>
                  {tier.defaultSeats > 0 && (
                    <span className="opacity-80 text-[10px]">({tier.defaultSeats})</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIP Links List / Grid */}
      <div className="p-4 sm:p-5">
        {loadingLinks ? (
          <div className="py-12 text-center text-xs text-slate-400 font-medium">
            Loading VIP links...
          </div>
        ) : vipLinks.length === 0 ? (
          <div className="py-10 text-center space-y-3 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50 p-6">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
              <TicketIcon className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="font-extrabold text-sm text-slate-800">
                No VIP Links Created for {activeProg ? activeProg.name : 'this slot'}
              </h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {canManageLinks
                  ? 'Create distinct quota-controlled links for Title Sponsor, Powered By, Co-Powered By, Supported By, or VIP Guest passes with 1 click above.'
                  : 'No VIP invitation links have been created for this event slot yet.'}
              </p>
            </div>
            {canManageLinks && (
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onOpenPresetModal('TITLE_SPONSOR')}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-black shadow-xs cursor-pointer"
                >
                  Create Title Sponsor Link (20 seats)
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPresetModal('VIP_GUEST')}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black shadow-xs cursor-pointer"
                >
                  Create VIP Guest Link (25 seats)
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {vipLinks.map((link) => {
              const preset =
                VIP_TIER_PRESETS.find((p) => p.id === link.category) || VIP_TIER_PRESETS[5];
              const isClosed = link.status === 'HOUSEFULL' || link.status === 'CLOSED';
              const isQuotaFull =
                link.maxSeats > 0 &&
                (link.usedSeats >= link.maxSeats || link.approvedSeats >= link.maxSeats);
              const remainingSeats =
                link.maxSeats > 0 ? Math.max(0, link.maxSeats - link.usedSeats) : '∞';
              const pctUsed =
                link.maxSeats > 0
                  ? Math.min(100, Math.round((link.usedSeats / link.maxSeats) * 100))
                  : 0;
              const origin =
                typeof window !== 'undefined'
                  ? window.location.origin
                  : 'https://www.ekdujekeliye.in';
              const fullUrl = `${origin}/vip-entry?code=${encodeURIComponent(link.code)}`;
              const waShareMsg = `નમસ્તે, એક દુજે કે લિયે સેમિનાર (${
                link.programName || 'VIP Slot'
              }) માટે તમારી ખાસ VIP રજીસ્ટ્રેશન લિંક:\n${fullUrl}\n\nકૃપા કરી આપની વિગતો ભરી પાસ કન્ફર્મ કરો.`;
              const waShareUrl = `https://wa.me/?text=${encodeURIComponent(waShareMsg)}`;

              return (
                <div
                  key={link._id}
                  className={`border rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-all shadow-xs relative ${
                    isClosed
                      ? 'bg-rose-50/40 border-rose-200'
                      : 'bg-white border-slate-200 hover:border-amber-300 hover:shadow-md'
                  }`}
                >
                  {/* Top: Category Tag & Status Pill */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border shadow-2xs flex items-center gap-1 ${preset.badgeBg}`}
                      >
                        <span>{preset.label}</span>
                      </span>
                      {link.sponsorName && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                          {link.sponsorName}
                        </span>
                      )}
                      {(link.allowAnyTier || link.targetZoneName) && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                          {link.allowAnyTier ? 'Any Tier (Dynamic)' : link.targetZoneName}
                        </span>
                      )}
                    </div>

                    {isClosed ? (
                      <span className="px-2.5 py-0.5 bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-black rounded-full uppercase tracking-wider flex items-center gap-1.5 shadow-2xs whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
                        <span>Housefull</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-black rounded-full uppercase tracking-wider flex items-center gap-1.5 shadow-2xs whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                        <span>Active (Open)</span>
                      </span>
                    )}
                  </div>

                  {/* Middle: Link Title & Program slot */}
                  <div className="space-y-1">
                    <h4 className="font-black text-slate-900 text-sm leading-tight">{link.name}</h4>
                    <div className="text-[11px] text-slate-500 font-medium">
                      {link.programName || 'All Event Slots'}{' '}
                      {link.programDate ? `• ${formatToDDMMYYYY(link.programDate)}` : ''}
                    </div>
                    {link.notes && (
                      <p className="text-[10px] text-slate-400 italic line-clamp-1">
                        {link.notes}
                      </p>
                    )}
                  </div>

                  {/* URL Pill */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-amber-900 truncate select-all">
                      /vip-entry?code={link.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCopyLink(link.code)}
                      className="text-[10px] font-black text-amber-700 hover:text-amber-800 px-2 py-0.5 rounded bg-amber-100/70 hover:bg-amber-200/70 transition-colors flex-shrink-0 cursor-pointer"
                    >
                      {copiedLinkCode === link.code ? '✓ Copied' : 'Copy'}
                    </button>
                  </div>

                  {/* Quota Progress Meter */}
                  <div className="space-y-1.5 bg-slate-50/80 rounded-xl p-2.5 border border-slate-100">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-700 flex items-center gap-1">
                        <span>Seats:</span>
                        <strong className="text-slate-900 font-black">
                          {link.usedSeats || 0} / {link.maxSeats > 0 ? link.maxSeats : '∞'}
                        </strong>
                        <span className="text-[10px] text-slate-400">
                          ({link.approvedSeats || 0} Approved)
                        </span>
                      </span>
                      <span
                        className={`text-[10px] font-black uppercase ${
                          isQuotaFull ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {link.maxSeats > 0
                          ? isQuotaFull
                            ? 'Housefull'
                            : `${remainingSeats} Left`
                          : 'Unlimited'}
                      </span>
                    </div>

                    {link.maxSeats > 0 && (
                      <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 rounded-full ${
                            isQuotaFull
                              ? 'bg-rose-600'
                              : pctUsed > 80
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${pctUsed}%` }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Actions Row */}
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1.5">
                    {canManageLinks ? (
                      <button
                        type="button"
                        disabled={togglingLinkId === link._id}
                        onClick={() => onToggleStatus(link)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all shadow-2xs flex items-center gap-1 cursor-pointer whitespace-nowrap active:scale-95 disabled:opacity-50 ${
                          isClosed
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-rose-600 hover:bg-rose-700 text-white'
                        }`}
                        title={
                          isClosed
                            ? 'Re-open this link for registration'
                            : 'Mark Housefull and close link immediately'
                        }
                      >
                        {togglingLinkId === link._id ? (
                          <span>...</span>
                        ) : isClosed ? (
                          <span>Re-open Link</span>
                        ) : (
                          <span>Declare Housefull</span>
                        )}
                      </button>
                    ) : (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        View Only
                      </span>
                    )}

                    <div className="flex items-center gap-1">
                      <a
                        href={`/vip-entry?code=${encodeURIComponent(link.code)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-600 transition-colors"
                        title="Open public registration form"
                      >
                        <ExternalLinkIcon className="w-3.5 h-3.5 text-slate-500" />
                      </a>

                      <a
                        href={waShareUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-emerald-700 transition-colors"
                        title="Share VIP link on WhatsApp"
                      >
                        <WhatsappIcon className="w-3.5 h-3.5 text-emerald-600" />
                      </a>

                      {canManageLinks && (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenEditModal(link)}
                            className="p-1.5 hover:bg-amber-100 border border-amber-200 rounded-lg text-amber-700 transition-colors cursor-pointer"
                            title="Edit link and seat quota"
                          >
                            <EditIcon className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={deletingLinkId === link._id}
                            onClick={() => onDeleteLink(link)}
                            className="p-1.5 hover:bg-rose-100 border border-rose-200 rounded-lg text-rose-600 transition-colors cursor-pointer disabled:opacity-50"
                            title="Delete VIP link"
                          >
                            <TrashIcon className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
