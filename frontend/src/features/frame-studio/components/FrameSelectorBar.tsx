/* eslint-disable @next/next/no-img-element */
import React, { useRef } from 'react';
import { FramePreset, CutoutMode } from '../types';

interface FrameSelectorBarProps {
  presets: FramePreset[];
  activeFrame: FramePreset;
  onSelectFrame: (frame: FramePreset) => void;
  onCustomFrameUpload: (customFrame: FramePreset) => void;
  onToggleCutoutMode?: (mode: CutoutMode) => void;
}

export function FrameSelectorBar({
  presets,
  activeFrame,
  onSelectFrame,
  onCustomFrameUpload,
  onToggleCutoutMode
}: FrameSelectorBarProps) {
  const customFileInputRef = useRef<HTMLInputElement>(null);

  const handleCustomFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.includes('png')) {
      alert('કૃપા કરીને પારદર્શક PNG ફ્રેમ પસંદ કરો (Please upload a transparent PNG frame)');
    }

    const objectUrl = URL.createObjectURL(file);
    const testImg = new window.Image();
    testImg.onload = () => {
      const newFrame: FramePreset = {
        id: `custom_${Date.now()}`,
        name: file.name.replace(/\.[^/.]+$/, ''),
        nameGujarati: 'કસ્ટમ અપલોડ કરેલ ફ્રેમ',
        url: objectUrl,
        description: `યુઝર કસ્ટમ ફ્રેમ (${testImg.naturalWidth} x ${testImg.naturalHeight})`,
        width: testImg.naturalWidth || 847,
        height: testImg.naturalHeight || 1505,
        cutoutMode: 'universal',
        isCustom: true
      };
      onCustomFrameUpload(newFrame);
    };
    testImg.src = objectUrl;

    e.target.value = '';
  };

  return (
    <div className="w-full bg-white rounded-2xl border border-stone-200/90 shadow-xs p-4 sm:p-5">
      <input
        ref={customFileInputRef}
        type="file"
        accept="image/png"
        className="hidden"
        onChange={handleCustomFileUpload}
      />

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-3.5">
        <div>
          <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
            <span>ફ્રેમ ઓવરલે પસંદ કરો (Choose Frame Overlay)</span>
            <span className="text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200/60">
              PNG Transparency
            </span>
          </h3>
          <p className="text-xs text-stone-500">
            સત્તાવાર એક દુજે કે લિયે PNG અથવા તમારી પોતાની PNG ફ્રેમ અપલોડ કરો
          </p>
        </div>

        <button
          type="button"
          onClick={() => customFileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold text-xs rounded-xl border border-amber-300 shadow-2xs transition-colors shrink-0"
        >
          <svg className="w-3.5 h-3.5 text-amber-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          <span>કસ્ટમ PNG અપલોડ કરો (Upload Custom PNG)</span>
        </button>
      </div>

      {/* Frame cards carousel / grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Upload Custom PNG Card */}
        <button
          type="button"
          onClick={() => customFileInputRef.current?.click()}
          className="flex flex-col items-center justify-center text-center p-3 rounded-xl border-2 border-dashed border-amber-300 hover:border-amber-500 bg-amber-50/40 hover:bg-amber-50 transition-all cursor-pointer group min-h-[140px]"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform shadow-2xs">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
          </div>
          <span className="text-xs font-extrabold text-amber-900">
            + નવી PNG ફ્રેમ
          </span>
          <span className="text-[10px] text-amber-700 font-medium mt-0.5">
            (Upload Custom PNG)
          </span>
        </button>

        {presets.map((preset) => {
          const isSelected = activeFrame.id === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectFrame(preset)}
              className={`flex flex-col text-left p-2.5 rounded-xl border-2 transition-all relative overflow-hidden ${
                isSelected
                  ? 'border-rose-700 bg-rose-50/40 shadow-xs ring-2 ring-rose-700/10'
                  : 'border-stone-200 hover:border-stone-300 bg-stone-50/60'
              }`}
            >
              {isSelected && (
                <div className="absolute top-1.5 right-1.5 bg-rose-700 text-white rounded-full p-0.5 shadow-2xs">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              )}

              {/* Thumbnail preview */}
              <div className="w-full h-24 sm:h-28 bg-stone-100 rounded-lg overflow-hidden border border-stone-200/70 mb-2 relative flex items-center justify-center">
                <img
                  src={preset.url}
                  alt={preset.name}
                  className="w-full h-full object-contain p-1"
                  loading="lazy"
                />
              </div>

              <div className="flex-1 flex flex-col justify-between">
                <div>
                  <h4 className="text-xs font-bold text-stone-900 line-clamp-1">
                    {preset.name}
                  </h4>
                  <p className="text-[10px] text-stone-500 line-clamp-1">
                    {preset.nameGujarati}
                  </p>
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] font-semibold text-stone-400">
                  <span>{preset.width}×{preset.height}</span>
                  {preset.isCustom && (
                    <span className="text-amber-700 bg-amber-100/80 px-1 rounded text-[9px]">Custom</span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Frame details & Cutout Mode settings */}
      <div className="mt-3 pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-stone-800">સક્રિય ફ્રેમ:</span>
          <span className="font-bold text-rose-700">{activeFrame.name}</span>
          <span className="text-stone-400">({activeFrame.width} × {activeFrame.height} px)</span>
        </div>

        {onToggleCutoutMode && (
          <div className="flex items-center gap-1.5 bg-stone-100 p-0.5 rounded-lg border border-stone-200 text-[11px]">
            <span className="px-2 text-stone-500 font-medium">કટઆઉટ મોડ:</span>
            <button
              type="button"
              onClick={() => onToggleCutoutMode('universal')}
              className={`px-2 py-1 rounded-md font-bold transition-all ${
                activeFrame.cutoutMode === 'universal'
                  ? 'bg-white text-stone-900 shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              સાર્વત્રિક ઓવરલે (Universal PNG)
            </button>
            <button
              type="button"
              onClick={() => onToggleCutoutMode('arch')}
              className={`px-2 py-1 rounded-md font-bold transition-all ${
                activeFrame.cutoutMode === 'arch'
                  ? 'bg-white text-rose-700 shadow-2xs'
                  : 'text-stone-600 hover:text-rose-700'
              }`}
            >
              આર્ચ કટોકટી (Arch Mask)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
