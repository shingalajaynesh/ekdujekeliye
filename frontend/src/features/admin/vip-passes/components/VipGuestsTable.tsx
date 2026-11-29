'use client';

import React from 'react';
import {
  SparklesIcon,
  PhoneIcon,
  WhatsappIcon,
  ClockIcon,
  CheckIcon,
  ExternalLinkIcon,
  EditIcon,
  TrashIcon,
  MapPinIcon
} from '@/components/Icons';
import { LuxurySelect } from '@/components/LuxurySelect';
import { Submission } from '@/types';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { resolveDisplayImageUrl } from '@/utils/mediaPresets';
import { auditApi } from '@/services/admin/auditApi';

interface VipGuestsTableProps {
  loading: boolean;
  filteredGuests: Submission[];
  approvingId: string | null;
  resendingId: string | null;
  copiedId: string | null;
  onCopyId: (id: string) => void;
  onAttendanceChange: (inquiryId: string, attendance: 'present' | 'absent' | 'unmarked') => void;
  onSelectImage: (url: string) => void;
  onApproveVip: (inquiryId: string, name: string) => void;
  onDeleteVip: (id: string, name: string) => void;
  onResendWhatsApp: (guest: Submission) => void;
  onEditGuest: (guest: Submission) => void;
  onOpenIssueModal: () => void;
  canApprove?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canSendPass?: boolean;
}

