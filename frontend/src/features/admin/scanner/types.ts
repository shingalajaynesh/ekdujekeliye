export interface ScanDisplayResult {
  type: 'VALID' | 'VALID_OFFLINE' | 'ALREADY_SCANNED' | 'WRONG_EVENT' | 'INVALID_SIGNATURE' | 'REVOKED' | 'CONFLICT' | 'TIER_MISMATCH' | 'QUOTA_EXCEEDED';
  title: string;
  message: string;
  passId?: string;
  inquiryId?: string;
  seatNumber?: string | null;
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
  stationNumber?: number | null;
  stationGate?: string | null;
  stationAdmittedCount?: number;
  stationQuota?: number;
  assignedGate?: string;
  attendeeTier?: string;
  registeredForEvent?: string;
  registeredForDate?: string;
}

export interface ScannerStationData {
  _id?: string;
  eventId: string;
  stationNumber: number;
  name: string;
  gate: string;
  allowedTiers: string[];
  quota: number;
  admittedCount: number;
  duplicateCount: number;
  status: 'ACTIVE' | 'PAUSED';
  lastActiveAt?: string | null;
  operatorName?: string;
  operatorPhone?: string;
  pin?: string;
  deviceId?: string;
}

export interface ServerGateStats {
  totalConfirmed: number;
  presentCount: number;
  remaining: number;
  duplicateScans: number;
  activeDeviceCount?: number;
  qrKeyFingerprint?: string;
  lastResetAt?: string | null;
  refreshedAt?: string;
}

