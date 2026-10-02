import React, { useState, useEffect, useCallback } from 'react';
import { Submission } from '../../../../types';
import { registrationsApi } from '../../../../services/admin/registrationsApi';
import { UpgradeOptionsResponse, UpgradeOption } from '../../../digital-pass/types';
import {
  XIcon,
  CheckCircleIcon,
  SparklesIcon,
  WhatsappIcon,
  CheckIcon,
  UsersIcon
} from '../../../../components/Icons';
import { formatToDDMMYYYY } from '../../../../utils/dateFormat';
import toast from 'react-hot-toast';

interface AdminUpgradeTierModalProps {
  submission: Submission | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updatedSub: Submission) => void;
  isSuperAdmin?: boolean;
}

export const AdminUpgradeTierModal: React.FC<AdminUpgradeTierModalProps> = ({
  submission,
  isOpen,
  onClose,
  onSuccess,
  isSuperAdmin = true
}) => {
  const [loading, setLoading] = useState(false);
  const [upgrading, setUpgrading] = useState(false);
  const [optionsData, setOptionsData] = useState<UpgradeOptionsResponse | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  // Payment collection states
  const [paymentMode, setPaymentMode] = useState<'cash' | 'direct_upi' | 'complimentary'>('cash');
  const [utr, setUtr] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [waiveDelta, setWaiveDelta] = useState(false);
  const [forceCapacityOverride, setForceCapacityOverride] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const fetchUpgradeOptions = useCallback(async () => {
    if (!submission?.inquiryId) return;
    try {
      setLoading(true);
      const res = await registrationsApi.getUpgradeOptions(submission.inquiryId);
      if (res) {
        setOptionsData(res);
        // Pre-select first available upgrade option if available
        const firstAvailable = res.upgrades?.find((u: UpgradeOption) => !u.isSoldOut);
        if (firstAvailable) {
          setSelectedZoneId(firstAvailable.id);
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch upgrade tiers for this event.';
      console.error('[AdminUpgradeTierModal] Failed to load options:', err);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [submission?.inquiryId]);

  useEffect(() => {
    if (isOpen && submission?.inquiryId) {
      fetchUpgradeOptions();
      // Reset form states
      setSelectedZoneId(null);
      setPaymentMode('cash');
      setUtr('');
      setAdminNotes('');
      setWaiveDelta(false);
      setForceCapacityOverride(false);
      setCopiedLink(false);
    }
  }, [isOpen, submission?.inquiryId, fetchUpgradeOptions]);

  if (!isOpen || !submission) return null;

  const isPaid = submission.payment?.status === 'captured' || submission.status === 'approved';
  const coupleName = `${submission.husbandName || submission.husband?.name || ''} & ${submission.wifeName || submission.wife?.name || ''} ${submission.surname || ''}`.trim() || 'Couple';
  const cleanPhone = (submission.phoneNumber || '').replace(/\D/g, '').slice(-10);
  const currentPaid = Number(submission.payment?.amount || submission.zonePrice || 0);

  const selectedTier = optionsData?.upgrades?.find((u) => u.id === selectedZoneId) || null;
  const deltaAmount = selectedTier
    ? isPaid
      ? waiveDelta
        ? 0
        : Math.max(0, selectedTier.price - currentPaid)
      : selectedTier.price
    : 0;

  // Direct Attendee Self-Upgrade Payment Link
  const upgradePassUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/pass/${submission.inquiryId}`
    : `https://www.ekdujekeliye.in/pass/${submission.inquiryId}`;

  const getWhatsAppUpgradeMessageUrl = () => {
    if (!cleanPhone) return '#';
    const tierName = selectedTier?.name || 'Higher Tier';
    const deltaText = isPaid ? `₹${deltaAmount}` : `₹${selectedTier?.price || 0}`;
    const text = `નમસ્તે ${coupleName},
એક દુજે કે લિયે સેમિનાર (${submission.inquiryId}) માટે તમારા ટિકિટ ટાયરને "${tierName}" માં અપગ્રેડ કરવાની વિનંતી તૈયાર છે.

✨ અપગ્રેડ વિગતો (Upgrade Details):
• નવું ટાયર: ${tierName} (1 Couple = 2 Entries)
• બાકી ચૂકવવાપાત્ર રકમ (Delta Difference): ${deltaText}

તમારા ઓનલાઇન પાસ પર જઈને આ તફાવતનું પેમેન્ટ પૂર્ણ કરવા નીચે આપેલી લિંક પર ક્લિક કરો:
👉 ${upgradePassUrl}

આભાર,
ટીમ એક દુજે કે લિયે`;
    return `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(text)}`;
  };

  const handleCopyLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(upgradePassUrl);
      setCopiedLink(true);
      toast.success('Pass & Upgrade link copied to clipboard!');
      setTimeout(() => setCopiedLink(false), 3000);
    }
  };

  const handleConfirmUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedZoneId) {
      toast.error('Please select a target tier to upgrade.');
      return;
    }

    if (isPaid && paymentMode === 'direct_upi' && utr && utr.length < 6) {
      toast.error('Please enter a valid UPI reference number (UTR).');
      return;
    }

    if (waiveDelta && !adminNotes.trim()) {
      toast.error('Please provide an administrative reason for waiving the delta fee.');
      return;
    }

    try {
      setUpgrading(true);
      const res = await registrationsApi.adminUpgradeTier(submission.inquiryId, {
        targetZoneId: selectedZoneId,
        paymentMode: waiveDelta ? 'complimentary' : paymentMode,
        utr: utr.trim() || undefined,
        adminNotes: adminNotes.trim() || undefined,
        waiveDelta,
        forceCapacityOverride
      });

      if (res && res.success) {
        toast.success(res.message || `Successfully upgraded to ${selectedTier?.name || 'new tier'}!`);
        if (res.submission) {
          onSuccess(res.submission);
        }
        onClose();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to process tier upgrade.';
      console.error('[AdminUpgradeTierModal] Upgrade error:', err);
      toast.error(message);
    } finally {
      setUpgrading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white text-stone-900 rounded-3xl shadow-2xl border border-stone-200/90 max-w-2xl w-full overflow-hidden flex flex-col my-auto max-h-[92vh]">
        
        {/* Top Gold-Rose Accent Line */}
        <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-rose-600 to-amber-500" />

        {/* Modal Header */}
        <div className="p-4 sm:p-5 bg-[#FAF9F6] border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-xl bg-amber-500 text-stone-950 font-mono font-black text-xs tracking-wider shadow-xs">
              {submission.inquiryId}
            </span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-extrabold text-stone-900 text-base leading-tight">Upgrade Ticket Tier</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200">
                  Admin Control
                </span>
              </div>
              <p className="text-[11px] text-stone-500 font-medium">
                {coupleName} • {formatToDDMMYYYY(submission.programDate)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-stone-200/70 hover:bg-stone-300 text-stone-700 hover:text-stone-900 transition-colors cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Attendee Status & 2-Entry Couple Badge Ribbon */}
        <div className="bg-gradient-to-r from-amber-50/90 via-stone-50 to-amber-50/90 px-4 sm:px-5 py-3 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">Current Tier:</span>
            <span className="px-2 py-0.5 rounded-lg bg-white border border-stone-300 text-stone-900 font-extrabold text-[11px] shadow-2xs">
              {submission.zoneName || 'Standard Tier'} (₹{currentPaid})
            </span>
            <span
              className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase border ${
                isPaid
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-amber-100 text-amber-900 border-amber-300'
              }`}
            >
              {isPaid ? `Paid (₹${currentPaid})` : 'Unpaid'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-amber-500/15 border border-amber-400/50 rounded-xl text-amber-900 font-bold text-[11px]">
            <UsersIcon className="w-3.5 h-3.5 text-amber-700" />
            <span>1 Ticket = 2 Entries (Couple Pass)</span>
          </div>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleConfirmUpgrade} className="p-4 sm:p-6 overflow-y-auto space-y-5 text-xs text-stone-700">
          
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3">
              <div className="w-7 h-7 border-3 border-rose-600 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs text-stone-500 font-medium">Checking available tiers and live capacity...</p>
            </div>
          ) : !optionsData || optionsData.upgrades?.length === 0 ? (
            <div className="py-10 text-center space-y-3 bg-stone-50 rounded-2xl border border-dashed border-stone-300 p-6">
              <CheckCircleIcon className="w-10 h-10 text-emerald-600 mx-auto" />
              <h4 className="font-extrabold text-stone-900 text-sm">Already in the Highest Tier!</h4>
              <p className="text-xs text-stone-500 max-w-md mx-auto">
                This registration is already enrolled in the premium tier for this event. No higher ticket tiers are available for upgrade.
              </p>
            </div>
          ) : (
            <>
              {/* Higher Tiers Selection Grid */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-extrabold text-stone-800 uppercase tracking-wider">
                    Select Target Ticket Tier
                  </label>
                  <span className="text-[10px] text-stone-500 font-medium">
                    Strictly upgrades only (Downgrades prohibited)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {optionsData.upgrades.map((tier) => {
                    const isSelected = selectedZoneId === tier.id;
                    const tierDelta = isPaid
                      ? waiveDelta
                        ? 0
                        : Math.max(0, tier.price - currentPaid)
                      : tier.price;
                    const isSoldOut = tier.isSoldOut && !forceCapacityOverride;

                    return (
                      <div
                        key={tier.id}
                        onClick={() => {
                          if (!isSoldOut || forceCapacityOverride) {
                            setSelectedZoneId(tier.id);
                          }
                        }}
                        className={`relative rounded-2xl p-4 border transition-all cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? 'bg-amber-50/70 border-amber-500 ring-2 ring-amber-500 shadow-sm'
                            : isSoldOut
                            ? 'bg-stone-50 border-stone-200 opacity-60 cursor-not-allowed'
                            : 'bg-white border-stone-200 hover:border-amber-400 hover:shadow-xs'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h4 className="font-extrabold text-stone-900 text-sm">{tier.name}</h4>
                                {tier.badge && (
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-200">
                                    {tier.badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-stone-500">
                                Full Price: ₹{tier.price} • {tier.gate || 'Standard Gate'}
                              </p>
                            </div>

                            <div className="text-right flex-shrink-0">
                              <span className="text-sm font-black font-mono text-rose-700 block">
                                {isPaid ? `+₹${tierDelta}` : `₹${tier.price}`}
                              </span>
                              <span className="text-[9px] font-bold text-stone-400 uppercase tracking-tight block">
                                {isPaid ? 'Delta Difference' : 'Total Price'}
                              </span>
                            </div>
                          </div>

                          {/* Capacity status pill */}
                          <div className="flex items-center justify-between text-[10px] pt-1 border-t border-stone-100">
                            <span className="text-stone-500 font-medium">Available Spots:</span>
                            {tier.isSoldOut ? (
                              <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-800 font-bold text-[9px]">
                                Sold Out
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[9px]">
                                {tier.remainingCapacity > 0 ? `${tier.remainingCapacity} spots left` : 'Available'}
                              </span>
                            )}
                          </div>

                          {/* Amenities list */}
                          {tier.amenities && tier.amenities.length > 0 && (
                            <ul className="text-[10px] text-stone-600 space-y-0.5 pt-1">
                              {tier.amenities.slice(0, 3).map((a, i) => (
                                <li key={i} className="flex items-center gap-1.5">
                                  <CheckIcon className="w-3 h-3 text-amber-600 flex-shrink-0" />
                                  <span className="truncate">{a}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        {isSelected && (
                          <div className="mt-3 pt-2 border-t border-amber-200 flex items-center justify-between text-amber-900 font-bold text-[11px]">
                            <span>Selected for Upgrade</span>
                            <div className="w-4 h-4 rounded-full bg-amber-500 text-stone-950 flex items-center justify-center">
                              <CheckIcon className="w-3 h-3" />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Selected Tier Action Box */}
              {selectedTier && (
                <div className="bg-stone-50/90 border border-stone-200 rounded-2xl p-4 sm:p-5 space-y-4">
                  
                  {/* Delta Price Breakdown Ribbon */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-white rounded-xl border border-stone-200 shadow-2xs">
                    <div>
                      <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                        {isPaid ? 'Amount to Collect (Delta Difference)' : 'Updated Registration Fee'}
                      </span>
                      <div className="flex items-baseline gap-2">
                        <span className="text-xl sm:text-2xl font-black font-mono text-stone-900">
                          ₹{deltaAmount}
                        </span>
                        {isPaid && (
                          <span className="text-xs text-stone-500 font-medium line-through">
                            Full: ₹{selectedTier.price}
                          </span>
                        )}
                        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          {isPaid ? `Deducted ₹${currentPaid} already paid` : 'Direct Tier Switch'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={getWhatsAppUpgradeMessageUrl()}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
                        title="Send Attendee Self-Upgrade Link on WhatsApp"
                      >
                        <WhatsappIcon className="w-3.5 h-3.5 text-white" />
                        <span>Send on WhatsApp</span>
                      </a>

                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold border border-stone-300 transition-colors cursor-pointer"
                        title="Copy direct pass & upgrade checkout link"
                      >
                        {copiedLink ? '✓ Copied' : 'Copy Link'}
                      </button>
                    </div>
                  </div>

                  {/* Payment Collection Options (Only for Paid Attendees) */}
                  {isPaid ? (
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between">
                        <label className="block text-[11px] font-bold text-stone-800 uppercase tracking-wider">
                          Offline Payment Method &amp; Audit Trail
                        </label>
                        {isSuperAdmin && (
                          <label className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={waiveDelta}
                              onChange={(e) => setWaiveDelta(e.target.checked)}
                              className="rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                            />
                            <span>Waive Delta (Complimentary VIP)</span>
                          </label>
                        )}
                      </div>

                      {!waiveDelta ? (
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => setPaymentMode('cash')}
                            className={`p-3 rounded-xl border text-left font-bold transition-all cursor-pointer flex items-center justify-between ${
                              paymentMode === 'cash'
                                ? 'bg-amber-50 border-amber-500 text-amber-950 ring-1 ring-amber-500'
                                : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-100'
                            }`}
                          >
                            <div>
                              <div className="text-xs font-extrabold">💵 Cash Collection</div>
                              <div className="text-[10px] text-stone-500 font-normal">Collected cash at desk/counter</div>
                            </div>
                            {paymentMode === 'cash' && <CheckIcon className="w-4 h-4 text-amber-600" />}
                          </button>

                          <button
                            type="button"
                            onClick={() => setPaymentMode('direct_upi')}
                            className={`p-3 rounded-xl border text-left font-bold transition-all cursor-pointer flex items-center justify-between ${
                              paymentMode === 'direct_upi'
                                ? 'bg-amber-50 border-amber-500 text-amber-950 ring-1 ring-amber-500'
                                : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-100'
                            }`}
                          >
                            <div>
                              <div className="text-xs font-extrabold">📱 Direct UPI QR</div>
                              <div className="text-[10px] text-stone-500 font-normal">Attendee scanned counter QR</div>
                            </div>
                            {paymentMode === 'direct_upi' && <CheckIcon className="w-4 h-4 text-amber-600" />}
                          </button>
                        </div>
                      ) : (
                        <div className="p-3 bg-amber-100/70 border border-amber-300 rounded-xl text-[11px] text-amber-900 font-medium">
                          ⭐ <strong>Complimentary VIP Upgrade Selected:</strong> The delta fee of ₹{selectedTier.price - currentPaid} will be waived (₹0 charge). This upgrade will be logged in the audit ledger with your administrator credentials.
                        </div>
                      )}

                      {/* UPI Reference / UTR input */}
                      {paymentMode === 'direct_upi' && !waiveDelta && (
                        <div>
                          <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                            UPI Transaction Ref / UTR (Optional)
                          </label>
                          <input
                            type="text"
                            value={utr}
                            onChange={(e) => setUtr(e.target.value.toUpperCase())}
                            placeholder="e.g. 429381928374 or UPI Ref"
                            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl font-mono font-bold text-xs focus:ring-2 focus:ring-amber-500 focus:border-amber-500 text-stone-900"
                          />
                        </div>
                      )}

                      {/* Admin Notes */}
                      <div>
                        <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                          Admin Audit Note {waiveDelta && <span className="text-rose-600">*</span>}
                        </label>
                        <input
                          type="text"
                          value={adminNotes}
                          onChange={(e) => setAdminNotes(e.target.value)}
                          placeholder={
                            waiveDelta
                              ? 'Required: Reason for complimentary upgrade (e.g. Sponsor VIP, Speaker Guest)'
                              : 'Optional: e.g. Collected ₹500 cash at registration desk'
                          }
                          required={waiveDelta}
                          className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-xs font-medium focus:ring-2 focus:ring-amber-500 focus:border-amber-500 text-stone-900"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 space-y-1">
                      <p className="font-bold">ℹ️ Unpaid Registration Notice:</p>
                      <p className="text-[11px] text-blue-800">
                        This attendee has not paid yet. Confirming this upgrade will reassign their tier to <strong>{selectedTier.name}</strong> and update their payment link amount to <strong>₹{selectedTier.price}</strong>.
                      </p>
                    </div>
                  )}

                  {/* Super Admin Capacity Override Guard */}
                  {selectedTier.isSoldOut && isSuperAdmin && (
                    <label className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={forceCapacityOverride}
                        onChange={(e) => setForceCapacityOverride(e.target.checked)}
                        className="rounded border-red-300 text-red-600 focus:ring-red-500"
                      />
                      <span className="font-bold">
                        Force Capacity Override (Super Admin Privilege): Tier is at full capacity ({selectedTier.remainingCapacity} left). Check to override capacity.
                      </span>
                    </label>
                  )}

                </div>
              )}
            </>
          )}

          {/* Modal Footer Controls */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t border-stone-200">
            <button
              type="button"
              onClick={onClose}
              disabled={upgrading}
              className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
            >
              Cancel
            </button>

            {optionsData && optionsData.upgrades?.length > 0 && selectedTier && (
              <button
                type="submit"
                disabled={upgrading || (!forceCapacityOverride && selectedTier.isSoldOut)}
                className="px-5 py-2.5 bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700 text-white font-extrabold rounded-xl text-xs shadow-md shadow-rose-700/20 transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {upgrading ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Upgrading Tier...</span>
                  </>
                ) : (
                  <>
                    <SparklesIcon className="w-3.5 h-3.5" />
                    <span>
                      {isPaid
                        ? waiveDelta
                          ? 'Confirm Complimentary Upgrade (₹0)'
                          : `Confirm Upgrade & Collect ₹${deltaAmount} (${paymentMode === 'cash' ? 'Cash' : 'UPI'})`
                        : `Confirm Switch to ${selectedTier.name} (₹${selectedTier.price})`}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>

        </form>

      </div>
    </div>
  );
};
