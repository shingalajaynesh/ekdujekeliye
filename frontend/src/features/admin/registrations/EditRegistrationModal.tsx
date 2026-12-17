import React, { useState } from 'react';
import { Submission, Program } from '../../../types';
import { isVipRegistration } from './types';
import { registrationsApi } from '../../../services/admin/registrationsApi';
import { API_BASE_URL } from '../../../config';
import {
  XIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  PhoneIcon,
  WhatsappIcon,
  SparklesIcon,
  QrCodeIcon,
  ZapIcon
} from '../../../components/Icons';
import { formatToDDMMYYYY } from '../../../utils/dateFormat';
import { compressImage } from '@/features/event-registration/utils/imageCompression';
import toast from 'react-hot-toast';

interface EditRegistrationModalProps {
  submission: Submission | null;
  programs: Program[];
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updatedSub: Submission) => void;
  onOpenUpgradeModal?: (sub: Submission) => void;
}

export const EditRegistrationModal: React.FC<EditRegistrationModalProps> = ({
  submission,
  programs,
  isOpen,
  onClose,
  onSuccess,
  onOpenUpgradeModal
}) => {
  if (!isOpen || !submission) return null;

  const [husbandName, setHusbandName] = useState(submission.husband?.name || submission.husbandName || '');
  const [wifeName, setWifeName] = useState(submission.wife?.name || submission.wifeName || '');
  const [surname, setSurname] = useState(submission.surname || '');

  // Strictly 2 contacts for a couple: Husband and Wife
  const initialHPhone = (submission.husband?.phone || submission.husband?.mobile || '').replace(/\D/g, '').slice(-10);
  const initialWPhone = (submission.wife?.phone || submission.wife?.mobile || '').replace(/\D/g, '').slice(-10);
  const initialPrimaryPhone = (submission.phoneNumber || '').replace(/\D/g, '').slice(-10);

  const [husbandPhone, setHusbandPhone] = useState(
    initialHPhone || (submission.primaryContact !== 'wife' ? initialPrimaryPhone : '')
  );
  const [wifePhone, setWifePhone] = useState(
    initialWPhone || (submission.primaryContact === 'wife' ? initialPrimaryPhone : '')
  );
  const [primaryContact, setPrimaryContact] = useState<'husband' | 'wife'>(
    submission.primaryContact === 'wife' ? 'wife' : 'husband'
  );
  const [programId, setProgramId] = useState(submission.programId || '');
  const [status, setStatus] = useState<'approved' | 'pending' | 'rejected'>(
    (submission.status as any) || 'pending'
  );
  // Approval and "paid" come only from a confirmed gateway payment, never from this form.
  const alreadyApproved = submission.status === 'approved' || submission.payment?.status === 'captured';
  const [paymentStatus, setPaymentStatus] = useState<string>(
    submission.payment?.status || (submission.status === 'approved' ? 'captured' : 'pending')
  );
  const isVip = isVipRegistration(submission);

  const [paymentAmount, setPaymentAmount] = useState<number>(
    submission.payment?.amount !== undefined && submission.payment?.amount !== null
      ? submission.payment.amount
      : isVip
      ? 0
      : (submission.zonePrice ?? programs.find((p) => p.id === submission.programId || p.slug === submission.programId)?.price ?? 0)
  );
  
  // Photo edit states
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(
    submission.photoThumbnailUrl || submission.couplePhoto || null
  );
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [photoInfo, setPhotoInfo] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);

  const cleanHDigits = husbandPhone.replace(/\D/g, '').slice(-10);
  const cleanWDigits = wifePhone.replace(/\D/g, '').slice(-10);
  const activePrimaryPhone = (primaryContact === 'wife' ? (cleanWDigits || cleanHDigits) : (cleanHDigits || cleanWDigits));

  const getWhatsAppMessageUrl = (targetDigits?: string) => {
    const digits = (targetDigits || activePrimaryPhone).replace(/\D/g, '').slice(-10);
    if (!digits) return '#';
    const isPaid = paymentStatus === 'captured' || status === 'approved' || isVip;
    const customerName = `${husbandName} & ${wifeName}`.trim() || 'કપલ';
    const currentProgram = programs.find((p) => p.id === programId || p.slug === programId);
    const eventName = currentProgram?.name || submission.programName || 'એક દુજે કે લિયે સેમિનાર';
    const eventDate = currentProgram?.date ? formatToDDMMYYYY(currentProgram.date) : (submission.programDate ? formatToDDMMYYYY(submission.programDate) : 'TBD');
    const eventTime = submission.programTime || currentProgram?.time || 'TBD';
    const venue = currentProgram?.venue || (submission.zoneName ? `${submission.zoneName}${currentProgram?.city ? `, ${currentProgram.city}` : ''}` : currentProgram?.city || '');
    const feeAmount = `₹${paymentAmount ?? submission.payment?.amount ?? 0}`;

    const text = (isPaid || isVip)
      ? `નમસ્તે ${customerName},
એક દુજે કે લિયે સેમિનાર (${submission.inquiryId}) માટે તમારું ${isVip ? 'VIP ' : ''}કપલ રજીસ્ટ્રેશન કન્ફર્મ થયેલ છે. 🎉

🎫 તમારો ડિજિટલ એન્ટ્રી પાસ:
https://www.ekdujekeliye.in/pass/${submission.inquiryId}
(આ ડિજિટલ પાસ સેમિનારના દિવસે એન્ટ્રી વખતે ગેટ પર બતાવવાનો રહેશે.)

💌 તમારું પર્સનલાઇઝ્ડ ઇન્વિટેશન કાર્ડ:
https://www.ekdujekeliye.in/invitation/${submission.inquiryId}

📲 સ્પેશિયલ વિનંતી:
તમારું પર્સનલાઇઝ્ડ ઇન્વિટેશન કાર્ડ ડાઉનલોડ કરીને તમારા સોશિયલ મીડિયા (ઇન્સ્ટાગ્રામ) પર સ્ટોરી મૂકવા વિનંતી.
સાથે @ekdujekeliye01 અને @manaslifecoach ને ટેગ / મેન્શન કરશો જેથી અમે તમને ફરીથી રિમેન્શન કરી શકીએ!

— ટીમ એક દુજે કે લિયે`
      : `નમસ્તે ${customerName},

એક દુજે કે લિયે સેમિનારમાં આપનું હાર્દિક સ્વાગત છે. આપનું ${eventName} માટેનું રજીસ્ટ્રેશન સફળતાપૂર્વક સ્વીકારવામાં આવ્યું છે.
(Welcome to Ek Duje Ke Liye. Your registration for ${eventName} has been received.)

📌 રજીસ્ટ્રેશન વિગત (Details):
• Registration ID: ${submission.inquiryId}
• Date (તારીખ): ${eventDate}
• Time (સમય): ${eventTime}
• Venue (સ્થળ): ${venue}
• Fee (ફી): ${feeAmount}

આપનો કપલ પાસ કન્ફર્મ કરવા માટે કૃપા કરીને નીચે આપેલી લિંક પર ક્લિક કરીને પેમેન્ટ પૂર્ણ કરવા નમ્ર વિનંતી છે.
👉 https://www.ekdujekeliye.in/payment/${submission.inquiryId}
(Kindly complete your payment using the link above to confirm your couple pass.)

આભાર (Thank You),
એક દુજે કે લિયે (Ek Duje Ke Liye)`;
    return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        toast.error('Please select an image file (JPG, PNG, WEBP).');
        return;
      }
      if (file.size > 20 * 1024 * 1024) {
        toast.error('Image is too large. Please select a photo under 20MB.');
        return;
      }

      setPhotoPreview(URL.createObjectURL(file));

      try {
        setCompressingPhoto(true);
        const compressed = await compressImage(file, 1200, 1200, 0.82);
        setPhotoFile(compressed);
        const originalMb = (file.size / (1024 * 1024)).toFixed(1);
        const compressedKb = Math.round(compressed.size / 1024);
        setPhotoInfo(`${compressedKb} KB (optimized from ${originalMb} MB)`);
      } catch (err) {
        console.warn('Photo compression fallback:', err);
        setPhotoFile(file);
        setPhotoInfo(`${Math.round(file.size / 1024)} KB`);
      } finally {
        setCompressingPhoto(false);
      }
    }
  };

  const handleRemoveNewPhoto = () => {
    setPhotoFile(null);
    setPhotoInfo(null);
    setCompressingPhoto(false);
    setPhotoPreview(submission.photoThumbnailUrl || submission.couplePhoto || null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!husbandName.trim() || !wifeName.trim() || !surname.trim()) {
      toast.error('Please enter all couple names and surname.');
      return;
    }
    const cleanHDigits = husbandPhone.replace(/\D/g, '').slice(-10);
    const cleanWDigits = wifePhone.replace(/\D/g, '').slice(-10);
    const resolvedPrimary = (primaryContact === 'wife' ? (cleanWDigits || cleanHDigits) : (cleanHDigits || cleanWDigits));

    if (!resolvedPrimary || resolvedPrimary.length < 10) {
      toast.error('Please enter at least one valid 10-digit mobile number.');
      return;
    }

    try {
      setSaving(true);
      const updatePayload: any = {
        husbandName: husbandName.trim(),
        wifeName: wifeName.trim(),
        surname: surname.trim(),
        phoneNumber: resolvedPrimary,
        primaryContact,
        ...(cleanHDigits ? { husbandPhone: cleanHDigits } : {}),
        ...(cleanWDigits ? { wifePhone: cleanWDigits } : {}),
        programId: programId || submission.programId,
        status,
        ...(paymentStatus ? { paymentStatus } : {}),
        paymentAmount: Number(paymentAmount)
      };

      const res = await registrationsApi.updateSubmission(submission.inquiryId, updatePayload, photoFile);

      if (res && res.submission) {
        toast.success(`Registration ${submission.inquiryId} updated successfully!`);
        onSuccess(res.submission);
        onClose();
      } else {
        toast.success(`Registration ${submission.inquiryId} updated!`);
        onSuccess({
          ...submission,
          husbandName: husbandName.trim(),
          wifeName: wifeName.trim(),
          surname: surname.trim(),
          phoneNumber: resolvedPrimary,
          primaryContact,
          husband: {
            ...submission.husband,
            name: husbandName.trim(),
            phone: cleanHDigits || submission.husband?.phone
          },
          wife: {
            ...submission.wife,
            name: wifeName.trim(),
            phone: cleanWDigits || submission.wife?.phone
          },
          programId: programId || submission.programId,
          status,
          couplePhoto: photoPreview || submission.couplePhoto,
          payment: {
            ...submission.payment,
            status: paymentStatus as any,
            amount: Number(paymentAmount)
          } as any
        });
        onClose();
      }
    } catch (err: any) {
      console.error('Failed to update registration:', err);
      toast.error(err.message || 'Failed to update registration.');
    } finally {
      setSaving(false);
    }
  };

  const getFullImageUrl = (url?: string | null) => {
    if (!url) return '';
    if (url.startsWith('http') || url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/sample_couple.png') || url.startsWith('/logo.png')) return url;
    return `${API_BASE_URL}${url.startsWith('/') ? url : `/${url}`}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white text-stone-900 rounded-3xl shadow-2xl border border-stone-200/90 max-w-xl w-full overflow-hidden flex flex-col my-auto max-h-[92vh]">
        
        {/* Top Accent Line */}
        <div className="h-1.5 w-full bg-gradient-to-r from-rose-600 via-amber-500 to-rose-600" />

        {/* Modal Header */}
        <div className="p-4 sm:p-5 bg-[#FAF9F6] border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-xl bg-rose-700 text-white font-mono font-black text-xs tracking-wider shadow-xs">
              {submission.inquiryId}
            </span>
            <div>
              <h3 className="font-extrabold text-stone-900 text-base leading-tight">Edit Registration &amp; Slot Transfer</h3>
              <p className="text-[11px] text-stone-500 font-medium">Update couple details, photo, assign program event, or adjust payment</p>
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

        {/* Quick Links Strip */}
        <div className="bg-stone-100/70 px-4 sm:px-5 py-2.5 border-b border-stone-200 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider mr-1">Direct Links:</span>
          
          <a
            href={`/pass/${submission.inquiryId}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300/80 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
          >
            <QrCodeIcon className="w-3.5 h-3.5 text-amber-700" />
            <span>Gate QR Pass ↗</span>
          </a>

          <a
            href={`/invitation/${submission.inquiryId}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
          >
            <SparklesIcon className="w-3.5 h-3.5 text-rose-600" />
            <span>Invitation Card ↗</span>
          </a>

          <a
            href={getWhatsAppMessageUrl(activePrimaryPhone)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold shadow-xs transition-colors cursor-pointer ml-auto"
            title={`Send WhatsApp message to ${activePrimaryPhone || 'Primary Contact'}`}
          >
            <WhatsappIcon className="w-3.5 h-3.5 text-white" />
            <span>Send on WhatsApp ({activePrimaryPhone || 'No Phone'})</span>
          </a>

          {cleanWDigits && cleanHDigits && cleanWDigits !== cleanHDigits && (
            <a
              href={getWhatsAppMessageUrl(cleanWDigits)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-[10px] font-bold transition-colors cursor-pointer"
              title={`Send WhatsApp to Wife (${cleanWDigits})`}
            >
              <WhatsappIcon className="w-3 h-3 text-emerald-700" />
              <span>W: {cleanWDigits}</span>
            </a>
          )}
        </div>

        {/* Modal Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs text-stone-700">
          
          {/* Couple Photo Upload Section */}
          <div className="bg-stone-50/80 border border-stone-200 rounded-2xl p-3.5 flex items-center gap-3.5">
            <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-stone-300 bg-white flex-shrink-0 shadow-xs">
              {photoPreview ? (
                <img
                  src={getFullImageUrl(photoPreview)}
                  alt="Couple Preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-stone-200 flex items-center justify-center text-stone-400 font-bold text-[10px]">
                  No Photo
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-stone-800 uppercase tracking-wider">
                  Couple Photo
                </span>
                {compressingPhoto && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold animate-pulse">
                    <ZapIcon className="w-3 h-3 shrink-0" />
                    <span>Optimizing Photo...</span>
                  </span>
                )}
                {!compressingPhoto && photoFile && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    ✓ Ready {photoInfo ? `(${photoInfo})` : ''}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-stone-500">
                Uploaded photo appears on the personalized invitation card and pass.
              </p>
              
              <div className="flex items-center gap-2 pt-1">
                <label className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-[11px] font-bold cursor-pointer transition-colors inline-block">
                  <span>{photoFile ? 'Change Selected' : 'Upload / Replace Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                </label>

                {photoFile && (
                  <button
                    type="button"
                    onClick={handleRemoveNewPhoto}
                    className="px-2.5 py-1.5 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    Revert
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Couple Names Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                Partner 1 / Husband Name *
              </label>
              <input
                type="text"
                value={husbandName}
                onChange={(e) => setHusbandName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 focus:bg-white rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-rose-500 text-sm font-semibold text-stone-900 transition-all"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                Partner 2 / Wife Name *
              </label>
              <input
                type="text"
                value={wifeName}
                onChange={(e) => setWifeName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 focus:bg-white rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-rose-500 text-sm font-semibold text-stone-900 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1">
              Surname / અટક *
            </label>
            <input
              type="text"
              value={surname}
              onChange={(e) => setSurname(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 focus:bg-white rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-rose-500 text-sm font-semibold text-stone-900 transition-all"
            />
          </div>

          {/* Couple Mobile Numbers (Strictly Husband & Wife - No 3rd Redundant Box) */}
          <div className="bg-stone-50/80 border border-stone-200/90 rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold text-stone-800 uppercase tracking-wider">
                Couple Mobile Numbers (Husband &amp; Wife)
              </span>
              <span className="text-[10px] text-stone-500 font-medium">
                Choose which number receives the official WhatsApp Pass
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Partner 1 / Husband Mobile */}
              <div
                className={`p-2.5 rounded-xl border transition-all ${
                  primaryContact === 'husband'
                    ? 'bg-white border-emerald-500 shadow-xs ring-1 ring-emerald-300'
                    : 'bg-white/70 border-stone-200'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[10px] font-bold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                    <span className="text-[9px] font-mono font-bold text-rose-700 bg-rose-50 px-1 rounded">H</span>
                    <span>Husband Mobile</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setPrimaryContact('husband')}
                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                      primaryContact === 'husband'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-stone-200 text-stone-600 hover:bg-stone-300'
                    }`}
                  >
                    {primaryContact === 'husband' ? '✓ Primary WhatsApp' : 'Set as WhatsApp'}
                  </button>
                </div>
                <input
                  type="tel"
                  value={husbandPhone}
                  onChange={(e) => setHusbandPhone(e.target.value)}
                  placeholder="10-digit mobile"
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-300 focus:bg-white rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 text-xs font-mono font-bold text-stone-900 transition-all"
                />
              </div>

              {/* Partner 2 / Wife Mobile */}
              <div
                className={`p-2.5 rounded-xl border transition-all ${
                  primaryContact === 'wife'
                    ? 'bg-white border-emerald-500 shadow-xs ring-1 ring-emerald-300'
                    : 'bg-white/70 border-stone-200'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[10px] font-bold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                    <span className="text-[9px] font-mono font-bold text-rose-700 bg-rose-50 px-1 rounded">W</span>
                    <span>Wife Mobile</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setPrimaryContact('wife')}
                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                      primaryContact === 'wife'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-stone-200 text-stone-600 hover:bg-stone-300'
                    }`}
                  >
                    {primaryContact === 'wife' ? '✓ Primary WhatsApp' : 'Set as WhatsApp'}
                  </button>
                </div>
                <input
                  type="tel"
                  value={wifePhone}
                  onChange={(e) => setWifePhone(e.target.value)}
                  placeholder="10-digit mobile"
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-300 focus:bg-white rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 text-xs font-mono font-bold text-stone-900 transition-all"
                />
              </div>
            </div>
          </div>

          {/* Event Slot Transfer Box */}
          <div className="bg-amber-50/60 border border-amber-300/80 rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-[11px] font-extrabold text-amber-950 uppercase tracking-wider">
                Event / Program Slot (Transfer Event)
              </label>
              <span className="text-[10px] text-amber-800 font-semibold">
                Auto-updates digital pass &amp; sends WhatsApp invitation
              </span>
            </div>
            <select
              value={programId}
              onChange={(e) => setProgramId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl font-bold text-stone-900 text-xs focus:ring-2 focus:ring-amber-500 focus:border-amber-500 cursor-pointer shadow-xs"
            >
              {programs.map((p) => (
                <option key={p.id || p.slug} value={p.id || p.slug}>
                  {p.name} ({formatToDDMMYYYY(p.date)} • {p.time || '8:30 PM'})
                </option>
              ))}
            </select>
          </div>

          {/* Current Ticket Tier & Quick Upgrade Trigger */}
          <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3.5 flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                Current Ticket Tier
              </span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-xs font-black text-stone-900">{submission.zoneName || 'Standard Tier'}</span>
                <span className="text-[10px] font-mono font-bold text-stone-600 bg-stone-200/70 px-1.5 py-0.2 rounded">
                  ₹{submission.zonePrice || submission.payment?.amount || 0}
                </span>
                {submission.gate && (
                  <span className="text-[9px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded">
                    {submission.gate}
                  </span>
                )}
              </div>
            </div>

            {onOpenUpgradeModal && (
              <button
                type="button"
                onClick={() => onOpenUpgradeModal(submission)}
                className="px-3 py-1.5 bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer flex-shrink-0"
              >
                <SparklesIcon className="w-3.5 h-3.5 text-white" />
                <span>Upgrade Tier</span>
              </button>
            )}
          </div>

          {/* Status & Payment Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
            <div>
              <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                Registration Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full px-3 py-2.5 border border-stone-300 rounded-xl font-bold text-xs bg-stone-50 focus:bg-white text-stone-900 focus:ring-2 focus:ring-rose-500 cursor-pointer"
              >
                {/* Approval comes only from a confirmed payment; shown only to display an existing approval. */}
                {alreadyApproved && <option value="approved">Approved (Active Pass)</option>}
                <option value="pending">Pending (Review)</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                Payment Status
              </label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
                className="w-full px-3 py-2.5 border border-stone-300 rounded-xl font-bold text-xs bg-stone-50 focus:bg-white text-stone-900 focus:ring-2 focus:ring-rose-500 cursor-pointer"
              >
                {alreadyApproved && <option value="captured">Paid / Captured</option>}
                <option value="pending">Pending / Unpaid</option>
                <option value="failed">Failed</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                Amount (₹)
              </label>
              <input
                type="number"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(Number(e.target.value))}
                className="w-full px-3 py-2.5 border border-stone-300 rounded-xl font-mono font-bold text-xs bg-stone-50 focus:bg-white text-stone-900 focus:ring-2 focus:ring-rose-500"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-stone-200">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || compressingPhoto}
              className="px-5 py-2.5 bg-rose-700 hover:bg-rose-800 active:bg-rose-900 disabled:opacity-60 text-white font-extrabold rounded-xl text-xs shadow-md shadow-rose-700/20 transition-all cursor-pointer flex items-center gap-1.5"
            >
              {saving ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Saving...</span>
                </>
              ) : compressingPhoto ? (
                <span>Optimizing Photo...</span>
              ) : (
                <span>Save Changes</span>
              )}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