export function VipGuestsTable({
  loading,
  filteredGuests,
  approvingId,
  resendingId,
  copiedId,
  onCopyId,
  onAttendanceChange,
  onSelectImage,
  onApproveVip,
  onDeleteVip,
  onResendWhatsApp,
  onEditGuest,
  onOpenIssueModal,
  canApprove = true,
  canEdit = true,
  canDelete = true,
  canSendPass = true
}: VipGuestsTableProps) {
  const formatSubmissionTime = (dateStr?: string) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return 'N/A';
      return d.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return 'N/A';
    }
  };

  const getWhatsAppMessageUrl = (g: Submission) => {
    const digits = g.phoneNumber.replace(/\D/g, '').slice(-10);
    if (!digits) return '#';
    const text = `નમસ્તે ${g.husbandName} & ${g.wifeName}, એક દુજે કે લિયે સેમિનાર (${g.inquiryId}) માટે તમારો VIP પાસ તૈયાર છે.\n\nતમારો ડિજિટલ એન્ટ્રી પાસ: https://www.ekdujekeliye.in/pass/${g.inquiryId}\n\nતમારું પર્સનલાઇઝ્ડ ઇન્વિટેશન કાર્ડ: https://www.ekdujekeliye.in/invitation/${g.inquiryId}`;
    return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
      {loading ? (
        <div className="py-16 text-center text-xs text-slate-500 font-medium">
          Loading VIP Guest List...
        </div>
      ) : filteredGuests.length === 0 ? (
        <div className="py-16 text-center space-y-3 p-6">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto text-amber-500">
            <SparklesIcon className="w-7 h-7" />
          </div>
          <h3 className="font-extrabold text-sm text-slate-800">No VIP Passes Found</h3>
          <p className="text-xs text-slate-500 font-medium max-w-sm mx-auto">
            Issue honorary passes for special invitees, family members, or sponsors.
          </p>
          <button
            onClick={onOpenIssueModal}
            className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-600 hover:to-rose-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer inline-block"
          >
            + Issue First VIP Pass
          </button>
        </div>
      ) : (
        <div>
          {/* Desktop Table View (lg and above) */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                  <th className="py-3.5 px-4">Pass ID &amp; Submitted</th>
                  <th className="py-3.5 px-4">Invited VIP Couple</th>
                  <th className="py-3.5 px-4">Phone &amp; WhatsApp</th>
                  <th className="py-3.5 px-4">Program Slot</th>
                  <th className="py-3.5 px-4">Payment / Type</th>
                  <th className="py-3.5 px-4">Gate Attendance</th>
                  <th className="py-3.5 px-4">Couple Photo</th>
                  <th className="py-3.5 px-4 text-right">Pass Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium">
                {filteredGuests.map((g) => {
                  const cleanDigits = g.phoneNumber.replace(/\D/g, '').slice(-10);

                  return (
                    <tr
                      key={g._id || g.inquiryId}
                      className="hover:bg-slate-50/60 transition-colors"
                    >
                      {/* Pass ID & Submitted */}
                      <td className="py-3.5 px-4 font-mono font-bold">
                        <div className="space-y-0.5">
                          <span className="px-2.5 py-0.5 bg-amber-50 text-amber-900 border border-amber-300 rounded-lg text-xs font-mono font-extrabold tracking-wide inline-flex items-center gap-1">
                            <SparklesIcon className="w-3 h-3 text-amber-600 flex-shrink-0" />
                            <span>{g.inquiryId}</span>
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium block whitespace-nowrap">
                            {formatSubmissionTime(g.createdAt)}
                          </span>
                        </div>
                      </td>

                      {/* Couple Name */}
                      <td className="py-3.5 px-4">
                        <span className="font-extrabold text-slate-900 block truncate">
                          {g.husbandName} &amp; {g.wifeName}
                        </span>
                        <span className="text-[11px] text-slate-500 font-semibold">
                          {g.surname}
                        </span>
                        {(g.vipLinkName || g.vipCategory || g.zoneName) && (
                          <div className="mt-1 flex items-center gap-1 flex-wrap">
                            {g.zoneName && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-800 border border-rose-200 shadow-2xs">
                                Tier: {g.zoneName} {g.gate ? `• Gate: ${g.gate}` : ''}
                              </span>
                            )}
                            {(g.vipLinkName || g.vipCategory) && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-amber-50 text-amber-900 border border-amber-300 flex items-center gap-1 shadow-2xs">
                                <span>
                                  {g.vipCategory === 'TITLE_SPONSOR'
                                    ? 'Title Sponsor'
                                    : g.vipCategory === 'POWERED_BY'
                                    ? 'Powered By'
                                    : g.vipCategory === 'CO_POWERED_BY'
                                    ? 'Co-Powered By'
                                    : g.vipCategory === 'SUPPORTED_BY'
                                    ? 'Supported By'
                                    : g.vipCategory === 'VIP_GUEST'
                                    ? 'VIP Guest'
                                    : 'VIP Link'}
                                </span>
                                {g.vipLinkName && g.vipLinkName !== g.vipCategory && (
                                  <span className="opacity-75 font-bold">({g.vipLinkName})</span>
                                )}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Phone & WhatsApp */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-1 items-start">
                          <a
                            href={`tel:+91${cleanDigits}`}
                            className="font-mono font-bold text-slate-900 hover:text-rose-600 flex items-center gap-1 group transition-colors"
                            title="Click to Call Mobile Number"
                          >
                            <PhoneIcon className="w-3 h-3 text-slate-400 group-hover:text-rose-600 transition-colors" />
                            <span>{g.phoneNumber}</span>
                          </a>
                          <a
                            href={`https://wa.me/91${cleanDigits}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[10px] text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-1.5 py-0.5 rounded transition-colors"
                            title="Direct WhatsApp Chat"
                          >
                            <WhatsappIcon className="w-2.5 h-2.5 text-emerald-600" />
                            <span>WhatsApp</span>
                          </a>
                        </div>
                      </td>

                      {/* Program Slot */}
                      <td className="py-3.5 px-4 text-slate-600">
                        <div className="font-bold text-slate-800 truncate">
                          {g.programName || 'VIP Seminar Slot'}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {formatToDDMMYYYY(g.programDate)} &bull; {g.programTime || '8:30 PM'}
                        </div>
                      </td>

                      {/* Payment Pill */}
                      <td className="py-3.5 px-4">
                        {g.status === 'pending' ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase bg-amber-100 border border-amber-300 text-amber-900 inline-flex items-center gap-1 whitespace-nowrap animate-pulse">
                            <ClockIcon className="w-3 h-3 text-amber-700" />
                            <span>⏳ Pending Approval</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase bg-amber-50 border border-amber-300 text-amber-900 inline-flex items-center gap-1 whitespace-nowrap">
                            <SparklesIcon className="w-3 h-3 text-amber-600" />
                            <span>Paid (₹0) MANUAL_INVITE</span>
                          </span>
                        )}
                      </td>

                      {/* Attendance Dropdown */}
                      <td className="py-3.5 px-4">
                        <div className="w-36">
                          <LuxurySelect
                            size="sm"
                            variant="subtle"
                            value={g.attendance || 'unmarked'}
                            onChange={(val) => onAttendanceChange(g.inquiryId, val as any)}
                            options={[
                              { value: 'unmarked', label: 'Unmarked' },
                              { value: 'present', label: 'Present', badge: 'IN' },
                              { value: 'absent', label: 'Absent' }
                            ]}
                          />
                        </div>
                      </td>

                      {/* Photo Thumbnail */}
                      <td className="py-3.5 px-4">
                        {g.couplePhoto ? (
                          <button
                            type="button"
                            onClick={() =>
                              onSelectImage(
                                resolveDisplayImageUrl(
                                  g.couplePhoto || g.photoThumbnailUrl,
                                  'normal'
                                )
                              )
                            }
                            className="w-10 h-10 rounded-xl overflow-hidden border border-slate-200 bg-white cursor-pointer shadow-xs hover:scale-105 transition-transform"
                            title="Click to zoom couple photo"
                          >
                            <img
                              src={resolveDisplayImageUrl(
                                g.photoThumbnailUrl || g.couplePhoto,
                                'thumbnail'
                              )}
                              alt="VIP Couple"
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                          </button>
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 text-[9px] font-bold">
                            No Pic
                          </div>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {g.status === 'pending' ? (
                            <>
                              {canApprove && (
                                <button
                                  type="button"
                                  disabled={approvingId === g.inquiryId}
                                  onClick={() =>
                                    onApproveVip(
                                      g.inquiryId,
                                      `${g.husbandName} & ${g.wifeName}`
                                    )
                                  }
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-lg text-xs font-black transition-all shadow-xs flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                                  title="Approve and activate this VIP pass"
                                >
                                  {approvingId === g.inquiryId ? (
                                    <span>Approving...</span>
                                  ) : (
                                    <>
                                      <CheckIcon className="w-3.5 h-3.5" />
                                      <span>Approve Pass</span>
                                    </>
                                  )}
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onDeleteVip(
                                      g._id || g.inquiryId,
                                      `${g.husbandName} & ${g.wifeName}`
                                    )
                                  }
                                  className="px-2 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold transition-all cursor-pointer"
                                  title="Decline / Delete Request"
                                >
                                  <span>✕</span>
                                </button>
                              )}
                            </>
                          ) : (
                            <>
                              <a
                                href={`/pass/${g.inquiryId}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-[11px] font-bold transition-all whitespace-nowrap"
                                title="Open Gate Entry Pass"
                              >
                                Pass ↗
                              </a>
                              <a
                                href={`/invitation/${g.inquiryId}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-[11px] font-bold transition-all whitespace-nowrap"
                                title="Open Personalized Invitation Card"
                              >
                                Card ↗
                              </a>
                              {canSendPass && (
                                <button
                                  type="button"
                                  onClick={() => onResendWhatsApp(g)}
                                  disabled={resendingId === g.inquiryId}
                                  className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
                                  title="Send VIP Pass & Invitation via WhatsApp"
                                >
                                  <WhatsappIcon className="w-3 h-3 text-emerald-600" />
                                  <span>
                                    {resendingId === g.inquiryId ? 'Sending...' : 'WhatsApp'}
                                  </span>
                                </button>
                              )}
                            </>
                          )}
                          {canSendPass && (
                            <a
                              href={getWhatsAppMessageUrl(g)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() =>
                                void auditApi.trackAction({
                                  category: 'PASS',
                                  action: 'VIP_PASS_WHATSAPP_OPEN',
                                  entityType: 'Registration',
                                  entityId: g.inquiryId,
                                  eventId: typeof g.programId === 'string' ? g.programId : '',
                                  summary: `Opened manual VIP Pass WhatsApp (wa.me) for ${g.husbandName} & ${g.wifeName} (${g.inquiryId})`,
                                  metadata: { phone: g.phoneNumber }
                                })
                              }
                              className="p-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 rounded-lg cursor-pointer transition-colors"
                              title="Open in WhatsApp Web (wa.me)"
                            >
                              <ExternalLinkIcon className="w-3.5 h-3.5 text-emerald-600" />
                            </a>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => onEditGuest(g)}
                              className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 rounded-lg transition-all cursor-pointer"
                              title="Edit VIP details & slot"
                            >
                              <EditIcon className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() =>
                                onDeleteVip(g._id || '', `${g.husbandName} & ${g.wifeName}`)
                              }
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                              title="Revoke / Delete VIP Pass"
                            >
                              <TrashIcon className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile & Tablet Cards View (< lg screens) */}
          <div className="lg:hidden p-3 sm:p-4 space-y-3.5">
            {filteredGuests.map((g) => {
              const cleanDigits = g.phoneNumber.replace(/\D/g, '').slice(-10);

              return (
                <div
                  key={g._id || g.inquiryId}
                  className="bg-white border border-amber-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs space-y-3.5"
                >
                  {/* Row 1: Pass ID Chip, Date/Time, and Trash */}
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="px-2.5 py-0.5 bg-amber-50 text-amber-900 border border-amber-300 rounded-lg text-xs font-mono font-extrabold tracking-wide inline-flex items-center gap-1">
                        <SparklesIcon className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                        <span>{g.inquiryId}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onCopyId(g.inquiryId)}
                        className="text-[10px] text-slate-400 hover:text-slate-700 font-bold px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 transition-colors"
                        title="Copy Pass ID"
                      >
                        {copiedId === g.inquiryId ? '✓' : 'Copy'}
                      </button>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0 text-slate-400 text-[10px]">
                      {g.createdAt && (
                        <span className="font-medium text-slate-500 whitespace-nowrap">
                          {formatSubmissionTime(g.createdAt)}
                        </span>
                      )}
                      {canDelete && (
                        <button
                          onClick={() =>
                            onDeleteVip(g._id || '', `${g.husbandName} & ${g.wifeName}`)
                          }
                          className="p-1 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                          title="Revoke VIP Pass"
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Row 2: Status Chips */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {g.status === 'pending' ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-100 border border-amber-300 text-amber-900 inline-flex items-center gap-1 animate-pulse">
                        <ClockIcon className="w-3 h-3 text-amber-700" />
                        <span>⏳ Pending Approval</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-50 border border-amber-300 text-amber-900 inline-flex items-center gap-1">
                        <SparklesIcon className="w-3 h-3 text-amber-600" />
                        <span>Paid (₹0) MANUAL_INVITE</span>
                      </span>
                    )}
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-100 text-amber-900 border border-amber-200">
                      Honorary VIP
                    </span>
                    {g.zoneName && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-900 border border-rose-300">
                        {g.zoneName} {g.gate ? `(${g.gate})` : ''}
                      </span>
                    )}
                    {(g.vipLinkName || g.vipCategory) && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-200 text-amber-950 border border-amber-400 flex items-center gap-1 shadow-2xs">
                        <span>{g.vipLinkName || g.vipCategory}</span>
                      </span>
                    )}
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border whitespace-nowrap ${
                        g.attendance === 'present'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : g.attendance === 'absent'
                          ? 'bg-slate-100 border-slate-300 text-slate-600'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      {g.attendance === 'present'
                        ? '✓ Present'
                        : g.attendance === 'absent'
                        ? 'Absent'
                        : 'Unmarked'}
                    </span>
                  </div>

                  {/* Row 3: VIP Couple Information + Photo */}
                  <div className="flex items-start gap-3 bg-amber-50/50 border border-amber-200/60 rounded-xl p-3">
                    <div className="flex flex-col items-center gap-1 flex-shrink-0">
                      {g.couplePhoto ? (
                        <button
                          type="button"
                          onClick={() =>
                            onSelectImage(
                              resolveDisplayImageUrl(
                                g.couplePhoto || g.photoThumbnailUrl,
                                'normal'
                              )
                            )
                          }
                          className="w-14 h-14 rounded-xl overflow-hidden border border-amber-200 bg-white cursor-pointer shadow-xs active:scale-95 transition-transform"
                          title="Tap to enlarge photo"
                        >
                          <img
                            src={resolveDisplayImageUrl(
                              g.photoThumbnailUrl || g.couplePhoto,
                              'thumbnail'
                            )}
                            alt="Couple"
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        </button>
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-amber-100/80 border border-amber-300 flex items-center justify-center text-amber-800 text-[11px] font-bold">
                          <SparklesIcon className="w-6 h-6 text-amber-500" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <h4 className="font-extrabold text-slate-900 text-sm leading-snug break-words">
                        {g.husbandName} &amp; {g.wifeName}
                      </h4>
                      <p className="text-xs text-slate-600 font-semibold">{g.surname}</p>
                      <div className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5 pt-0.5">
                        <MapPinIcon className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span className="truncate">
                          {g.programName || 'VIP Special Guest'} (
                          {formatToDDMMYYYY(g.programDate)})
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Row 4: Communication Bar */}
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={`tel:+91${cleanDigits}`}
                      className="px-3 py-2 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-900 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                      title="Call VIP Guest"
                    >
                      <PhoneIcon className="w-3.5 h-3.5 text-slate-700 flex-shrink-0" />
                      <span className="truncate font-mono">{g.phoneNumber}</span>
                    </a>

                    <a
                      href={`https://wa.me/91${cleanDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                      title="Chat on WhatsApp"
                    >
                      <WhatsappIcon className="w-3.5 h-3.5 text-white flex-shrink-0" />
                      <span>WhatsApp</span>
                    </a>
                  </div>

                  {/* Row 5: Attendance Selector & Actions Strip */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex-1 min-w-0">
                      <LuxurySelect
                        size="sm"
                        variant="card"
                        value={g.attendance || 'unmarked'}
                        onChange={(val) => onAttendanceChange(g.inquiryId, val as any)}
                        options={[
                          { value: 'unmarked', label: 'Unmarked Attendance' },
                          { value: 'present', label: 'Present (Checked In)', badge: 'IN' },
                          { value: 'absent', label: 'Absent' }
                        ]}
                      />
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {g.status === 'pending' ? (
                        <>
                          {canApprove && (
                            <button
                              type="button"
                              disabled={approvingId === g.inquiryId}
                              onClick={() =>
                                onApproveVip(g.inquiryId, `${g.husbandName} & ${g.wifeName}`)
                              }
                              className="px-3 py-1.5 min-h-[34px] bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-black text-xs rounded-xl flex items-center gap-1 shadow-xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              title="Approve and activate this VIP pass"
                            >
                              {approvingId === g.inquiryId ? (
                                <span>Approving...</span>
                              ) : (
                                <>
                                  <CheckIcon className="w-3.5 h-3.5" />
                                  <span>Approve Pass</span>
                                </>
                              )}
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() =>
                                onDeleteVip(
                                  g._id || g.inquiryId,
                                  `${g.husbandName} & ${g.wifeName}`
                                )
                              }
                              className="px-2.5 py-1.5 min-h-[34px] bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl cursor-pointer"
                              title="Decline / Delete Request"
                            >
                              <span>✕</span>
                            </button>
                          )}
                        </>
                      ) : (
                        <>
                          <a
                            href={`/pass/${g.inquiryId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 min-h-[34px] bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-bold text-xs rounded-xl flex items-center gap-1 shadow-2xs"
                            title="Open Gate Entry Pass"
                          >
                            <span>Pass</span>
                            <span>↗</span>
                          </a>

                          <a
                            href={`/invitation/${g.inquiryId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 min-h-[34px] bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-xs rounded-xl flex items-center gap-1 shadow-2xs"
                            title="Open Personalized Invitation Card"
                          >
                            <span>Card</span>
                            <span>↗</span>
                          </a>

                          {canSendPass && (
                            <button
                              type="button"
                              onClick={() => onResendWhatsApp(g)}
                              disabled={resendingId === g.inquiryId}
                              className="px-2.5 py-1.5 min-h-[34px] bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center gap-1 shadow-xs cursor-pointer disabled:opacity-50"
                              title="Send Official VIP Pass & Invitation Card via Meta WhatsApp API"
                            >
                              <WhatsappIcon
                                className={`w-3.5 h-3.5 ${
                                  resendingId === g.inquiryId ? 'animate-spin' : ''
                                }`}
                              />
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {canSendPass && (
                        <a
                          href={getWhatsAppMessageUrl(g)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            void auditApi.trackAction({
                              category: 'PASS',
                              action: 'VIP_PASS_WHATSAPP_OPEN',
                              entityType: 'Registration',
                              entityId: g.inquiryId,
                              eventId: typeof g.programId === 'string' ? g.programId : '',
                              summary: `Opened manual VIP Pass WhatsApp (wa.me) for ${g.husbandName} & ${g.wifeName} (${g.inquiryId})`,
                              metadata: { phone: g.phoneNumber }
                            })
                          }
                          className="px-2.5 py-1.5 min-h-[34px] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-xs rounded-xl flex items-center gap-1"
                          title="Open in WhatsApp Web (wa.me)"
                        >
                          <span>wa.me ↗</span>
                        </a>
                      )}

                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => onEditGuest(g)}
                          className="px-2.5 py-1.5 min-h-[34px] bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl flex items-center gap-1 cursor-pointer transition-colors"
                          title="Edit VIP details & slot"
                        >
                          <EditIcon className="w-3.5 h-3.5 text-slate-600" />
                          <span>Edit</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
