import React, { useRef, useState, useEffect } from 'react';
import { Submission } from '../../../../../types';
import {
  loadSafeCanvasImage,
  getOptimizedPhotoUrl,
  getCachedImage,
  setCachedImage
} from '../services/canvasUtils';

interface LivePreviewCanvasProps {
  sub: Submission;
  frameImg: HTMLImageElement | null;
}

export const LivePreviewCanvas: React.FC<LivePreviewCanvasProps> = ({ sub, frameImg }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [coupleImg, setCoupleImg] = useState<HTMLImageElement | null>(null);
  const [loadingImg, setLoadingImg] = useState(true);
  const [localFrameImg, setLocalFrameImg] = useState<HTMLImageElement | null>(frameImg);

  useEffect(() => {
    if (frameImg) {
      setLocalFrameImg(frameImg);
      return;
    }
    loadSafeCanvasImage('/frame_template.png').then((img) => {
      if (img) setLocalFrameImg(img);
    });
  }, [frameImg]);

  const activeFrame = frameImg || localFrameImg;

  useEffect(() => {
    const photoSrc = sub.photoThumbnailUrl || sub.normalUrl || sub.couplePhoto;
    if (!photoSrc) {
      setCoupleImg(null);
      setLoadingImg(false);
      return;
    }
    setLoadingImg(true);
    const fullUrl = getOptimizedPhotoUrl(photoSrc, 360, 480);
    const cached = getCachedImage(fullUrl);
    if (cached) {
      setCoupleImg(cached);
      setLoadingImg(false);
      return;
    }

    let isCancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (isCancelled) return;
      setCachedImage(fullUrl, img);
      setCoupleImg(img);
      setLoadingImg(false);
    };
    img.onerror = () => {
      if (isCancelled) return;
      // Fallback: If CORS request fails (e.g. Google Drive / lh3.googleusercontent.com),
      // load directly without crossOrigin so it renders on this preview canvas
      const directImg = new Image();
      directImg.onload = () => {
        if (isCancelled) return;
        setCachedImage(fullUrl, directImg);
        setCoupleImg(directImg);
        setLoadingImg(false);
      };
      directImg.onerror = () => {
        if (isCancelled) return;
        setCoupleImg(null);
        setLoadingImg(false);
      };
      directImg.src = fullUrl;
    };
    img.src = fullUrl;

    return () => {
      isCancelled = true;
    };
  }, [sub.photoThumbnailUrl, sub.normalUrl, sub.couplePhoto]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 384;
    canvas.height = 512;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const startX = canvas.width * 0.08;
    const startY = canvas.height * 0.08;
    const drawWidth = canvas.width * 0.84;
    const drawHeight = canvas.height * 0.84;

    const rotation = (((sub.photoRotate ?? 0) % 360) + 360) % 360;
    const isSideways = rotation === 90 || rotation === 270;

    if (coupleImg) {
      const visualWidth = isSideways ? coupleImg.height : coupleImg.width;
      const visualHeight = isSideways ? coupleImg.width : coupleImg.height;
      const visualAspect = visualWidth / visualHeight;
      const targetAspect = drawWidth / drawHeight;
      let tempW = drawWidth;
      let tempH = drawHeight;
      let offsetX = 0;
      let offsetY = 0;

      if (visualAspect > targetAspect) {
        tempW = drawHeight * visualAspect;
        offsetX = -(tempW - drawWidth) / 2;
      } else {
        tempH = drawWidth / visualAspect;
        offsetY = -(tempH - drawHeight) / 2;
      }

      const zoom = sub.photoZoom ?? 1.0;
      const w = tempW * zoom;
      const h = tempH * zoom;
      const ox = offsetX - (w - tempW) / 2 + (sub.photoOffsetX ?? 0) * (canvas.width / 768);
      const oy = offsetY - (h - tempH) / 2 + (sub.photoOffsetY ?? 0) * (canvas.height / 1024);

      const centerX = startX + ox + w / 2;
      const centerY = startY + oy + h / 2;
      const drawImgW = isSideways ? h : w;
      const drawImgH = isSideways ? w : h;

      ctx.save();
      ctx.beginPath();
      ctx.rect(startX, startY, drawWidth, drawHeight);
      ctx.clip();

      ctx.translate(centerX, centerY);
      if (rotation !== 0) {
        ctx.rotate((rotation * Math.PI) / 180);
      }
      ctx.drawImage(coupleImg, -drawImgW / 2, -drawImgH / 2, drawImgW, drawImgH);
      ctx.restore();
    } else {
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(startX, startY, drawWidth, drawHeight);
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(loadingImg ? 'Loading photo...' : 'No photo uploaded', canvas.width / 2, canvas.height / 2);
    }

    if (activeFrame) {
      ctx.drawImage(activeFrame, 0, 0, canvas.width, canvas.height);
    }

    ctx.save();
    ctx.fillStyle = '#7a0c0c';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sub.inquiryId, canvas.width / 2, canvas.height * 0.95);
    ctx.restore();
  }, [
    coupleImg,
    activeFrame,
    sub.photoZoom,
    sub.photoOffsetX,
    sub.photoOffsetY,
    sub.photoRotate,
    sub.inquiryId,
    loadingImg
  ]);

  return (
    <div className="w-[110px] h-[146px] sm:w-[124px] sm:h-[165px] relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-950 shrink-0 shadow-inner select-none">
      <canvas ref={canvasRef} className="w-full h-full object-contain block select-none pointer-events-none" />
    </div>
  );
};
