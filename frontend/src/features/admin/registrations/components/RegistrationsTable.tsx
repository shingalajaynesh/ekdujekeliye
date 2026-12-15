'use client';

import React from 'react';
import { Submission, Program } from '../../../../types';
import { LuxurySelect } from '../../../../components/LuxurySelect';
import {
  CheckCircleIcon,
  TrashIcon,
  PhoneIcon,
  AlertTriangleIcon,
  WhatsappIcon,
  EditIcon,
  CopyIcon,
  RefreshCwIcon,
  SparklesIcon,
  StarIcon,
  CrownIcon,
  TicketIcon,
  LinkIcon,
  DollarSignIcon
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

interface RegistrationsTableProps {
  submissions: Submission[];
  loading: boolean;
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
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

const RegistrationsTableBase: React.FC<RegistrationsTableProps> = ({
  submissions,
  loading,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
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
  const [brokenPhotoMap, setBrokenPhotoMap] = React.useState<Record<string, boolean>>({});

  const handleCopyRef = async (text: string, id: string) => {
    if (!text) return;
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedRefId(id);
      setTimeout(() => setCopiedRefId(null), 2000);
    }
  };

  return (
    <div className="hidden lg:block overflow-x-auto">
      <table className="w-full text-left text-xs text-slate-700">
        <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
          <tr>
            <th className="px-4 py-3.5 w-10">
              <input
                type="checkbox"
                checked={submissions.length > 0 && selectedIds.length === submissions.length}
                onChange={onToggleSelectAll}
                className="rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
              />
            </th>
            <th className="px-4 py-3.5">Token ID &amp; Submitted</th>
            <th className="px-4 py-3.5">Couple Name</th>
            <th className="px-4 py-3.5">Phone &amp; WhatsApp</th>
            <th className="px-4 py-3.5">Program Slot</th>
            <th className="px-4 py-3.5">Payment</th>
            <th className="px-4 py-3.5">Status</th>
            <th className="px-4 py-3.5">Attendance</th>
            <th className="px-4 py-3.5">Photos</th>
            <th className="px-4 py-3.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 font-medium">
          {loading && submissions.length === 0 ? (
            <tr>
              <td colSpan={10} className="px-4 py-12 text-center text-slate-400">
                Loading registrations...
              </td>
            </tr>
          ) : submissions.length === 0 ? (
            <tr>
              <td colSpan={10} className="px-4 py-12 text-center text-slate-400">
                No registrations match the selected filters.
              </td>
            </tr>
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
              const displayAmount: number | undefined = sub.payment?.amount !== undefined ? sub.payment.amount : (isVip ? 0 : dynamicPrice);
              const amountLabel = displayAmount !== undefined ? ` (₹${displayAmount})` : '';

              return (
                <tr key={sub.inquiryId} className={`hover:bg-slate-50/80 transition-colors ${isSelected ? 'bg-rose-50/40' : ''}`}>
                  <td className="px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onToggleSelect(sub.inquiryId)}
                      className="rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                    />
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className={`font-mono font-extrabold text-xs px-1.5 py-0.5 rounded ${isVip ? 'bg-amber-50 text-amber-900 border border-amber-300' : 'text-rose-700'
                          }`}>
                          {sub.inquiryId}
                        </span>
                        {sub.seatNumber && sub.seatNumber !== sub.inquiryId ? (
                          <span className="font-mono font-extrabold text-xs px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-300" title="Seat number">
                            {sub.seatNumber}
                          </span>
                        ) : null}
                        {((sub as any).freeSeatType === 'INFLUENCER' || (sub as any).vipCategory === 'INFLUENCER' || (sub as any).freeSeatLinkCode === 'influencer') ? (
                          <span className="text-[9px] font-black uppercase px-1.5 py-0.5 bg-purple-100 text-purple-900 border border-purple-300 rounded shadow-2xs">
                            INFLUENCER
                          </span>
                        ) : ((sub as any).freeSeatLinkCode || (sub as any).freeSeatType) ? (
                          <span className="text-[9px] font-black uppercase px-1.5 py-0.5 bg-emerald-100 text-emerald-900 border border-emerald-300 rounded shadow-2xs">
                            FREE PASS
                          </span>
                        ) : isVip ? (
                          <span className="text-[9px] font-black uppercase px-1 py-0.5 bg-amber-100 text-amber-900 border border-amber-200 rounded">
                            VIP
                          </span>
                        ) : null}
                        {sub.previousInquiryId && (
                          <span
                            className="text-[9px] font-mono font-semibold px-1 py-0.5 bg-slate-100 text-slate-500 rounded border border-slate-200"
                            title={`Transferred from ${sub.previousInquiryId}`}
                          >
                            ex: {sub.previousInquiryId}
                          </span>
                        )}
                      </div>
                      {sub.previousInquiryId && sub.updatedAt && sub.updatedAt !== sub.createdAt ? (
                        <div className="flex flex-col text-[10px]">
                          <span className="text-amber-700 font-medium whitespace-nowrap flex items-center gap-1" title="Transferred / Modified Time">
                            <RefreshCwIcon className="w-2.5 h-2.5" />
                            <span>{formatSubmissionTime(sub.updatedAt)}</span>
                          </span>
                          <span className="text-slate-400 text-[9px] whitespace-nowrap" title="Original Submission Time">
                            orig: {formatSubmissionTime(sub.createdAt)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-400 font-medium block whitespace-nowrap">
                          {formatSubmissionTime(sub.createdAt)}
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <span className="font-bold text-slate-900 block">
                      {sub.husband?.name || sub.husbandName} &amp; {sub.wife?.name || sub.wifeName}
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                      <span className="text-[11px] text-slate-500 font-medium">{sub.surname}</span>
                      {sub.zoneName && (
                        <span className="text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200 px-1.5 py-0.5 rounded">
                          {sub.zoneName}
                        </span>
                      )}
                      {sub.anniversaryDate && (
                        <span className="text-[10px] text-stone-500 font-medium" title="Marriage Anniversary Date">
                          Anniversary: {formatToDDMMYYYY(sub.anniversaryDate)}
                        </span>
                      )}
                    </div>
                    {/* Ambassador Attribution */}
                    {sub.team100MemberName && (
                      <div className="flex items-center gap-1 mt-1">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200" title={`Registered via Team 100 Ambassador ${sub.team100MemberName}`}>
                          <StarIcon className="w-2.5 h-2.5 shrink-0" />
                          <span className="text-[9px]">Team 100:</span>
                          <span className="font-extrabold">{sub.team100MemberName}</span>
                          {sub.team100ReferralCode && (
                            <span className="font-mono text-[9px] opacity-75">({sub.team100ReferralCode})</span>
                          )}
                        </span>
                      </div>
                    )}
                    {sub.promoCode?.code && !sub.team100MemberName && (
                      <div className="flex items-center gap-1 mt-1">
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200">
                          <span>Promo:</span>
                          <span>{sub.promoCode.code}</span>
                        </span>
                      </div>
                    )}
                    {/* Free Seat / Influencer / Partner Link Attribution */}
                    {((sub as any).freeSeatLinkName || (sub as any).freeSeatLinkCode || (sub as any).freeSeatType || (sub as any).vipCategory === 'INFLUENCER') && (
                      <div className="flex items-center gap-1 mt-1">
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
                      <div className="flex items-center gap-1 mt-1">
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
                  </td>
                  <td className="px-4 py-3.5">
                    {hasTwoDistinctNumbers ? (
                      <div className="flex flex-col gap-1 items-start">
                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:+91${husbandPhone}`}
                            className="font-mono font-bold text-xs text-slate-900 hover:text-rose-600 flex items-center gap-1 transition-colors"
                            title="Call Husband"
                          >
                            <span className="text-[10px] text-slate-400 font-semibold">H:</span>
                            <PhoneIcon className="w-3 h-3 text-slate-400" />
                            <span>{husbandPhone}</span>
                          </a>
                          <a
                            href={getDirectWhatsAppUrl(husbandPhone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-600 hover:text-emerald-700 transition-colors"
                            title="Chat with Husband on WhatsApp"
                          >
                            <WhatsappIcon className="w-3 h-3" />
                          </a>
                        </div>
                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:+91${wifePhone}`}
                            className="font-mono font-bold text-xs text-slate-900 hover:text-rose-600 flex items-center gap-1 transition-colors"
                            title="Call Wife"
                          >
                            <span className="text-[10px] text-slate-400 font-semibold">W:</span>
                            <PhoneIcon className="w-3 h-3 text-slate-400" />
                            <span>{wifePhone}</span>
                          </a>
                          <a
                            href={getDirectWhatsAppUrl(wifePhone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-600 hover:text-emerald-700 transition-colors"
                            title="Chat with Wife on WhatsApp"
                          >
                            <WhatsappIcon className="w-3 h-3" />
                          </a>
                        </div>
                        {(sub.husband?.email || sub.wife?.email) && (
                          <span className="text-[10px] text-stone-400 truncate max-w-[170px]" title={`H: ${sub.husband?.email || '-'} | W: ${sub.wife?.email || '-'}`}>
                            Email: {sub.husband?.email || sub.wife?.email}
                          </span>
                        )}
                        {!isPaid && !isLead && (
                          <div className="flex items-center gap-1 mt-0.5">
                            <a
                              href={getWhatsAppMessageUrl(sub, husbandPhone)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded text-[9px] font-bold transition-all cursor-pointer"
                              title="Send payment link to Husband"
                            >
                              <span>Remind H</span>
                            </a>
                            <a
                              href={getWhatsAppMessageUrl(sub, wifePhone)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded text-[9px] font-bold transition-all cursor-pointer"
                              title="Send payment link to Wife"
                            >
                              <span>Remind W</span>
                            </a>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1 items-start">
                        <a
                          href={`tel:+91${cleanPrimary || cleanDigits}`}
                          className="font-mono font-bold text-slate-900 hover:text-rose-600 flex items-center gap-1 group transition-colors"
                          title="Click to Call Mobile Number"
                        >
                          <PhoneIcon className="w-3.5 h-3.5 text-slate-400 group-hover:text-rose-600" />
                          <span>{sub.phoneNumber}</span>
                        </a>
                        {(sub.husband?.email || sub.wife?.email) && (
                          <span className="text-[10px] text-stone-400 truncate max-w-[170px]" title={`H: ${sub.husband?.email || '-'} | W: ${sub.wife?.email || '-'}`}>
                            Email: {sub.husband?.email || sub.wife?.email}
                          </span>
                        )}
                        <div className="flex items-center gap-1 mt-0.5">
                          <a
                            href={getDirectWhatsAppUrl(cleanPrimary || sub.phoneNumber)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-md text-[10px] font-bold transition-all shadow-2xs cursor-pointer hover:scale-105"
                            title="Open WhatsApp Chat directly"
                          >
                            <WhatsappIcon className="w-3 h-3 text-emerald-600" />
                            <span>WhatsApp</span>
                          </a>
                          {!isPaid && !isLead && (
                            <a
                              href={getWhatsAppMessageUrl(sub)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-md text-[9px] font-bold transition-all cursor-pointer"
                              title="Send payment link on WhatsApp"
                            >
                              <span>Remind</span>
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="text-slate-900 font-semibold truncate block max-w-[170px]">
                      {sub.programName || 'N/A'}
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">{formatToDDMMYYYY(sub.programDate)}</span>
                  </td>
                  <td className="px-4 py-3.5">
                    {isPaid ? (
                      <div className="space-y-1">
                        {((sub as any).freeSeatLinkCode || (sub as any).freeSeatType || (sub as any).payment?.provider === 'free_complimentary' || displayAmount === 0) ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-purple-50 border border-purple-200 text-purple-900 whitespace-nowrap">
                            <CheckCircleIcon className="w-3 h-3 text-purple-600" />
                            {((sub as any).freeSeatType === 'INFLUENCER' || (sub as any).vipCategory === 'INFLUENCER' || (sub as any).freeSeatLinkCode === 'influencer') ? 'INFLUENCER PASS (₹0)' : 'COMPLIMENTARY PASS (₹0)'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 border border-emerald-200 text-emerald-800 whitespace-nowrap">
                            <CheckCircleIcon className="w-3 h-3 text-emerald-600" />
                            PAID{amountLabel}
                          </span>
                        )}
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-1 flex-wrap">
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
                                className="font-mono text-[9px] font-semibold text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 px-1.5 py-0.2 rounded cursor-pointer flex items-center gap-1 transition-colors"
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
                          </div>

                          {!sub.payment?.utr && sub.payment?.razorpayPaymentId && (
                            <button
                              type="button"
                              onClick={() => handleCopyRef(sub.payment!.razorpayPaymentId!, sub.inquiryId)}
                              className="font-mono text-[9px] text-slate-600 bg-slate-50 border border-slate-200 hover:bg-slate-100 px-1.5 py-0.2 rounded cursor-pointer flex items-center gap-1 transition-colors w-fit"
                              title="Click to copy Payment ID"
                            >
                              <span className="truncate max-w-[120px]">{sub.payment.razorpayPaymentId}</span>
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
                              className="font-mono text-[9px] text-slate-600 bg-slate-50 border border-slate-200 hover:bg-slate-100 px-1.5 py-0.2 rounded cursor-pointer flex items-center gap-1 transition-colors w-fit"
                              title="Click to copy ID"
                            >
                              <span className="truncate max-w-[120px]">ID: {sub.payment.paymentId}</span>
                              {copiedRefId === sub.inquiryId ? (
                                <span className="text-emerald-600 font-bold">✓</span>
                              ) : (
                                <CopyIcon className="w-2.5 h-2.5 text-slate-400" />
                              )}
                            </button>
                          )}

                          {sub.payment?.utr && sub.payment?.razorpayPaymentId && (
                            <span
                              className="text-[8.5px] text-slate-400 block font-mono truncate max-w-[140px]"
                              title={sub.payment.razorpayPaymentId}
                            >
                              {sub.payment.razorpayPaymentId}
                            </span>
                          )}
                        </div>
                      </div>
                    ) : isPaymentFailed ? (
                      <div className="space-y-0.5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-red-50 border border-red-200 text-red-700 whitespace-nowrap">
                          <AlertTriangleIcon className="w-3 h-3 text-red-600" />
                          FAILED
                        </span>
                      </div>
                    ) : sub.status === 'inquiry' && !sub.zoneId ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-sky-50 border border-sky-200 text-sky-800 whitespace-nowrap">
                        LEAD · CATEGORY NOT SELECTED
                      </span>
                    ) : (
                      <div className="space-y-1">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-50 border border-amber-200 text-amber-800 whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                          UNPAID{amountLabel}
                        </span>
                        <div>
                          <button
                            type="button"
                            onClick={() => onCopyPaymentLink(sub.inquiryId)}
                            className="text-[10px] font-bold text-rose-600 hover:text-rose-800 underline cursor-pointer"
                            title="Copy payment link"
                          >
                            {copiedId === sub.inquiryId ? '✓ Copied Link' : 'Copy Pay Link'}
                          </button>
                        </div>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border whitespace-nowrap ${isApproved
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : isRejected
                            ? 'bg-red-50 border-red-200 text-red-700'
                            : 'bg-amber-50 border-amber-200 text-amber-800'
                        }`}
                    >
                      {sub.status || 'pending'}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="w-32 min-w-0">
                      <LuxurySelect
                        size="sm"
                        variant="card"
                        value={sub.attendance || 'unmarked'}
                        onChange={(val) => onAttendance(sub.inquiryId, val as any)}
                        options={[
                          { value: 'unmarked', label: 'Unmarked' },
                          { value: 'present', label: 'Present', badge: 'IN' },
                          { value: 'absent', label: 'Absent' }
                        ]}
                      />
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col gap-1.5 items-start">
                      <div className="flex items-center gap-1.5">
                        {!isMissingCouplePhoto(sub) && !brokenPhotoMap[sub.inquiryId] ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (sub.hasArchivedOriginal) {
                                onOpenArchivedOriginal(sub.inquiryId, sub.driveUrl || (sub.driveFileId ? `https://drive.google.com/open?id=${sub.driveFileId}` : undefined));
                              } else {
                                onSelectImage(resolveDisplayImageUrl(sub.couplePhoto || sub.photoThumbnailUrl, 'normal'));
                              }
                            }}
                            className="w-8 h-8 rounded-md overflow-hidden border border-slate-200 bg-slate-100 flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
                            title={sub.hasArchivedOriginal ? "View Archived Google Drive Photo" : "View Thumbnail"}
                          >
                            <img
                              src={resolveDisplayImageUrl(sub.photoThumbnailUrl || sub.couplePhoto, 'thumbnail')}
                              alt="Photo"
                              className="w-full h-full object-cover"
                              loading="lazy"
                              decoding="async"
                              onError={() => {
                                setBrokenPhotoMap((prev) => ({ ...prev, [sub.inquiryId]: true }));
                              }}
                            />
                          </button>
                        ) : (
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
                              className="w-8 h-8 rounded-md bg-rose-50 hover:bg-rose-100 border-2 border-red-500 flex items-center justify-center text-red-600 shadow-2xs cursor-pointer hover:scale-110 active:scale-95 transition-transform"
                              title={`Photo Missing: Click to request couple photo on WhatsApp from ${sub.husbandName || 'Husband'} (${husbandPhone || 'No Phone'})`}
                            >
                              <span className="text-base font-black leading-none text-red-600 select-none">?</span>
                              {hasTwoDistinctNumbers && <span className="text-[8px] font-black ml-0.5">H</span>}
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
                                className="w-8 h-8 rounded-md bg-rose-50 hover:bg-rose-100 border-2 border-red-500 flex items-center justify-center text-red-600 shadow-2xs cursor-pointer hover:scale-110 active:scale-95 transition-transform"
                                title={`Photo Missing: Click to request couple photo on WhatsApp from ${sub.wifeName || 'Wife'} (${wifePhone})`}
                              >
                                <span className="text-base font-black leading-none text-red-600 select-none">?</span>
                                <span className="text-[8px] font-black ml-0.5">W</span>
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                const url = getPhotoUploadPageUrl(sub.inquiryId);
                                if (await copyTextSafely(url)) {
                                  toast.success(`Copied photo upload link for ${sub.inquiryId}`);
                                }
                              }}
                              className="w-7 h-8 rounded-md bg-slate-100 hover:bg-slate-200 border border-slate-300 flex items-center justify-center text-slate-700 cursor-pointer transition-colors"
                              title={`Copy Photo Upload Link (${getPhotoUploadPageUrl(sub.inquiryId)})`}
                            >
                              <LinkIcon className="w-3.5 h-3.5" />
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
                            className="px-2 py-0.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-md text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs hover:shadow-xs active:scale-95"
                            title="Open Original Photo in Google Drive (New Tab)"
                          >
                            <span>Drive</span>
                            <span>↗</span>
                          </a>
                        )}
                      </div>
                      {sub.photoStorageStatus === 'ARCHIVED' && (
                        <span className="text-[9px] font-bold text-sky-600 uppercase tracking-tight whitespace-nowrap">
                          Archived Original
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {isPending && !isLead && canApprove && (
                        <>
                          <button
                            onClick={() => onApprove(sub.inquiryId)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] rounded-lg shadow-2xs cursor-pointer whitespace-nowrap"
                            title="Approve & Confirm Registration"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => onReject(sub.inquiryId)}
                            className="px-2.5 py-1 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-bold text-[11px] rounded-lg cursor-pointer whitespace-nowrap"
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
                            className="px-2 py-1 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-bold text-[11px] rounded-lg cursor-pointer transition-colors whitespace-nowrap"
                            title="Open Gate Entry Pass"
                          >
                            Pass ↗
                          </a>
                          <a
                            href={`/invitation/${sub.inquiryId}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2 py-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-[11px] rounded-lg cursor-pointer transition-colors whitespace-nowrap"
                            title="Open Personalized Invitation Card"
                          >
                            Card ↗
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
                                className="p-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 rounded-lg cursor-pointer transition-colors flex items-center gap-0.5"
                                title="Send Pass & Card to Husband on WhatsApp"
                              >
                                <WhatsappIcon className="w-3.5 h-3.5 text-emerald-600" />
                                <span className="text-[10px] font-bold">H</span>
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
                                className="p-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 rounded-lg cursor-pointer transition-colors flex items-center gap-0.5"
                                title="Send Pass & Card to Wife on WhatsApp"
                              >
                                <WhatsappIcon className="w-3.5 h-3.5 text-emerald-600" />
                                <span className="text-[10px] font-bold">W</span>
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
                              className="p-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 rounded-lg cursor-pointer transition-colors"
                              title="Send Pass & Card on WhatsApp"
                            >
                              <WhatsappIcon className="w-3.5 h-3.5 text-emerald-600" />
                            </a>
                          ))}
                        </>
                      )}
                      {isRejected && canApprove && (
                        <button
                          onClick={() => onApprove(sub.inquiryId)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200 font-bold text-[11px] rounded-lg cursor-pointer whitespace-nowrap"
                          title="Re-approve this registration"
                        >
                          Re-Approve
                        </button>
                      )}
                      {onUpgradeSubmission && canEdit && (
                        <button
                          type="button"
                          onClick={() => onUpgradeSubmission(sub)}
                          className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 hover:border-amber-400 rounded-lg cursor-pointer transition-colors shadow-2xs flex items-center gap-1"
                          title="Upgrade Ticket Tier (Delta Payment / Comp)"
                        >
                          <SparklesIcon className="w-3.5 h-3.5 text-amber-600" />
                          <span className="text-[10px] font-extrabold hidden xl:inline">Upgrade</span>
                        </button>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => onEditSubmission(sub)}
                          className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 rounded-lg cursor-pointer transition-colors"
                          title="Edit details, change event slot, or adjust status"
                        >
                          <EditIcon className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {onDelete && (
                        <button
                          onClick={() => onDelete(sub.inquiryId)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 cursor-pointer transition-colors"
                          title="Move to Trash"
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
};

export const RegistrationsTable = React.memo(RegistrationsTableBase);

