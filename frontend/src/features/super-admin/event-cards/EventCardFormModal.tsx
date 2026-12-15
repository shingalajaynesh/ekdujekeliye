import { DEFAULT_MODAL_ARCH } from './eventCardDefaults';
import React from 'react';
import { XIcon, AlertTriangleIcon, CheckIcon, CameraIcon, UploadIcon } from '../../../components/Icons';
import { FRAME_WIDTH, FRAME_HEIGHT } from '../../event-card/utils/eventCardCanvas';
import { ArchGeometry, EventCardData } from '../../../types/eventCard';

export interface EventCardFormModalProps {
  isModalOpen: boolean;
  editingCard: EventCardData | null;
  setIsModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleSaveCard: (e: React.FormEvent<Element>) => Promise<void>;
  formError: string | null;
  frameUploadSuccess: string | null;
  formSlug: string;
  setFormSlug: React.Dispatch<React.SetStateAction<string>>;
  formCity: string;
  setFormCity: React.Dispatch<React.SetStateAction<string>>;
  formTitle: string;
  setFormTitle: React.Dispatch<React.SetStateAction<string>>;
  formSubtitle: string;
  setFormSubtitle: React.Dispatch<React.SetStateAction<string>>;
  formEventDate: string;
  setFormEventDate: React.Dispatch<React.SetStateAction<string>>;
  formBadgeText: string;
  setFormBadgeText: React.Dispatch<React.SetStateAction<string>>;
  formVenue: string;
  setFormVenue: React.Dispatch<React.SetStateAction<string>>;
  formCoachName: string;
  setFormCoachName: React.Dispatch<React.SetStateAction<string>>;
  formOrder: number;
  setFormOrder: React.Dispatch<React.SetStateAction<number>>;
  formFrameWidth: number;
  formFrameHeight: number;
  formArchGeometry: ArchGeometry;
  previewCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleFrameFileUpload: (e: React.ChangeEvent<HTMLInputElement, Element>) => Promise<void>;
  uploadingFrame: boolean;
  handleAutoDetectCutout: (targetUrl?: string | undefined, showSuccessToast?: boolean) => Promise<void>;
  detectingCutout: boolean;
  setFormFrameImageUrl: React.Dispatch<React.SetStateAction<string>>;
  setFormFrameWidth: React.Dispatch<React.SetStateAction<number>>;
  setFormFrameHeight: React.Dispatch<React.SetStateAction<number>>;
  setFormArchGeometry: React.Dispatch<React.SetStateAction<ArchGeometry>>;
  formFrameImageUrl: string;
  setShowGeometryControls: React.Dispatch<React.SetStateAction<boolean>>;
  showGeometryControls: boolean;
  formShareMessage: string;
  setFormShareMessage: React.Dispatch<React.SetStateAction<string>>;
  formIsActive: boolean;
  setFormIsActive: React.Dispatch<React.SetStateAction<boolean>>;
  formIsDefault: boolean;
  setFormIsDefault: React.Dispatch<React.SetStateAction<boolean>>;
  saving: boolean;
}

