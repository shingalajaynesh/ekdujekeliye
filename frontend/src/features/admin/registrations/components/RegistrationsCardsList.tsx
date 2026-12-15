'use client';

import React from 'react';
import { Submission, Program } from '../../../../types';
import { LuxurySelect } from '../../../../components/LuxurySelect';
import {
  CheckCircleIcon,
  TrashIcon,
  MapPinIcon,
  PhoneIcon,
  AlertTriangleIcon,
  WhatsappIcon,
  EditIcon,
  CopyIcon,
  RefreshCwIcon,
  SparklesIcon,
  ZapIcon,
  CrownIcon,
  TicketIcon,
  DollarSignIcon,
  StarIcon,
  LinkIcon
} from '../../../../components/Icons';
import { resolveDisplayImageUrl } from '../../../../utils/mediaPresets';
import { formatToDDMMYYYY } from '../../../../utils/dateFormat';
import { auditApi } from '../../../../services/admin/auditApi';
import {
  getCleanDigits,
  getDirectWhatsAppUrl,
  getWhatsAppMessageUrl,
  getMissingPhotoWhatsAppUrl,
  getPhotoUploadPageUrl,
  getCoupleContactInfo,
  isMissingCouplePhoto,
  formatSubmissionTime,
  isVipRegistration,
  isPaidRegistration,
  copyTextSafely
} from '../types';
import toast from 'react-hot-toast';

interface RegistrationsCardsListProps {
  submissions: Submission[];
  loading: boolean;
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  programs: Program[];
  copiedId: string | null;
  onCopyPaymentLink: (inquiryId: string) => void;
  onApprove: (inquiryId: string) => void;
  onReject: (inquiryId: string) => void;
  onAttendance: (inquiryId: string, att: 'present' | 'absent' | 'unmarked') => void;
  onDelete?: (inquiryId: string) => void;
  onOpenArchivedOriginal: (registrationId: string, directDriveUrl?: string) => void;
  onSelectImage: (url: string) => void;
  onEditSubmission: (sub: Submission) => void;
  onUpgradeSubmission?: (sub: Submission) => void;
  canApprove?: boolean;
  canEdit?: boolean;
  canSendPass?: boolean;
}

