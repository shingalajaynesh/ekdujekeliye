'use client';

import React, { useState, useEffect } from 'react';
import { UpgradeOptionsResponse, UpgradeOption } from '../types';
import { openRazorpayModal } from '../../../components/RazorpayModal';
import {
  SparklesIcon,
  CheckCircleIcon,
  ShieldCheckIcon,
  AlertTriangleIcon
} from '../../../components/Icons';
import toast from 'react-hot-toast';

const CloseIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const ArrowRightIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </svg>
);

interface UpgradeTierModalProps {
  isOpen: boolean;
  onClose: () => void;
  inquiryId: string;
  coupleName: string;
  onUpgradeSuccess: () => void;
}

export function UpgradeTierModal({
  isOpen,
  onClose,
  inquiryId,
  coupleName,
  onUpgradeSuccess
}: UpgradeTierModalProps) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<UpgradeOptionsResponse | null>(null);
  const [selectedTier, setSelectedTier] = useState<UpgradeOption | null>(null);
  const [upgrading, setUpgrading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !inquiryId) return;

    let isMounted = true;
    const fetchOptions = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/payment/upgrade/options/${encodeURIComponent(inquiryId)}`);
        const json = await res.json();
        if (isMounted) {
          if (!res.ok) {
            setError(json.error || 'Failed to fetch upgrade options.');
          } else {
            setData(json);
            if (json.upgrades && json.upgrades.length > 0) {
              const firstAvailable = json.upgrades.find((u: UpgradeOption) => !u.isSoldOut) || json.upgrades[0];
              setSelectedTier(firstAvailable);
            }
          }
        }
      } catch (err: unknown) {
        if (isMounted) {
          const message = err instanceof Error ? err.message : 'Network error loading upgrade options.';
          setError(message);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchOptions();

    return () => {
      isMounted = false;
    };
  }, [isOpen, inquiryId]);

  if (!isOpen) return null;

  const handleProceedUpgrade = async () => {
    if (!selectedTier || selectedTier.isSoldOut) return;

    setUpgrading(true);
    try {
      // 1. Create Delta Order
      const res = await fetch('/api/payment/upgrade/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inquiryId,
          targetZoneId: selectedTier.id
        })
      });

      const orderData = await res.json();
      if (!res.ok || !orderData.success) {
        throw new Error(orderData.error || 'Failed to initiate upgrade order.');
      }

      // 2. Open Razorpay Checkout Modal for Delta Amount
      const opened = await openRazorpayModal({
        keyId: orderData.keyId,
        orderId: orderData.orderId,
        amount: orderData.amount, // in paise
        currency: orderData.currency || 'INR',
        name: 'Ek Duje Ke Liye',
        description: `Upgrade to ${selectedTier.name} (Couple Pass)`,
        prefill: {
          name: coupleName
        },
        notes: {
          inquiryId,
          type: 'TIER_UPGRADE',
          upgradeType: 'TIER_UPGRADE',
          toZoneId: selectedTier.id,
          targetTier: selectedTier.name
        },
        onSuccess: async (response) => {
          try {
            toast.loading('Confirming your pass upgrade...', { id: 'upgrade-verify' });

            // 3. Verify Delta Payment Signature
            const verifyRes = await fetch('/api/payment/upgrade/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                inquiryId,
                targetZoneId: selectedTier.id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature
              })
            });

            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.success) {
              throw new Error(verifyData.error || 'Payment recorded but upgrade verification failed.');
            }

            toast.success(`🎉 Upgraded to ${selectedTier.name}! Updating pass...`, { id: 'upgrade-verify', duration: 4000 });
            onUpgradeSuccess();
            onClose();
          } catch (verifyErr: unknown) {
            const msg = verifyErr instanceof Error ? verifyErr.message : 'Upgrade verification error.';
            toast.error(msg, { id: 'upgrade-verify' });
          } finally {
            setUpgrading(false);
          }
        },
        onFailure: (err) => {
          console.warn('Razorpay upgrade failed/closed:', err);
          setUpgrading(false);
        },
        onDismiss: () => {
          setUpgrading(false);
        }
      });

      if (!opened) {
        setUpgrading(false);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not proceed with upgrade checkout.';
      toast.error(msg);
      setUpgrading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-rose-900 via-rose-800 to-amber-900 text-white p-5 sm:p-6 relative flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
            aria-label="Close modal"
          >
            <CloseIcon className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-widest text-amber-300 mb-1">
            <SparklesIcon className="w-3.5 h-3.5" />
            <span>VIP Ticket Tier Upgrade</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-black tracking-tight uppercase leading-tight">
            Upgrade Your Couple Pass
          </h2>
          <p className="text-xs text-rose-100 font-medium mt-1">
            Pay only the price difference &bull; Keep the same Pass ID
          </p>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-grow text-stone-800">
          {/* Current Tier Snapshot */}
          {data?.currentTier && (
            <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3.5 flex items-center justify-between text-xs">
              <div>
                <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                  Current Tier (Already Paid)
                </span>
                <span className="font-extrabold text-stone-900 text-sm">
                  {data.currentTier.name}
                </span>
                {data.currentTier.gate && (
                  <span className="text-[10px] text-stone-600 block">
                    Designated: {data.currentTier.gate}
                  </span>
                )}
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                  Admit Couple (2 Entries)
                </span>
                <span className="font-extrabold text-emerald-700 text-sm">
                  ₹{data.currentTier.paidAmount.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          )}

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-8 h-8 border-3 border-rose-600 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs font-semibold text-stone-600">Loading available higher tiers...</p>
            </div>
          ) : error ? (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 text-center">
              {error}
            </div>
          ) : !data?.available || !data.upgrades || data.upgrades.length === 0 ? (
            <div className="p-6 bg-amber-50 border border-amber-200 rounded-2xl text-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                <AlertTriangleIcon className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-stone-900 text-sm">No Higher Tiers Available</h3>
              <p className="text-xs text-stone-600">
                You are already in our premier tier, or all higher tiers for this event are fully booked.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-700 uppercase tracking-wider">
                  Select Upgrade Tier:
                </span>
                <span className="text-[10px] font-semibold text-stone-500">
                  Admit 1 Couple (2 Entries)
                </span>
              </div>

              {/* Tiers List */}
              <div className="space-y-2.5">
                {data.upgrades.map((tier) => {
                  const isSelected = selectedTier?.id === tier.id;
                  const isSoldOut = tier.isSoldOut;

                  return (
                    <div
                      key={tier.id}
                      onClick={() => !isSoldOut && setSelectedTier(tier)}
                      className={`relative border-2 rounded-2xl p-4 transition-all duration-200 flex flex-col gap-2 ${
                        isSoldOut
                          ? 'border-stone-200 bg-stone-100/60 opacity-60 cursor-not-allowed'
                          : isSelected
                          ? 'border-rose-600 bg-rose-50/50 shadow-md cursor-pointer'
                          : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/40 cursor-pointer'
                      }`}
                    >
                      {/* Top Row: Name, Badge, Delta Price */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-black text-stone-900 text-base">
                              {tier.name}
                            </span>
                            {tier.badge && (
                              <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300">
                                {tier.badge}
                              </span>
                            )}
                          </div>
                          {tier.subtitle && (
                            <p className="text-[11px] text-stone-600 font-medium">
                              {tier.subtitle}
                            </p>
                          )}
                        </div>

                        {/* Price & Delta Badge */}
                        <div className="text-right flex-shrink-0">
                          <div className="text-xs line-through text-stone-400">
                            Total: ₹{tier.price.toLocaleString('en-IN')}
                          </div>
                          <div className="text-base font-black text-rose-600">
                            +₹{tier.deltaAmount.toLocaleString('en-IN')}
                          </div>
                          <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200 block mt-0.5">
                            Pay Difference Only
                          </span>
                        </div>
                      </div>

                      {/* Amenities / Perks */}
                      {tier.amenities && tier.amenities.length > 0 && (
                        <div className="pt-2 border-t border-stone-200/60 flex flex-wrap gap-1.5">
                          {tier.amenities.map((amenity, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 text-[10px] text-stone-600 bg-white border border-stone-200 px-2 py-0.5 rounded-md font-medium"
                            >
                              <CheckCircleIcon className="w-3 h-3 text-emerald-600 flex-shrink-0" />
                              <span>{amenity}</span>
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Gate & Capacity Subtitle */}
                      <div className="flex items-center justify-between text-[10px] text-stone-500 pt-1">
                        <span>
                          {tier.gate ? `Entrance: ${tier.gate}` : 'Priority Seating Access'}
                        </span>
                        {isSoldOut ? (
                          <span className="font-bold text-rose-600 uppercase">Tier Full</span>
                        ) : tier.remainingCapacity <= 10 ? (
                          <span className="font-bold text-amber-600 uppercase">
                            Only {tier.remainingCapacity} couple passes left!
                          </span>
                        ) : (
                          <span className="font-semibold text-emerald-700">Available</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Security & Non-Refundable Notice */}
              <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl text-[10px] text-stone-500 space-y-1">
                <div className="flex items-center gap-1 font-bold text-stone-700">
                  <ShieldCheckIcon className="w-3.5 h-3.5 text-stone-600" />
                  <span>Instant Digital Pass Upgrade Notice:</span>
                </div>
                <p>
                  Your current pass number ({inquiryId}) remains unchanged. Upon successful payment of the ₹{selectedTier?.deltaAmount || 0} difference, your digital pass will immediately update with your new tier badge and gate assignment.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        {data?.available && data.upgrades && data.upgrades.length > 0 && (
          <div className="p-4 sm:p-5 bg-stone-50 border-t border-stone-200 flex-shrink-0 flex flex-col sm:flex-row gap-2.5 items-center justify-between">
            <div className="text-left w-full sm:w-auto">
              <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                Upgrade Difference to Pay:
              </span>
              <div className="text-xl font-black text-stone-900">
                ₹{selectedTier ? selectedTier.deltaAmount.toLocaleString('en-IN') : 0}{' '}
                <span className="text-xs font-semibold text-stone-600">Couple (2 Entries)</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleProceedUpgrade}
              disabled={upgrading || !selectedTier || selectedTier.isSoldOut}
              className="w-full sm:w-auto px-6 py-3.5 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-extrabold rounded-2xl text-xs uppercase tracking-wider transition-all shadow-lg shadow-rose-600/25 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] disabled:opacity-50"
            >
              {upgrading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Processing Upgrade...</span>
                </>
              ) : (
                <>
                  <span>Pay ₹{selectedTier?.deltaAmount || 0} &amp; Upgrade Pass</span>
                  <ArrowRightIcon className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
