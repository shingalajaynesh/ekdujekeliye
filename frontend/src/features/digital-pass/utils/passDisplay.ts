import type { PassData } from '../types';

export interface PassDisplayIdentity {
  /** Authoritative final number shown to guest & gate staff (seatNumber preferred, else inquiryId). */
  finalNumber: string;
  /** Event + tier prefix before trailing sequence (e.g. "EK11-NY", or "EK11" on single-tier passes). */
  codePrefix: string;
  /** Compact concatenated code without hyphens (e.g. "EK11NY") when both event and tier codes exist. */
  compactCode: string | null;
  /** Standalone event prefix (e.g. "EK11"). */
  eventCode: string | null;
  /** Standalone tier/category code badge (e.g. "NY", "PL", "WH", "FL", "BL", "HB"). */
  categoryCode: string | null;
  /** Trailing seat / registration sequence (e.g. "001"). */
  numberSegment: string | null;
  /** Underlying inquiry ID only when distinct from finalNumber, kept in secondary reference footer. */
  inquiryReference: string | null;
}

/**
 * Splits a couple pass identifier into clear visual tokens without mixing up
 * final seat number, category code, inquiry reference, and internal pass token.
 */
export function resolvePassDisplayIdentity(pass: PassData): PassDisplayIdentity {
  const finalNumber = String(pass.seatNumber || pass.inquiryId || '').trim().toUpperCase();
  const inquiryId = String(pass.inquiryId || '').trim().toUpperCase();
  const parts = finalNumber.split('-').filter(Boolean);

  let eventCode: string | null = pass.eventCode ? String(pass.eventCode).trim().toUpperCase() : null;
  let categoryCode: string | null = pass.zoneCode ? String(pass.zoneCode).trim().toUpperCase() : null;
  let numberSegment: string | null = null;
  let codePrefix = finalNumber;

  if (parts.length >= 3) {
    eventCode = eventCode || parts[0];
    const middle = parts.slice(1, -1).join('-');
    if (!categoryCode && middle && middle !== 'INQ') {
      categoryCode = middle;
    }
    numberSegment = parts[parts.length - 1];
    codePrefix = parts.slice(0, -1).join('-');
  } else if (parts.length === 2) {
    eventCode = eventCode || parts[0];
    numberSegment = parts[1];
    codePrefix = parts[0];
  } else if (pass.seatSeq) {
    numberSegment = String(pass.seatSeq).padStart(3, '0');
  }

  const compactCode = eventCode && categoryCode ? `${eventCode}${categoryCode}` : null;
  const inquiryReference = inquiryId && inquiryId !== finalNumber ? inquiryId : null;

  return {
    finalNumber,
    codePrefix,
    compactCode,
    eventCode,
    categoryCode,
    numberSegment,
    inquiryReference
  };
}
