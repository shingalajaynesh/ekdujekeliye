export interface FrameReviewExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultProgramId?: string;
}

export type PrintStatusFilter = 'ALL' | 'UNPRINTED' | 'MODIFIED' | 'EXPORTED';

export type PaymentFilter = 'ALL' | 'PAID' | 'PENDING';

export type CoordField = 'photoZoom' | 'photoOffsetX' | 'photoOffsetY' | 'photoRotate';

export type TierFilter = 'ALL' | 'WITH_FRAME' | string;

export interface TierSummaryItem {
  id: string;
  name: string;
  price?: number;
  badge?: string;
  hasPhotoFrame: boolean;
  count: number;
}
