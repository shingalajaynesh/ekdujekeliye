'use client';

import React, { useEffect, useState } from 'react';
import { Program } from '../../../../types';
import { ImageIcon } from '../../../../components/Icons';
import { eventsApi } from '../../../../services/admin/eventsApi';

interface PassTemplateEditorProps {
  formData: Partial<Program>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<Program>>>;
  uploadingField: string | null;
  fileInputCardRef: React.RefObject<HTMLInputElement | null>;
  onDirectAssetUpload: (
    e: React.ChangeEvent<HTMLInputElement>,
    assetType: 'heroImage' | 'posterImage' | 'speakerImage' | 'cardTemplate'
  ) => void;
}

export const PassTemplateEditor: React.FC<PassTemplateEditorProps> = ({
  formData,
  setFormData,
  uploadingField,
  fileInputCardRef,
  onDirectAssetUpload
}) => {
  const [showSampleCouple, setShowSampleCouple] = useState(true);
  const templateSrc = formData.cardTemplate || formData.cardTemplateUrl || '';
  const [exactCard, setExactCard] = useState<{ image: string; couple: string } | null>(null);
  const [exactLoading, setExactLoading] = useState(false);
  const [exactError, setExactError] = useState('');

  // Any change to the card settings makes the drawn card stale.
  useEffect(() => {
    setExactCard(null);
  }, [templateSrc, formData.photoShape, formData.heartX, formData.heartY, formData.heartWidth, formData.heartHeight,
    formData.photoZoom, formData.photoOffsetY, formData.idBoxX, formData.idBoxY, formData.idBoxWidth, formData.idBoxHeight, formData.idBoxColor]);

  const drawExactCard = async () => {
    if (!formData.id) return;
    setExactLoading(true);
    setExactError('');
    try {
      const res = await eventsApi.previewCard(formData.id, {
        cardTemplate: templateSrc,
        photoShape: formData.photoShape,
        heartX: formData.heartX,
        heartY: formData.heartY,
        heartWidth: formData.heartWidth,
        heartHeight: formData.heartHeight,
        photoZoom: formData.photoZoom,
        photoOffsetY: formData.photoOffsetY,
        idBoxX: formData.idBoxX,
        idBoxY: formData.idBoxY,
        idBoxWidth: formData.idBoxWidth,
        idBoxHeight: formData.idBoxHeight,
        idBoxColor: formData.idBoxColor
      });
      setExactCard(res);
    } catch (err) {
      setExactError(err instanceof Error ? err.message : 'Could not draw the card.');
    } finally {
      setExactLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Left: Upload & Coordinates */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1.5">
              Upload Invitation PNG Card
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputCardRef.current?.click()}
                disabled={uploadingField === 'cardTemplate'}
                className="px-4 py-2.5 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white font-extrabold text-xs rounded-xl shadow-xs cursor-pointer flex items-center gap-2 transition-all disabled:opacity-50 min-h-[42px]"
              >
                <ImageIcon className="w-4 h-4" />
                <span>{uploadingField === 'cardTemplate' ? 'Uploading PNG...' : 'Choose PNG File'}</span>
              </button>
              <input
                ref={fileInputCardRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg"
                className="hidden"
                onChange={(e) => onDirectAssetUpload(e, 'cardTemplate')}
              />
              {templateSrc && (
                <button
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, cardTemplate: '', cardTemplateUrl: '' }))}
                  className="text-xs text-rose-700 hover:underline font-bold cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
            <span className="text-[10px] text-stone-400 mt-1 block font-medium">
              Recommended: 576×1024 px PNG with transparent/white heart window.
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Direct Template URL / Path
            </label>
            <input
              type="text"
              value={templateSrc}
              onChange={(e) => setFormData((prev) => ({ ...prev, cardTemplate: e.target.value, cardTemplateUrl: e.target.value }))}
              placeholder="e.g. /card_template.png or https://res.cloudinary.com/..."
              className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500 font-mono"
            />
          </div>

          {/* Heart Coordinate Tuning */}
          <div className="bg-stone-50 p-3.5 sm:p-4 rounded-2xl border border-stone-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-stone-900">Photo Cutout &amp; ID Badge (576&times;1024 px)</span>
              <button
                type="button"
                onClick={() =>
                  setFormData((prev) => ({
                    ...prev,
                    photoShape: 'heart',
                    heartX: 157,
                    heartY: 91,
                    heartWidth: 260,
                    heartHeight: 312,
                    photoZoom: 0.55,
                    photoOffsetY: 0,
                    idBoxX: null,
                    idBoxY: null,
                    idBoxWidth: null,
                    idBoxHeight: null,
                    idBoxColor: ''
                  }))
                }
                className="text-[10px] text-rose-700 font-bold hover:underline cursor-pointer"
              >
                Reset Coordinates
              </button>
            </div>

            <label className="flex items-center gap-2 p-2.5 bg-white border border-stone-200 rounded-xl cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.personalizedInvitationEnabled !== false}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, personalizedInvitationEnabled: e.target.checked }))
                }
                className="w-4 h-4 text-rose-600 rounded border-stone-300 cursor-pointer"
              />
              <span className="text-xs font-bold text-stone-800">
                Enable Personalized Invitation Card for Attendees
              </span>
            </label>

            <div>
              <label className="block text-[10px] font-bold text-stone-600 mb-1">Cutout Mask Shape</label>
              <select
                value={formData.photoShape || 'heart'}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    photoShape: e.target.value as 'heart' | 'circle' | 'rectangle'
                  }))
                }
                className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-bold text-stone-900"
              >
                <option value="heart">Heart / Classic Arch Cutout</option>
                <option value="circle">Circle Cutout (e.g. 25 Oct / 6 Dec)</option>
                <option value="rectangle">Rectangle Cutout</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-stone-600 mb-0.5">Cutout X (px)</label>
                <input
                  type="number"
                  value={formData.heartX ?? 157}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setFormData((prev) => ({ ...prev, heartX: val }));
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-sm sm:text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-stone-600 mb-0.5">Cutout Y (px)</label>
                <input
                  type="number"
                  value={formData.heartY ?? 91}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setFormData((prev) => ({ ...prev, heartY: val }));
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-sm sm:text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-stone-600 mb-0.5">Cutout Width (px)</label>
                <input
                  type="number"
                  value={formData.heartWidth ?? 260}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setFormData((prev) => ({ ...prev, heartWidth: val }));
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-sm sm:text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-stone-600 mb-0.5">Cutout Height (px)</label>
                <input
                  type="number"
                  value={formData.heartHeight ?? 312}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setFormData((prev) => ({ ...prev, heartHeight: val }));
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-sm sm:text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-stone-600 mb-0.5">
                  Photo Zoom (0.20–2.00)
                </label>
                <input
                  type="number"
                  step="0.05"
                  min="0.2"
                  max="2.5"
                  value={formData.photoZoom ?? 0.55}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setFormData((prev) => ({ ...prev, photoZoom: val }));
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-sm sm:text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-stone-600 mb-0.5">
                  Photo Offset Y (px)
                </label>
                <input
                  type="number"
                  step="2"
                  min="-150"
                  max="150"
                  value={formData.photoOffsetY ?? 0}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setFormData((prev) => ({ ...prev, photoOffsetY: val }));
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-sm sm:text-xs font-mono"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-stone-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-stone-700 uppercase">Registration ID Pill Box (Optional)</span>
                {formData.idBoxX != null && (
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        idBoxX: null,
                        idBoxY: null,
                        idBoxWidth: null,
                        idBoxHeight: null,
                        idBoxColor: ''
                      }))
                    }
                    className="text-[10px] font-bold text-stone-500 hover:text-rose-700 cursor-pointer"
                  >
                    Use Default Above Cutout
                  </button>
                )}
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {(
                  [
                    ['idBoxX', 'ID X'],
                    ['idBoxY', 'ID Y'],
                    ['idBoxWidth', 'ID W'],
                    ['idBoxHeight', 'ID H']
                  ] as const
                ).map(([field, lbl]) => (
                  <div key={field}>
                    <label className="block text-[9px] font-bold text-stone-500 mb-0.5">{lbl}</label>
                    <input
                      type="number"
                      value={formData[field] ?? ''}
                      placeholder="Auto"
                      onChange={(e) => {
                        const raw = e.target.value;
                        setFormData((prev) => ({
                          ...prev,
                          [field]: raw === '' ? null : Number(raw)
                        }));
                      }}
                      className="w-full px-1.5 py-1 bg-white border border-stone-300 rounded-lg text-[11px] font-mono"
                    />
                  </div>
                ))}
                <div>
                  <label className="block text-[9px] font-bold text-stone-500 mb-0.5">Color</label>
                  <input
                    type="text"
                    value={formData.idBoxColor || ''}
                    placeholder="#7A0C1E"
                    onChange={(e) => setFormData((prev) => ({ ...prev, idBoxColor: e.target.value }))}
                    className="w-full px-1.5 py-1 bg-white border border-stone-300 rounded-lg text-[11px] font-mono"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live Interactive Card Preview */}
        <div className="flex flex-col items-center justify-center p-4 sm:p-5 bg-stone-100/70 rounded-2xl border border-stone-200">
          <div className="flex items-center justify-between gap-2 w-full mb-2">
            <span className="text-[10px] font-extrabold text-stone-500 uppercase tracking-wider">
              Live Card Preview
            </span>
            <button
              type="button"
              onClick={() => setShowSampleCouple((v) => !v)}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                showSampleCouple
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-white text-stone-600 border-stone-300 hover:bg-stone-50'
              }`}
            >
              {showSampleCouple ? 'Hide Sample Photo' : 'Preview Couple'}
            </button>
          </div>
          <div className="relative w-[170px] sm:w-[190px] h-[300px] sm:h-[338px] rounded-2xl overflow-hidden border border-stone-300 shadow-md bg-white">
            {exactCard && (
              <img src={exactCard.image} alt="Exact invitation card" className="absolute inset-0 z-[5] w-full h-full object-cover" />
            )}
            {/* Cutout sample couple photo layer (behind template PNG cutout / or framed in cutout) */}
            {showSampleCouple && (
              <div
                style={{
                  position: 'absolute',
                  left: `${((formData.heartX ?? 157) / 576) * 100}%`,
                  top: `${((formData.heartY ?? 91) / 1024) * 100}%`,
                  width: `${((formData.heartWidth ?? 260) / 576) * 100}%`,
                  height: `${((formData.heartHeight ?? 312) / 1024) * 100}%`,
                  clipPath:
                    formData.photoShape === 'heart'
                      ? 'path("M 0.5,0.22 C 0.35,0.03 0.08,0.06 0.03,0.32 C -0.02,0.58 0.25,0.78 0.5,0.96 C 0.75,0.78 1.02,0.58 0.97,0.32 C 0.92,0.06 0.65,0.03 0.5,0.22 Z")'
                      : undefined
                }}
                className={`overflow-hidden bg-rose-100/40 ${
                  formData.photoShape === 'rectangle'
                    ? 'rounded-md'
                    : formData.photoShape === 'circle'
                    ? 'rounded-full'
                    : 'rounded-[38%]'
                }`}
              >
                <img
                  src="/sample_couple.png"
                  alt="Sample Couple"
                  className="w-full h-full object-cover"
                  style={{
                    transform: `scale(${Math.max(0.4, Math.min(2.4, (Number(formData.photoZoom ?? 0.55) || 0.55) * 1.8))}) translateY(${Number(formData.photoOffsetY ?? 0)}%)`
                  }}
                />
              </div>
            )}
            {templateSrc ? (
              <img
                src={templateSrc}
                alt="Template Preview"
                className="relative z-[1] w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-stone-50 text-stone-400">
                <ImageIcon className="w-8 h-8 mb-1.5 opacity-40 text-stone-400" />
                <span className="text-[11px] font-bold text-stone-600">No Custom Card Attached</span>
                <span className="text-[9px] text-stone-400 mt-1">Upload 576x1024 PNG</span>
              </div>
            )}
            {/* Cutout photo window guide frame */}
            <div
              style={{
                position: 'absolute',
                left: `${((formData.heartX ?? 157) / 576) * 100}%`,
                top: `${((formData.heartY ?? 91) / 1024) * 100}%`,
                width: `${((formData.heartWidth ?? 260) / 576) * 100}%`,
                height: `${((formData.heartHeight ?? 312) / 1024) * 100}%`
              }}
              className={`z-[2] border-2 border-dashed border-rose-600/80 ${showSampleCouple ? 'bg-transparent' : 'bg-rose-500/15'} pointer-events-none flex items-center justify-center ${
                formData.photoShape === 'rectangle' ? 'rounded-md' : 'rounded-full'
              }`}
            >
              {!showSampleCouple && (
                <span className="text-[8px] font-bold text-rose-800 bg-white/95 px-1 py-0.5 rounded shadow-xs">
                  Photo Window
                </span>
              )}
            </div>
            {/* Optional Registration ID pill preview */}
            {formData.idBoxX != null && formData.idBoxY != null && Number(formData.idBoxWidth) > 0 && (
              <div
                style={{
                  position: 'absolute',
                  left: `${(Number(formData.idBoxX) / 576) * 100}%`,
                  top: `${(Number(formData.idBoxY) / 1024) * 100}%`,
                  width: `${(Number(formData.idBoxWidth) / 576) * 100}%`,
                  height: `${(Number(formData.idBoxHeight || 26) / 1024) * 100}%`
                }}
                className="z-[3] border border-dashed border-emerald-600 bg-emerald-500/15 rounded-sm pointer-events-none flex items-center justify-center"
              >
                <span className="text-[6px] font-black text-emerald-900 leading-none">ID</span>
              </div>
            )}
          </div>
          <span className="text-[11px] text-stone-600 mt-2.5 text-center font-semibold">
            {templateSrc ? '✓ Custom Event PNG Attached' : 'No Custom Card Attached'}
          </span>
          {formData.id ? (
            <div className="mt-2 flex flex-col items-center gap-1 text-center">
              <button
                type="button"
                onClick={() => (exactCard ? setExactCard(null) : void drawExactCard())}
                disabled={exactLoading}
                className="px-3 py-1.5 rounded-lg text-[11px] font-bold border border-stone-300 bg-white text-stone-800 hover:bg-stone-50 cursor-pointer disabled:opacity-50"
              >
                {exactLoading ? 'Drawing card…' : exactCard ? 'Back to layout guide' : 'Show exact card'}
              </button>
              {exactCard && (
                <span className="text-[10px] text-stone-500">Exactly what couples receive{exactCard.couple ? ` · ${exactCard.couple}` : ''}. Not saved yet.</span>
              )}
              {exactError && <span role="alert" className="text-[10px] font-bold text-rose-700">{exactError}</span>}
            </div>
          ) : (
            <span className="mt-2 text-[10px] text-stone-500">Save the event once to see the exact card.</span>
          )}
        </div>
      </div>
    </div>
  );
};
