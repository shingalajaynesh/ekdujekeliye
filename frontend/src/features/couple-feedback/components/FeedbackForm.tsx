'use client';

import React, { FormEvent } from 'react';
import { RecommendLevel } from '../types';
import { TAKEAWAY_OPTIONS, CONNECTION_OPTIONS } from '../constants';
import { StarRatingPicker } from './StarRatingPicker';
import { CheckIcon, ShieldCheckIcon } from '../../../components/Icons';

interface FeedbackFormProps {
  overallRating: number;
  setOverallRating: (v: number) => void;
  connectionRating: string;
  setConnectionRating: (v: string) => void;
  selectedTakeaways: string[];
  toggleTakeaway: (id: string) => void;
  venueRating: number;
  setVenueRating: (v: number) => void;
  recommendLevel: RecommendLevel | '';
  setRecommendLevel: (v: RecommendLevel) => void;
  feedbackText: string;
  setFeedbackText: (v: string) => void;
  isTestimonialAllowed: boolean;
  setIsTestimonialAllowed: (v: boolean) => void;
  submitting: boolean;
  handleSubmit: (e: FormEvent) => void;
}

export function FeedbackForm({
  overallRating,
  setOverallRating,
  connectionRating,
  setConnectionRating,
  selectedTakeaways,
  toggleTakeaway,
  venueRating,
  setVenueRating,
  recommendLevel,
  setRecommendLevel,
  feedbackText,
  setFeedbackText,
  isTestimonialAllowed,
  setIsTestimonialAllowed,
  submitting,
  handleSubmit
}: FeedbackFormProps) {
  return (
    <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
      {/* Introduction Note */}
      <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 text-stone-800 text-xs leading-relaxed space-y-1">
        <span className="font-extrabold text-amber-950 block">પ્રિય દંપતી (Dear Couple),</span>
        <p className="text-stone-700">
          સેમિનારમાં તમારી ઉપસ્થિતિ અમારા માટે ગૌરવપૂર્ણ હતી. તમારા સાચા અનુભવો શેર કરવા માટે માત્ર ૨ મિનિટ ફાળવો, જેથી અમે આ સેવાને વધુ ઉત્કૃષ્ટ બનાવી શકીએ.
        </p>
      </div>

      {/* Question 1: Overall Experience */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-rose-900 text-white font-bold text-xs flex items-center justify-center">
            1
          </span>
          <span className="text-sm font-bold text-stone-900">
            Overall Seminar Experience (સમગ્ર સેમિનારનો અનુભવ) <span className="text-rose-700">*</span>
          </span>
        </div>

        <StarRatingPicker
          value={overallRating}
          onChange={setOverallRating}
          title="How would you rate the seminar overall?"
          gujTitle="આ સેમિનાર તમારા માટે કેવો રહ્યો?"
        />
      </div>

      {/* Question 2: Relationship Connection Card */}
      <div className="space-y-2 pt-2">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-rose-900 text-white font-bold text-xs flex items-center justify-center">
            2
          </span>
          <span className="text-sm font-bold text-stone-900">
            Marital Connection &amp; Impact (સંબંધ પર પ્રભાવ) <span className="text-stone-400 font-medium text-xs">(Optional)</span>
          </span>
        </div>
        <p className="text-xs text-stone-600 pl-8">
          સેમિનાર પછી આપના દાંપત્યજીવનમાં કેવો અનુભવ થાય છે? (How do you feel about your bond?)
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          {CONNECTION_OPTIONS.map((opt) => {
            const isSelected = connectionRating === opt.id;
            return (
              <div
                key={opt.id}
                onClick={() => setConnectionRating(opt.id)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer text-left space-y-1 ${
                  isSelected
                    ? 'bg-rose-50/80 border-rose-800 ring-1 ring-rose-800 shadow-xs'
                    : 'bg-white border-stone-200 hover:border-rose-300 hover:bg-stone-50/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-xs text-stone-900">{opt.title}</span>
                  {isSelected && <CheckIcon className="w-4 h-4 text-rose-800 font-bold" />}
                </div>
                <span className="text-[11px] font-semibold text-rose-900 block">{opt.guj}</span>
                <p className="text-[10px] text-stone-500 leading-normal">{opt.description}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Question 3: Key Takeaways (Multi-Select Chips) */}
      <div className="space-y-2 pt-2">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-rose-900 text-white font-bold text-xs flex items-center justify-center">
            3
          </span>
          <span className="text-sm font-bold text-stone-900">
            Key Takeaways (તમને સૌથી વધુ શું સ્પર્શી ગયું?) <span className="text-stone-400 font-medium text-xs">(Optional)</span>
          </span>
        </div>
        <p className="text-xs text-stone-600 pl-8">
          Select topics that resonated most with you (તમારા મનપસંદ વિષયો પસંદ કરો):
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          {TAKEAWAY_OPTIONS.map((item) => {
            const isChecked = selectedTakeaways.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleTakeaway(item.id)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  isChecked
                    ? 'bg-rose-50/90 border-rose-800 text-rose-950 font-bold shadow-2xs'
                    : 'bg-stone-50 border-stone-200 text-stone-700 hover:border-rose-300'
                }`}
              >
                <div>
                  <span className="text-xs block font-bold">{item.label}</span>
                  <span className="text-[10px] text-stone-500">{item.guj}</span>
                </div>
                <div
                  className={`w-5 h-5 rounded-md flex items-center justify-center border flex-shrink-0 ${
                    isChecked
                      ? 'bg-rose-800 border-rose-800 text-white'
                      : 'border-stone-300 bg-white'
                  }`}
                >
                  {isChecked && <CheckIcon className="w-3.5 h-3.5" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Question 4: Venue & Hospitality Ratings */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-rose-900 text-white font-bold text-xs flex items-center justify-center">
            4
          </span>
          <span className="text-sm font-bold text-stone-900">
            Venue &amp; Hospitality (સ્થળ અને વ્યવસ્થા) <span className="text-rose-700">*</span>
          </span>
        </div>

        <div className="space-y-3">
          <StarRatingPicker
            value={venueRating}
            onChange={setVenueRating}
            title="Venue, Seating & Hospitality Ambience"
            gujTitle="હોલ, બેઠક વ્યવસ્થા અને વાતાવરણ"
          />
        </div>
      </div>

      {/* Question 5: Net Promoter Score / Recommendation */}
      <div className="space-y-2 pt-2">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-rose-900 text-white font-bold text-xs flex items-center justify-center">
            5
          </span>
          <span className="text-sm font-bold text-stone-900">Recommendation (ભલામણ) <span className="text-rose-700">*</span></span>
        </div>
        <p className="text-xs text-stone-600 pl-8">
          શું આપ અન્ય યુગલોને આ સેમિનારમાં જોડાવા ભલામણ કરશો? (Would you recommend this seminar to others?)
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          {[
            { id: 'DEFINITELY', title: 'Definitely Yes!', guj: 'ચોક્કસપણે ભલામણ કરીશું' },
            { id: 'YES', title: 'Yes, Helpful', guj: 'હા, સારો અનુભવ હતો' },
            { id: 'NEUTRAL', title: 'Neutral / Needs Work', guj: 'સામાન્ય / સુધારા જરૂરી' }
          ].map((rec) => {
            const isRecSelected = recommendLevel === rec.id;
            return (
              <button
                key={rec.id}
                type="button"
                onClick={() => setRecommendLevel(rec.id as RecommendLevel)}
                className={`p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                  isRecSelected
                    ? 'bg-rose-900 border-rose-900 text-white shadow-xs font-bold'
                    : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100 font-medium'
                }`}
              >
                <span className="text-xs block font-bold">{rec.title}</span>
                <span
                  className={`text-[10px] block mt-0.5 ${
                    isRecSelected ? 'text-rose-100' : 'text-stone-500'
                  }`}
                >
                  {rec.guj}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Question 6: Personal Thoughts & Highlights */}
      <div className="space-y-2 pt-2">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-rose-900 text-white font-bold text-xs flex items-center justify-center">
            6
          </span>
          <span className="text-sm font-bold text-stone-900">
            Heartfelt Thoughts or Special Moments (આપના વિચારો)
          </span>
        </div>
        <p className="text-xs text-stone-500 pl-8">
          Any memorable quote, touching moment, or message for the team (Optional):
        </p>

        <div className="pl-8 space-y-3">
          <textarea
            rows={3}
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
            placeholder="સેમિનારની કઈ વાત તમને સૌથી વધુ સ્પર્શી ગઈ? અથવા કોઈ સૂચન હોય તો અહીં લખો..."
            className="w-full bg-[#FAF9F5] border border-stone-300 rounded-2xl p-3.5 text-xs text-stone-900 placeholder:text-stone-400 focus:bg-white focus:border-rose-800 focus:outline-none focus:ring-1 focus:ring-rose-800 transition-all leading-relaxed"
          />

          {/* Testimonial Consent Checkbox - explicit opt-in, unticked by default */}
          <label className="flex items-start gap-2.5 p-3.5 bg-rose-50/50 hover:bg-rose-50/80 rounded-2xl border border-rose-200/80 cursor-pointer transition-all">
            <input
              type="checkbox"
              checked={isTestimonialAllowed}
              onChange={(e) => setIsTestimonialAllowed(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded text-rose-800 focus:ring-rose-800 border-rose-300 accent-rose-800 cursor-pointer"
            />
            <span className="text-xs text-stone-700 leading-snug select-none">
              <span className="font-semibold text-rose-950 block mb-0.5">
                અમારા પ્રતિભાવને અન્ય દંપતીઓની પ્રેરણા માટે વેબસાઇટ પર મૂકવા માટે અમારી સંમતિ છે.
              </span>
              <span className="text-stone-500 text-[11px] block font-normal">
                (Permission to publish our feedback on the Ek Duje Ke Liye website to inspire newlywed couples.)
              </span>
            </span>
          </label>
        </div>
      </div>

      {/* Submit Button */}
      <div className="pt-4 border-t border-stone-200">
        <button
          type="submit"
          disabled={submitting}
          className="w-full py-4 px-6 bg-gradient-to-r from-rose-800 via-rose-800 to-rose-900 hover:from-rose-900 hover:to-stone-900 active:scale-[0.99] text-white font-serif font-black rounded-2xl shadow-xl shadow-rose-950/20 text-sm sm:text-base flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
        >
          <span>
            {submitting ? 'પ્રતિભાવ સબમિટ થઈ રહ્યો છે...' : 'Submit Your Feedback (પ્રતિભાવ મોકલો)'}
          </span>
          <CheckIcon className="w-5 h-5" />
        </button>
        <p className="text-[10px] text-stone-400 text-center mt-2 font-medium flex items-center justify-center gap-1">
          <ShieldCheckIcon className="w-3.5 h-3.5 text-stone-400" />
          <span>Your response is treated with utmost respect and privacy by Ek Duje Ke Liye.</span>
        </p>
      </div>
    </form>
  );
}
