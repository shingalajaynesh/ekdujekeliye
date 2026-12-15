export interface Submission {
  _id?: string;
  inquiryId: string;
  customerToken?: string;
  husbandName: string;
  wifeName: string;
  surname: string;
  phoneNumber: string;
  husband?: {
    name?: string;
    mobile?: string;
    phone?: string;
    email?: string;
  };
  wife?: {
    name?: string;
    mobile?: string;
    phone?: string;
    email?: string;
  };
  anniversaryDate?: string;
  primaryContact?: 'husband' | 'wife';
  zoneId?: string;
  zoneName?: string;
  zonePrice?: number;
  gate?: string | null;
  couplePhoto: string;
  photoThumbnailUrl?: string;
  invitationCardUrl?: string | null;
  thumbnailUrl?: string;
  normalUrl?: string;
  largeUrl?: string;
  downloadUrl?: string;
  photoStorageStatus?: 'ACTIVE' | 'QUEUED' | 'ARCHIVED';
  hasArchivedOriginal?: boolean;
  archiveStatus?: string;
  driveFileId?: string;
  driveUrl?: string;
  paymentScreenshot?: string;
  status: 'inquiry' | 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  programId: string;
  programName?: string;
  programDate?: string;
  programTime?: string;
  attendance?: 'unmarked' | 'present' | 'absent';
  attendanceMarkedAt?: string;
  photoZoom?: number;
  photoOffsetX?: number;
  photoOffsetY?: number;
  photoRotate?: number;
  photoLink?: string;
  isVip?: boolean;
  vipLinkCode?: string;
  vipLinkName?: string;
  vipCategory?: string;
  team100MemberId?: string;
  team100MemberName?: string;
  team100ReferralCode?: string;
  promoCode?: {
    code?: string;
    discountType?: string;
    discountValue?: number;
    discountAmount?: number;
    finalPrice?: number;
  };
  isDeleted?: boolean;
  frameExportStatus?: 'NOT_EXPORTED' | 'EXPORTED' | 'MODIFIED';
  frameExportedAt?: string;
  frameExportBatch?: number;
  frameAdjusted?: boolean;
  frameAdjustedAt?: string;

  payment?: {
    provider?: string;
    status?: 'pending' | 'captured' | 'failed' | 'refunded';
    amount?: number;
    currency?: string;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    paymentId?: string;
    utr?: string;
    paidAt?: string;
  };
  createdAt?: string;
  updatedAt?: string;
  previousInquiryId?: string;
  /** Seat number given after payment (e.g. EK11-WH-001). */
  seatNumber?: string;
  transferHistory?: Array<{
    fromProgramId?: string;
    toProgramId?: string;
    oldInquiryId?: string;
    newInquiryId?: string;
    transferredAt?: string;
    reason?: string;
  }>;
}

export type Registration = Submission;

export interface DuplicateGroup {
  id: string;
  type: 'phone' | 'name' | 'both';
  label: string;
  submissions: Submission[];
}

export interface SubmissionsResponse {
  submissions: Submission[];
  totalSubmissions: number;
  total?: number;
  currentPage: number;
  page?: number;
  totalPages: number;
}
