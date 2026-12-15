import { AVAILABLE_ICONS } from './bioLinkIcons';
import React from 'react';
import type { BioLinkItem } from '../../../types/bioLink';
import { UploadIcon } from '../../../components/Icons';

export interface BioLinkAddModalProps {
  showAddModal: boolean;
  setShowAddModal: React.Dispatch<React.SetStateAction<boolean>>;
  handleAddLinkSubmit: (e: React.FormEvent<Element>) => void;
  newLink: Partial<BioLinkItem>;
  setNewLink: React.Dispatch<React.SetStateAction<Partial<BioLinkItem>>>;
  uploadingImageTarget: string | null;
  handleUploadImageFile: (e: React.ChangeEvent<HTMLInputElement, Element>, targetKey: string, onUploaded: (url: string) => void) => void;
}

export function BioLinkAddModal({ showAddModal, setShowAddModal, handleAddLinkSubmit, newLink, setNewLink, uploadingImageTarget, handleUploadImageFile }: BioLinkAddModalProps) {
  return (
    <>
      {/* Add New Link Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                Add New Bio Link
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-700 font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddLinkSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Button Title *
                </label>
                <input
                  type="text"
                  required
                  value={newLink.title || ''}
                  onChange={(e) => setNewLink({ ...newLink, title: e.target.value })}
                  placeholder="e.g. Book Grand Finale Passes"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Subtitle / Subtext
                </label>
                <input
                  type="text"
                  value={newLink.subtitle || ''}
                  onChange={(e) => setNewLink({ ...newLink, subtitle: e.target.value })}
                  placeholder="e.g. Couples Grand Finale • Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  URL / Target Destination *
                </label>
                <input
                  type="text"
                  required
                  value={newLink.url || ''}
                  onChange={(e) => setNewLink({ ...newLink, url: e.target.value })}
                  placeholder="e.g. /event/couple-seminar-25-october-2026 or https://..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Group Header
                  </label>
                  <input
                    type="text"
                    value={newLink.group || ''}
                    onChange={(e) => setNewLink({ ...newLink, group: e.target.value })}
                    placeholder="e.g. Seminars"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Badge Tag
                  </label>
                  <input
                    type="text"
                    value={newLink.badge || ''}
                    onChange={(e) => setNewLink({ ...newLink, badge: e.target.value })}
                    placeholder="e.g. Grand Finale"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Icon Symbol
                  </label>
                  <select
                    value={newLink.icon || 'Ticket'}
                    onChange={(e) => setNewLink({ ...newLink, icon: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                  >
                    {AVAILABLE_ICONS.map((iconName) => (
                      <option key={iconName} value={iconName}>
                        {iconName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="newLinkHighlight"
                    checked={Boolean(newLink.isHighlighted)}
                    onChange={(e) => setNewLink({ ...newLink, isHighlighted: e.target.checked })}
                    className="w-4 h-4 text-rose-600 rounded"
                  />
                  <label htmlFor="newLinkHighlight" className="text-xs font-bold text-slate-700 cursor-pointer">
                    Featured Glow
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  City (Optional)
                </label>
                <input
                  type="text"
                  value={newLink.city || ''}
                  onChange={(e) => setNewLink({ ...newLink, city: e.target.value })}
                  placeholder="e.g. Surat, Ahmedabad, Rajkot, Vadodara"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Thumbnail Image (Upload or URL)
                </label>
                <div className="flex items-center gap-2">
                  {newLink.thumbnailUrl && (
                    <img
                      src={newLink.thumbnailUrl}
                      alt="New link thumbnail"
                      className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                  )}
                  <label className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer shrink-0">
                    <UploadIcon className="w-3.5 h-3.5" />
                    <span>{uploadingImageTarget === 'new_link' ? 'Uploading...' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) =>
                        handleUploadImageFile(e, 'new_link', (url) =>
                          setNewLink((prev) => ({ ...prev, thumbnailUrl: url }))
                        )
                      }
                    />
                  </label>
                  <input
                    type="text"
                    value={newLink.thumbnailUrl || ''}
                    onChange={(e) => setNewLink({ ...newLink, thumbnailUrl: e.target.value })}
                    placeholder="e.g. /logo.png or R2 image URL"
                    className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer shadow-md shadow-rose-600/20"
                >
                  Add Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
