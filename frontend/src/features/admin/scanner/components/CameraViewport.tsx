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
  isScanningCooldown,
  onToggleFacingMode,
  onToggleTorch,
  onImageFileSelected,
  onStartCamera,
  onStopCamera
}) => {
  return (
    <div className="bg-white border-2 border-stone-200/90 rounded-3xl overflow-hidden shadow-lg relative min-h-[380px] sm:min-h-[420px] flex flex-col justify-between items-center p-4 sm:p-5">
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

      {/* Top Camera Controls Ribbon (Light Theme) */}
      <div className="w-full flex items-center justify-between z-20">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onToggleFacingMode}
            className="px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-800 rounded-xl transition-all cursor-pointer text-xs font-bold flex items-center gap-1.5 border border-stone-200 shadow-xs"
            title="Switch Camera Lens"
          >
            <CameraIcon className="w-3.5 h-3.5 text-rose-600" />
            <span>{facingMode === 'environment' ? 'Rear' : 'Front'}</span>
          </button>

          {torchSupported && (
            <button
              type="button"
              onClick={onToggleTorch}
              className={`px-2.5 py-1.5 rounded-xl transition-all cursor-pointer text-xs font-bold flex items-center gap-1.5 border shadow-xs ${
                torchOn
                  ? 'bg-amber-400 border-amber-500 text-stone-950 font-black'
                  : 'bg-stone-100 border-stone-200 text-stone-800 hover:bg-stone-200'
              }`}
              title="Toggle Torch"
            >
              <FlashlightIcon className="w-3.5 h-3.5 text-amber-600" />
              <span>{torchOn ? 'Torch On' : 'Torch'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl transition-all cursor-pointer text-xs font-bold flex items-center gap-1.5 border border-stone-200 shadow-xs"
            title="Upload QR Image"
          >
            <ImageIcon className="w-3.5 h-3.5 text-amber-600" />
            <span>Photo</span>
          </button>
        </div>

        <span
          className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
            cameraActive
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 animate-pulse'
              : 'bg-stone-100 text-stone-500 border border-stone-200'
          }`}
        >
          {cameraActive ? (isScanningCooldown ? 'Scanning...' : 'Auto-Capture Active') : 'Paused'}
        </span>
      </div>

      {/* Center Viewport Frame */}
      <div className="relative w-full aspect-square max-w-[300px] sm:max-w-[320px] my-auto flex items-center justify-center bg-stone-100 rounded-2xl overflow-hidden border-2 border-stone-200 shadow-inner">
        <video
          ref={videoRef}
          className={`w-full h-full object-cover rounded-2xl ${cameraActive ? 'block' : 'hidden'}`}
          playsInline
          muted
          autoPlay
        />

        {cameraActive && (
          /* Precision Laser Target Overlay */
          <div className="absolute inset-3.5 pointer-events-none rounded-2xl flex flex-col justify-between p-2">
            {/* Corner Targets */}
            <div className="flex justify-between">
              <span className="w-6 h-6 border-t-[3.5px] border-l-[3.5px] border-rose-600 rounded-tl-lg shadow-sm" />
              <span className="w-6 h-6 border-t-[3.5px] border-r-[3.5px] border-rose-600 rounded-tr-lg shadow-sm" />
            </div>

            {/* Animated Laser Scanning Line */}
            <div className="absolute inset-x-4 h-0.5 bg-gradient-to-r from-transparent via-rose-600 to-transparent shadow-[0_0_10px_rgba(225,29,72,0.8)] animate-scan-laser pointer-events-none" />

            {/* Center Guidance Badge */}
            <div className="text-center z-10">
              <span className="bg-white/95 text-rose-800 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider border border-rose-200 shadow-md">
                Align QR Code in Frame
              </span>
            </div>

            <div className="flex justify-between">
              <span className="w-6 h-6 border-b-[3.5px] border-l-[3.5px] border-rose-600 rounded-bl-lg shadow-sm" />
              <span className="w-6 h-6 border-b-[3.5px] border-r-[3.5px] border-rose-600 rounded-br-lg shadow-sm" />
            </div>
          </div>
        )}

        {!cameraActive && (
          <div className="flex flex-col items-center justify-center text-center p-6 text-stone-600 space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-white border border-stone-200 flex items-center justify-center text-rose-600 shadow-sm">
              <CameraIcon className="w-7 h-7" />
            </div>
            <p className="text-xs font-bold text-stone-700 max-w-[220px]">
              Camera is paused or initializing. Tap below to resume auto-capture scanning.
            </p>
            {cameraError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs p-2.5 rounded-xl leading-relaxed text-left max-w-[260px]">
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
            className="w-full py-2.5 bg-stone-100 hover:bg-stone-200 active:bg-stone-300 border border-stone-200 text-stone-700 font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer"
          >
            Pause Camera
          </button>
        ) : (
          <button
            type="button"
            onClick={onStartCamera}
            className="w-full py-3.5 bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-rose-600/25 transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <CameraIcon className="w-4 h-4" />
            <span>Resume Auto-Capture Scanner</span>
          </button>
        )}
      </div>
    </div>
  );
};
