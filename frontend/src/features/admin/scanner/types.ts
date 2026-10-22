export interface ScanDisplayResult {
  type: 'VALID' | 'VALID_OFFLINE' | 'ALREADY_SCANNED' | 'WRONG_EVENT' | 'INVALID_SIGNATURE' | 'REVOKED' | 'CONFLICT';
  title: string;
  message: string;
  passId?: string;
  inquiryId?: string;
  coupleName?: string;
  couplePhoto?: string | null;
  isVip?: boolean;
  vipCategory?: string;
  freeSeatType?: string;
  tags?: string[];
  zoneName?: string;
  gate?: string;
  phoneNumber?: string;
  slotName?: string;
  scannedByDevice?: string;
  scannedByOperator?: string;
  firstScannedAt?: string;
  timestamp: string;
  scanCount?: number;
}

export interface ServerGateStats {
  totalConfirmed: number;
  presentCount: number;
  remaining: number;
  duplicateScans: number;
  activeDeviceCount?: number;
  refreshedAt?: string;
}
