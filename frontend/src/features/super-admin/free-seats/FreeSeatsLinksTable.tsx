import type { FreeSeatLinkItem } from '../../../types/freeSeats';
import { LinkIcon, CrownIcon, CopyIcon, ExternalLinkIcon, Share2Icon, EditIcon, EyeIcon, Trash2Icon } from '../../../components/Icons';

export interface FreeSeatsLinksTableProps {
  loading: boolean;
  filteredLinks: FreeSeatLinkItem[];
  isReadOnly: boolean;
  handleToggleStatus: (link: FreeSeatLinkItem) => Promise<void>;
  copyLinkUrl: (code: string) => void;
  shareOnWhatsApp: (link: FreeSeatLinkItem) => void;
  handleOpenEditModal: (link: FreeSeatLinkItem) => void;
  handleOpenRegistrations: (link: FreeSeatLinkItem) => Promise<void>;
  handleDeleteLink: (link: FreeSeatLinkItem) => Promise<void>;
}

export function FreeSeatsLinksTable({ loading, filteredLinks, isReadOnly, handleToggleStatus, copyLinkUrl, shareOnWhatsApp, handleOpenEditModal, handleOpenRegistrations, handleDeleteLink }: FreeSeatsLinksTableProps) {
  return (
    <>
      {/* Links Table View */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 text-center space-y-3">
            <div className="w-10 h-10 border-4 border-rose-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-bold text-slate-500">ફ્રી સીટ્સ લિંક્સ લોડ થઈ રહી છે...</p>
          </div>
        ) : filteredLinks.length === 0 ? (
          <div className="py-16 text-center space-y-3 max-w-sm mx-auto px-4">
            <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400">
              <LinkIcon className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-extrabold text-slate-900">કોઈ લિંક મળી નથી</h3>
            <p className="text-xs text-slate-500">
              નવી ફ્રી લિંક બનાવવા માટે ઉપર આપેલ &quot;નવી ફ્રી લિંક બનાવો&quot; બટનનો ઉપયોગ કરો.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">લિંક વિગત / નામ</th>
                  <th className="py-3.5 px-4">શ્રેણી / Type</th>
                  <th className="py-3.5 px-4">બેઠક શ્રેણી (Tier)</th>
                  <th className="py-3.5 px-4">ક્વોટા / વપરાશ</th>
                  <th className="py-3.5 px-4">સ્ટેટસ</th>
                  <th className="py-3.5 px-4 text-right">એક્શન્સ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLinks.map((link) => {
                  const used = link.usedSeats || 0;
                  const max = link.maxSeats || 0;
                  const pct = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0;
                  const isFull = max > 0 && used >= max;

                  return (
                    <tr key={link._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <div className="font-extrabold text-slate-900 text-sm">
                            {link.name}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-100">
                              /{link.code}
                            </span>
                            {link.notes && (
                              <span className="text-[10px] text-slate-400 truncate max-w-[180px]">
                                {link.notes}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {(link.linkType === 'VVIP_GUEST' || link.code === 'vvip') ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300">
                            <CrownIcon className="w-3 h-3 shrink-0" />
                            <span>Special VVIP</span>
                          </span>
                        ) : (link.allowAnyTier || link.linkType === 'GUEST_ANY_TIER') ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-100 text-indigo-900 border border-indigo-200">
                            Any Tier (Dynamic)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-100 text-blue-900 border border-blue-200">
                            {link.targetZoneName || 'Complimentary'}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-900">
                            {link.allowAnyTier || link.linkType === 'GUEST_ANY_TIER' ? 'Any Tier Pass (પસંદગીનું ટાયર)' : link.targetZoneName}
                          </div>
                          <div className="text-[10px] text-slate-500 flex items-center gap-1.5 font-medium">
                            <span>{link.allowAnyTier || link.linkType === 'GUEST_ANY_TIER' ? '₹0 (Any Tier Free)' : `₹${link.targetPrice}`}</span>
                            <span>•</span>
                            <span>ગેટ: {link.gate || 'Main'}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 min-w-[160px]">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-bold">
                            <span className="text-slate-700">
                              <strong>{used}</strong> {max > 0 ? `/ ${max} Seats` : 'Claimed'}
                            </span>
                            {max > 0 && (
                              <span className={`text-[10px] font-black ${isFull ? 'text-rose-600' : 'text-slate-500'}`}>
                                {isFull ? 'Housefull' : `${pct}%`}
                              </span>
                            )}
                          </div>
                          {max > 0 && (
                            <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  isFull ? 'bg-rose-500' : 'bg-emerald-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {isReadOnly ? (
                          <div
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold select-none ${
                              link.status === 'ACTIVE' && !isFull
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${link.status === 'ACTIVE' && !isFull ? 'bg-emerald-600' : 'bg-rose-600'}`} />
                            <span>{link.status === 'ACTIVE' && !isFull ? 'ACTIVE' : link.status === 'HOUSEFULL' || isFull ? 'HOUSEFULL' : 'CLOSED'}</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(link)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold cursor-pointer transition-all ${
                              link.status === 'ACTIVE' && !isFull
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${link.status === 'ACTIVE' && !isFull ? 'bg-emerald-600' : 'bg-rose-600'}`} />
                            <span>{link.status === 'ACTIVE' && !isFull ? 'ACTIVE' : link.status === 'HOUSEFULL' || isFull ? 'HOUSEFULL' : 'CLOSED'}</span>
                          </button>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {/* Copy Free Pass Link */}
                          <button
                            type="button"
                            onClick={() => copyLinkUrl(link.code)}
                            title="Copy 100% Free Pass Link (/free-pass?code=...)"
                            className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <CopyIcon className="w-4 h-4" />
                          </button>

                          {/* Copy / Open Public Scoreboard - Super Admin only */}
                          {!isReadOnly && (
                            <a
                              href={`/track/${encodeURIComponent(link.code.toUpperCase())}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open Public Tracking Scoreboard (/track/...)"
                              className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                            >
                              <ExternalLinkIcon className="w-4 h-4" />
                            </a>
                          )}

                          {/* Share on WhatsApp */}
                          <button
                            type="button"
                            onClick={() => shareOnWhatsApp(link)}
                            title="Share on WhatsApp"
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Share2Icon className="w-4 h-4" />
                          </button>

                          {/* Edit Link - Super Admin only */}
                          {!isReadOnly && (
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(link)}
                              title="Edit Link (નામ, સીટ્સ, સ્ટેટસ, ટિયર)"
                              className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <EditIcon className="w-4 h-4" />
                            </button>
                          )}

                          {/* View Registrations */}
                          <button
                            type="button"
                            onClick={() => handleOpenRegistrations(link)}
                            title="View Registered Couples"
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-[11px] rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                          >
                            <EyeIcon className="w-3.5 h-3.5" />
                            <span>કપલ્સ ({used})</span>
                          </button>

                          {/* Delete Link - Super Admin only */}
                          {!isReadOnly && (
                            <button
                              type="button"
                              onClick={() => handleDeleteLink(link)}
                              title="Delete Link"
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2Icon className="w-4 h-4" />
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
        )}
      </div>
    </>
  );
}