export function EventCardFormModal({ isModalOpen, editingCard, setIsModalOpen, handleSaveCard, formError, frameUploadSuccess, formSlug, setFormSlug, formCity, setFormCity, formTitle, setFormTitle, formSubtitle, setFormSubtitle, formEventDate, setFormEventDate, formBadgeText, setFormBadgeText, formVenue, setFormVenue, formCoachName, setFormCoachName, formOrder, setFormOrder, formFrameWidth, formFrameHeight, formArchGeometry, previewCanvasRef, fileInputRef, handleFrameFileUpload, uploadingFrame, handleAutoDetectCutout, detectingCutout, setFormFrameImageUrl, setFormFrameWidth, setFormFrameHeight, setFormArchGeometry, formFrameImageUrl, setShowGeometryControls, showGeometryControls, formShareMessage, setFormShareMessage, formIsActive, setFormIsActive, formIsDefault, setFormIsDefault, saving }: EventCardFormModalProps) {
  return (
    <>
      {/* Create / Edit Modal Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  {editingCard ? 'ઇવેન્ટ કાર્ડ એડિટ કરો (Edit Event Card)' : 'નવું ઇવેન્ટ કાર્ડ બનાવો (New Event Card)'}
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  {editingCard ? `Editing /event-card/${editingCard.slug}` : 'Setup dynamic slug, city, and custom event frame'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form Content */}
            <form onSubmit={handleSaveCard} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl font-bold flex items-center gap-2">
                  <AlertTriangleIcon className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {frameUploadSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl font-bold flex items-center gap-2">
                  <CheckIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{frameUploadSuccess}</span>
                </div>
              )}

              {/* Slug & City Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                    URL Slug (e.g. 3oct, 25oct &bull; leave blank to auto-generate)
                  </label>
                  <div className="flex items-center rounded-xl border border-slate-300 overflow-hidden focus-within:border-purple-600 focus-within:ring-1 focus-within:ring-purple-600 bg-white">
                    <span className="px-2.5 text-[11px] font-mono text-slate-400 bg-slate-50 border-r border-slate-200 select-none">
                      /event-card/
                    </span>
                    <input
                      type="text"
                      value={formSlug}
                      onChange={(e) => setFormSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                      placeholder="auto-generated"
                      className="w-full px-2.5 py-2 text-xs font-mono font-bold text-slate-900 outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                    City
                  </label>
                  <input
                    type="text"
                    value={formCity}
                    onChange={(e) => setFormCity(e.target.value)}
                    placeholder="Ahmedabad / Surat / Vadodara"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                  />
                </div>
              </div>

              {/* Event Title */}
              <div className="space-y-1">
                <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                  Card Title *
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Ek Dooje Ke Liye - Ahmedabad Mega Seminar"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-bold focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                />
              </div>

              {/* Subtitle / Venue description */}
              <div className="space-y-1">
                <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                  Subtitle / Highlight
                </label>
                <input
                  type="text"
                  value={formSubtitle}
                  onChange={(e) => setFormSubtitle(e.target.value)}
                  placeholder="Live Life-Transforming Couple Seminar by Manish Vaghasiya"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-medium focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                />
              </div>

              {/* Date & Badge Text Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                    Event Date
                  </label>
                  <input
                    type="text"
                    value={formEventDate}
                    onChange={(e) => setFormEventDate(e.target.value)}
                    placeholder="03 October 2026"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                    Badge Tag (Shown in header)
                  </label>
                  <input
                    type="text"
                    value={formBadgeText}
                    onChange={(e) => setFormBadgeText(e.target.value)}
                    placeholder="Ahmedabad Special • 03 Oct"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                  />
                </div>
              </div>

              {/* Venue, Coach & Display Order */}
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                    Venue Address / Hall Name
                  </label>
                  <input
                    type="text"
                    value={formVenue}
                    onChange={(e) => setFormVenue(e.target.value)}
                    placeholder="Shree Sardar Vallabhbhai Patel Auditorium Hall, Nikol, Ahmedabad"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-medium focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                      Coach / Speaker Name
                    </label>
                    <input
                      type="text"
                      value={formCoachName}
                      onChange={(e) => setFormCoachName(e.target.value)}
                      placeholder="Manish Vaghasiya"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                      Sort Order (Lower shows first)
                    </label>
                    <input
                      type="number"
                      value={formOrder}
                      onChange={(e) => setFormOrder(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-mono font-bold focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* ============================================================== */}
              {/* Event Frame Overlay Management (Upload, Auto-Detect, Live Canvas) */}
              {/* ============================================================== */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-extrabold text-slate-800 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                    <CameraIcon className="w-3.5 h-3.5 text-purple-700" />
                    <span>Event Card Frame Cutout Image (Photo-Only Maker)</span>
                  </label>
                  <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full font-mono">
                    {formFrameWidth} &times; {formFrameHeight} px &bull; {formArchGeometry.shape || 'arch'}
                  </span>
                </div>

                {/* Live Composite Preview & Controls */}
                <div className="flex flex-col sm:flex-row items-center gap-4 bg-white p-3 rounded-xl border border-slate-200">
                  {/* Live Sample Couple Composite Canvas */}
                  <div className="w-24 h-40 rounded-lg bg-stone-900 border border-stone-300 overflow-hidden relative shrink-0 shadow-sm flex items-center justify-center">
                    <canvas
                      ref={previewCanvasRef}
                      className="w-full h-full object-contain"
                    />
                  </div>

                  {/* Upload Actions & Auto-Detect */}
                  <div className="flex-1 space-y-2 w-full">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/webp,image/jpeg"
                        onChange={handleFrameFileUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingFrame}
                        className="px-3 py-1.5 bg-purple-700 hover:bg-purple-800 active:bg-purple-900 text-white font-bold text-xs rounded-xl transition-all cursor-pointer shadow-xs flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <UploadIcon className="w-3.5 h-3.5" />
                        <span>{uploadingFrame ? 'Uploading...' : 'Upload PNG Frame'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleAutoDetectCutout()}
                        disabled={detectingCutout}
                        className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold text-[11px] rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                        title="Auto-detect frame dimensions and transparent cutout bounds"
                      >
                        {detectingCutout ? 'Detecting...' : 'Auto-Detect Cutout'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setFormFrameImageUrl('/frame_template.png');
                          setFormFrameWidth(FRAME_WIDTH);
                          setFormFrameHeight(FRAME_HEIGHT);
                          setFormArchGeometry({ ...DEFAULT_MODAL_ARCH });
                        }}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] rounded-xl transition-colors cursor-pointer"
                        title="Use default Ek Dooje Ke Liye Frame template"
                      >
                        Default Frame
                      </button>
                    </div>

                    {/* Manual Image Path Input */}
                    <div className="space-y-1">
                      <input
                        type="text"
                        value={formFrameImageUrl}
                        onChange={(e) => setFormFrameImageUrl(e.target.value)}
                        placeholder="/frame_template.png"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono text-slate-800 text-[11px] focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none bg-slate-50"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] text-slate-400">
                          Upload PNG with transparent cutout; preview updates live with sample couple photo.
                        </p>
                        <button
                          type="button"
                          onClick={() => setShowGeometryControls((prev) => !prev)}
                          className="text-[10px] font-bold text-purple-700 hover:underline shrink-0 cursor-pointer"
                        >
                          {showGeometryControls ? 'Hide Geometry' : 'Edit Cutout Geometry'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Cutout Geometry Fine-Tuning */}
                {showGeometryControls && (
                  <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div className="space-y-0.5">
                        <label className="text-[10px] font-extrabold text-slate-600 uppercase">Shape</label>
                        <select
                          value={formArchGeometry.shape || 'arch'}
                          onChange={(e) =>
                            setFormArchGeometry((prev) => ({
                              ...prev,
                              shape: e.target.value as ArchGeometry['shape']
                            }))
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-slate-900 font-bold text-[11px] bg-white"
                        >
                          <option value="arch">Arch</option>
                          <option value="circle">Circle</option>
                          <option value="ellipse">Ellipse</option>
                          <option value="rectangle">Rectangle</option>
                        </select>
                      </div>
                      <div className="space-y-0.5">
                        <label className="text-[10px] font-extrabold text-slate-600 uppercase">Frame Width</label>
                        <input
                          type="number"
                          value={formFrameWidth}
                          onChange={(e) => setFormFrameWidth(Number(e.target.value) || FRAME_WIDTH)}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-300 font-mono font-bold text-[11px]"
                        />
                      </div>
                      <div className="space-y-0.5">
                        <label className="text-[10px] font-extrabold text-slate-600 uppercase">Frame Height</label>
                        <input
                          type="number"
                          value={formFrameHeight}
                          onChange={(e) => setFormFrameHeight(Number(e.target.value) || FRAME_HEIGHT)}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-300 font-mono font-bold text-[11px]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {(
                        [
                          ['centerX', 'Center X'],
                          ['centerY', 'Center Y'],
                          ['radius', 'Radius'],
                          ['leftX', 'Left X'],
                          ['rightX', 'Right X'],
                          ['bottomY', 'Bottom Y'],
                          ['width', 'Width'],
                          ['height', 'Height'],
                          ['contentCenterY', 'Photo Ctr Y']
                        ] as const
                      ).map(([field, label]) => (
                        <div key={field} className="space-y-0.5">
                          <label className="text-[9px] font-bold text-slate-500 uppercase">{label}</label>
                          <input
                            type="number"
                            value={Math.round(Number(formArchGeometry[field] ?? 0))}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 0;
                              setFormArchGeometry((prev) => ({ ...prev, [field]: val }));
                            }}
                            className="w-full px-2 py-1 rounded-lg border border-slate-300 font-mono text-[11px] text-slate-800"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Custom WhatsApp Share Message */}
              <div className="space-y-1">
                <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                  WhatsApp Share Message (Optional customization)
                </label>
                <textarea
                  rows={3}
                  value={formShareMessage}
                  onChange={(e) => setFormShareMessage(e.target.value)}
                  placeholder="Leave empty to use automatic Gujarati message template"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-800 font-medium focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none resize-none"
                />
              </div>

              {/* Checkboxes: Active & Default */}
              <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formIsActive}
                    onChange={(e) => setFormIsActive(e.target.checked)}
                    className="w-4 h-4 text-purple-600 rounded border-slate-300 focus:ring-purple-500 cursor-pointer"
                  />
                  <span className="font-bold text-slate-800">Card is Active</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formIsDefault}
                    onChange={(e) => setFormIsDefault(e.target.checked)}
                    className="w-4 h-4 text-purple-600 rounded border-slate-300 focus:ring-purple-500 cursor-pointer"
                  />
                  <span className="font-bold text-amber-900">Set as Default Active Card</span>
                </label>
              </div>

              {/* Modal Buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingFrame}
                  className="px-5 py-2 bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-800 hover:to-indigo-800 text-white font-bold rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
                >
                  {saving && <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  <span>{saving ? 'Saving...' : editingCard ? 'Update Card' : 'Create Card'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
