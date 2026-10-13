'use client';

import React, { useRef, useState, useEffect } from 'react';

interface SignaturePadProps {
  onSignatureChange: (signatureDataUrl: string) => void;
  clearLabel?: string;
}

export const SignaturePad: React.FC<SignaturePadProps> = React.memo(({
  onSignatureChange,
  clearLabel = 'Clear Signature'
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [mode, setMode] = useState<'draw' | 'type'>('draw');
  const [typedName, setTypedName] = useState('');

  // Resize canvas for retina displays
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    const rect = canvas.getBoundingClientRect();

    canvas.width = rect.width * ratio;
    canvas.height = rect.height * ratio;
    ctx.scale(ratio, ratio);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#1C1917'; // Stone 900
  }, [mode]);

  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if ('touches' in e) {
      const touch = e.touches[0];
      return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top
      };
    } else {
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if ('touches' in e) {
      if (e.touches.length > 1) return;
      if (e.cancelable) e.preventDefault();
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    if ('touches' in e && e.cancelable) {
      e.preventDefault();
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasDrawn(true);
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas && hasDrawn) {
      onSignatureChange(canvas.toDataURL('image/png'));
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
    onSignatureChange('');
  };

  const handleTypedChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setTypedName(val);

    if (!val.trim()) {
      onSignatureChange('');
      return;
    }

    // Render typed text to temporary canvas as official cursive signature
    const offCanvas = document.createElement('canvas');
    offCanvas.width = 500;
    offCanvas.height = 120;
    const ctx = offCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 500, 120);
      ctx.font = 'italic 34px "Brush Script MT", "Caveat", "Segoe Script", cursive, sans-serif';
      ctx.fillStyle = '#1C1917';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(val, 250, 60);
      onSignatureChange(offCanvas.toDataURL('image/png'));
    }
  };

  return (
    <div className="w-full space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex rounded-lg bg-stone-100 p-0.5 border border-stone-200">
          <button
            type="button"
            onClick={() => setMode('draw')}
            className={`px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-all ${
              mode === 'draw'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Draw with Pen / Touch
          </button>
          <button
            type="button"
            onClick={() => setMode('type')}
            className={`px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-all ${
              mode === 'type'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Type Official Name
          </button>
        </div>

        {mode === 'draw' && hasDrawn && (
          <button
            type="button"
            onClick={clearCanvas}
            className="text-rose-700 hover:text-rose-800 font-bold hover:underline text-xs ml-auto"
          >
            {clearLabel}
          </button>
        )}
      </div>

      {mode === 'draw' ? (
        <div className="relative border border-stone-300 rounded-xl bg-white overflow-hidden shadow-xs hover:border-stone-400 transition-colors">
          <canvas
            ref={canvasRef}
            onMouseDown={startDrawing}
            onMouseMove={draw}
            onMouseUp={stopDrawing}
            onMouseLeave={stopDrawing}
            onTouchStart={startDrawing}
            onTouchMove={draw}
            onTouchEnd={stopDrawing}
            style={{ width: '100%', height: '140px', touchAction: 'none' }}
            className="cursor-crosshair block"
          />
          {!hasDrawn && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-stone-400 text-xs px-2 text-center">
              <svg className="w-5 h-5 sm:w-6 sm:h-6 mb-1 opacity-60 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
              <span>Sign above with finger or mouse cursor</span>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <input
            type="text"
            value={typedName}
            onChange={handleTypedChange}
            placeholder="Enter full legal name to generate official signature..."
            className="w-full px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl border border-stone-300 focus:outline-hidden focus:ring-1 focus:ring-rose-600 focus:border-rose-600 text-stone-900 font-medium text-base sm:text-sm"
          />
          {typedName && (
            <div className="p-3 sm:p-4 bg-stone-50 border border-stone-200 rounded-xl text-center">
              <span className="font-serif italic text-xl sm:text-2xl text-stone-900 tracking-wide select-none break-words">
                {typedName}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
SignaturePad.displayName = 'SignaturePad';
