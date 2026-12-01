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
  UsersIcon,
  CopyIcon,
  ShieldCheckIcon,
  AlertTriangleIcon
} from '../../../../components/Icons';
import { openRazorpayModal } from '../../../../components/RazorpayModal';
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
  const [syncingId, setSyncingId] = useState(false);
  const [optionsData, setOptionsData] = useState<UpgradeOptionsResponse | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  // Administrative controls
  const [adminNotes, setAdminNotes] = useState('');
  const [waiveDelta, setWaiveDelta] = useState(false);
  const [forceCapacityOverride, setForceCapacityOverride] = useState(false);
  const [copiedLink, setCopiedLink] = useState<'upgrade' | 'pass' | 'payment' | false>(false);

  const fetchUpgradeOptions = useCallback(async () => {
    if (!submission?.inquiryId) return;
    try {
      setLoading(true);
      const res = await registrationsApi.getUpgradeOptions(submission.inquiryId);
      if (res) {
        setOptionsData(res);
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
      setSelectedZoneId(null);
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

  // Direct URLs
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://www.ekdujekeliye.in';
  const upgradePaymentUrl = selectedTier
    ? `${baseUrl}/payment/${submission.inquiryId}?upgrade=${selectedTier.id}`
    : `${baseUrl}/payment/${submission.inquiryId}`;
  const directPaymentUrl = `${baseUrl}/payment/${submission.inquiryId}`;
  const passUrl = `${baseUrl}/pass/${submission.inquiryId}`;

  const getWhatsAppUpgradeMessageUrl = () => {
    if (!cleanPhone) return '#';
    const tierName = selectedTier?.name || submission.zoneName || 'Premium Tier';
    const deltaText = isPaid ? `₹${deltaAmount}` : `₹${selectedTier?.price || submission.zonePrice || 0}`;

    let text = '';
    if (!isPaid) {
      text = `નમસ્તે ${coupleName},

એક દુજે કે લિયે સેમિનાર (${submission.inquiryId}) માટે આપનું રજીસ્ટ્રેશન સ્વીકારવામાં આવ્યું છે.

📌 રજીસ્ટ્રેશન વિગત:
• Registration ID: ${submission.inquiryId}
• Date (તારીખ): ${formatToDDMMYYYY(submission.programDate)}
• Time (સમય): ${submission.programTime || '1:30 PM'}
• Tier (ટાયર): ${tierName} (1 Couple = 2 Entries)
• Fee (ફી): ${deltaText}

આપનો કપલ પાસ કન્ફર્મ કરવા માટે કૃપા કરીને નીચે આપેલી લિંક પર ક્લિક કરીને ઓનલાઇન પેમેન્ટ પૂર્ણ કરવા નમ્ર વિનંતી છે.
👉 ${directPaymentUrl}

આભાર,
ટીમ એક દુજે કે લિયે`;
    } else {
      text = `નમસ્તે ${coupleName},

એક દુજે કે લિયે સેમિનાર (${submission.inquiryId}) માટે તમારા કપલ પાસને "${tierName}" માં અપગ્રેડ કરવાની ઓનલાઇન પેમેન્ટ લિંક તૈયાર છે.

✨ અપગ્રેડ વિગતો (Upgrade Details):
• નવું ટાયર: ${tierName} (1 Couple = 2 Entries)
• બાકી ચૂકવવાપાત્ર રકમ (Delta Amount): ${deltaText}

આ તફાવતનું ઓનલાઇન પેમેન્ટ (Razorpay) પૂર્ણ કરવા નીચે આપેલી લિંક પર ક્લિક કરો:
👉 ${upgradePaymentUrl}

પેમેન્ટ પૂર્ણ થતાં જ આપનો નવો ડિજિટલ પાસ આપોઆપ જનરેટ થઈ જશે.

આભાર,
ટીમ એક દુજે કે લિયે`;
    }
    return `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(text)}`;
  };

  const handleCopyLink = (type: 'upgrade' | 'pass' | 'payment') => {
    let url = upgradePaymentUrl;
    if (type === 'pass') url = passUrl;
    if (type === 'payment') url = directPaymentUrl;

    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      setCopiedLink(type);
      toast.success(
        type === 'upgrade'
          ? 'Upgrade payment link copied!'
          : type === 'pass'
          ? 'Digital pass link copied!'
          : 'Payment link copied!'
      );
      setTimeout(() => setCopiedLink(false), 3000);
    }
  };

  const handleSyncRegistrationId = async () => {
    if (!submission?.inquiryId) return;
    try {
      setSyncingId(true);
      const res = await registrationsApi.syncTierCode(submission.inquiryId);
      if (res && res.success) {
        toast.success(res.message || `Updated Registration ID to ${res.newInquiryId}`);
        if (res.submission) {
          onSuccess(res.submission);
        }
        await fetchUpgradeOptions();
      } else {
        toast.error(res?.message || 'Failed to sync tier registration code.');
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to sync registration tier ID.';
      console.error('[AdminUpgradeTierModal] Sync tier ID error:', err);
      toast.error(message);
    } finally {
      setSyncingId(false);
    }
  };

  // 1. Pay Online via Razorpay on screen (Dynamic QR / UPI / Cards)
  const handleOnlineRazorpayUpgrade = async () => {
    if (!selectedZoneId || !selectedTier) {
      toast.error('Please select a target tier to upgrade.');
      return;
    }

    try {
      setUpgrading(true);
      const order = await registrationsApi.createUpgradeOrder(submission.inquiryId, selectedZoneId);
      if (!order.keyId || !order.orderId) {
        throw new Error('Could not create Razorpay upgrade order.');
      }

      const opened = await openRazorpayModal({
        keyId: order.keyId,
        orderId: order.orderId,
        amount: order.amount,
        currency: order.currency || 'INR',
        name: 'Ek Duje Ke Liye',
        description: `Upgrade to ${selectedTier.name} (Delta Difference)`,
        prefill: {
          name: coupleName,
          contact: cleanPhone
        },
        notes: {
          inquiryId: submission.inquiryId,
          couple: coupleName,
          toZoneId: selectedZoneId
        },
        onSuccess: async (response) => {
          try {
            setUpgrading(true);
            const verifyRes = await registrationsApi.verifyUpgradePayment({
              inquiryId: submission.inquiryId,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              targetZoneId: selectedZoneId
            });

            if (verifyRes && verifyRes.success) {
              toast.success(`Payment captured! Pass upgraded to ${selectedTier.name}.`);
              if (verifyRes.submission) {
                onSuccess(verifyRes.submission);
              }
              onClose();
            } else {
              toast.error('Payment verified, but pass upgrade could not be finalized.');
            }
          } catch (vErr: unknown) {
            const msg = vErr instanceof Error ? vErr.message : 'Upgrade verification failed.';
            toast.error(msg);
          } finally {
            setUpgrading(false);
          }
        },
        onFailure: (err: any) => {
          toast.error(err?.message || 'Razorpay checkout cancelled or failed.');
          setUpgrading(false);
        }
      });

      if (!opened) {
        setUpgrading(false);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to launch Razorpay checkout.';
      toast.error(msg);
      setUpgrading(false);
    }
  };

  // 2. Complimentary VIP Upgrade (Super Admin only)
  const handleWaivedUpgrade = async () => {
    if (!selectedZoneId) {
      toast.error('Please select a target tier.');
      return;
    }
    if (!adminNotes.trim()) {
      toast.error('Please provide an administrative reason for waiving the delta fee.');
      return;
    }

    try {
      setUpgrading(true);
      const res = await registrationsApi.adminUpgradeTier(submission.inquiryId, {
        targetZoneId: selectedZoneId,
        paymentMode: 'complimentary',
        adminNotes: adminNotes.trim(),
        waiveDelta: true,
        forceCapacityOverride
      });

      if (res && res.success) {
        toast.success(res.message || `Successfully granted complimentary upgrade to ${selectedTier?.name}!`);
        if (res.submission) {
          onSuccess(res.submission);
        }
        onClose();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to process complimentary upgrade.';
      toast.error(msg);
    } finally {
      setUpgrading(false);
    }
  };

  // 3. Update Unpaid Registration Tier
  const handleUpdateUnpaidTier = async () => {
    if (!selectedZoneId || !selectedTier) {
      toast.error('Please select a target tier.');
      return;
    }

    try {
      setUpgrading(true);
      const res = await registrationsApi.updateUnpaidTier(submission.inquiryId, selectedZoneId);
      if (res && res.success) {
        toast.success(`Registration tier updated to ${res.zoneName} (₹${res.amount})!`);
        await fetchUpgradeOptions();
        onClose();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update unpaid registration tier.';
      toast.error(msg);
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
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-1 rounded-xl bg-amber-500 text-stone-950 font-mono font-black text-xs tracking-wider shadow-xs">
                  {submission.inquiryId}
                </span>
                {submission.previousInquiryId && (
                  <span className="px-2 py-0.5 rounded-lg bg-stone-200 text-stone-600 font-mono font-bold text-[10px]" title="Previous inquiry ID before upgrade">
                    ex: {submission.previousInquiryId}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200">
                  Admin Tier Control
                </span>
              </div>
              <p className="text-[11px] text-stone-500 font-medium mt-1">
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

        {/* Attendee Status Ribbon */}
        <div className="bg-gradient-to-r from-amber-50/90 via-stone-50 to-amber-50/90 px-4 sm:px-5 py-3 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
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
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 text-xs text-stone-700">
          
          {/* Tier Code Mismatch Banner (e.g. EKDL-HB-0094 in Warm Hug WH) */}
          {optionsData?.hasTierCodeMismatch && (
            <div className="p-4 bg-amber-500/10 border-2 border-amber-500/40 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start gap-2.5">
                <AlertTriangleIcon className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-black text-amber-950 text-xs">Registration Code Mismatch Detected</h4>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-200 text-amber-900 border border-amber-300">
                      {optionsData.currentTierCode} ➔ {optionsData.expectedTierCode}
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-900/90 mt-0.5">
                    Attendee is enrolled in <strong>{optionsData.currentTier?.name}</strong>, but their ID has code <code>{optionsData.currentTierCode}</code> instead of <code>{optionsData.expectedTierCode}</code>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSyncRegistrationId}
                disabled={syncingId}
                className="px-3.5 py-2 bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700 text-white rounded-xl text-xs font-black shadow-xs transition-all cursor-pointer flex-shrink-0 flex items-center gap-1.5 disabled:opacity-50"
              >
                {syncingId ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Syncing ID...</span>
                  </>
                ) : (
                  <>
                    <SparklesIcon className="w-3.5 h-3.5" />
                    <span>Sync ID Code</span>
                  </>
                )}
              </button>
            </div>
          )}

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3">
              <div className="w-7 h-7 border-3 border-rose-600 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs text-stone-500 font-medium">Checking available tiers and capacity...</p>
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
                                {tier.tierCode && (
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-stone-100 text-stone-700 border border-stone-300">
                                    {tier.tierCode}
                                  </span>
                                )}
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

                          {/* Capacity status */}
                          <div className="flex items-center justify-between text-[10px] pt-1 border-t border-stone-100">
                            <span className="text-stone-500 font-medium">Spots Left:</span>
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
                  
                  {/* Delta Price Breakdown */}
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

                    <div className="flex items-center gap-2 flex-wrap">
                      <a
                        href={getWhatsAppUpgradeMessageUrl()}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
                        title="Send Official WhatsApp Upgrade Payment Link"
                      >
                        <WhatsappIcon className="w-4 h-4 text-white" />
                        <span>Send WhatsApp Link</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => handleCopyLink(isPaid ? 'upgrade' : 'payment')}
                        className="inline-flex items-center gap-1 px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold border border-stone-300 transition-colors cursor-pointer"
                        title="Copy direct payment checkout link"
                      >
                        <CopyIcon className="w-3.5 h-3.5 text-stone-600" />
                        <span>{copiedLink === (isPaid ? 'upgrade' : 'payment') ? '✓ Copied' : 'Copy Link'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Online Razorpay Payment Link Display */}
                  <div className="p-3 bg-white border border-stone-200 rounded-xl space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-extrabold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                        <ShieldCheckIcon className="w-4 h-4 text-emerald-600" />
                        <span>Razorpay Online Upgrade Link:</span>
                      </span>
                      <span className="text-[10px] text-stone-400 font-mono">1 Couple = 2 Entries</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={isPaid ? upgradePaymentUrl : directPaymentUrl}
                        className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg font-mono text-[11px] text-stone-700 select-all"
                      />
                      <button
                        type="button"
                        onClick={() => handleCopyLink(isPaid ? 'upgrade' : 'payment')}
                        className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 border border-stone-300 rounded-lg text-xs font-bold text-stone-800 flex-shrink-0 cursor-pointer"
                      >
                        {copiedLink === (isPaid ? 'upgrade' : 'payment') ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>

                  {/* Automatic ID Code Update Preview */}
                  {selectedTier && selectedTier.tierCode && optionsData?.currentTierCode && selectedTier.tierCode !== optionsData.currentTierCode && (
                    <div className="p-3 bg-indigo-50/80 border border-indigo-200 rounded-xl flex items-center justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-indigo-950 text-[11px]">Automatic Registration ID Code Update:</span>
                          <span className="px-1.5 py-0.5 rounded font-mono font-bold text-[10px] bg-white border border-indigo-200 text-stone-700">
                            {submission.inquiryId}
                          </span>
                          <span className="text-indigo-400 font-bold">➔</span>
                          <span className="px-1.5 py-0.5 rounded font-mono font-extrabold text-[10px] bg-indigo-600 text-white shadow-2xs">
                            {(submission.inquiryId || '').split('-')[0] || 'EKDL'}-{selectedTier.tierCode}-XXXX
                          </span>
                        </div>
                        <p className="text-[10px] text-indigo-800">
                          Old ID is preserved as an alias. All previously shared links and QR passes continue to work flawlessly.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Payment Handling Options */}
                  {isPaid ? (
                    <div className="space-y-3 pt-1">
                      
                      {/* Notice: No Manual Cash / UPI */}
                      <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-xl text-xs text-emerald-950 space-y-1">
                        <div className="font-black flex items-center gap-1.5">
                          <ShieldCheckIcon className="w-4 h-4 text-emerald-700" />
                          <span>Online Razorpay Payment Enforced</span>
                        </div>
                        <p className="text-[11px] text-emerald-900 leading-relaxed font-medium">
                          Manual cash entries and manual UPI UTR entries are closed. Attendees can pay online through the WhatsApp link above, or you can collect the ₹{deltaAmount} difference right now using the instant Razorpay checkout below.
                        </p>
                      </div>

                      {/* Super Admin Complimentary Waive Option */}
                      {isSuperAdmin && (
                        <div className="p-3 bg-stone-100/70 border border-stone-200 rounded-xl space-y-2">
                          <label className="flex items-center gap-2 text-xs font-extrabold text-stone-800 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={waiveDelta}
                              onChange={(e) => setWaiveDelta(e.target.checked)}
                              className="rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                            />
                            <span>Waive Delta Fee (Complimentary VIP Upgrade for Sponsors / Guests)</span>
                          </label>

                          {waiveDelta && (
                            <div className="space-y-1.5 pt-1">
                              <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider">
                                Mandatory Admin Reason <span className="text-rose-600">*</span>
                              </label>
                              <input
                                type="text"
                                value={adminNotes}
                                onChange={(e) => setAdminNotes(e.target.value)}
                                placeholder="e.g. VIP Sponsor Couple / Chief Guest"
                                required
                                className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-medium focus:ring-2 focus:ring-amber-500 text-stone-900"
                              />
                            </div>
                          )}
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
                            Force Capacity Override (Krishna Privilege): Tier is at full capacity ({selectedTier.remainingCapacity} left).
                          </span>
                        </label>
                      )}

                    </div>
                  ) : (
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 space-y-1">
                      <p className="font-bold">ℹ️ Unpaid Registration Notice:</p>
                      <p className="text-[11px] text-blue-800">
                        This attendee has not paid yet. Updating this tier will reassign their registration to <strong>{selectedTier.name}</strong> and update their payment link checkout amount to <strong>₹{selectedTier.price}</strong>.
                      </p>
                    </div>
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
              Close
            </button>

            {optionsData && optionsData.upgrades?.length > 0 && selectedTier && (
              <div className="flex items-center gap-2">
                {isPaid ? (
                  waiveDelta ? (
                    <button
                      type="button"
                      onClick={handleWaivedUpgrade}
                      disabled={upgrading || !adminNotes.trim() || (!forceCapacityOverride && selectedTier.isSoldOut)}
                      className="px-5 py-2.5 bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700 text-white font-extrabold rounded-xl text-xs shadow-md transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
                    >
                      {upgrading ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Processing...</span>
                        </>
                      ) : (
                        <>
                          <SparklesIcon className="w-3.5 h-3.5" />
                          <span>Confirm Complimentary Upgrade (₹0)</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleOnlineRazorpayUpgrade}
                      disabled={upgrading || deltaAmount <= 0 || (!forceCapacityOverride && selectedTier.isSoldOut)}
                      className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-extrabold rounded-xl text-xs shadow-md shadow-emerald-700/20 transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
                    >
                      {upgrading ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Launching Razorpay...</span>
                        </>
                      ) : (
                        <>
                          <SparklesIcon className="w-3.5 h-3.5 text-amber-200" />
                          <span>Pay Delta via Razorpay Now (₹{deltaAmount})</span>
                        </>
                      )}
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={handleUpdateUnpaidTier}
                    disabled={upgrading || (!forceCapacityOverride && selectedTier.isSoldOut)}
                    className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold rounded-xl text-xs shadow-md transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
                  >
                    {upgrading ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Updating Tier...</span>
                      </>
                    ) : (
                      <>
                        <SparklesIcon className="w-3.5 h-3.5" />
                        <span>Update Tier to {selectedTier.name} (₹{selectedTier.price})</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </div>

        </div>

      </div>
    </div>
  );
};
