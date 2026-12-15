import type { TrackingLink } from '../../../types/tracking';
import { LinkIcon, PhoneIcon, ShieldCheckIcon, CopyIcon, Share2Icon, ExternalLinkIcon, CheckCircle2Icon, XCircleIcon, EditIcon, EyeIcon, Trash2Icon } from '../../../components/Icons';

export interface TrackingLinksTableProps {
  loading: boolean;
  filteredLinks: TrackingLink[];
  searchQuery: string;
  openCreateModal: () => void;
  getRegistrationUrl: (link: TrackingLink) => string;
  getPublicTrackUrl: (code: string) => string;
  tierLabel: (programId: string, tierId: string) => string;
  copyToClipboard: (text: string, label: string) => void;
  shareOnWhatsApp: (link: TrackingLink) => void;
  handleToggleStatus: (link: TrackingLink) => Promise<void>;
  handleOpenEditModal: (link: TrackingLink) => void;
  handleViewRegistrations: (link: TrackingLink) => Promise<void>;
  handleDeleteLink: (link: TrackingLink) => Promise<void>;
}

export function TrackingLinksTable({ loading, filteredLinks, searchQuery, openCreateModal, getRegistrationUrl, getPublicTrackUrl, tierLabel, copyToClipboard, shareOnWhatsApp, handleToggleStatus, handleOpenEditModal, handleViewRegistrations, handleDeleteLink }: TrackingLinksTableProps) {
  return (
    <>
      {/* Table of Tracking Links */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-8 h-8 border-3 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-bold text-slate-500">લોડ થઈ રહ્યું છે...</p>
          </div>
        ) : filteredLinks.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400 border border-slate-200">
              <LinkIcon className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-extrabold text-slate-800">કોઈ ટ્રેકિંગ લિંક મળી નથી</h3>
              <p className="text-xs text-slate-500">
                {searchQuery ? 'સર્ચ ક્વેરી સાથે કોઈ લિંક મેળ ખાતી નથી.' : 'નવી લિંક ઉમેરવા માટે ઉપર "+ Add Tracking Link" બટન દબાવો.'}
              </p>
            </div>
            {!searchQuery && (
              <button
                onClick={openCreateModal}
                className="px-4 py-2 bg-rose-700 text-white rounded-xl text-xs font-bold hover:bg-rose-800 transition"
              >
                + Add First Tracking Link
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 uppercase text-[10px] tracking-wider font-extrabold">
                  <th className="py-3.5 px-4">Partner &amp; Code</th>
                  <th className="py-3.5 px-4">Seating Tier</th>
                  <th className="py-3.5 px-4">Direct Registration Link</th>
                  <th className="py-3.5 px-4">Public Stats (/track)</th>
                  <th className="py-3.5 px-4 text-center">Confirmed</th>
                  <th className="py-3.5 px-4 text-center">Revenue</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLinks.map(link => {
                  const regUrl = getRegistrationUrl(link);
                  const trackUrl = getPublicTrackUrl(link.code);

                  return (
                    <tr key={link._id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Partner Name & Code */}
                      <td className="py-4 px-4 align-top">
                        <div className="space-y-1">
                          <div className="font-extrabold text-slate-900 text-sm">{link.name}</div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 text-[11px]">
                              {link.code}
                            </span>
                            {link.phone && (
                              <span className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                                <PhoneIcon className="w-3 h-3 text-slate-400" />
                                {link.phone}
                              </span>
                            )}
                          </div>
                          {link.notes && <p className="text-[10px] text-slate-500 italic mt-0.5">{link.notes}</p>}
                        </div>
                      </td>

                      {/* Tier & Payment Mode */}
                      <td className="py-4 px-4 align-top">
                        <div className="space-y-1.5 max-w-xs">
                          {link.allowedTiers && link.allowedTiers.length > 1 ? (
                            <>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-extrabold text-slate-900 text-xs">
                                  {link.allowedTiers.length} Tiers Allowed:
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {link.allowedTiers.map(tierId => {
                                  return (
                                    <span
                                      key={tierId}
                                      className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200"
                                    >
                                      {tierLabel(link.programId, tierId)}
                                    </span>
                                  );
                                })}
                              </div>
                            </>
                          ) : (
                            <span className="font-bold text-slate-800 block">
                              {link.targetZoneName || link.targetZoneId} (₹{Number(link.targetPrice || 0).toLocaleString('en-IN')})
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                            <ShieldCheckIcon className="w-3 h-3 text-emerald-600" />
                            Razorpay Online Only
                          </span>
                        </div>
                      </td>

                      {/* Direct Registration Link */}
                      <td className="py-4 px-4 align-top">
                        <div className="space-y-1.5 max-w-xs">
                          <div className="p-2 bg-slate-50 rounded-lg border border-slate-200 font-mono text-[10px] text-slate-700 truncate select-all">
                            {regUrl}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => copyToClipboard(regUrl, 'રજીસ્ટ્રેશન લિંક')}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-bold text-[10px] flex items-center gap-1 transition cursor-pointer"
                            >
                              <CopyIcon className="w-3 h-3" />
                              Copy
                            </button>
                            <button
                              type="button"
                              onClick={() => shareOnWhatsApp(link)}
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg font-bold text-[10px] flex items-center gap-1 transition cursor-pointer"
                            >
                              <Share2Icon className="w-3 h-3 text-emerald-600" />
                              WhatsApp
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* Public Stats Page Link */}
                      <td className="py-4 px-4 align-top">
                        <div className="space-y-1.5 max-w-xs">
                          <div className="p-2 bg-amber-50/70 rounded-lg border border-amber-200 font-mono text-[10px] text-amber-900 truncate select-all">
                            {trackUrl}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => copyToClipboard(trackUrl, 'પબ્લિક સ્કોરબોર્ડ લિંક')}
                              className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-lg font-bold text-[10px] flex items-center gap-1 transition cursor-pointer"
                            >
                              <CopyIcon className="w-3 h-3" />
                              Copy
                            </button>
                            <a
                              href={`/track/${encodeURIComponent(link.code)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold text-[10px] flex items-center gap-1 transition"
                            >
                              <ExternalLinkIcon className="w-3 h-3" />
                              Open
                            </a>
                          </div>
                        </div>
                      </td>

                      {/* Confirmed Couples Count */}
                      <td className="py-4 px-4 align-top text-center">
                        <span className="font-extrabold text-sm text-slate-900 block font-mono">
                          {link.registeredCount || 0}
                        </span>
                        <span className="text-[10px] text-slate-500 font-medium">Couples</span>
                      </td>

                      {/* Revenue */}
                      <td className="py-4 px-4 align-top text-center">
                        <span className="font-extrabold text-sm text-emerald-700 block font-mono">
                          ₹{(link.totalRevenue || 0).toLocaleString('en-IN')}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">{link.clickCount || 0} clicks</span>
                      </td>

                      {/* Status Toggle */}
                      <td className="py-4 px-4 align-top text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(link)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-extrabold text-[10px] uppercase tracking-wider transition cursor-pointer border ${
                            link.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                          }`}
                        >
                          {link.status === 'ACTIVE' ? (
                            <>
                              <CheckCircle2Icon className="w-3 h-3 text-emerald-600" />
                              Active
                            </>
                          ) : (
                            <>
                              <XCircleIcon className="w-3 h-3 text-slate-500" />
                              Inactive
                            </>
                          )}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-4 align-top text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(link)}
                            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition cursor-pointer border border-transparent hover:border-slate-200"
                            title="લિંક એડિટ કરો (Edit Link)"
                          >
                            <EditIcon className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleViewRegistrations(link)}
                            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition cursor-pointer border border-transparent hover:border-slate-200"
                            title="રજીસ્ટ્રેશન વિગતો જુઓ"
                          >
                            <EyeIcon className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLink(link)}
                            className="p-2 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="ડિલીટ કરો"
                          >
                            <Trash2Icon className="w-4 h-4" />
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
