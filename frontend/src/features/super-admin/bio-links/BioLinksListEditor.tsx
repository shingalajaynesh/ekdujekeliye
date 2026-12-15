import { AVAILABLE_ICONS } from './bioLinkIcons';
import React from 'react';
import type { BioLinkProfile } from '../../../types/bioLink';
import { PlusIcon, LinkIcon, ArrowUpIcon, ArrowDownIcon, StarIcon, EditIcon, Trash2Icon, UploadIcon } from '../../../components/Icons';

export interface BioLinksListEditorProps {
  profile: BioLinkProfile;
  setShowAddModal: React.Dispatch<React.SetStateAction<boolean>>;
  handleSyncLiveEvents: () => Promise<void>;
  editingLinkId: string | null;
  moveLink: (index: number, direction: "up" | "down") => void;
  toggleLinkActive: (id: string) => void;
  toggleLinkHighlight: (id: string) => void;
  setEditingLinkId: React.Dispatch<React.SetStateAction<string | null>>;
  deleteLink: (id: string) => void;
  setProfile: React.Dispatch<React.SetStateAction<BioLinkProfile | null>>;
  updateProfileDraft: (next: BioLinkProfile) => void;
  uploadingImageTarget: string | null;
  handleUploadImageFile: (e: React.ChangeEvent<HTMLInputElement, Element>, targetKey: string, onUploaded: (url: string) => void) => void;
}

