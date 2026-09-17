export interface AdminPromoCode {
  _id: string;
  code: string;
  description?: string;
  discountType: 'FLAT' | 'PERCENTAGE';
  discountValue: number;
  maxDiscount?: number | null;
  minOrderAmount?: number;
  applicableEvents?: string[];
  applicableZones?: string[];
  usageLimit?: number | null;
  usedCount: number;
  validFrom?: string;
  validUntil?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PromoStats {
  totalCodes: number;
  activeCodes: number;
  totalUsedCount: number;
  flatCoupons: number;
  percentageCoupons: number;
}

export interface PromoCodesApiResponse {
  success: boolean;
  data: {
    promoCodes: AdminPromoCode[];
    stats: PromoStats;
  };
}

export interface SinglePromoApiResponse {
  success: boolean;
  message?: string;
  data: AdminPromoCode;
}

export interface PromoCodeFormData {
  code: string;
  description: string;
  discountType: 'FLAT' | 'PERCENTAGE';
  discountValue: number | string;
  maxDiscount?: number | string | null;
  minOrderAmount?: number | string;
  applicableEvents?: string[];
  applicableZones?: string[];
  usageLimit?: number | string | null;
  validFrom?: string;
  validUntil?: string;
  isActive?: boolean;
}
