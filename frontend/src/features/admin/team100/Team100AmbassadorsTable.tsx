import React from 'react';
import type { Team100Member } from '../../../types/team100';
import { UsersIcon, CopyIcon, ExternalLinkIcon, PhoneIcon, WhatsappIcon, Share2Icon, TagIcon, Edit3Icon, Trash2Icon } from '../../../components/Icons';

export interface Team100AmbassadorsTableProps {
  loading: boolean;
  filteredMembers: Team100Member[];
  searchQuery: string;
  handleCopy: (text: string, label: string) => void;
  copiedCode: string | null;
  handleOpenCouplesModal: (member: Team100Member) => Promise<void>;
  isSuperAdmin: boolean;
  setSelectedMemberForLinks: React.Dispatch<React.SetStateAction<Team100Member | null>>;
  handleOpenEditModal: (member: Team100Member) => void;
  handleToggleStatus: (member: Team100Member) => Promise<void>;
  togglingId: string | null;
  handleDeleteMember: (member: Team100Member) => Promise<void>;
  deletingId: string | null;
}

export function Team100AmbassadorsTable({ loading, filteredMembers, searchQuery, handleCopy, copiedCode, handleOpenCouplesModal, isSuperAdmin, setSelectedMemberForLinks, handleOpenEditModal, handleToggleStatus, togglingId, handleDeleteMember, deletingId }: Team100AmbassadorsTableProps) {
  return (
    <>
      {/* Ambassadors Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-3 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs font-bold text-slate-500">Loading Team 100 ambassadors &amp; race stats...</p>
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
              <UsersIcon className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-800">No Ambassadors Found</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {searchQuery ? 'No members match your search criteria.' : 'Click "+ Add Team 100 Member" to enroll your first campaign ambassador.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                  <th className="py-3.5 px-4 text-center w-16">Rank</th>
                  <th className="py-3.5 px-4">Ambassador</th>
                  <th className="py-3.5 px-4">Phone / WhatsApp</th>
                  <th className="py-3.5 px-4">Seat Quota &amp; Progress</th>
                  <th className="py-3.5 px-4">Tier Links &amp; Promo Codes</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium">
                {filteredMembers.map((m) => {
                  const isFirst = m.rank === 1;
                  const isSecond = m.rank === 2;
                  const isThird = m.rank === 3;
                  const quota = m.allocatedSeats || m.targetCount || 50;
                  const remaining = Math.max(0, quota - m.registeredCount);

                  const origin = typeof window !== 'undefined' ? window.location.origin : '';
                  const heartbeatPromo = (m.promoCodes || []).find(
                    p => p.tierPrice === 999 || p.tierId === 'zone-heartbeat' || p.tierName?.toLowerCase().includes('heartbeat')
                  );
                  const heartbeatTierId = heartbeatPromo?.tierId || 'zone-heartbeat';
                  const heartbeatUrl = `${origin}/event/${m.programId || 'prog-25oct-mega-seminar-2026'}?ref=${m.referralCode}&tier=${heartbeatTierId}`;
                  const trackUrl = `${origin}/track/${encodeURIComponent(m.referralCode)}`;

                  const whatsappText = `નમસ્તે, હું ${m.name} (Team 100). એક દુજે કે લિયે વિશ્વ રેકોર્ડ કપલ સેમિનાર (25 Oct) માટે મારી ખાસ હાર્ટબીટ પાસ (₹999) લિંક દ્વારા આપનું રજીસ્ટ્રેશન કરો:\n\n👉 રજીસ્ટ્રેશન ફોર્મ લિંક: ${heartbeatUrl}`;
                  const waUrl = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

                  const trackWhatsappText = `નમસ્તે, હું ${m.name} (Team 100). એક દુજે કે લિયે વિશ્વ રેકોર્ડ કપલ સેમિનાર (25 Oct 2026, સુરત) માટે અત્યાર સુધી કેટલા કપલ્સ નોંધાયા તે લાઇવ જોવા માટે અમારું પબ્લિક ટ્રેકિંગ સ્કોરબોર્ડ જુઓ:\n\n📊 લાઇવ ટ્રેકિંગ સ્કોરબોર્ડ: ${trackUrl}\n\n👉 રજીસ્ટ્રેશન ફોર્મ લિંક: ${heartbeatUrl}`;
                  const trackWaUrl = `https://wa.me/?text=${encodeURIComponent(trackWhatsappText)}`;

                  return (
                    <tr key={m._id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Rank */}
                      <td className="py-3.5 px-4 text-center font-mono font-black">
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-xl text-xs font-black ${
                            isFirst
                              ? 'bg-amber-100 text-amber-900 border border-amber-300'
                              : isSecond
                              ? 'bg-slate-200 text-slate-800 border border-slate-300'
                              : isThird
                              ? 'bg-amber-50 text-amber-950 border border-amber-200'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          #{m.rank || '-'}
                        </span>
                      </td>

                      {/* Name & Primary ₹999 Tier Link + Public Track Link */}
                      <td className="py-3.5 px-4">
                        <span className="font-extrabold text-slate-900 block text-sm">{m.name}</span>
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleCopy(heartbeatUrl, '₹999 Heartbeat Link')}
                            className="inline-flex items-center gap-1 text-[10px] font-mono font-bold bg-rose-50 hover:bg-rose-100 text-rose-900 px-2 py-0.5 rounded border border-rose-200 transition-colors cursor-pointer"
                            title="Click to copy ₹999 Heartbeat pass direct form link"
                          >
                            <span>₹999 Direct Link</span>
                            <CopyIcon className="w-3 h-3 text-rose-600" />
                          </button>
                          <a
                            href={trackUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] font-mono font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-900 px-2 py-0.5 rounded border border-indigo-200 transition-colors cursor-pointer"
                            title="Open public live tracking scoreboard page"
                          >
                            <span>Track Link</span>
                            <ExternalLinkIcon className="w-2.5 h-2.5 text-indigo-600" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopy(trackUrl, 'Public Track Link')}
                            className="inline-flex items-center gap-1 text-[10px] font-mono font-bold bg-slate-50 hover:bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200 transition-colors cursor-pointer"
                            title="Copy public tracking link"
                          >
                            <CopyIcon className="w-2.5 h-2.5" />
                          </button>
                          {copiedCode === heartbeatUrl && (
                            <span className="text-[10px] text-emerald-600 font-bold">Copied Form!</span>
                          )}
                          {copiedCode === trackUrl && (
                            <span className="text-[10px] text-indigo-600 font-bold">Copied Track!</span>
                          )}
                        </div>
                      </td>

                      {/* Phone & Share */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <a
                            href={`tel:+91${m.phone}`}
                            className="font-mono font-bold text-slate-900 hover:text-rose-600 flex items-center gap-1 transition-colors"
                          >
                            <PhoneIcon className="w-3 h-3 text-slate-400" />
                            <span>{m.phone}</span>
                          </a>
                          <div className="flex items-center gap-1 flex-wrap">
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded border border-emerald-200 transition-colors"
                              title="Share ₹999 pass message via WhatsApp"
                            >
                              <WhatsappIcon className="w-3 h-3" />
                              <span>Share ₹999</span>
                            </a>
                            <a
                              href={trackWaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2 py-0.5 rounded border border-indigo-200 transition-colors"
                              title="Share live tracking scoreboard via WhatsApp"
                            >
                              <Share2Icon className="w-3 h-3 text-indigo-600" />
                              <span>Share Track</span>
                            </a>
                          </div>
                        </div>
                      </td>

                      {/* Goal Quota Progress (Option C) & Revenue */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1.5 min-w-[150px]">
                          <div className="flex items-center justify-between text-xs">
                            <button
                              type="button"
                              onClick={() => handleOpenCouplesModal(m)}
                              className="font-extrabold text-rose-700 hover:text-rose-900 underline flex items-center gap-1 cursor-pointer transition-colors"
                              title="Click to view all registered couples & names"
                            >
                              <span>{m.registeredCount} Confirmed</span>
                              <ExternalLinkIcon className="w-2.5 h-2.5 opacity-70" />
                            </button>
                            <span className="text-[10px] font-bold text-slate-500">/ {quota} Quota</span>
                          </div>
                          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                            <div
                              className="bg-rose-600 h-full rounded-full transition-all"
                              style={{ width: `${m.progressPercent || 0}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px]">
                            {isSuperAdmin && (
                              <span className="font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200" title="Total Revenue collected via this Ambassador">
                                ₹{(m.totalRevenue || 0).toLocaleString('en-IN')}
                              </span>
                            )}
                            <span className={`text-slate-500 ${!isSuperAdmin ? 'w-full text-right' : ''}`}>
                              Rem: <strong className="text-slate-800">{remaining}</strong>
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenCouplesModal(m)}
                            className="w-full py-1 px-2 text-[10px] font-black uppercase tracking-wider rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                            title="Open registered couples roster"
                          >
                            <UsersIcon className="w-3 h-3 text-rose-600" />
                            <span>View Couples ({m.registeredCount})</span>
                          </button>
                        </div>
                      </td>

                      {/* Tier Links & Promo Codes */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedMemberForLinks(m)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                          >
                            <TagIcon className="w-3.5 h-3.5 text-rose-700" />
                            <span>5 Tier Links ({ (m.promoCodes || []).filter(p => p.isActive).length } Active)</span>
                          </button>
                        </div>
                      </td>

                      {/* Status & Housefull Auto-Detection */}
                      <td className="py-3.5 px-4">
                        {m.status === 'ACTIVE' && remaining === 0 ? (
                          <div className="space-y-1">
                            <span
                              className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border bg-rose-100 text-rose-800 border-rose-300 inline-flex items-center gap-1 shadow-2xs"
                              title="Allocated quota reached (Housefull). Edit to increase seats to reactivate."
                            >
                              <span>● HOUSEFULL</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(m)}
                              className="block text-[10px] text-rose-700 underline font-bold hover:text-rose-900 cursor-pointer"
                            >
                              Edit to Reactivate &rarr;
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(m)}
                            disabled={togglingId === m._id}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border cursor-pointer transition-all ${
                              m.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                            }`}
                          >
                            {togglingId === m._id ? 'Updating...' : m.status}
                          </button>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(m)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                            title="Edit Ambassador details, quota, and tier toggles"
                          >
                            <Edit3Icon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMember(m)}
                            disabled={deletingId === m._id}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                            title="Remove from Team 100"
                          >
                            <Trash2Icon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