export function BioLinksListEditor({ profile, setShowAddModal, handleSyncLiveEvents, editingLinkId, moveLink, toggleLinkActive, toggleLinkHighlight, setEditingLinkId, deleteLink, setProfile, updateProfileDraft, uploadingImageTarget, handleUploadImageFile }: BioLinksListEditorProps) {
  return (
    <>
          {/* Links List Manager */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-rose-600" />
                  <span>Links &amp; Event Buttons ({profile.links.length})</span>
                </h2>
                <span className="text-[11px] text-slate-500">
                  Use ↑ and ↓ arrows to reorder. Toggle switches to hide or feature.
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 text-xs font-bold transition-all cursor-pointer"
              >
                <PlusIcon className="w-3.5 h-3.5" />
                <span>Add Link</span>
              </button>
            </div>

            {profile.links.length === 0 ? (
              <div className="py-10 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
                <LinkIcon className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-xs font-semibold">No bio links configured yet.</p>
                <button
                  type="button"
                  onClick={handleSyncLiveEvents}
                  className="mt-2 text-xs font-bold text-rose-600 hover:underline"
                >
                  Click here to auto-sync your live events &rarr;
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {profile.links.map((link, index) => {
                  const isEditing = editingLinkId === link.id;

                  return (
                    <div
                      key={link.id}
                      className={`p-3.5 rounded-xl border transition-all ${
                        !link.isActive
                          ? 'bg-slate-50 border-slate-200 opacity-60'
                          : link.isHighlighted
                          ? 'bg-rose-50/40 border-rose-300 shadow-2xs'
                          : 'bg-white border-slate-200 shadow-2xs'
                      }`}
                    >
                      {/* Top Bar: Reorder arrows, Title, Controls */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          {/* Reorder Buttons */}
                          <div className="flex flex-col gap-0.5">
                            <button
                              type="button"
                              onClick={() => moveLink(index, 'up')}
                              disabled={index === 0}
                              className="p-1 rounded text-slate-400 hover:text-slate-800 disabled:opacity-20 cursor-pointer"
                              title="Move Up"
                            >
                              <ArrowUpIcon className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveLink(index, 'down')}
                              disabled={index === profile.links.length - 1}
                              className="p-1 rounded text-slate-400 hover:text-slate-800 disabled:opacity-20 cursor-pointer"
                              title="Move Down"
                            >
                              <ArrowDownIcon className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Link Title & Group Badge */}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {link.title}
                              </span>
                              {link.badge && (
                                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-800">
                                  {link.badge}
                                </span>
                              )}
                              <span className="text-[10px] font-semibold text-slate-400">
                                [{link.group || 'Events'}]
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-500 font-mono truncate block mt-0.5">
                              {link.url}
                            </span>
                          </div>
                        </div>

                        {/* Action Switches */}
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {/* Active Toggle */}
                          <button
                            type="button"
                            onClick={() => toggleLinkActive(link.id)}
                            className={`px-2 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wider cursor-pointer transition-colors ${
                              link.isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                            title={link.isActive ? 'Active (Click to Hide)' : 'Hidden (Click to Show)'}
                          >
                            {link.isActive ? 'Active' : 'Hidden'}
                          </button>

                          {/* Highlight Toggle */}
                          <button
                            type="button"
                            onClick={() => toggleLinkHighlight(link.id)}
                            className={`px-2 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wider cursor-pointer transition-colors ${
                              link.isHighlighted
                                ? 'bg-rose-600 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-rose-50'
                            }`}
                            title="Toggle Highlight / Glow"
                          >
                            {link.isHighlighted ? (
                              <span className="inline-flex items-center gap-1">
                                <StarIcon className="w-2.5 h-2.5 fill-current" />
                                <span>Featured</span>
                              </span>
                            ) : (
                              'Normal'
                            )}
                          </button>

                          {/* Edit inline toggle */}
                          <button
                            type="button"
                            onClick={() => setEditingLinkId(isEditing ? null : link.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                            title="Edit Link Details"
                          >
                            <EditIcon className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete Link */}
                          <button
                            type="button"
                            onClick={() => deleteLink(link.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            title="Delete Link"
                          >
                            <Trash2Icon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Expanded Inline Editor */}
                      {isEditing && (
                        <div className="mt-3 pt-3 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              Button Title
                            </label>
                            <input
                              type="text"
                              value={link.title}
                              onChange={(e) => {
                                const val = e.target.value;
                                const links = profile.links.map((l) =>
                                  l.id === link.id ? { ...l, title: val } : l
                                );
                                setProfile({ ...profile, links });
                              }}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              Subtitle / Details
                            </label>
                            <input
                              type="text"
                              value={link.subtitle || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                const links = profile.links.map((l) =>
                                  l.id === link.id ? { ...l, subtitle: val } : l
                                );
                                setProfile({ ...profile, links });
                              }}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              Destination URL
                            </label>
                            <input
                              type="text"
                              value={link.url}
                              onChange={(e) => {
                                const val = e.target.value;
                                const links = profile.links.map((l) =>
                                  l.id === link.id ? { ...l, url: val } : l
                                );
                                setProfile({ ...profile, links });
                              }}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              Category / Group Header
                            </label>
                            <input
                              type="text"
                              value={link.group || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                const links = profile.links.map((l) =>
                                  l.id === link.id ? { ...l, group: val } : l
                                );
                                setProfile({ ...profile, links });
                              }}
                              placeholder="e.g. Grand Finale 2026, Upcoming Seminars"
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              Badge Tag (Optional)
                            </label>
                            <input
                              type="text"
                              value={link.badge || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                const links = profile.links.map((l) =>
                                  l.id === link.id ? { ...l, badge: val } : l
                                );
                                setProfile({ ...profile, links });
                              }}
                              placeholder="e.g. Grand Finale, 100% Sold Out"
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              City (Optional)
                            </label>
                            <input
                              type="text"
                              value={link.city || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                const links = profile.links.map((l) =>
                                  l.id === link.id ? { ...l, city: val } : l
                                );
                                updateProfileDraft({ ...profile, links });
                              }}
                              placeholder="e.g. Surat, Ahmedabad, Rajkot"
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              Icon Symbol
                            </label>
                            <select
                              value={link.icon || 'Ticket'}
                              onChange={(e) => {
                                const val = e.target.value;
                                const links = profile.links.map((l) =>
                                  l.id === link.id ? { ...l, icon: val } : l
                                );
                                updateProfileDraft({ ...profile, links });
                              }}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                            >
                              {AVAILABLE_ICONS.map((iconName) => (
                                <option key={iconName} value={iconName}>
                                  {iconName}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-bold text-slate-600 mb-1">
                              Thumbnail Photo (Upload or URL)
                            </label>
                            <div className="flex items-center gap-2">
                              {link.thumbnailUrl && (
                                <img
                                  src={link.thumbnailUrl}
                                  alt={link.title}
                                  className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                                />
                              )}
                              <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer shrink-0">
                                <UploadIcon className="w-3 h-3" />
                                <span>{uploadingImageTarget === link.id ? 'Uploading...' : 'Upload'}</span>
                                <input
                                  type="file"
                                  accept="image/png,image/jpeg,image/webp"
                                  className="hidden"
                                  onChange={(e) =>
                                    handleUploadImageFile(e, link.id, (url) => {
                                      const links = profile.links.map((l) =>
                                        l.id === link.id ? { ...l, thumbnailUrl: url } : l
                                      );
                                      updateProfileDraft({ ...profile, links });
                                    })
                                  }
                                />
                              </label>
                              <input
                                type="text"
                                value={link.thumbnailUrl || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const links = profile.links.map((l) =>
                                    l.id === link.id ? { ...l, thumbnailUrl: val } : l
                                  );
                                  updateProfileDraft({ ...profile, links });
                                }}
                                placeholder="e.g. /logo.png or uploaded R2 image URL"
                                className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-mono"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
    </>
  );
}
