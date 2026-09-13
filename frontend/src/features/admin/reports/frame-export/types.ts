export interface FrameReviewExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultProgramId?: string;
}

export type PrintStatusFilter = 'ALL' | 'UNPRINTED' | 'MODIFIED' | 'EXPORTED';

export type PaymentFilter = 'ALL' | 'PAID' | 'PENDING';

export type CoordField = 'photoZoom' | 'photoOffsetX' | 'photoOffsetY' | 'photoRotate';
