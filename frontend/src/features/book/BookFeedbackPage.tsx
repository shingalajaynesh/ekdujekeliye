'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { bookApi } from '../../services/bookApi';
import {
  StarIcon,
  CheckCircleIcon,
  BookOpenIcon,
  HeartIcon,
  ArrowLeftIcon,
  ShieldCheckIcon,
  SparklesIcon
} from '../../components/Icons';

const TOPIC_OPTIONS = [
  'જીવનસાથીની સાચી પસંદગી અને પરિપક્વ સમજણ (Partner Understanding)',
  'સંબંધોમાં સ્વસ્થ સંવાદ અને ગેરસમજણ દૂર કરવી (Healthy Communication)',
  'પ્રેમ, આદર અને પારસ્પરિક સમર્પણ (Love & Mutual Respect)',
  'લગ્ન જીવનના રોજિંદા પડકારો અને શાંતિપૂર્ણ ઉકેલ (Marital Harmony)',
  'સમગ્ર પુસ્તક પ્રેરણાદાયી અને જીવન ઉપયોગી છે (Entire Book is Inspiring)'
];

const RATING_LABELS: Record<number, { guj: string; en: string }> = {
  1: { guj: 'સુધારો જરૂરી', en: 'Needs Improvement' },
  2: { guj: 'ઠીક ઠીક', en: 'Fair' },
  3: { guj: 'સારું', en: 'Good' },
  4: { guj: 'ખૂબ સરસ', en: 'Very Good' },
  5: { guj: 'અદ્ભુત અને પ્રેરણાદાયી', en: 'Outstanding & Inspiring' }
};

