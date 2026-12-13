'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import jsQR from 'jsqr';
import toast from 'react-hot-toast';
import { unlockScannerAudio } from '../../../../services/scannerFeedback';

const DECODE_CANVAS_SIZE = 512;

interface UseScannerCameraProps {
  onQrDetected: (rawQrToken: string) => Promise<void>;
  isBlocked: boolean; // true if latestResult card is visible or cooldown
}

export function useScannerCamera({ onQrDetected, isBlocked }: UseScannerCameraProps) {
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchSupported, setTorchSupported] = useState<boolean>(false);
  const [torchOn, setTorchOn] = useState<boolean>(false);
  const [zoomSupported, setZoomSupported] = useState<boolean>(false);
  const [zoom, setZoomState] = useState<number>(1);
  const [digitalZoom, setDigitalZoom] = useState<number>(1);
  const [zoomRange, setZoomRange] = useState<{ min: number; max: number; step: number }>({ min: 1, max: 3, step: 0.1 });
  const [isScanningCooldown, setIsScanningCooldown] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const barcodeDetectorRef = useRef<any>(null);
  const loopTimerRef = useRef<any>(null);
  const digitalZoomRef = useRef<number>(1);
  const hardwareZoomRef = useRef<{ supported: boolean; min: number; max: number }>({ supported: false, min: 1, max: 1 });
  const onQrDetectedRef = useRef(onQrDetected);
  useEffect(() => {
    onQrDetectedRef.current = onQrDetected;
  }, [onQrDetected]);

  // Web Worker offloads CPU-heavy jsQR decoding off the iOS Safari / WKWebView UI thread
  const qrWorkerRef = useRef<Worker | null>(null);
  const workerReqIdRef = useRef<number>(0);
  const workerPendingRef = useRef<Map<number, (res: { text: string | null; durationMs: number }) => void>>(new Map());
  const lastDecodeDurationMsRef = useRef<number>(20);

  // Dedicated offscreen 512x512 canvas for high-density EDKL2 decoding without GC churn
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const isFrameBusyRef = useRef<boolean>(false);
  const frameTickCountRef = useRef<number>(0);

  // Synchronous locks to prevent duplicate consecutive triggers
  const isProcessingRef = useRef<boolean>(false);
  const lastScannedTokenRef = useRef<{ token: string; timestamp: number } | null>(null);
  const recentlyAdmittedPassesRef = useRef<Map<string, number>>(new Map());

  const inspectTrackCapabilities = useCallback((stream: MediaStream) => {
    try {
      const track = stream.getVideoTracks()[0];
      if (!track) return;
      const capabilities = track.getCapabilities ? (track.getCapabilities() as any) : {};
      setTorchSupported(Boolean(capabilities.torch));

      const hasHwZoom = Boolean(
        capabilities.zoom &&
        typeof capabilities.zoom.max === 'number' &&
        capabilities.zoom.max > (capabilities.zoom.min || 1)
      );
      if (hasHwZoom) {
        const hwMin = Number(capabilities.zoom.min || 1);
        const hwMax = Number(capabilities.zoom.max || 3);
        hardwareZoomRef.current = { supported: true, min: hwMin, max: hwMax };
        setZoomRange({
          min: hwMin,
          max: Math.max(hwMax, 2),
          step: capabilities.zoom.step || 0.1
        });
      } else {
        hardwareZoomRef.current = { supported: false, min: 1, max: 1 };
        setZoomRange({ min: 1, max: 2, step: 0.5 });
      }
      // Always enable 1x / 1.5x / 2x zoom controls (optical hardware when available, digital crop/scale fallback everywhere)
      setZoomSupported(true);
    } catch (_) {
      hardwareZoomRef.current = { supported: false, min: 1, max: 1 };
      setZoomSupported(true);
    }
  }, []);

  // Attach active MediaStream to video element whenever DOM is ready
  const bindStreamToVideo = useCallback((stream: MediaStream) => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    if (video.srcObject !== stream) {
      inspectTrackCapabilities(stream);
      video.srcObject = stream;
      video.setAttribute('playsinline', 'true');
      video.setAttribute('muted', 'true');
      video.setAttribute('autoplay', 'true');
      video.playsInline = true;
      video.muted = true;
      video.play().then(() => {
        setCameraActive(true);
      }).catch(() => {
        video.onloadedmetadata = () => {
          video.play().catch(() => {});
          setCameraActive(true);
        };
      });
    }
  }, [inspectTrackCapabilities]);

  // Initialize BarcodeDetector, Web Worker QR decoder, audio unlock, & offscreen canvas buffer
  useEffect(() => {
    unlockScannerAudio();

    if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
      try {
        barcodeDetectorRef.current = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
      } catch (_) {
        barcodeDetectorRef.current = null;
      }
    }

    if (typeof Worker !== 'undefined') {
      try {
        const worker = new Worker(new URL('../utils/qrWorker.ts', import.meta.url));
        worker.onmessage = (ev: MessageEvent<{ id: number; text: string | null; durationMs?: number }>) => {
          const { id, text, durationMs = 20 } = ev.data || {};
          const resolver = workerPendingRef.current.get(id);
          if (resolver) {
            workerPendingRef.current.delete(id);
            resolver({ text: text || null, durationMs });
          }
        };
        worker.onerror = () => {
          // Clear any waiting decode promises so frame loop cleanly falls back to sync decode
          for (const [, resolver] of workerPendingRef.current.entries()) {
            resolver({ text: null, durationMs: 25 });
          }
          workerPendingRef.current.clear();
          qrWorkerRef.current = null;
        };
        qrWorkerRef.current = worker;
      } catch {
        qrWorkerRef.current = null;
      }
    }

    if (typeof document !== 'undefined') {
      const offCanvas = document.createElement('canvas');
      offCanvas.width = DECODE_CANVAS_SIZE;
      offCanvas.height = DECODE_CANVAS_SIZE;
      offscreenCanvasRef.current = offCanvas;
      offscreenCtxRef.current = offCanvas.getContext('2d', { willReadFrequently: true });
    }

    const startTimer = setTimeout(() => {
      startCamera();
    }, 150);

    return () => {
      clearTimeout(startTimer);
      stopCamera();
      if (qrWorkerRef.current) {
        try {
          qrWorkerRef.current.terminate();
        } catch (_) {}
        qrWorkerRef.current = null;
      }
      workerPendingRef.current.clear();
    };
  }, []);

  // Re-attach existing stream if videoRef mounts late (e.g. after guard station login).
  // Runs after every render: the <video> mounting does not change cameraActive, so a deps list misses it.
  useEffect(() => {
    if (streamRef.current && videoRef.current && videoRef.current.srcObject !== streamRef.current) {
      bindStreamToVideo(streamRef.current);
    }
  });

  const stopCamera = useCallback(() => {
    if (loopTimerRef.current) {
      clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (_) {}
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setTorchOn(false);
    setZoomState(1);
    setDigitalZoom(1);
    digitalZoomRef.current = 1;
    isFrameBusyRef.current = false;
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    stopCamera();

    await new Promise((resolve) => setTimeout(resolve, 80));

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera API is not available. Please access via HTTPS or use Photo QR / Manual ID verification.');
      return;
    }

    let stream: MediaStream | null = null;
    const constraintList: MediaStreamConstraints[] = [
      {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280, min: 640 },
          height: { ideal: 720, min: 480 },
          frameRate: { ideal: 30, max: 30 }
        },
        audio: false
      },
      {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280, min: 640 },
          height: { ideal: 720, min: 480 }
        },
        audio: false
      },
      {
        video: {
          facingMode: facingMode
        },
        audio: false
      },
      {
        video: true,
        audio: false
      }
    ];

    for (const constraints of constraintList) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (stream) break;
      } catch (e: any) {
        console.warn('[Scanner] Trying fallback constraint...', e.name);
      }
    }

    if (!stream) {
      setCameraError('Camera access denied or device is busy. Please close other camera apps and tap "Resume Scanner".');
      setCameraActive(false);
      return;
    }

    try {
      streamRef.current = stream;
      inspectTrackCapabilities(stream);

      // Gently prefer continuous autofocus when camera track supports it (helps iPhone Pro & Android close-up QR lock)
      try {
        const videoTrack = stream.getVideoTracks()[0];
        const caps = videoTrack?.getCapabilities ? (videoTrack.getCapabilities() as any) : null;
        if (videoTrack && Array.isArray(caps?.focusMode) && caps.focusMode.includes('continuous')) {
          await (videoTrack as any).applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
        }
      } catch (_) {}

      if (videoRef.current) {
        bindStreamToVideo(stream);
      } else {
        setCameraActive(true);
      }
    } catch (err: any) {
      console.error('Camera startup error:', err);
      setCameraError(err.message || 'Failed to start video stream.');
      setCameraActive(false);
    }
  };

  const applyZoom = async (targetZoom: number) => {
    const desired = Math.min(3, Math.max(1, Number(targetZoom) || 1));
    let nextDigitalZoom = desired;

    if (streamRef.current && hardwareZoomRef.current.supported) {
      try {
        const track = streamRef.current.getVideoTracks()[0];
        if (track) {
          const hwTarget = Math.min(hardwareZoomRef.current.max, Math.max(hardwareZoomRef.current.min, desired));
          await (track as any).applyConstraints({
            advanced: [{ zoom: hwTarget }]
          });
          const settings = track.getSettings ? (track.getSettings() as any) : null;
          const appliedHw = typeof settings?.zoom === 'number' && settings.zoom > 0 ? settings.zoom : hwTarget;
          if (desired <= 1) {
            nextDigitalZoom = 1;
          } else if (appliedHw >= 1.08) {
            nextDigitalZoom = Math.max(1, Number((desired / appliedHw).toFixed(2)));
          }
        }
      } catch (e) {
        console.warn('[Scanner] Hardware zoom unavailable, using digital crop/scale zoom:', e);
        nextDigitalZoom = desired;
      }
    }

    digitalZoomRef.current = nextDigitalZoom;
    setDigitalZoom(nextDigitalZoom);
    setZoomState(desired);
  };

  const toggleTorch = async () => {
    if (!streamRef.current || !torchSupported) return;
    try {
      const track = streamRef.current.getVideoTracks()[0];
      const newTorchState = !torchOn;
      await (track as any).applyConstraints({
        advanced: [{ torch: newTorchState }]
      });
      setTorchOn(newTorchState);
    } catch (e) {
      console.warn('Torch toggle error:', e);
    }
  };

  const handleToggleFacingMode = async () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    stopCamera();
    setTimeout(() => {
      startCamera();
    }, 150);
  };

  const recordAdmittedPass = (passId: string) => {
    recentlyAdmittedPassesRef.current.set(passId, Date.now());
  };

  // Extract passId from signed base64url token or /pass/<id> URL for fast duplicate debouncing
  const extractPassIdFromToken = (rawToken: string): string | null => {
    const clean = rawToken.trim();
    if (!clean) return null;
    if (clean.includes('.')) {
      try {
        const part = clean.split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
        const padded = part + '='.repeat((4 - (part.length % 4)) % 4);
        const decoded = JSON.parse(atob(padded));
        if (decoded && typeof decoded.passId === 'string') {
          return decoded.passId;
        }
      } catch (_) {}
    }
    const urlMatch = clean.match(/\/pass\/([A-Za-z0-9_-]+)/i);
    return urlMatch ? urlMatch[1] : null;
  };

  // Synchronous evaluate debounce before scheduling async scan
  const triggerScan = useCallback((rawToken: string) => {
    const now = Date.now();
    const cleanToken = rawToken.trim();
    const detectedPassId = extractPassIdFromToken(cleanToken);

    recentlyAdmittedPassesRef.current.forEach((time, id) => {
      if (now - time > 15000) recentlyAdmittedPassesRef.current.delete(id);
    });

    for (const [admittedPassId, admitTime] of recentlyAdmittedPassesRef.current.entries()) {
      if (now - admitTime < 8000 && (detectedPassId === admittedPassId || cleanToken.includes(admittedPassId))) {
        return;
      }
    }

    if (
      lastScannedTokenRef.current &&
      lastScannedTokenRef.current.token === cleanToken &&
      now - lastScannedTokenRef.current.timestamp < 3500
    ) {
      return;
    }

    isProcessingRef.current = true;
    lastScannedTokenRef.current = { token: cleanToken, timestamp: now };
    setIsScanningCooldown(true);

    Promise.resolve(onQrDetectedRef.current(cleanToken)).finally(() => {
      // Brief 200ms release so holding next attendee QR scans immediately while prior result card stays visible
      setTimeout(() => {
        isProcessingRef.current = false;
        setIsScanningCooldown(false);
      }, 200);
    });
  }, []);

  const decodeFrameWithWorker = useCallback(
    (
      imageData: ImageData,
      inversionAttempts: 'dontInvert' | 'onlyInvert' | 'attemptBoth'
    ): Promise<{ text: string | null; durationMs: number }> => {
      const worker = qrWorkerRef.current;
      if (!worker) {
        const started = performance.now();
        const code = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts });
        return Promise.resolve({
          text: code?.data ? code.data.trim() : null,
          durationMs: Math.round(performance.now() - started)
        });
      }

      const id = ++workerReqIdRef.current;
      return new Promise((resolve) => {
        const fallbackTimer = setTimeout(() => {
          if (workerPendingRef.current.has(id)) {
            workerPendingRef.current.delete(id);
            resolve({ text: null, durationMs: 35 });
          }
        }, 400);

        workerPendingRef.current.set(id, (res) => {
          clearTimeout(fallbackTimer);
          resolve(res);
        });

        try {
          const buffer = imageData.data.buffer;
          worker.postMessage(
            { id, buffer, width: imageData.width, height: imageData.height, inversionAttempts },
            [buffer]
          );
        } catch {
          clearTimeout(fallbackTimer);
          workerPendingRef.current.delete(id);
          resolve({ text: null, durationMs: 25 });
        }
      });
    },
    []
  );

  // Off-thread Web Worker + native BarcodeDetector auto-capture loop (zero UI jank on iPhone Safari)
  const scanCurrentFrame = useCallback(async () => {
    if (
      !videoRef.current ||
      !cameraActive ||
      isProcessingRef.current ||
      isFrameBusyRef.current ||
      isBlocked ||
      (typeof document !== 'undefined' && document.visibilityState === 'hidden')
    ) {
      return;
    }

    const video = videoRef.current;
    if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return;

    isFrameBusyRef.current = true;
    try {
      const tick = ++frameTickCountRef.current;
      const canvas = offscreenCanvasRef.current || canvasRef.current;
      const ctx = offscreenCtxRef.current || canvas?.getContext('2d', { willReadFrequently: true });
      const dz = Math.max(1, digitalZoomRef.current || 1);
      const vw = video.videoWidth;
      const vh = video.videoHeight;

      const drawCropToCanvas = (useTightCenterCrop: boolean) => {
        if (!canvas || !ctx) return false;
        const targetSize = canvas.width || DECODE_CANVAS_SIZE;
        const centerScale = useTightCenterCrop ? 0.78 : 1;
        if (dz > 1.01 || useTightCenterCrop) {
          const baseW = useTightCenterCrop ? Math.min(vw, vh) : vw;
          const baseH = useTightCenterCrop ? Math.min(vw, vh) : vh;
          const cropW = Math.max(140, Math.floor((baseW * centerScale) / dz));
          const cropH = Math.max(140, Math.floor((baseH * centerScale) / dz));
          const sx = Math.max(0, Math.floor((vw - cropW) / 2));
          const sy = Math.max(0, Math.floor((vh - cropH) / 2));
          ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, targetSize, targetSize);
        } else {
          ctx.drawImage(video, 0, 0, vw, vh, 0, 0, targetSize, targetSize);
        }
        return true;
      };

      // 1. Hardware-Accelerated Native BarcodeDetector (< 10ms execution on Android/Chrome)
      if (barcodeDetectorRef.current) {
        try {
          const detectorTarget = dz > 1.05 && drawCropToCanvas(false) && canvas ? canvas : video;
          const barcodes = await barcodeDetectorRef.current.detect(detectorTarget);
          if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
            const rawVal = barcodes[0].rawValue.trim();
            if (rawVal) {
              triggerScan(rawVal);
              return;
            }
          }
          // Skip Worker jsQR on 5 out of 6 ticks when hardware BarcodeDetector is active
          if (tick % 6 !== 0) {
            return;
          }
        } catch (_) {}
      }

      // 2. Non-blocking Web Worker jsQR decoding on 512x512 canvas (smooth UI on iPhone 13 Pro Max / iOS Safari)
      if (!canvas || !ctx) return;

      // Frame alternation: Even ticks scan full frame; Odd ticks scan tight center crop for dense EDKL2 QR codes
      drawCropToCanvas(tick % 2 !== 0);

      const targetSize = canvas.width || DECODE_CANVAS_SIZE;
      const imageData = ctx.getImageData(0, 0, targetSize, targetSize);
      const inversionMode = tick % 8 === 0 ? 'attemptBoth' : 'dontInvert';
      const decoded = await decodeFrameWithWorker(imageData, inversionMode);
      lastDecodeDurationMsRef.current = decoded.durationMs;

      if (decoded.text) {
        triggerScan(decoded.text);
      }
    } catch (_) {
    } finally {
      isFrameBusyRef.current = false;
    }
  }, [cameraActive, isBlocked, triggerScan, decodeFrameWithWorker]);

  useEffect(() => {
    let isCancelled = false;

    const runLoop = async () => {
      if (isCancelled) return;
      if (cameraActive && !isBlocked && !isProcessingRef.current) {
        await scanCurrentFrame();
      }
      if (!isCancelled) {
        const adaptiveIosDelay = Math.max(85, Math.min(180, lastDecodeDurationMsRef.current * 2 + 55));
        const loopDelayMs = barcodeDetectorRef.current ? 60 : adaptiveIosDelay;
        loopTimerRef.current = setTimeout(runLoop, loopDelayMs);
      }
    };

    if (cameraActive && !isBlocked) {
      loopTimerRef.current = setTimeout(runLoop, 30);
    }

    return () => {
      isCancelled = true;
      if (loopTimerRef.current) {
        clearTimeout(loopTimerRef.current);
        loopTimerRef.current = null;
      }
    };
  }, [cameraActive, isBlocked, scanCurrentFrame]);

  // Handle uploaded QR image file
  const handleImageFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;

          ctx.drawImage(img, 0, 0);
          const imgData = ctx.getImageData(0, 0, img.width, img.height);
          const code = jsQR(imgData.data, imgData.width, imgData.height);

          if (code && code.data) {
            triggerScan(code.data.trim());
          } else {
            toast.error('No readable QR code found in the selected image.');
          }
        };
        img.src = event.target?.result as string;
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      toast.error(`Error reading image: ${err.message}`);
    }
  };

  return {
    cameraActive,
    cameraError,
    facingMode,
    torchSupported,
    torchOn,
    zoom,
    digitalZoom,
    zoomSupported,
    zoomRange,
    applyZoom,
    isScanningCooldown,
    videoRef,
    canvasRef,
    fileInputRef,
    startCamera,
    stopCamera,
    toggleTorch,
    handleToggleFacingMode,
    handleImageFileSelected,
    recordAdmittedPass
  };
}
