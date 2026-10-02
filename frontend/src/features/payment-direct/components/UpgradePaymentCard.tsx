'use client';

import React from 'react';
import Link from 'next/link';
import { PaymentStatusResponse } from '../types';
import {
  CheckCircleIcon,
  SparklesIcon,
  UserIcon,
  PhoneIcon,
  CalendarIcon,
  TicketIcon,
  CheckIcon,
  ShieldCheckIcon,
  UsersIcon
} from '../../../components/Icons';
import { formatIndianDate } from '@/utils/dateFormat';

export interface UpgradeOptionItem {
  id: string;
  name: string;
  price: number;
  deltaAmount?: number;
  tierCode?: string;
  gate?: string;
  badge?: string;
  amenities?: string[];
  isSoldOut?: boolean;
}

interface UpgradePaymentCardProps {
  statusData: PaymentStatusResponse;
  coupleDisplayName: string;
  targetTier: UpgradeOptionItem | null;
  deltaAmount: number;
  paying: boolean;
  error: string | null;
  onPayUpgrade: () => void;
  paySuccess: boolean;
  upgradedInquiryId: string | null;
}

export function UpgradePaymentCard({
  statusData,
  coupleDisplayName,
  targetTier,
  deltaAmount,
  paying,
  error,
  onPayUpgrade,
  paySuccess,
  upgradedInquiryId
}: UpgradePaymentCardProps) {
  const finalInquiryId = upgradedInquiryId || statusData.inquiryId;
  const currentPaid = Number(statusData.amount || statusData.price || 0);

  // Success view after attendee completes payment
  if (paySuccess) {
    return (
      <div className="bg-white border-2 border-emerald-300 rounded-3xl p-6 sm:p-8 md:p-10 shadow-2xl text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-emerald-50 border-2 border-emerald-300 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
          <CheckCircleIcon className="w-8 h-8 text-emerald-600" />
        </div>

        <div>
          <span className="text-[11px] font-extrabold text-emerald-700 uppercase tracking-widest bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            Upgrade Payment Confirmed
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-stone-900 mt-2">
            Welcome to {targetTier?.name || 'Your New Tier'}!
          </h1>
          <p className="text-stone-600 text-xs sm:text-sm mt-1.5 font-medium">
            Your couple pass has been successfully upgraded with premium seating and privileges.
          </p>
        </div>

        {/* Updated Registration ID Badge */}
        <div className="bg-gradient-to-r from-amber-50 via-rose-50 to-amber-50 border-2 border-amber-300 rounded-2xl p-4 text-center space-y-1 shadow-inner">
          <span className="text-[11px] font-bold text-amber-900 uppercase tracking-widest block">
            તમારો નવો રજીસ્ટ્રેશન નંબર (New Registration Pass ID)
          </span>
          <span className="text-2xl sm:text-3xl font-black text-amber-700 tracking-tight block select-all font-mono">
            {finalInquiryId}
          </span>
          {statusData.inquiryId !== finalInquiryId && (
            <span className="text-[10px] text-stone-500 block font-medium">
              (Previously {statusData.inquiryId} — preserved as an alias)
            </span>
          )}
        </div>

        {/* 2-Entry Couple Badge */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/15 border border-amber-400/50 rounded-xl text-amber-900 font-bold text-xs">
          <UsersIcon className="w-4 h-4 text-amber-700" />
          <span>1 Couple Pass = 2 Entries</span>
        </div>

        {/* Summary Card */}
        <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 text-left text-xs space-y-2.5">
          <div className="flex justify-between items-center">
            <span className="text-stone-500 font-medium flex items-center gap-1.5">
              <UserIcon className="w-3.5 h-3.5 text-stone-400" />
              <span>Couple:</span>
            </span>
            <span className="font-bold text-stone-900">{coupleDisplayName}</span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-stone-500 font-medium flex items-center gap-1.5">
              <SparklesIcon className="w-3.5 h-3.5 text-amber-500" />
              <span>Upgraded Tier:</span>
            </span>
            <span className="font-extrabold text-amber-800 bg-amber-100/70 px-2 py-0.5 rounded-md">
              {targetTier?.name || 'Upgraded Tier'}
            </span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-stone-500 font-medium flex items-center gap-1.5">
              <CalendarIcon className="w-3.5 h-3.5 text-stone-400" />
              <span>Event Date:</span>
            </span>
            <span className="font-semibold text-stone-900">
              {formatIndianDate(statusData.programDate)}
            </span>
          </div>
        </div>

        <Link
          href={`/pass/${finalInquiryId}`}
          className="inline-flex items-center justify-center gap-2 w-full py-4 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-extrabold rounded-2xl transition-all shadow-xl shadow-rose-600/25 text-center text-sm cursor-pointer"
        >
          <TicketIcon className="w-4 h-4" />
          <span>View &amp; Save Upgraded Digital Pass</span>
        </Link>
      </div>
    );
  }

  // Pre-payment delta upgrade card
  return (
    <div className="bg-white border-2 border-amber-400/80 rounded-3xl p-6 sm:p-8 md:p-10 shadow-2xl space-y-6">
      
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="w-14 h-14 rounded-full bg-gradient-to-br from-amber-500 to-rose-600 text-white flex items-center justify-center mx-auto shadow-md shadow-amber-500/20">
          <SparklesIcon className="w-7 h-7 text-amber-100" />
        </div>
        <span className="text-[11px] font-extrabold text-amber-800 uppercase tracking-widest bg-amber-100 px-3 py-1 rounded-full border border-amber-300">
          Official VIP Upgrade Checkout
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-stone-900">
          Upgrade Your Couple Pass
        </h1>
        <p className="text-xs text-stone-600 font-medium max-w-sm mx-auto">
          Pay only the delta difference online via Razorpay to instantly upgrade your seating tier.
        </p>
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xl text-center">
          {error}
        </div>
      )}

      {/* Registration & Couple Info Pill */}
      <div className="bg-gradient-to-r from-amber-50/80 via-stone-50 to-amber-50/80 border border-stone-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
            Registration Pass ID
          </span>
          <span className="font-mono font-black text-base text-stone-900 block select-all">
            {statusData.inquiryId}
          </span>
          <span className="text-[11px] text-stone-600 font-medium">
            {coupleDisplayName}
          </span>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
            Couple Badge
          </span>
          <div className="flex items-center gap-1 px-2.5 py-1 bg-amber-500/15 border border-amber-400/50 rounded-xl text-amber-900 font-bold text-[11px] mt-0.5">
            <UsersIcon className="w-3.5 h-3.5 text-amber-700" />
            <span>2 Entries</span>
          </div>
        </div>
      </div>

      {/* Tier Switch Comparison Box */}
      {targetTier && (
        <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Current Tier */}
            <div className="bg-white border border-stone-200 rounded-xl p-3 text-center space-y-1">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                Current Tier
              </span>
              <div className="text-sm font-extrabold text-stone-800">
                {statusData.zoneName || 'Current Tier'}
              </div>
              <span className="text-[11px] font-bold text-stone-500 block">
                Paid: ₹{currentPaid}
              </span>
            </div>

            {/* Target Tier */}
            <div className="bg-amber-500/10 border-2 border-amber-500 rounded-xl p-3 text-center space-y-1 relative shadow-xs">
              <div className="absolute -top-2 right-2 px-1.5 py-0.2 bg-amber-500 text-stone-950 font-black text-[9px] uppercase rounded-full shadow-2xs">
                Upgrading To
              </div>
              <span className="text-[10px] font-bold text-amber-900 uppercase tracking-wider block">
                Selected New Tier
              </span>
              <div className="text-sm font-black text-amber-950">
                {targetTier.name}
              </div>
              <span className="text-[11px] font-extrabold text-rose-700 block">
                Total Price: ₹{targetTier.price}
              </span>
            </div>
          </div>

          {/* Amenities & Perks */}
          {targetTier.amenities && targetTier.amenities.length > 0 && (
            <div className="pt-2 border-t border-stone-200">
              <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block mb-1.5">
                Upgraded Perks &amp; Amenities:
              </span>
              <ul className="text-xs text-stone-700 space-y-1">
                {targetTier.amenities.map((item, idx) => (
                  <li key={idx} className="flex items-center gap-1.5">
                    <CheckIcon className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Delta Amount Price Box */}
      <div className="bg-gradient-to-r from-amber-500/15 via-rose-500/10 to-amber-500/15 border-2 border-amber-500/40 rounded-2xl p-5 text-center space-y-1.5 shadow-sm">
        <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider block">
          Difference to Pay (Delta Amount)
        </span>
        <div className="flex items-baseline justify-center gap-2">
          <span className="text-3xl sm:text-4xl font-black font-mono text-stone-900 tracking-tight">
            ₹{deltaAmount}
          </span>
          <span className="text-xs text-stone-500 line-through font-medium">
            ₹{targetTier?.price || 0}
          </span>
        </div>
        <p className="text-[11px] text-stone-600 font-medium">
          Deducted ₹{currentPaid} already paid &bull; 1 Couple Pass (2 Entries)
        </p>
      </div>

      {/* Razorpay Online Pay Button */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={onPayUpgrade}
          disabled={paying || !targetTier || deltaAmount <= 0}
          className="w-full py-4 px-6 bg-gradient-to-r from-amber-600 via-rose-600 to-amber-600 hover:from-amber-700 hover:to-rose-700 text-white font-extrabold rounded-2xl text-base shadow-xl shadow-rose-600/30 active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {paying ? (
            <>
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Opening Razorpay Gateway...</span>
            </>
          ) : (
            <>
              <SparklesIcon className="w-5 h-5 text-amber-200" />
              <span>Pay ₹{deltaAmount} with Razorpay</span>
            </>
          )}
        </button>

        <div className="flex items-center justify-center gap-2 text-[11px] text-stone-500 font-medium">
          <ShieldCheckIcon className="w-4 h-4 text-emerald-600" />
          <span>100% Secure Razorpay Payment (UPI, GPay, PhonePe, Cards, NetBanking)</span>
        </div>
      </div>

      {/* Watermark / Back Link */}
      <div className="pt-2 text-center text-xs text-stone-500">
        Already satisfied with your current pass?{' '}
        <Link href={`/pass/${statusData.inquiryId}`} className="text-rose-600 font-bold hover:underline">
          View current pass
        </Link>
      </div>

    </div>
  );
}