const RegistrationsCardsListBase: React.FC<RegistrationsCardsListProps> = ({
  submissions,
  loading,
  selectedIds,
  onToggleSelect,
  programs,
  copiedId,
  onCopyPaymentLink,
  onApprove,
  onReject,
  onAttendance,
  onDelete,
  onOpenArchivedOriginal,
  onSelectImage,
  onEditSubmission,
  onUpgradeSubmission,
  canApprove = true,
  canEdit = true,
  canSendPass = true
}) => {
  const [copiedRefId, setCopiedRefId] = React.useState<string | null>(null);
  const [copiedTokenId, setCopiedTokenId] = React.useState<string | null>(null);
  const [brokenPhotoMap, setBrokenPhotoMap] = React.useState<Record<string, boolean>>({});

  const handleCopyRef = async (text: string, id: string) => {
    if (!text) return;
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedRefId(id);
      setTimeout(() => setCopiedRefId(null), 2000);
    }
  };

  const handleCopyToken = async (inquiryId: string) => {
    if (!inquiryId) return;
    const ok = await copyTextSafely(inquiryId);
    if (ok) {
      setCopiedTokenId(inquiryId);
      toast.success('Token ID copied');
      setTimeout(() => setCopiedTokenId(null), 2000);
    } else {
      toast.error('Unable to copy Token ID');
    }
  };

  return (
    <div className="lg:hidden p-3 sm:p-4 space-y-3.5">
      {loading && submissions.length === 0 ? (
        <div className="text-center py-12 text-slate-400 font-medium text-xs">
          Loading registrations...
        </div>
      ) : submissions.length === 0 ? (
        <div className="text-center py-12 text-slate-400 font-medium text-xs">
          No registrations match the selected filters.
        </div>
      ) : (
        submissions.map((sub) => {
          const isSelected = selectedIds.includes(sub.inquiryId);
          const isApproved = sub.status === 'approved';
          const isRejected = sub.status === 'rejected';
          const isPending = !isApproved && !isRejected;
          const isVip = isVipRegistration(sub);
          const isPaid = isPaidRegistration(sub);
          const isLead = sub.status === 'inquiry' && !sub.zoneId; // Step-1 lead: category not chosen yet
          const isPaymentFailed = sub.payment?.status === 'failed';
          const cleanDigits = getCleanDigits(sub.phoneNumber);
          const { cleanPrimary, hasTwoDistinctNumbers, husbandPhone, wifePhone } = getCoupleContactInfo(sub);
          const programObj = programs.find((p) => p.id === sub.programId || p.slug === sub.programId || p.date === sub.programDate);
          // Tier price first (multi-tier events), then the event price; unknown stays unknown.
          const dynamicPrice: number | undefined = sub.zonePrice ?? programObj?.price;
          const displayAmount: number | undefined =
            sub.payment?.amount !== undefined ? sub.payment.amount : isVip ? 0 : dynamicPrice;
          const amountLabel = displayAmount !== undefined ? ` (₹${displayAmount})` : '';

          return (
            <div
              key={sub.inquiryId}
              className={`p-3.5 sm:p-4 bg-white border rounded-2xl transition-all space-y-3.5 ${isSelected
                  ? 'border-rose-400 bg-rose-50/30 ring-2 ring-rose-400/40'
                  : 'border-slate-200/90 shadow-xs'
                }`}
            >
              {/* Row 1: Checkbox, Token ID with Copy, and Date */}
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelect(sub.inquiryId)}
                    className="w-4 h-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500 flex-shrink-0 cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`px-2.5 py-0.5 rounded-lg text-xs font-mono font-extrabold tracking-wide ${isVip
                          ? 'bg-amber-50 text-amber-900 border border-amber-300'
                          : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}
                    >
                      {sub.inquiryId}
                    </span>
                    {sub.seatNumber && sub.seatNumber !== sub.inquiryId ? (
                      <span className="font-mono font-extrabold text-xs px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-300" title="Seat number">
                        {sub.seatNumber}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void handleCopyToken(sub.inquiryId)}
                      className="text-[10px] text-slate-500 hover:text-slate-800 font-bold px-2 py-1 min-h-[28px] rounded-md bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                      title="Copy Token ID"
                    >
                      {copiedTokenId === sub.inquiryId ? '✓ Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0 text-slate-400 text-[10px]">
                  {sub.previousInquiryId && sub.updatedAt && sub.updatedAt !== sub.createdAt ? (
                    <span className="font-medium text-amber-700 whitespace-nowrap flex items-center gap-1" title="Transferred Time">
                      <RefreshCwIcon className="w-2.5 h-2.5" />
                      <span>{formatSubmissionTime(sub.updatedAt)}</span>
                    </span>
                  ) : sub.createdAt ? (
                    <span className="font-medium text-slate-500 whitespace-nowrap">
                      {formatSubmissionTime(sub.createdAt)}
                    </span>
                  ) : null}
                  {onDelete && (
                    <button
                      onClick={() => onDelete(sub.inquiryId)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Move to Trash"
                    >
                      <TrashIcon className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Row 2: Status Chips & Payment Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {isPaid ? (
                  ((sub as any).freeSeatLinkCode || (sub as any).freeSeatType || (sub as any).payment?.provider === 'free_complimentary' || displayAmount === 0) ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-purple-50 border border-purple-200 text-purple-900 flex items-center gap-1">
                      <CheckCircleIcon className="w-3 h-3 text-purple-600" />
                      <span>{((sub as any).freeSeatType === 'INFLUENCER' || (sub as any).vipCategory === 'INFLUENCER' || (sub as any).freeSeatLinkCode === 'influencer') ? 'INFLUENCER PASS (₹0)' : 'COMPLIMENTARY PASS (₹0)'}</span>
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-1">
                      <CheckCircleIcon className="w-3 h-3 text-emerald-600" />
                      <span>Paid{amountLabel}</span>
                    </span>
                  )
                ) : isLead ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-sky-50 border border-sky-200 text-sky-800 flex items-center gap-1">
                    <span>Lead · Category Not Selected</span>
                  </span>
                ) : isPaymentFailed ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-red-50 border border-red-200 text-red-700 flex items-center gap-1">
                    <AlertTriangleIcon className="w-3 h-3 text-red-600" />
                    <span>Payment Failed</span>
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-50 border border-amber-300 text-amber-900 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                    <span>Unpaid{amountLabel}</span>
                  </span>
                )}

                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border whitespace-nowrap ${isApproved
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : isRejected
                        ? 'bg-red-50 border-red-200 text-red-700'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                >
                  {sub.status || 'pending'}
                </span>

                <button
                  type="button"
                  onClick={() => onAttendance(sub.inquiryId, sub.attendance === 'present' ? 'unmarked' : 'present')}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border whitespace-nowrap cursor-pointer transition-transform active:scale-95 flex items-center gap-1 ${sub.attendance === 'present'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                      : sub.attendance === 'absent'
                        ? 'bg-slate-100 border-slate-300 text-slate-600 hover:bg-slate-200'
                        : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                    }`}
                  title="1-tap attendance toggle (Present / Unmarked)"
                >
                  <span>{sub.attendance === 'present' ? '✓ Present' : sub.attendance === 'absent' ? 'Absent' : 'Unmarked'}</span>
                  <ZapIcon className="w-2.5 h-2.5 opacity-70" />
                </button>

                {isPaid && (
                  <div className="flex items-center gap-1.5 flex-wrap w-full pt-1.5 border-t border-slate-100">
                    {((sub as any).freeSeatLinkCode || (sub as any).freeSeatType || (sub as any).payment?.provider === 'free_complimentary' || displayAmount === 0) ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-black uppercase border bg-purple-100 border-purple-300 text-purple-950 shadow-2xs">
                        {((sub as any).freeSeatType === 'INFLUENCER' || (sub as any).vipCategory === 'INFLUENCER' || (sub as any).freeSeatLinkCode === 'influencer') ? (
                          <>
                            <CrownIcon className="w-2.5 h-2.5 shrink-0" />
                            <span>100% FREE INFLUENCER</span>
                          </>
                        ) : (
                          <>
                            <TicketIcon className="w-2.5 h-2.5 shrink-0" />
                            <span>100% FREE PASS</span>
                          </>
                        )}
                      </span>
                    ) : sub.team100MemberName ? (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-black uppercase border bg-amber-50 border-amber-300 text-amber-950 shadow-2xs whitespace-nowrap"
                        title={`Cash / Amount received & collected by Team 100 Ambassador: ${sub.team100MemberName}`}
                      >
                        <DollarSignIcon className="w-2.5 h-2.5 text-amber-700 shrink-0" />
                        <span className="text-amber-700 font-black">CASH:</span>
                        <span className="truncate max-w-[150px] font-black">{sub.team100MemberName.toUpperCase()}</span>
                      </span>
                    ) : (
                      <span
                        className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase border ${sub.payment?.provider === 'razorpay'
                            ? 'bg-blue-50 border-blue-200 text-blue-800'
                            : sub.payment?.provider === 'phonepe'
                              ? 'bg-purple-50 border-purple-200 text-purple-800'
                              : sub.payment?.provider === 'manual' || sub.payment?.provider === 'manual_invite' || sub.payment?.provider === 'cash'
                                ? 'bg-amber-50 border-amber-300 text-amber-900'
                                : 'bg-slate-100 border-slate-200 text-slate-700'
                          }`}
                      >
                        {sub.payment?.provider
                          ? sub.payment.provider === 'manual_invite'
                            ? 'VIP'
                            : sub.payment.provider === 'cash'
                              ? 'CASH'
                              : sub.payment.provider.toUpperCase()
                          : 'CONFIRMED'}
                      </span>
                    )}

                    {sub.payment?.utr && (
                      <button
                        type="button"
                        onClick={() => handleCopyRef(sub.payment!.utr!, sub.inquiryId)}
                        className="font-mono text-[9px] font-semibold text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 px-1.5 py-0.5 rounded cursor-pointer flex items-center gap-1 transition-colors"
                        title="Click to copy UTR"
                      >
                        <span>UTR: {sub.payment.utr}</span>
                        {copiedRefId === sub.inquiryId ? (
                          <span className="text-emerald-600 font-bold">✓</span>
                        ) : (
                          <CopyIcon className="w-2.5 h-2.5 text-slate-400" />
                        )}
                      </button>
                    )}

                    {!sub.payment?.utr && sub.payment?.razorpayPaymentId && (
                      <button
                        type="button"
                        onClick={() => handleCopyRef(sub.payment!.razorpayPaymentId!, sub.inquiryId)}
                        className="font-mono text-[9px] text-slate-600 bg-slate-50 border border-slate-200 hover:bg-slate-100 px-1.5 py-0.5 rounded cursor-pointer flex items-center gap-1 transition-colors"
                        title="Click to copy Payment ID"
                      >
                        <span className="truncate max-w-[130px]">{sub.payment.razorpayPaymentId}</span>
                        {copiedRefId === sub.inquiryId ? (
                          <span className="text-emerald-600 font-bold">✓</span>
                        ) : (
                          <CopyIcon className="w-2.5 h-2.5 text-slate-400" />
                        )}
                      </button>
                    )}

                    {!sub.payment?.utr && !sub.payment?.razorpayPaymentId && sub.payment?.paymentId && (
                      <button
                        type="button"
                        onClick={() => handleCopyRef(sub.payment!.paymentId!, sub.inquiryId)}
                        className="font-mono text-[9px] text-slate-600 bg-slate-50 border border-slate-200 hover:bg-slate-100 px-1.5 py-0.5 rounded cursor-pointer flex items-center gap-1 transition-colors"
                        title="Click to copy ID"
                      >
                        <span className="truncate max-w-[130px]">ID: {sub.payment.paymentId}</span>
                        {copiedRefId === sub.inquiryId ? (
                          <span className="text-emerald-600 font-bold">✓</span>
                        ) : (
                          <CopyIcon className="w-2.5 h-2.5 text-slate-400" />
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Row 3: Couple Information + Photo */}
              <div className="flex items-start gap-3 bg-slate-50/70 border border-slate-200/70 rounded-xl p-3">
                <div className="flex flex-col items-center gap-1 flex-shrink-0">
                  {!isMissingCouplePhoto(sub) && !brokenPhotoMap[sub.inquiryId] ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (sub.hasArchivedOriginal) {
                          onOpenArchivedOriginal(sub.inquiryId, sub.driveUrl || (sub.driveFileId ? `https://drive.google.com/open?id=${sub.driveFileId}` : undefined));
                        } else {
                          onSelectImage(resolveDisplayImageUrl(sub.photoThumbnailUrl || sub.couplePhoto, 'normal'));
                        }
                      }}
                      className="w-14 h-14 rounded-xl overflow-hidden border border-slate-200 bg-white cursor-pointer shadow-xs active:scale-95 transition-transform"
                      title={sub.hasArchivedOriginal ? "Tap to view Google Drive photo" : "Tap to enlarge photo"}
                    >
                      <img
                        src={resolveDisplayImageUrl(sub.photoThumbnailUrl || sub.couplePhoto, 'thumbnail')}
                        alt="Couple"
                        className="w-full h-full object-cover"
                        loading="lazy"
                        decoding="async"
                        onError={() => {
                          setBrokenPhotoMap((prev) => ({ ...prev, [sub.inquiryId]: true }));
                        }}
                      />
                    </button>
                  ) : (
                    <div className="flex flex-col items-center gap-1">
                      <div className="flex items-center gap-1">
                        <a
                          href={getMissingPhotoWhatsAppUrl(sub, husbandPhone)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => {
                            const url = getMissingPhotoWhatsAppUrl(sub, husbandPhone);
                            if (!url || url === '#' || url.includes('wa.me/91?')) {
                              e.preventDefault();
                              e.stopPropagation();
                              toast.error(`No valid mobile number found for ${sub.inquiryId} to request photo.`);
                            }
                          }}
                          className={`${hasTwoDistinctNumbers ? 'w-11 h-12' : 'w-14 h-14'} rounded-xl bg-rose-50 hover:bg-rose-100 active:scale-95 border-2 border-red-500 flex flex-col items-center justify-center text-red-600 shadow-xs cursor-pointer transition-transform group`}
                          title={`Photo Missing: Click to request couple photo on WhatsApp from ${sub.husbandName || 'Husband'} (${husbandPhone || 'No Phone'})`}
                        >
                          <span className="text-xl font-black leading-none text-red-600 group-hover:scale-110 transition-transform select-none">?</span>
                          <span className="text-[7.5px] font-black uppercase tracking-tight text-red-600 mt-0.5 select-none">{hasTwoDistinctNumbers ? 'REQ H' : 'REQUEST'}</span>
                        </a>
                        {hasTwoDistinctNumbers && wifePhone && (
                          <a
                            href={getMissingPhotoWhatsAppUrl(sub, wifePhone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                              const url = getMissingPhotoWhatsAppUrl(sub, wifePhone);
                              if (!url || url === '#' || url.includes('wa.me/91?')) {
                                e.preventDefault();
                                e.stopPropagation();
                                toast.error(`No valid mobile number found for wife of ${sub.inquiryId} to request photo.`);
                              }
                            }}
                            className="w-11 h-12 rounded-xl bg-rose-50 hover:bg-rose-100 active:scale-95 border-2 border-red-500 flex flex-col items-center justify-center text-red-600 shadow-xs cursor-pointer transition-transform group"
                            title={`Photo Missing: Click to request couple photo on WhatsApp from ${sub.wifeName || 'Wife'} (${wifePhone})`}
                          >
                            <span className="text-xl font-black leading-none text-red-600 group-hover:scale-110 transition-transform select-none">?</span>
                            <span className="text-[7.5px] font-black uppercase tracking-tight text-red-600 mt-0.5 select-none">REQ W</span>
                          </a>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const url = getPhotoUploadPageUrl(sub.inquiryId);
                          if (await copyTextSafely(url)) {
                            toast.success(`Copied photo upload link for ${sub.inquiryId}`);
                          }
                        }}
                        className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md text-[9px] font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                        title={`Copy Photo Upload Link (${getPhotoUploadPageUrl(sub.inquiryId)})`}
                      >
                        <LinkIcon className="w-2.5 h-2.5" />
                        <span>Copy Link</span>
                      </button>
                    </div>
                  )}

                  {sub.hasArchivedOriginal && (
                    <a
                      href={sub.driveUrl || (sub.driveFileId ? `https://drive.google.com/open?id=${sub.driveFileId}` : undefined)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => {
                        if (!sub.driveUrl && !sub.driveFileId) {
                          e.preventDefault();
                          onOpenArchivedOriginal(sub.inquiryId);
                        }
                      }}
                      className="px-1.5 py-0.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded text-[9px] font-bold transition-colors inline-flex items-center gap-0.5 cursor-pointer shadow-2xs active:scale-95"
                      title="Open Original Photo in Google Drive (New Tab)"
                    >
                      <span>Drive</span>
                      <span>↗</span>
                    </a>
                  )}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0 space-y-1">
                  <h4 className="font-extrabold text-slate-900 text-sm leading-snug break-words">
                    {sub.husband?.name || sub.husbandName} &amp; {sub.wife?.name || sub.wifeName}
                  </h4>
                  <div className="flex items-center gap-1.5 flex-wrap text-xs text-slate-600 font-semibold">
                    <span>{sub.surname}</span>
                    {sub.zoneName && (
                      <span className="text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200 px-1.5 py-0.5 rounded">
                        {sub.zoneName}
                      </span>
                    )}
                    {sub.anniversaryDate && (
                      <span className="text-[10px] text-stone-500 font-medium">
                        Anniversary: {formatToDDMMYYYY(sub.anniversaryDate)}
                      </span>
                    )}
                  </div>

                  <div className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5 pt-0.5">
                    <MapPinIcon className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                    <span className="truncate">{sub.programName || 'Seminar Slot'}</span>
                  </div>

                  {/* Team 100 Ambassador Attribution */}
                  {sub.team100MemberName && (
                    <div className="flex items-center gap-1 pt-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                        <StarIcon className="w-2.5 h-2.5 shrink-0" />
                        <span>Team 100:</span>
                        <span className="font-extrabold">{sub.team100MemberName}</span>
                        {sub.team100ReferralCode && (
                          <span className="font-mono text-[9px] opacity-75">({sub.team100ReferralCode})</span>
                        )}
                      </span>
                    </div>
                  )}
                  {sub.promoCode?.code && !sub.team100MemberName && (
                    <div className="flex items-center gap-1 pt-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200">
                        <span>Promo:</span>
                        <span>{sub.promoCode.code}</span>
                      </span>
                    </div>
                  )}
                  {/* Free Seat / Influencer / Partner Attribution */}
                  {((sub as any).freeSeatLinkName || (sub as any).freeSeatLinkCode || (sub as any).freeSeatType || (sub as any).vipCategory === 'INFLUENCER') && (
                    <div className="flex items-center gap-1 pt-1">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                        ((sub as any).freeSeatType === 'INFLUENCER' || (sub as any).vipCategory === 'INFLUENCER' || (sub as any).freeSeatLinkCode === 'influencer')
                          ? 'bg-purple-100 text-purple-900 border-purple-300 shadow-2xs'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      }`}>
                        {((sub as any).freeSeatType === 'INFLUENCER' || (sub as any).vipCategory === 'INFLUENCER' || (sub as any).freeSeatLinkCode === 'influencer') ? (
                          <span className="inline-flex items-center gap-1">
                            <CrownIcon className="w-2.5 h-2.5 shrink-0" />
                            <span>INFLUENCER:</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <TicketIcon className="w-2.5 h-2.5 shrink-0" />
                            <span>FREE PASS:</span>
                          </span>
                        )}
                        <span className="font-extrabold">{(sub as any).freeSeatLinkName || (sub as any).freeSeatLinkCode}</span>
                      </span>
                    </div>
                  )}
                  {(sub as any).trackingLinkName && !sub.team100MemberName && !(sub as any).freeSeatLinkCode && (
                    <div className="flex items-center gap-1 pt-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                        <LinkIcon className="w-2.5 h-2.5 shrink-0" />
                        <span>Partner:</span>
                        <span className="font-extrabold">{(sub as any).trackingLinkName}</span>
                        {(sub as any).trackingLinkCode && (
                          <span className="font-mono text-[9px] opacity-75">({(sub as any).trackingLinkCode})</span>
                        )}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Row 4: Phone & WhatsApp Communication Bar */}
              {hasTwoDistinctNumbers ? (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={`tel:+91${husbandPhone}`}
                      className="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-900 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                      title="Call Husband"
                    >
                      <PhoneIcon className="w-3.5 h-3.5 text-slate-700 flex-shrink-0" />
                      <span className="truncate font-mono">H: {husbandPhone}</span>
                    </a>
                    <a
                      href={getDirectWhatsAppUrl(husbandPhone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                      title="WhatsApp Husband"
                    >
                      <WhatsappIcon className="w-3.5 h-3.5 text-white flex-shrink-0" />
                      <span>WA Husband</span>
                    </a>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={`tel:+91${wifePhone}`}
                      className="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-900 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                      title="Call Wife"
                    >
                      <PhoneIcon className="w-3.5 h-3.5 text-slate-700 flex-shrink-0" />
                      <span className="truncate font-mono">W: {wifePhone}</span>
                    </a>
                    <a
                      href={getDirectWhatsAppUrl(wifePhone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                      title="WhatsApp Wife"
                    >
                      <WhatsappIcon className="w-3.5 h-3.5 text-white flex-shrink-0" />
                      <span>WA Wife</span>
                    </a>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`tel:+91${cleanPrimary || cleanDigits}`}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-900 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                    title="Call Couple"
                  >
                    <PhoneIcon className="w-3.5 h-3.5 text-slate-700 flex-shrink-0" />
                    <span className="truncate font-mono">{sub.phoneNumber}</span>
                  </a>

                  <a
                    href={getDirectWhatsAppUrl(cleanPrimary || sub.phoneNumber)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                    title="Chat on WhatsApp"
                  >
                    <WhatsappIcon className="w-3.5 h-3.5 text-white flex-shrink-0" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              )}

              {/* Unpaid Payment Action Box */}
              {!isPaid && !isLead && (
                <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-2.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-amber-900">Payment Pending:</span>
                    <button
                      type="button"
                      onClick={() => onCopyPaymentLink(sub.inquiryId)}
                      className="font-bold text-rose-700 hover:text-rose-900 underline cursor-pointer"
                    >
                      {copiedId === sub.inquiryId ? '✓ Copied Link' : 'Copy Pay Link'}
                    </button>
                  </div>
                  {hasTwoDistinctNumbers ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      <a
                        href={getWhatsAppMessageUrl(sub, husbandPhone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-1.5 px-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white font-bold text-[11px] rounded-lg text-center shadow-xs transition-colors flex items-center justify-center gap-1"
                        title={`Send payment reminder to Husband (${husbandPhone})`}
                      >
                        <WhatsappIcon className="w-3 h-3 text-white flex-shrink-0" />
                        <span>Remind Husband</span>
                      </a>
                      <a
                        href={getWhatsAppMessageUrl(sub, wifePhone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-1.5 px-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white font-bold text-[11px] rounded-lg text-center shadow-xs transition-colors flex items-center justify-center gap-1"
                        title={`Send payment reminder to Wife (${wifePhone})`}
                      >
                        <WhatsappIcon className="w-3 h-3 text-white flex-shrink-0" />
                        <span>Remind Wife</span>
                      </a>
                    </div>
                  ) : (
                    <a
                      href={getWhatsAppMessageUrl(sub)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full py-1.5 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white font-bold text-[11px] rounded-lg text-center shadow-xs transition-colors"
                    >
                      Send Payment Link on WhatsApp →
                    </a>
                  )}
                </div>
              )}

              {/* Row 5: Attendance Selector & Actions Strip */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <div className="flex-1 min-w-0">
                  <LuxurySelect
                    size="sm"
                    variant="card"
                    value={sub.attendance || 'unmarked'}
                    onChange={(val) => onAttendance(sub.inquiryId, val as any)}
                    options={[
                      { value: 'unmarked', label: 'Unmarked Attendance' },
                      { value: 'present', label: 'Present (Checked In)', badge: 'IN' },
                      { value: 'absent', label: 'Absent' }
                    ]}
                  />
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-1.5 flex-shrink-0 flex-wrap">
                  {isPending && !isLead && canApprove && (
                    <>
                      <button
                        onClick={() => onApprove(sub.inquiryId)}
                        className="flex-1 sm:flex-none px-3 py-2 min-h-[40px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer whitespace-nowrap"
                        title="Approve & Confirm Registration"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => onReject(sub.inquiryId)}
                        className="flex-1 sm:flex-none px-3 py-2 min-h-[40px] bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-xs rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {isApproved && (
                    <>
                      <a
                        href={`/pass/${sub.inquiryId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-2 min-h-[40px] bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-bold text-xs rounded-xl flex items-center gap-1 shadow-2xs"
                        title="Open Gate Entry Pass"
                      >
                        <span>Pass</span>
                        <span>↗</span>
                      </a>
                      <a
                        href={`/invitation/${sub.inquiryId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-2 min-h-[40px] bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-xs rounded-xl flex items-center gap-1 shadow-2xs"
                        title="Open Personalized Invitation Card"
                      >
                        <span>Card</span>
                        <span>↗</span>
                      </a>
                      {canSendPass && (hasTwoDistinctNumbers ? (
                        <>
                          <a
                            href={getWhatsAppMessageUrl(sub, husbandPhone)}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() =>
                              void auditApi.trackAction({
                                category: 'PASS',
                                action: 'REGISTRATION_PASS_WHATSAPP_OPEN',
                                entityType: 'Registration',
                                entityId: sub.inquiryId,
                                eventId: typeof sub.programId === 'string' ? sub.programId : '',
                                summary: `Opened WhatsApp pass/card link (Husband) for ${sub.inquiryId} (${sub.husbandName || ''})`,
                                metadata: { target: 'husband', phone: husbandPhone }
                              })
                            }
                            className="px-2.5 py-2 min-h-[40px] bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center gap-1 shadow-xs"
                            title="Send Pass & Card to Husband on WhatsApp"
                          >
                            <WhatsappIcon className="w-3.5 h-3.5 text-white" />
                            <span>Husband</span>
                          </a>
                          <a
                            href={getWhatsAppMessageUrl(sub, wifePhone)}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() =>
                              void auditApi.trackAction({
                                category: 'PASS',
                                action: 'REGISTRATION_PASS_WHATSAPP_OPEN',
                                entityType: 'Registration',
                                entityId: sub.inquiryId,
                                eventId: typeof sub.programId === 'string' ? sub.programId : '',
                                summary: `Opened WhatsApp pass/card link (Wife) for ${sub.inquiryId} (${sub.wifeName || ''})`,
                                metadata: { target: 'wife', phone: wifePhone }
                              })
                            }
                            className="px-2.5 py-2 min-h-[40px] bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center gap-1 shadow-xs"
                            title="Send Pass & Card to Wife on WhatsApp"
                          >
                            <WhatsappIcon className="w-3.5 h-3.5 text-white" />
                            <span>Wife</span>
                          </a>
                        </>
                      ) : (
                        <a
                          href={getWhatsAppMessageUrl(sub)}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() =>
                            void auditApi.trackAction({
                              category: 'PASS',
                              action: 'REGISTRATION_PASS_WHATSAPP_OPEN',
                              entityType: 'Registration',
                              entityId: sub.inquiryId,
                              eventId: typeof sub.programId === 'string' ? sub.programId : '',
                              summary: `Opened WhatsApp pass/card link for ${sub.inquiryId} (${sub.husbandName || ''} & ${sub.wifeName || ''})`,
                              metadata: { target: 'primary', phone: sub.phoneNumber }
                            })
                          }
                          className="px-3 py-2 min-h-[40px] bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center gap-1 shadow-xs"
                          title="Send Pass & Card on WhatsApp"
                        >
                          <WhatsappIcon className="w-3.5 h-3.5 text-white" />
                          <span>Send</span>
                        </a>
                      ))}
                    </>
                  )}
                  {isRejected && canApprove && (
                    <button
                      onClick={() => onApprove(sub.inquiryId)}
                      className="px-3 py-2 min-h-[40px] bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200 font-bold text-xs rounded-xl cursor-pointer whitespace-nowrap"
                    >
                      Re-Approve
                    </button>
                  )}
                  {onUpgradeSubmission && canEdit && (
                    <button
                      type="button"
                      onClick={() => onUpgradeSubmission(sub)}
                      className="px-3 py-2 min-h-[40px] bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-extrabold text-xs rounded-xl flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                      title="Upgrade ticket tier"
                    >
                      <SparklesIcon className="w-3.5 h-3.5 text-amber-700" />
                      <span>Upgrade</span>
                    </button>
                  )}
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => onEditSubmission(sub)}
                      className="px-3 py-2 min-h-[40px] bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl flex items-center gap-1 cursor-pointer transition-colors"
                      title="Edit details & transfer event"
                    >
                      <EditIcon className="w-3.5 h-3.5 text-slate-600" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};

export const RegistrationsCardsList = React.memo(RegistrationsCardsListBase);

