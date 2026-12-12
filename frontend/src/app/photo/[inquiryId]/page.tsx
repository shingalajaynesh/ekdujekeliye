'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { API_BASE_URL } from '@/config';
import { CheckCircleIcon, AlertTriangleIcon, CameraIcon, ZapIcon } from '@/components/Icons';
import { resolveDisplayImageUrl } from '@/utils/mediaPresets';
import { trackPhotoUploadComplete } from '@/utils/analytics';
import { compressImage, isHeicFile } from '@/features/event-registration/utils/imageCompression';

export default function CouplePhotoUploadPage() {
  const params = useParams();
  const rawId = (params?.inquiryId as string) || '';
  const inquiryId = decodeURIComponent(rawId).toUpperCase();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submission, setSubmission] = useState<any>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [photoInfo, setPhotoInfo] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  useEffect(() => {
    if (!inquiryId) return;

    async function fetchRegistration() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(`${API_BASE_URL}/api/submissions/status/${encodeURIComponent(inquiryId)}`);
        if (!res.ok) {
          throw new Error('રજીસ્ટ્રેશન મળ્યું નથી. કૃપા કરીને Token ID ચકાસો.');
        }
        const data = await res.json();
        setSubmission(data);
      } catch (err: any) {
        setError(err.message || 'માહિતી લાવવામાં સમસ્યા આવી.');
      } finally {
        setLoading(false);
      }
    }

    fetchRegistration();
  }, [inquiryId]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const looksLikeHeic = isHeicFile(file);
    if (!file.type.startsWith('image/') && !looksLikeHeic) {
      alert('કૃપા કરીને માત્ર ફોટો (JPG, PNG, WEBP, HEIC) પસંદ કરો.');
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      alert('ફોટોની સાઈઝ 25MB થી વધુ છે. કૃપા કરીને નાનો ફોટો પસંદ કરો.');
      return;
    }

    if (!looksLikeHeic) {
      setPreviewUrl(URL.createObjectURL(file));
    }

    try {
      setCompressing(true);
      const compressed = await compressImage(file, 1200, 1200, 0.82);
      setSelectedFile(compressed);
      if (looksLikeHeic || !previewUrl) {
        setPreviewUrl(URL.createObjectURL(compressed));
      }
      const originalMb = (file.size / (1024 * 1024)).toFixed(1);
      const compressedKb = Math.round(compressed.size / 1024);
      setPhotoInfo(`${compressedKb} KB (optimized from ${originalMb} MB)`);
    } catch (err) {
      console.warn('Canvas compression fallback:', err);
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setPhotoInfo(`${Math.round(file.size / 1024)} KB`);
    } finally {
      setCompressing(false);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      alert('કૃપા કરીને પહેલાં ફોટો પસંદ કરો.');
      return;
    }

    try {
      setUploading(true);
      setError(null);
      const formData = new FormData();
      formData.append('couplePhoto', selectedFile);

      const res = await fetch(`${API_BASE_URL}/api/submissions/photo/${encodeURIComponent(inquiryId)}`, {
        method: 'POST',
        body: formData
      });

      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.error || 'ફોટો અપલોડ કરવામાં સમસ્યા આવી.');
      }

      setUploadSuccess(true);
      trackPhotoUploadComplete({
        inquiry_id: inquiryId,
        event_id: submission?.programId || submission?.eventId
      });
      if (result.couplePhoto) {
        setSubmission((prev: any) => ({ ...prev, couplePhoto: result.couplePhoto }));
      }
    } catch (err: any) {
      setError(err.message || 'ફોટો અપલોડ નિષ્ફળ રહ્યો.');
    } finally {
      setUploading(false);
    }
  };

  const hasExistingPhoto = Boolean(
    submission?.couplePhoto &&
    submission.couplePhoto.trim().length > 5 &&
    !submission.couplePhoto.includes('sample_couple')
  );

  const coupleName = submission
    ? `${submission.husbandName || submission.husband?.name || ''} & ${submission.wifeName || submission.wife?.name || ''}`.trim() || 'કપલ'
    : '';

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 flex flex-col justify-between p-4 sm:p-6">
      <div className="max-w-md w-full mx-auto space-y-6 pt-4 pb-12">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200/80 shadow-xs mb-1">
            <img src="/logo.png" alt="Ek Duje Ke Liye" className="w-10 h-10 object-contain" />
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-stone-900 tracking-tight">
            એક દુજે કે લિયે સેમિનાર
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 font-medium">
            કપલ ફોટો અપલોડ પોર્ટલ
          </p>
        </div>

        {loading ? (
          <div className="bg-white border border-stone-200 rounded-3xl p-8 text-center space-y-3 shadow-sm">
            <div className="w-8 h-8 border-3 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-semibold text-stone-500">વિગતો લોડ થઈ રહી છે...</p>
          </div>
        ) : error && !submission ? (
          <div className="bg-white border border-red-200 rounded-3xl p-6 text-center space-y-3 shadow-sm">
            <AlertTriangleIcon className="w-10 h-10 text-red-500 mx-auto" />
            <p className="text-sm font-bold text-red-700">{error}</p>
            <p className="text-xs text-stone-500">Token ID: {inquiryId}</p>
          </div>
        ) : (
          <div className="bg-white border border-stone-200/90 rounded-3xl p-5 sm:p-7 space-y-5 shadow-md">
            {/* Couple details badge */}
            <div className="bg-stone-50 border border-stone-200/80 rounded-2xl p-4 text-center space-y-1">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full inline-block font-mono">
                {inquiryId}
              </span>
              <h2 className="text-base sm:text-lg font-black text-stone-900 pt-0.5">
                {coupleName}
              </h2>
              <p className="text-xs text-stone-500 font-medium">
                {submission?.programName || 'Couple Seminar'}
              </p>
            </div>

            {uploadSuccess ? (
              <div className="space-y-5 text-center pt-2">
                <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-emerald-600">
                  <CheckCircleIcon className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-stone-900">
                    તમારો ફોટો સફળતાપૂર્વક અપલોડ થઈ ગયો છે!
                  </h3>
                  <p className="text-xs text-stone-500 font-medium">
                    હવે તમારો ડિજિટલ એન્ટ્રી પાસ અને પર્સનલાઇઝ્ડ ઇન્વિટેશન કાર્ડ તૈયાર છે.
                  </p>
                </div>

                {previewUrl && (
                  <div className="w-32 h-32 rounded-2xl overflow-hidden mx-auto border-2 border-emerald-500 shadow-md">
                    <img src={previewUrl} alt="Uploaded couple" className="w-full h-full object-cover" />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <Link
                    href={`/pass/${inquiryId}`}
                    className="py-2.5 px-3 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-xs text-center transition-colors"
                  >
                    ડિજિટલ પાસ ↗
                  </Link>
                  <Link
                    href={`/invitation/${inquiryId}`}
                    className="py-2.5 px-3 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs rounded-xl border border-stone-200 text-center transition-colors"
                  >
                    ઇન્વિટેશન કાર્ડ ↗
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="text-center space-y-1">
                  <h3 className="text-sm sm:text-base font-extrabold text-stone-900">
                    {hasExistingPhoto ? 'તમારો કપલ ફોટો બદલો' : 'તમારો કપલ ફોટો અપલોડ કરો'}
                  </h3>
                  <p className="text-xs text-stone-500 font-medium leading-relaxed">
                    સેમિનારના ડિજિટલ એન્ટ્રી પાસ અને પર્સનલાઇઝ્ડ ઇન્વિટેશન કાર્ડ માટે તમારો સ્પષ્ટ અને સારો કપલ ફોટો પસંદ કરો.
                  </p>
                </div>

                {/* Photo Preview or Selector Area */}
                <div className="flex flex-col items-center justify-center">
                  {previewUrl ? (
                    <div className="relative w-40 h-40 rounded-2xl overflow-hidden border-2 border-rose-500 shadow-md mb-3">
                      <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFile(null);
                          setPreviewUrl(null);
                        }}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white text-xs font-bold flex items-center justify-center cursor-pointer hover:bg-black/80"
                        title="Remove photo"
                      >
                        ✕
                      </button>
                    </div>
                  ) : hasExistingPhoto ? (
                    <div className="text-center space-y-2 mb-3">
                      <div className="w-36 h-36 rounded-2xl overflow-hidden mx-auto border-2 border-stone-200 shadow-sm">
                        <img
                          src={resolveDisplayImageUrl(submission.photoThumbnailUrl || submission.couplePhoto, 'thumbnail')}
                          alt="Current photo"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full inline-block">
                        ✓ વર્તમાન ફોટો અપલોડ થયેલ છે
                      </span>
                    </div>
                  ) : (
                    <div className="w-full border-2 border-dashed border-rose-300 bg-rose-50/40 rounded-2xl p-6 text-center space-y-2 mb-3">
                      <div className="w-12 h-12 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
                        <CameraIcon className="w-6 h-6" />
                      </div>
                      <p className="text-xs font-extrabold text-stone-800">
                        કોઈપણ ફોટો અપલોડ થયેલ નથી
                      </p>
                      <p className="text-[11px] text-stone-500 font-medium">
                        તમારા મોબાઈલમાંથી બંનેનો સારો કપલ ફોટો પસંદ કરો
                      </p>
                    </div>
                  )}

                  {/* Hidden File Input */}
                  <label className="w-full cursor-pointer">
                    <input
                      type="file"
                      accept="image/*,.heic,.heif"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                    <div className="w-full py-2.5 px-4 bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-800 font-bold text-xs rounded-xl border border-stone-300 text-center transition-colors">
                      {previewUrl ? 'બીજો ફોટો પસંદ કરો' : 'ફોટો પસંદ કરો (Gallery / Camera)'}
                    </div>
                  </label>

                  {compressing && (
                    <p className="text-[11px] font-bold text-amber-700 animate-pulse mt-2 inline-flex items-center gap-1 justify-center">
                      <ZapIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>ફોટો પ્રોસેસ અને ઓપ્ટિમાઇઝ થઈ રહ્યો છે...</span>
                    </p>
                  )}
                  {!compressing && photoInfo && (
                    <p className="text-[11px] font-bold text-emerald-700 mt-2">
                      ✓ ફોટો તૈયાર ({photoInfo})
                    </p>
                  )}
                </div>

                {error && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-semibold text-center">
                    {error}
                  </div>
                )}

                {/* Submit Button */}
                <button
                  type="button"
                  onClick={handleUpload}
                  disabled={!selectedFile || uploading || compressing}
                  className={`w-full py-3 px-4 rounded-xl font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 ${
                    !selectedFile || uploading || compressing
                      ? 'bg-stone-200 text-stone-400 cursor-not-allowed'
                      : 'bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white cursor-pointer hover:shadow-lg'
                  }`}
                >
                  {uploading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>અપલોડ થઈ રહ્યો છે...</span>
                    </>
                  ) : compressing ? (
                    <span>ફોટો પ્રોસેસ થઈ રહ્યો છે...</span>
                  ) : (
                    <span>ફોટો સબમિટ કરો →</span>
                  )}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="text-center py-4 border-t border-stone-200 text-[11px] text-stone-500">
        એક દુજે કે લિયે &bull; સુરત
      </div>
    </div>
  );
}
