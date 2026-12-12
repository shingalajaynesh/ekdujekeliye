export type ExportFormat = 'excel' | 'pdf' | 'framed_zip' | 'raw_zip' | 'invitation_zip';

export type ExportType = 'all' | 'regular' | 'vip';

export interface BatchExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultProgramId?: string;
  defaultStatus?: string;
  defaultPaymentStatus?: string;
  defaultAttendance?: string;
  defaultType?: ExportType;
}

export interface BatchExportFilters {
  selectedFormat: ExportFormat;
  exportProgramId: string;
  exportStatus: string;
  exportPaymentStatus: string;
  exportAttendance: string;
  exportType: ExportType;
  searchQuery: string;
}
