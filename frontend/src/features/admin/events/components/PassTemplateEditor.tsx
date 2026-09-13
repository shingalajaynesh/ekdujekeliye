'use client';

import React from 'react';
import { Program } from '../../../../types';
import { ImageIcon } from '../../../../components/Icons';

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
              {formData.cardTemplate && (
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
              value={formData.cardTemplate || ''}
              onChange={(e) => setFormData((prev) => ({ ...prev, cardTemplate: e.target.value, cardTemplateUrl: e.target.value }))}
              placeholder="e.g. /card_template.png or https://res.cloudinary.com/..."
              className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500 font-mono"
            />
          </div>

          {/* Heart Coordinate Tuning */}
          <div className="bg-stone-50 p-3.5 sm:p-4 rounded-2xl border border-stone-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-900">Heart Cutout Window (px)</span>
              <button
                type="button"
                onClick={() =>
                  setFormData((prev) => ({
                    ...prev,
                    heartX: 157,
                    heartY: 91,
                    heartWidth: 260,
                    heartHeight: 312,
                    photoZoom: 0.55,
                    photoOffsetY: 0
                  }))
                }
                className="text-[10px] text-rose-700 font-bold hover:underline cursor-pointer"
              >
                Reset Coordinates
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-stone-600 mb-0.5">Heart X (px)</label>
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
                <label className="block text-[10px] font-bold text-stone-600 mb-0.5">Heart Y (px)</label>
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
                <label className="block text-[10px] font-bold text-stone-600 mb-0.5">Heart Width (px)</label>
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
                <label className="block text-[10px] font-bold text-stone-600 mb-0.5">Heart Height (px)</label>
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
            </div>
          </div>
        </div>

        {/* Right: Live Interactive Card Preview */}
        <div className="flex flex-col items-center justify-center p-4 sm:p-5 bg-stone-100/70 rounded-2xl border border-stone-200">
          <span className="text-[10px] font-extrabold text-stone-500 uppercase tracking-wider mb-2">
            Live Card Template Preview
          </span>
          <div className="relative w-[170px] sm:w-[190px] h-[300px] sm:h-[338px] rounded-2xl overflow-hidden border border-stone-300 shadow-md bg-white">
            {formData.cardTemplate || formData.cardTemplateUrl ? (
              <img
                src={formData.cardTemplate || formData.cardTemplateUrl}
                alt="Template Preview"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-stone-50 text-stone-400">
                <ImageIcon className="w-8 h-8 mb-1.5 opacity-40 text-stone-400" />
                <span className="text-[11px] font-bold text-stone-600">No Custom Card Attached</span>
                <span className="text-[9px] text-stone-400 mt-1">Upload 576x1024 PNG</span>
              </div>
            )}
            {/* Heart cutout photo window frame */}
            <div
              style={{
                position: 'absolute',
                left: `${((formData.heartX ?? 157) / 576) * 100}%`,
                top: `${((formData.heartY ?? 91) / 1024) * 100}%`,
                width: `${((formData.heartWidth ?? 260) / 576) * 100}%`,
                height: `${((formData.heartHeight ?? 312) / 1024) * 100}%`
              }}
              className="border-2 border-dashed border-rose-600 bg-rose-500/15 rounded-full pointer-events-none flex items-center justify-center"
            >
              <span className="text-[8px] font-bold text-rose-800 bg-white/95 px-1 py-0.5 rounded shadow-xs">
                Photo Window
              </span>
            </div>
          </div>
          <span className="text-[11px] text-stone-600 mt-2.5 text-center font-semibold">
            {formData.cardTemplate || formData.cardTemplateUrl ? '✓ Custom Event PNG Attached' : 'No Custom Card Attached'}
          </span>
        </div>
      </div>
    </div>
  );
};
