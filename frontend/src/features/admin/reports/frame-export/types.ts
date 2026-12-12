export interface FrameReviewExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultProgramId?: string;
}

export type PrintStatusFilter = 'ALL' | 'UNPRINTED' | 'MODIFIED' | 'EXPORTED';

export type PaymentFilter = 'ALL' | 'PAID' | 'PENDING';

export type CoordField = 'photoZoom' | 'photoOffsetX' | 'photoOffsetY' | 'photoRotate';

export type CoordPatch = Partial<Record<CoordField, number>>;

export type TierFilter = 'ALL' | 'WITH_FRAME' | string;

export type ExportImageFormat = 'jpeg' | 'png';

export interface BatchExportFailure {
  inquiryId: string;
  reason: 'missing_photo' | 'load_failed' | 'canvas_error';
}

export interface ReadyDownloadState {
  url: string;
  filename: string;
  count: number;
  failedCount?: number;
  failedIds?: string[];
  type: 'framed' | 'raw';
  format?: ExportImageFormat;
  batchNumber?: number | null;
  exportedIds?: string[];
  markedPrinted?: boolean;
}

export interface TierSummaryItem {
  id: string;
  name: string;
  price?: number;
  badge?: string;
  hasPhotoFrame: boolean;
  count: number;
}

export function isFramePrinted(sub: {
  frameExportStatus?: string;
  frameExportedAt?: string | null;
}): boolean {
  return (
    sub.frameExportStatus === 'EXPORTED' ||
    (sub.frameExportStatus === 'MODIFIED' && Boolean(sub.frameExportedAt))
  );
}

export function isFrameAdjusted(sub: {
  frameAdjusted?: boolean;
  frameExportStatus?: string;
}): boolean {
  return Boolean(sub.frameAdjusted) || sub.frameExportStatus === 'MODIFIED';
}
