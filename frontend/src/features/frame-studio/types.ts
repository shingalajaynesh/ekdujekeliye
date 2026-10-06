export type CutoutMode = 'universal' | 'arch';

export interface FramePreset {
  id: string;
  name: string;
  nameGujarati: string;
  url: string;
  description: string;
  width: number;
  height: number;
  cutoutMode: CutoutMode;
  isCustom?: boolean;
}

export interface PhotoAdjustments {
  zoom: number;       // 0.2 to 3.5 (default 1.0)
  offsetX: number;    // X-axis pan in canvas pixels (default 0)
  offsetY: number;    // Y-axis pan in canvas pixels (default 0)
  rotation: number;   // Rotation angle in degrees: -180 to 180 (default 0)
  flipH: boolean;     // Horizontal flip
  flipV: boolean;     // Vertical flip
  fitMode: 'cover' | 'contain';
}

export interface PhotoItem {
  id: string;
  file: File;
  name: string;
  size: number;
  sizeFormatted: string;
  previewUrl: string;
  adjustments: PhotoAdjustments;
  dimensions?: { width: number; height: number };
}

export interface BatchExportProgress {
  isExporting: boolean;
  current: number;
  total: number;
  percent: number;
  currentFileName: string;
  status: 'idle' | 'rendering' | 'zipping' | 'complete' | 'cancelled' | 'error';
  errorMessage?: string;
}

export type ExportFormat = 'png' | 'jpeg';