const BookFeedbackFormInner: React.FC = () => {
  const searchParams = useSearchParams();
  const paramOrderId = searchParams?.get('orderId') || '';
  const paramName = searchParams?.get('name') || '';
  const paramPhone = searchParams?.get('phone') || '';

  const [orderId, setOrderId] = useState(paramOrderId);
  const [customerName, setCustomerName] = useState(paramName);
  const [phone, setPhone] = useState(paramPhone);
  const [city, setCity] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [favoriteTopic, setFavoriteTopic] = useState(TOPIC_OPTIONS[0]);
  const [reviewText, setReviewText] = useState('');
  const [recommendAsGift, setRecommendAsGift] = useState('yes_definitely');

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (paramOrderId && !orderId) setOrderId(paramOrderId);
    if (paramName && !customerName) setCustomerName(paramName);
    if (paramPhone && !phone) setPhone(paramPhone);
  }, [paramOrderId, paramName, paramPhone, orderId, customerName, phone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!rating || rating < 1 || rating > 5) {
      setError('કૃપા કરીને ૧ થી ૫ સ્ટાર રેટિંગ પસંદ કરો (Please select a star rating).');
      return;
    }

    if (!reviewText.trim() || reviewText.trim().length < 10) {
      setError('કૃપા કરીને ઓછામાં ઓછા ૧૦ અક્ષરોમાં તમારો પ્રતિભાવ લખો (Please write at least 10 characters of feedback).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await bookApi.submitFeedback({
        orderId: orderId.trim().toUpperCase(),
        customerName: customerName.trim() || 'વાંચક મિત્ર',
        phone: phone.trim(),
        rating,
        favoriteTopic,
        reviewText: reviewText.trim(),
        recommendAsGift
      });

      if (res.success) {
        setSubmitted(true);
      } else {
        setError(res.message || 'પ્રતિભાવ સબમિટ કરવામાં સમસ્યા આવી છે.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'પ્રતિભાવ સબમિટ કરતી વખતે કોઈ ખામી સર્જાઈ છે.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const activeRating = hoverRating || rating;

  if (submitted) {
    return (
      <div className="bg-white rounded-3xl p-8 sm:p-12 shadow-xl border border-stone-100 text-center max-w-xl mx-auto animate-fade-in">
        <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-6">
          <CheckCircleIcon className="w-9 h-9" />
        </div>

        <span className="inline-block text-xs font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full mb-3">
          પ્રતિભાવ પ્રાપ્ત થયો • Feedback Received
        </span>

        <h2 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 mb-3">
          હૃદયપૂર્વક આભાર!
        </h2>
        <p className="text-stone-600 font-gujarati text-sm sm:text-base leading-relaxed mb-6">
          {customerName ? `${customerName}, ` : ''}પુસ્તક <strong className="font-serif">"એક દૂજે કે લિયે"</strong> વિશે તમારો અમૂલ્ય પ્રતિભાવ આપવા બદલ લેખક મનીષ વઘાસિયા અને અમારી સમગ્ર ટીમ વતી આપનો ખૂબ ખૂબ આભાર.
        </p>
        <p className="text-xs text-stone-500 mb-8 font-sans">
          Your feedback helps young Gujarati couples find inspiration and build stronger, happier relationships.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/book"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-stone-900 text-white font-medium hover:bg-stone-800 transition shadow-sm text-sm"
          >
            <BookOpenIcon className="w-4 h-4" />
            પુસ્તક પેજ જુઓ (Book Details)
          </Link>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-stone-100 text-stone-800 font-medium hover:bg-stone-200 transition text-sm"
          >
            મુખ્ય પેજ પર જાઓ (Home)
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-10 shadow-xl border border-stone-100 max-w-2xl mx-auto">
      <div className="text-center pb-6 border-b border-stone-100 mb-8">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-700 bg-rose-50 px-3 py-1 rounded-full mb-3">
          <SparklesIcon className="w-3.5 h-3.5" />
          વાંચક પ્રતિભાવ ફોર્મ • Reader Experience
        </span>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900">
          પુસ્તક પ્રતિભાવ ફોર્મ
        </h1>
        <p className="text-stone-600 text-sm mt-1.5 font-gujarati">
          "એક દૂજે કે લિયે" વાંચ્યા પછી તમારા વિચારો અને અનુભવ જણાવો
        </p>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Star Rating */}
        <div className="bg-stone-50/70 p-5 rounded-2xl border border-stone-200/60 text-center">
          <label className="block text-sm font-semibold text-stone-800 mb-1 font-gujarati">
            તમારો એકંદર રેટિંગ આપો <span className="text-rose-600">*</span>
          </label>
          <p className="text-xs text-stone-500 mb-4 font-sans">
            How would you rate the book & its impact on you?
          </p>

          <div className="flex items-center justify-center gap-2 my-2">
            {[1, 2, 3, 4, 5].map((starVal) => {
              const isFilled = starVal <= activeRating;
              return (
                <button
                  type="button"
                  key={starVal}
                  onClick={() => setRating(starVal)}
                  onMouseEnter={() => setHoverRating(starVal)}
                  onMouseLeave={() => setHoverRating(null)}
                  className="p-1.5 transition-transform hover:scale-125 focus:outline-none"
                  aria-label={`Rate ${starVal} out of 5 stars`}
                >
                  <StarIcon
                    className={`w-9 h-9 transition-colors ${
                      isFilled ? 'text-amber-400' : 'text-stone-200'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="text-sm font-medium text-stone-700 mt-2 min-h-[22px]">
            {RATING_LABELS[activeRating] && (
              <span>
                <strong className="text-amber-600 font-serif">{activeRating} / 5</strong> —{' '}
                {RATING_LABELS[activeRating].guj} ({RATING_LABELS[activeRating].en})
              </span>
            )}
          </div>
        </div>

        {/* Favorite Topic */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700 mb-2 font-gujarati">
            કયો વિષય / પ્રકરણ તમને સૌથી વધુ સ્પર્શી ગયું?
          </label>
          <select
            value={favoriteTopic}
            onChange={(e) => setFavoriteTopic(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white text-stone-800 text-sm"
          >
            {TOPIC_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        {/* Review / Experience Text */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700 mb-2 font-gujarati">
            તમારો પ્રતિભાવ અને અનુભવ <span className="text-rose-600">*</span>
          </label>
          <textarea
            required
            rows={4}
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            placeholder="આ પુસ્તકે તમારા સંબંધ, વિચારસરણી કે દાંપત્યજીવનમાં શું બદલાવ લાવ્યો? અન્ય મિત્રો માટે તમારી ટિપ્પણી..."
            className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-rose-500 text-stone-800 text-sm resize-none font-gujarati leading-relaxed"
          />
          <p className="text-xs text-stone-400 mt-1">
            ઓછામાં ઓછા ૧૦ અક્ષર લખો (Minimum 10 characters).
          </p>
        </div>

        {/* Recommendation as Gift */}
        <div className="bg-stone-50/70 p-4 rounded-xl border border-stone-200/60">
          <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700 mb-2 font-gujarati">
            શું તમે આ પુસ્તક નવદંપતી કે મિત્રોને ભેટ આપવા ભલામણ કરશો?
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              { id: 'yes_definitely', guj: 'હા, ૧૦૦% ચોક્કસ', en: 'Yes, definitely' },
              { id: 'wedding_gift', guj: 'લગ્નની શ્રેષ્ઠ ભેટ', en: 'Best wedding gift' },
              { id: 'maybe', guj: 'કદાચ / Maybe', en: 'Maybe' }
            ].map((item) => (
              <label
                key={item.id}
                className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition text-xs font-medium ${
                  recommendAsGift === item.id
                    ? 'border-rose-500 bg-rose-50/60 text-rose-900'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100/50'
                }`}
              >
                <input
                  type="radio"
                  name="recommendAsGift"
                  value={item.id}
                  checked={recommendAsGift === item.id}
                  onChange={(e) => setRecommendAsGift(e.target.value)}
                  className="text-rose-600 focus:ring-rose-500"
                />
                <span>
                  <strong>{item.guj}</strong>
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* Reader Profile Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-stone-100">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              તમારું નામ (Your Name)
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="દા.ત. રોહિત પટેલ"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-stone-800 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              ગામ / શહેર (City / Town)
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="દા.ત. સુરત, અમદાવાદ, રાજકોટ"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-stone-800 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              ઓર્ડર નંબર (Order ID - જો હોય તો)
            </label>
            <input
              type="text"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value.toUpperCase())}
              placeholder="EDK-BK-XXXXX"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-stone-800 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 uppercase font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              મોબાઈલ નંબર (Mobile Number)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="૧૦ અંકનો મોબાઈલ"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-stone-800 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
        </div>

        {/* Submit Button */}
        <div className="pt-4">
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 rounded-xl bg-gradient-to-r from-rose-600 via-rose-700 to-amber-700 text-white font-medium shadow-lg hover:shadow-xl hover:from-rose-700 hover:to-amber-800 transition disabled:opacity-50 text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>સબમિટ થઈ રહ્યું છે...</span>
              </>
            ) : (
              <>
                <HeartIcon className="w-5 h-5" />
                <span>પ્રતિભાવ સબમિટ કરો (Submit Review)</span>
              </>
            )}
          </button>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-stone-400">
          <ShieldCheckIcon className="w-4 h-4 text-emerald-600" />
          <span>તમારો મોબાઈલ નંબર ગોપનીય રહેશે (Phone number is kept private)</span>
        </div>
      </form>
    </div>
  );
};

export const BookFeedbackPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-stone-50 font-sans text-stone-900 py-12 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto mb-6">
        <Link
          href="/book"
          className="inline-flex items-center gap-2 text-xs font-medium text-stone-600 hover:text-stone-900 transition"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          પુસ્તક પેજ પર પાછા જાઓ (Back to Book Page)
        </Link>
      </div>

      <Suspense
        fallback={
          <div className="bg-white rounded-3xl p-12 text-center max-w-xl mx-auto shadow-sm">
            <div className="w-8 h-8 border-2 border-stone-200 border-t-rose-600 rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs text-stone-500">લોડ થઈ રહ્યું છે...</p>
          </div>
        }
      >
        <BookFeedbackFormInner />
      </Suspense>
    </div>
  );
};

