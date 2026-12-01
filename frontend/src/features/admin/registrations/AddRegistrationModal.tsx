import React, { useState, useMemo, useEffect } from 'react';
import { Program, Submission } from '../../../types';
import { registrationsApi } from '../../../services/admin/registrationsApi';
import {
  XIcon,
  CheckCircleIcon,
  PhoneIcon,
  WhatsappIcon,
  SparklesIcon,
  TicketIcon,
  AlertTriangleIcon,
  LinkIcon
} from '../../../components/Icons';
import { formatToDDMMYYYY } from '../../../utils/dateFormat';
import { compressImage } from '@/features/event-registration/utils/imageCompression';
import toast from 'react-hot-toast';

interface AddRegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  programs: Program[];
  defaultProgramId?: string;
  onSuccess: (newRegistration: Submission) => void;
}

export const AddRegistrationModal: React.FC<AddRegistrationModalProps> = ({
  isOpen,
  onClose,
  programs,
  defaultProgramId,
  onSuccess
}) => {
  if (!isOpen) return null;

  // Form states
  const [husbandName, setHusbandName] = useState('');
  const [wifeName, setWifeName] = useState('');
  const [surname, setSurname] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [programId, setProgramId] = useState(() => {
    if (defaultProgramId && defaultProgramId !== 'all') {
      const match = programs.find((p) => p.id === defaultProgramId || p.slug === defaultProgramId);
      if (match) return match.id;
    }
    const upcoming = programs.find((p) => p.status === 'upcoming' || p.status === 'registration_open');
    return upcoming?.id || (programs.length > 0 ? programs[0].id : '');
  });

  const selectedProgram = useMemo(() => {
    return programs.find((p) => p.id === programId || p.slug === programId) || null;
  }, [programs, programId]);

  const availableTiers = useMemo(() => {
    if (selectedProgram?.hasZones && Array.isArray(selectedProgram.zones) && selectedProgram.zones.length > 0) {
      return selectedProgram.zones.map((z) => ({
        id: z.id,
        name: z.name,
        price: z.price,
        gate: z.gate || ''
      }));
    }
    // If it's Oct 25 Mega Event
    if (selectedProgram?.isMegaEvent || selectedProgram?.id === 'prog-25oct-mega-seminar-2026') {
      return [
        { id: 'zone-heartbeat', name: 'Heartbeat', price: 999, gate: 'Gate C/D' },
        { id: 'zone-warm-hug', name: 'Warm Hug', price: 1499, gate: 'Gate C/D' },
        { id: 'zone-pure-love', name: 'Pure Love', price: 2999, gate: 'Gate C1/C2' },
        { id: 'zone-beloved', name: 'Beloved', price: 3499, gate: 'Gate C1/C2' },
        { id: 'zone-forever-love', name: 'Forever Love', price: 4999, gate: 'Gate C1/C2' },
        { id: 'zone-vvip-guest', name: 'VVIP Guest', price: 0, gate: 'Gate B' }
      ];
    }
    return [
      { id: 'standard', name: 'Standard Couple Pass', price: selectedProgram?.price || 1500, gate: '' }
    ];
  }, [selectedProgram]);

  const [selectedZoneId, setSelectedZoneId] = useState<string>(() => availableTiers[0]?.id || 'standard');

  useEffect(() => {
    if (availableTiers.length > 0) {
      const match = availableTiers.find((t) => t.id === selectedZoneId);
      if (!match && selectedZoneId !== 'customer-choice') {
        setSelectedZoneId(availableTiers[0].id);
        setPaymentAmount(availableTiers[0].price);
      }
    }
  }, [availableTiers, selectedZoneId]);
  const [ticketingPlatform, setTicketingPlatform] = useState<'direct' | 'tickevent' | 'fastticket' | 'fastigo' | 'hisurat'>('direct');
  const [externalOrderId, setExternalOrderId] = useState('');
  const [externalTicketId, setExternalTicketId] = useState('');
  const [husbandEmail, setHusbandEmail] = useState('');
  const [wifeMobile, setWifeMobile] = useState('');
  const [wifeEmail, setWifeEmail] = useState('');
  const [anniversaryDate, setAnniversaryDate] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<'pending' | 'captured'>('pending');
  const [paymentAmount, setPaymentAmount] = useState<number>(() => availableTiers[0]?.price ?? selectedProgram?.price ?? 1500);
  const [couplePhoto, setCouplePhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  // Submission & Result states
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    inquiryId: string;
    paymentUrl: string;
    submission: Submission;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [compressingPhoto, setCompressingPhoto] = useState(false);

  const cleanPhone = phoneNumber.replace(/\D/g, '').slice(-10);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (!file.type.startsWith('image/')) {
        toast.error('Please select an image file (JPG, PNG, WEBP).');
        return;
      }
      setPhotoPreview(URL.createObjectURL(file));

      try {
        setCompressingPhoto(true);
        const compressed = await compressImage(file, 1200, 1200, 0.82);
        setCouplePhoto(compressed);
      } catch (err) {
        setCouplePhoto(file);
      } finally {
        setCompressingPhoto(false);
      }
    }
  };

  const removePhoto = () => {
    setCouplePhoto(null);
    setPhotoPreview(null);
    setCompressingPhoto(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!husbandName.trim() || !wifeName.trim() || !surname.trim()) {
      setError('Please fill in husband name, wife name, and surname.');
      return;
    }

    if (cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (!programId) {
      setError('Please select an event program slot.');
      return;
    }

    try {
      const isPartner = ticketingPlatform === 'tickevent' || ticketingPlatform === 'fastticket' || ticketingPlatform === 'fastigo' || ticketingPlatform === 'hisurat';
      const effectivePaymentStatus = isPartner ? 'captured' : paymentStatus;

      const formData = new FormData();
      formData.append('husbandName', husbandName.trim());
      formData.append('wifeName', wifeName.trim());
      formData.append('surname', surname.trim());
      formData.append('phoneNumber', cleanPhone);
      formData.append('programId', programId);
      const zoneToSend = selectedZoneId === 'customer-choice'
        ? (availableTiers[0]?.id || 'zone-warm-hug')
        : selectedZoneId;
      formData.append('zoneId', zoneToSend);
      formData.append('ticketingPlatform', ticketingPlatform);
      if (husbandEmail.trim()) formData.append('husbandEmail', husbandEmail.trim());
      if (wifeMobile.trim()) formData.append('wifeMobile', wifeMobile.trim().replace(/\D/g, '').slice(-10));
      if (wifeEmail.trim()) formData.append('wifeEmail', wifeEmail.trim());
      if (anniversaryDate.trim()) formData.append('anniversaryDate', anniversaryDate.trim());
      if (externalOrderId.trim()) formData.append('externalOrderId', externalOrderId.trim());
      if (externalTicketId.trim()) formData.append('externalTicketId', externalTicketId.trim());
      formData.append('status', effectivePaymentStatus === 'captured' ? 'approved' : 'pending');
      formData.append('paymentStatus', effectivePaymentStatus);
      formData.append('paymentAmount', String(paymentAmount));
      formData.append('paymentProvider', isPartner ? ticketingPlatform : 'manual');
      formData.append('whatsappOptIn', 'true');

      if (couplePhoto) {
        formData.append('couplePhoto', couplePhoto);
      }

      const res = await registrationsApi.createAdminRegistration(formData);

      if (res && res.success && res.data) {
        toast.success(`Registration ${res.inquiryId} created successfully!`);
        setCreatedResult({
          inquiryId: res.inquiryId,
          paymentUrl: res.paymentUrl || `https://www.ekdujekeliye.in/payment/${res.inquiryId}`,
          submission: res.data
        });
        onSuccess(res.data);
      } else {
        throw new Error('Failed to create registration.');
      }
    } catch (err: any) {
      console.error('[AddRegistrationModal] Error:', err);
      setError(err.message || 'An error occurred while creating registration.');
      toast.error(err.message || 'Failed to create registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyPaymentLink = () => {
    if (!createdResult) return;
    navigator.clipboard.writeText(createdResult.paymentUrl);
    setCopiedLink(true);
    toast.success('Payment link copied to clipboard!');
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const getWhatsAppShareUrl = () => {
    if (!createdResult) return '#';
    const sub = createdResult.submission;
    const isPaid = paymentStatus === 'captured';
    const customerName = `${sub?.husbandName || husbandName} & ${sub?.wifeName || wifeName}`.trim() || 'કપલ';
    const currentProgram = programs.find((p) => p.id === programId || p.slug === programId || p.date === sub?.programDate);
    const eventName = currentProgram?.name || sub?.programName || 'એક દુજે કે લિયે સેમિનાર';
    const eventDate = sub?.programDate ? formatToDDMMYYYY(sub.programDate) : (currentProgram?.date ? formatToDDMMYYYY(currentProgram.date) : 'TBD');
    const eventTime = sub?.programTime || currentProgram?.time || '8:30 PM';
    const venue = currentProgram?.venue || (sub?.zoneName ? `${sub.zoneName}${currentProgram?.city ? `, ${currentProgram.city}` : ''}` : currentProgram?.city || '');
    const feeAmount = selectedZoneId === 'customer-choice'
      ? (availableTiers.map((t) => `${t.name}: ₹${t.price.toLocaleString('en-IN')}`).join(' / ') || 'Standard Pass')
      : `₹${paymentAmount !== undefined ? paymentAmount : (sub?.payment?.amount || 1500)}`;

    const text = isPaid
      ? `નમસ્તે ${customerName},
એક દુજે કે લિયે સેમિનાર (${createdResult.inquiryId}) માટે તમારું કપલ રજીસ્ટ્રેશન કન્ફર્મ થયેલ છે. 🎉

🎫 તમારો ડિજિટલ એન્ટ્રી પાસ:
https://www.ekdujekeliye.in/pass/${createdResult.inquiryId}
(આ ડિજિટલ પાસ સેમિનારના દિવસે એન્ટ્રી વખતે ગેટ પર બતાવવાનો રહેશે.)

💌 તમારું પર્સનલાઇઝ્ડ ઇન્વિટેશન કાર્ડ:
https://www.ekdujekeliye.in/invitation/${createdResult.inquiryId}

📲 સ્પેશિયલ વિનંતી:
તમારું પર્સનલાઇઝ્ડ ઇન્વિટેશન કાર્ડ ડાઉનલોડ કરીને તમારા સોશિયલ મીડિયા (ઇન્સ્ટાગ્રામ) પર સ્ટોરી મૂકવા વિનંતી.
સાથે @ekdujekeliye01 અને @manaslifecoach ને ટેગ / મેન્શન કરશો જેથી અમે તમને ફરીથી રિમેન્શન કરી શકીએ!

— ટીમ એક દુજે કે લિયે`
      : `નમસ્તે ${customerName},

એક દુજે કે લિયે સેમિનારમાં આપનું હાર્દિક સ્વાગત છે. આપનું ${eventName} માટેનું રજીસ્ટ્રેશન સફળતાપૂર્વક સ્વીકારવામાં આવ્યું છે.
(Welcome to Ek Duje Ke Liye. Your registration for ${eventName} has been received.)

📌 રજીસ્ટ્રેશન વિગત (Details):
• Registration ID: ${createdResult.inquiryId}
• Date (તારીખ): ${eventDate}
• Time (સમય): ${eventTime}
• Venue (સ્થળ): ${venue}
• Fee (ફી): ${feeAmount}

${selectedZoneId === 'customer-choice'
  ? 'આપની મનપસંદ બેઠક શ્રેણી (મોતી સ્નેહી ₹1,500 અથવા હીરા પ્રેમી ₹3,000) પસંદ કરી કપલ પાસ મેળવવા નીચે આપેલી લિંક ઓપન કરો:'
  : 'આપનો કપલ પાસ કન્ફર્મ કરવા માટે કૃપા કરીને નીચે આપેલી લિંક પર ક્લિક કરીને પેમેન્ટ પૂર્ણ કરવા નમ્ર વિનંતી છે:'}
👉 ${createdResult.paymentUrl || `https://www.ekdujekeliye.in/payment/${createdResult.inquiryId}`}
(Kindly complete your payment using the link above to confirm your couple pass.)

આભાર (Thank You),
એક દુજે કે લિયે (Ek Duje Ke Liye)`;

    return `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(text)}`;
  };

  const resetFormForNext = () => {
    setHusbandName('');
    setWifeName('');
    setSurname('');
    setPhoneNumber('');
    setHusbandEmail('');
    setWifeMobile('');
    setWifeEmail('');
    setAnniversaryDate('');
    setExternalOrderId('');
    setExternalTicketId('');
    setPaymentStatus('pending');
    setPaymentAmount(999);
    setCouplePhoto(null);
    setPhotoPreview(null);
    setError(null);
    setCreatedResult(null);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="relative bg-white rounded-2xl sm:rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 transition-all">
        {/* Header */}
        <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-slate-100 bg-gradient-to-r from-slate-50 via-rose-50/30 to-amber-50/20 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-700 text-white flex items-center justify-center shadow-xs">
              <SparklesIcon className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 leading-tight">
                Add Couple Registration
              </h2>
              <p className="text-[11px] font-semibold text-slate-500">
                નવું કપલ રજીસ્ટ્રેશન ઉમેરો (Uncaptured / Payment Link)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-all cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 max-h-[75vh] overflow-y-auto">
          {createdResult ? (
            /* Success & Payment Sharing View */
            <div className="text-center py-3 space-y-4">
              <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                <CheckCircleIcon className="w-8 h-8" />
              </div>

              <div>
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                  Assigned Token ID
                </span>
                <span className="text-2xl sm:text-3xl font-black text-rose-700 font-mono tracking-tight bg-rose-50 px-4 py-1.5 rounded-xl border border-rose-200 inline-block">
                  {createdResult.inquiryId}
                </span>
                <p className="text-xs font-bold text-slate-700 mt-2">
                  {husbandName} & {wifeName} {surname} ({cleanPhone})
                </p>
                <div className="mt-1">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                      paymentStatus === 'captured'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'bg-amber-100 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {paymentStatus === 'captured' ? '● Paid / Captured' : '● Unpaid / Uncaptured (₹1,500 to collect)'}
                  </span>
                </div>
              </div>

              {/* Direct Payment Link Card */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-left space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                    <TicketIcon className="w-3.5 h-3.5 text-rose-600" />
                    <span>Customer Direct Payment Link</span>
                  </label>
                  <span className="text-[10px] font-bold text-slate-500">Razorpay / UPI Ready</span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={createdResult.paymentUrl}
                    className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono text-slate-700 select-all focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyPaymentLink}
                    className={`px-3 py-2 text-xs font-black rounded-xl cursor-pointer transition-all flex items-center gap-1 shrink-0 ${
                      copiedLink
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-rose-700 hover:bg-rose-800 text-white shadow-xs'
                    }`}
                  >
                    {copiedLink ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 font-medium">
                  The couple can open this link to pay ₹{paymentAmount || 1500} via UPI or Card online. Once paid, their pass will be confirmed automatically!
                </p>
              </div>

              {/* Share on WhatsApp Button */}
              <a
                href={getWhatsAppShareUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 shadow-xs transition-all active:scale-98"
              >
                <WhatsappIcon className="w-4 h-4" />
                <span>Send Payment Link on WhatsApp</span>
              </a>

              {/* Action Buttons */}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={resetFormForNext}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl cursor-pointer transition-all"
                >
                  + Add Another Couple
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs rounded-xl cursor-pointer transition-all shadow-xs"
                >
                  Done & View Table
                </button>
              </div>
            </div>
          ) : (
            /* Creation Form */
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-700 text-xs font-bold">
                  <AlertTriangleIcon className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{error}</span>
                </div>
              )}

              {/* Program / Event Slot Selection */}
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  Event Program Slot *
                </label>
                <select
                  value={programId}
                  onChange={(e) => {
                    setProgramId(e.target.value);
                  }}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:border-rose-500 cursor-pointer"
                >
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatToDDMMYYYY(p.date) || 'TBD'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Ticketing Platform Selector */}
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1.5">
                  Registration Source / Ticketing Platform *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTicketingPlatform('direct');
                    }}
                    className={`py-2 px-2.5 rounded-xl border text-center font-bold text-xs cursor-pointer transition-all ${
                      ticketingPlatform === 'direct'
                        ? 'border-rose-600 bg-rose-50 text-rose-800 ring-2 ring-rose-500/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Direct / Offline
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTicketingPlatform('tickevent');
                      setPaymentStatus('captured');
                    }}
                    className={`py-2 px-2.5 rounded-xl border text-center font-bold text-xs cursor-pointer transition-all ${
                      ticketingPlatform === 'tickevent'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    TicketEvent
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTicketingPlatform('fastticket');
                      setPaymentStatus('captured');
                    }}
                    className={`py-2 px-2.5 rounded-xl border text-center font-bold text-xs cursor-pointer transition-all ${
                      ticketingPlatform === 'fastticket'
                        ? 'border-cyan-600 bg-cyan-50 text-cyan-900 ring-2 ring-cyan-500/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    FastTicket
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTicketingPlatform('fastigo');
                      setPaymentStatus('captured');
                    }}
                    className={`py-2 px-2.5 rounded-xl border text-center font-bold text-xs cursor-pointer transition-all ${
                      ticketingPlatform === 'fastigo'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Fastigo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTicketingPlatform('hisurat');
                      setPaymentStatus('captured');
                    }}
                    className={`py-2 px-2.5 rounded-xl border text-center font-bold text-xs cursor-pointer transition-all ${
                      ticketingPlatform === 'hisurat'
                        ? 'border-amber-600 bg-amber-50 text-amber-900 ring-2 ring-amber-500/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    HiSurat
                  </button>
                </div>
              </div>

              {/* External Partner Ticket Info (if TicketEvent, FastTicket, Fastigo, or HiSurat) */}
              {ticketingPlatform !== 'direct' && (
                <div className="p-3 bg-indigo-50/60 border border-indigo-200 rounded-xl space-y-2.5">
                  <div className="flex items-center gap-1.5 text-indigo-900 text-[11px] font-black">
                    <SparklesIcon className="w-3.5 h-3.5 text-indigo-600" />
                    <span>External Partner ({ticketingPlatform === 'tickevent' ? 'TicketEvent' : (ticketingPlatform === 'fastticket' ? 'FastTicket' : (ticketingPlatform === 'fastigo' ? 'Fastigo' : 'HiSurat'))}) Verified Order</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-indigo-800 mb-0.5">
                        External Order Number
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. TE-EDK-2026-496DB4"
                        value={externalOrderId}
                        onChange={(e) => setExternalOrderId(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-indigo-200 rounded-lg text-xs font-mono text-slate-800 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-indigo-800 mb-0.5">
                        External Ticket Number
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. TKT-EDK-26-5635ED"
                        value={externalTicketId}
                        onChange={(e) => setExternalTicketId(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-indigo-200 rounded-lg text-xs font-mono text-slate-800 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Seating Tier Selector */}
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1.5 flex items-center justify-between">
                  <span>Select Seating Tier / Zone *</span>
                  {selectedProgram?.hasZones && (
                    <span className="text-[10px] text-amber-800 font-bold bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                      Surat Multi-Tier Event
                    </span>
                  )}
                </label>
                <div className={`grid gap-2 ${availableTiers.length > 2 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                  {availableTiers.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setSelectedZoneId(t.id);
                        setPaymentAmount(t.price);
                      }}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                        selectedZoneId === t.id
                          ? 'border-rose-600 bg-rose-50/80 shadow-xs ring-2 ring-rose-500/20'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-[11px] font-black text-slate-800 leading-tight">
                        {t.name}
                      </div>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[11px] font-extrabold text-rose-700">
                          {t.price > 0 ? `₹${t.price}` : 'Complimentary'}
                        </span>
                        {t.gate && (
                          <span className="text-[9px] font-semibold text-slate-400">
                            {t.gate}
                          </span>
                        )}
                      </div>
                    </button>
                  ))}

                  {/* Customer Chooses via Link Option for Multi-tier Events */}
                  {selectedProgram?.hasZones && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedZoneId('customer-choice');
                        setPaymentStatus('pending');
                        setPaymentAmount(availableTiers[0]?.price || 1500);
                      }}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all col-span-full ${
                        selectedZoneId === 'customer-choice'
                          ? 'border-amber-500 bg-amber-50/90 shadow-xs ring-2 ring-amber-500/20'
                          : 'border-dashed border-amber-300 bg-amber-50/40 hover:bg-amber-50/70'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                          <LinkIcon className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                          <span>Let Customer Choose Category via Link (ગ્રાહક લિંક દ્વારા જાતે પસંદ કરશે)</span>
                        </span>
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-full">
                          {availableTiers.map((t) => `${t.name} ₹${t.price.toLocaleString('en-IN')}`).join(' / ')}
                        </span>
                      </div>
                      <p className="text-[10px] text-amber-800/90 mt-0.5">
                        Customer will be sent the direct payment link where they can choose their seating category and pay online.
                      </p>
                    </button>
                  )}
                </div>
              </div>

              {/* Couple Names */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">
                    Husband's First Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Hariprasad"
                    value={husbandName}
                    onChange={(e) => setHusbandName(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:border-rose-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">
                    Wife's First Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Hetal"
                    value={wifeName}
                    onChange={(e) => setWifeName(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              {/* Surname & Primary Mobile */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">
                    Family Surname *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Patel"
                    value={surname}
                    onChange={(e) => setSurname(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">
                    Husband / Primary Mobile *
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-3 text-xs font-black text-slate-400">
                      +91
                    </span>
                    <input
                      type="tel"
                      required
                      placeholder="9662406681"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      className="w-full pl-10 pr-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:border-rose-500"
                    />
                  </div>
                  {cleanPhone.length > 0 && cleanPhone.length < 10 && (
                    <span className="text-[10px] text-amber-600 font-bold mt-0.5 block">
                      {10 - cleanPhone.length} more digits needed
                    </span>
                  )}
                </div>
              </div>

              {/* Additional Contact & Anniversary */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                  Additional Details (Optional)
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                      Husband Email
                    </label>
                    <input
                      type="email"
                      placeholder="husband@example.com"
                      value={husbandEmail}
                      onChange={(e) => setHusbandEmail(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                      Wife Mobile
                    </label>
                    <input
                      type="tel"
                      placeholder="Wife 10-digit phone"
                      value={wifeMobile}
                      onChange={(e) => setWifeMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                      Wife Email
                    </label>
                    <input
                      type="email"
                      placeholder="wife@example.com"
                      value={wifeEmail}
                      onChange={(e) => setWifeEmail(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                      Anniversary Date
                    </label>
                    <input
                      type="date"
                      value={anniversaryDate}
                      onChange={(e) => setAnniversaryDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>
              </div>

              {/* Payment Collection Type Selector */}
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1.5">
                  Payment Collection Status *
                </label>
                {ticketingPlatform !== 'direct' ? (
                  <div className="p-3 rounded-xl border border-emerald-300 bg-emerald-50 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-black text-emerald-900 block">
                        ● Paid Externally ({ticketingPlatform === 'tickevent' ? 'TicketEvent' : (ticketingPlatform === 'fastticket' ? 'FastTicket' : (ticketingPlatform === 'fastigo' ? 'Fastigo' : 'HiSurat'))})
                      </span>
                      <span className="text-[10px] text-emerald-700">
                        Payment was captured on external platform. Pass will be issued immediately.
                      </span>
                    </div>
                    <span className="px-2 py-0.5 bg-emerald-600 text-white rounded-md text-[10px] font-black uppercase">
                      CAPTURED
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPaymentStatus('pending')}
                      className={`p-3 rounded-2xl border text-left cursor-pointer transition-all ${
                        paymentStatus === 'pending'
                          ? 'border-amber-500 bg-amber-50/70 shadow-xs ring-2 ring-amber-500/20'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-black text-amber-900">
                          Pending / Uncaptured
                        </span>
                        <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                      </div>
                      <p className="text-[10px] text-amber-800 leading-tight">
                        To collect amount. Gives link so couple can pay via online UPI/Card.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentStatus('captured')}
                      className={`p-3 rounded-2xl border text-left cursor-pointer transition-all ${
                        paymentStatus === 'captured'
                          ? 'border-emerald-500 bg-emerald-50/70 shadow-xs ring-2 ring-emerald-500/20'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-black text-emerald-900">
                          Paid / Captured
                        </span>
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      </div>
                      <p className="text-[10px] text-emerald-800 leading-tight">
                        Amount collected offline. Pass will be confirmed immediately.
                      </p>
                    </button>
                  </div>
                )}
              </div>

              {/* Amount */}
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  Registration Fee Amount (₹)
                </label>
                <input
                  type="number"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(Number(e.target.value))}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:border-rose-500"
                />
              </div>

              {/* Optional Couple Photo Upload */}
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  Couple Photo (Optional — can also be uploaded later)
                </label>
                {photoPreview ? (
                  <div className="flex items-center gap-3 p-2 bg-slate-50 border border-slate-200 rounded-xl">
                    <img
                      src={photoPreview}
                      alt="Preview"
                      className="w-12 h-12 rounded-lg object-cover border border-slate-300"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate">
                        {couplePhoto?.name || 'Selected photo'}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {couplePhoto ? `${(couplePhoto.size / 1024).toFixed(0)} KB` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={removePhoto}
                      className="text-xs text-rose-600 hover:text-rose-800 font-bold px-2 py-1 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-black file:bg-rose-50 file:text-rose-700 hover:file:bg-rose-100 cursor-pointer"
                  />
                )}
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting || compressingPhoto || cleanPhone.length !== 10}
                  className="w-full py-3 bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-black text-xs sm:text-sm rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                >
                  {submitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Creating Registration...</span>
                    </>
                  ) : compressingPhoto ? (
                    <span>Optimizing Photo...</span>
                  ) : (
                    <span>+ Add Registration</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
