'use client';

import React from 'react';
import {
  CameraIcon,
  FlashlightIcon,
  ImageIcon
} from '../../../../components/Icons';

interface CameraViewportProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  cameraActive: boolean;
  cameraError: string | null;
  facingMode: 'environment' | 'user';
  torchSupported: boolean;
  torchOn: boolean;
  zoom?: number;
  digitalZoom?: number;
  zoomSupported?: boolean;
  onSetZoom?: (level: number) => void;
  stationNumber?: number | null;
  stationGate?: string | null;
  stationQuota?: number;
  stationAdmittedCount?: number;
  isScanningCooldown: boolean;
  onToggleFacingMode: () => void;
  onToggleTorch: () => void;
  onImageFileSelected: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onStartCamera: () => void;
  onStopCamera: () => void;
}

export const CameraViewport: React.FC<CameraViewportProps> = ({
  videoRef,
  canvasRef,
  fileInputRef,
  cameraActive,
  cameraError,
  facingMode,
  torchSupported,
  torchOn,
  zoom = 1,
  digitalZoom = 1,
  zoomSupported = false,
  onSetZoom,
  stationNumber,
  stationGate,
  stationQuota = 0,
  stationAdmittedCount = 0,
  isScanningCooldown,
  onToggleFacingMode,
  onToggleTorch,
  onImageFileSelected,
  onStartCamera,
  onStopCamera
}) => {
  React.useEffect(() => {
    if (!cameraActive && onStartCamera) {
      onStartCamera();
    }
  }, []);

  return (
    <div className="w-full bg-white border border-stone-200/90 rounded-2xl sm:rounded-3xl overflow-hidden shadow-xs relative flex flex-col p-3 sm:p-4">
      {/* Hidden Canvas for QR decoding fallback */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Hidden File Input for Image/Screenshot Scanner */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onImageFileSelected}
      />

      {/* Optional Station Header Strip (If explicitly rendered inside viewport) */}
      {stationNumber !== undefined && stationNumber !== null && (
        <div className="w-full mb-2.5 px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse flex-shrink-0" />
            <span className="font-black text-stone-900 tracking-tight whitespace-nowrap">
              Garuda #{stationNumber}
            </span>
            {stationGate && (
              <span className="text-[10px] font-bold text-stone-600 bg-white px-1.5 py-0.5 rounded border border-stone-200 truncate">
                {stationGate}
              </span>
            )}
          </div>
          <div className="text-[11px] font-mono font-bold text-stone-700 flex-shrink-0">
            <span className="text-stone-400 font-normal">Admitted: </span>
            <span className="font-black text-stone-950">{stationAdmittedCount}</span>
            {stationQuota > 0 && (
              <span className="text-stone-400 font-normal"> / {stationQuota}</span>
            )}
          </div>
        </div>
      )}

      {/* Top Camera Controls Ribbon (Light Theme, Mobile-Optimized) */}
      <div className="w-full flex items-center justify-between z-20 pb-2">
        <div className="flex items-center gap-1 sm:gap-1.5">
          {/* Switch Camera Lens */}
          <button
            type="button"
            onClick={onToggleFacingMode}
            className="h-8 px-2.5 bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-800 rounded-xl transition-all cursor-pointer text-xs font-bold flex items-center gap-1 border border-stone-200/90 shadow-2xs"
            title="Switch Camera Lens"
          >
            <CameraIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
            <span className="text-[11px]">{facingMode === 'environment' ? 'Rear' : 'Front'}</span>
          </button>

          {/* Torch / Flashlight Toggle */}
          {torchSupported && (
            <button
              type="button"
              onClick={onToggleTorch}
              className={`h-8 px-2.5 rounded-xl transition-all cursor-pointer text-xs font-bold flex items-center gap-1 border shadow-2xs ${
                torchOn
                  ? 'bg-amber-400 border-amber-500 text-stone-950 font-black'
                  : 'bg-stone-100 border-stone-200/90 text-stone-800 hover:bg-stone-200'
              }`}
              title="Toggle Torch"
            >
              <FlashlightIcon className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
              <span className="text-[11px]">{torchOn ? 'Torch On' : 'Torch'}</span>
            </button>
          )}

          {/* Upload QR Photo */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-8 px-2.5 bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-800 rounded-xl transition-all cursor-pointer text-xs font-bold flex items-center gap-1 border border-stone-200/90 shadow-2xs"
            title="Upload QR Image"
          >
            <ImageIcon className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
            <span className="text-[11px]">Photo</span>
          </button>
        </div>

        {/* Live / Paused Status Indicator */}
        <div
          className={`h-7 px-2.5 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 border flex-shrink-0 ${
            cameraActive
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-stone-100 text-stone-500 border-stone-200'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full flex-shrink-0 ${
              cameraActive ? 'bg-emerald-500 animate-pulse' : 'bg-stone-400'
            }`}
          />
          <span>{cameraActive ? (isScanningCooldown ? 'Scanning' : 'Live') : 'Paused'}</span>
        </div>
      </div>

      {/* Center Adaptive Viewfinder Frame (Fluid aspect ratio & safe height) */}
      <div className="relative w-full aspect-[4/3] xs:aspect-square max-h-[35vh] sm:max-h-[320px] my-1 flex items-center justify-center bg-stone-950 rounded-2xl overflow-hidden border border-stone-300/80 shadow-inner">
        <video
          ref={videoRef}
          className={`w-full h-full object-cover rounded-2xl transition-[transform,opacity] duration-150 ${cameraActive ? 'opacity-100' : 'opacity-0'}`}
          style={
            digitalZoom > 1.01
              ? { transform: `scale(${digitalZoom})`, transformOrigin: 'center center' }
              : undefined
          }
          playsInline
          muted
          autoPlay
        />

        {cameraActive && (
          <>
            {/* Precision Laser Target Overlay */}
            <div className="absolute inset-3 pointer-events-none rounded-xl flex flex-col justify-between p-1">
              {/* Corner Targets: Top */}
              <div className="flex justify-between">
                <span className="w-5 h-5 border-t-[3px] border-l-[3px] border-rose-600 rounded-tl-md shadow-xs" />
                <span className="w-5 h-5 border-t-[3px] border-r-[3px] border-rose-600 rounded-tr-md shadow-xs" />
              </div>

              {/* Animated Laser Scanning Line */}
              <div className="absolute inset-x-3 h-0.5 bg-gradient-to-r from-transparent via-rose-500 to-transparent shadow-[0_0_8px_rgba(244,63,94,0.9)] animate-scan-laser pointer-events-none" />

              {/* Corner Targets: Bottom */}
              <div className="flex justify-between">
                <span className="w-5 h-5 border-b-[3px] border-l-[3px] border-rose-600 rounded-bl-md shadow-xs" />
                <span className="w-5 h-5 border-b-[3px] border-r-[3px] border-rose-600 rounded-br-md shadow-xs" />
              </div>
            </div>

            {/* Subtle Guidance Pill near top edge so center scanning zone remains unobstructed */}
            <div className="absolute top-2 left-1/2 -translate-x-1/2 pointer-events-none z-10">
              <span className="bg-black/65 backdrop-blur-xs text-white text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider border border-white/20 shadow-xs">
                Center QR in Frame
              </span>
            </div>

            {/* Native-style Floating Zoom Selector at Bottom Center */}
            {onSetZoom && (
              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center bg-black/65 backdrop-blur-md rounded-full p-0.5 border border-white/20 shadow-lg pointer-events-auto">
                {[1, 1.5, 2].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSetZoom(lvl);
                    }}
                    className={`px-2.5 py-0.5 text-[10px] font-black rounded-full transition-all cursor-pointer touch-manipulation select-none ${
                      Math.abs(zoom - lvl) < 0.1
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'text-stone-300 hover:text-white'
                    }`}
                    title={`Set Camera Zoom to ${lvl}x`}
                  >
                    {lvl}x
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {!cameraActive && (
          <div className="flex flex-col items-center justify-center text-center p-4 text-stone-300 space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-stone-900 border border-stone-800 flex items-center justify-center text-rose-500 shadow-sm">
              <CameraIcon className="w-6 h-6" />
            </div>
            <p className="text-xs font-bold text-stone-200 max-w-[220px]">
              Camera paused. Tap below to resume auto-capture.
            </p>
            {cameraError && (
              <div className="bg-rose-950/80 border border-rose-800 text-rose-200 text-[11px] p-2.5 rounded-xl leading-relaxed text-left max-w-[260px]">
                <strong>Notice:</strong> {cameraError}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Camera Action Button */}
      <div className="w-full z-20 pt-2">
        {cameraActive ? (
          <button
            type="button"
            onClick={onStopCamera}
            className="w-full h-9 bg-stone-100 hover:bg-stone-200 active:bg-stone-300 border border-stone-200/90 text-stone-700 font-bold text-xs rounded-xl shadow-2xs transition-all cursor-pointer flex items-center justify-center"
          >
            Pause Camera
          </button>
        ) : (
          <button
            type="button"
            onClick={onStartCamera}
            className="w-full h-11 bg-stone-950 hover:bg-stone-850 active:bg-black text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <CameraIcon className="w-4 h-4 text-rose-500" />
            <span>Resume Auto-Capture Scanner</span>
          </button>
        )}
      </div>
    </div>
  );
};
