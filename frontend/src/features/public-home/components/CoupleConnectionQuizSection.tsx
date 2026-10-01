'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  SparklesIcon,
  CheckIcon,
  ArrowRightIcon,
  HeartHandshakeIcon,
  TicketIcon
} from '../../../components/Icons';

interface QuizQuestion {
  id: number;
  titleEn: string;
  titleGu: string;
  options: {
    labelEn: string;
    labelGu: string;
    points: number;
  }[];
}

const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    titleEn: 'Daily Connection & Quality Time',
    titleGu: 'તમે અને તમારા જીવનસાથી મોબાઇલ કે કામના વિક્ષેપ વિના કેટલી વાર દિલ ખોલીને વાત કરો છો?',
    options: [
      {
        labelEn: 'Every single day (20+ minutes of meaningful conversation)',
        labelGu: 'દરરોજ ઓછામાં ઓછી ૨૦-૩૦ મિનિટ દિલથી વાત કરીએ છીએ',
        points: 3
      },
      {
        labelEn: 'Only on weekends or when we go out together',
        labelGu: 'માત્ર વીકેન્ડ કે ક્યાંક બહાર જઈએ ત્યારે જ સમય મળે છે',
        points: 2
      },
      {
        labelEn: 'Rarely — busy routine and responsibilities leave little time',
        labelGu: 'ભાગ્યે જ — રોજિંદી દોડધામ અને કામમાં સમય જ નથી રહેતો',
        points: 1
      }
    ]
  },
  {
    id: 2,
    titleEn: 'Resolving Misunderstandings & Disagreements',
    titleGu: 'જ્યારે નાની-મોટી તકરાર કે મતભેદ થાય, ત્યારે તેનું નિવારણ કેવી રીતે થાય છે?',
    options: [
      {
        labelEn: 'We talk calmly, listen to each other, and forgive quickly',
        labelGu: 'શાંતિથી એકબીજાની વાત સાંભળીને તરત જ સમાધાન લાવીએ છીએ',
        points: 3
      },
      {
        labelEn: 'We stay quiet or give silent treatment for 1-2 days before moving on',
        labelGu: 'એકાદ-બે દિવસનું મૌન કે નારાજગી રહે છે, પછી ધીમે-ધીમે સામાન્ય થાય છે',
        points: 2
      },
      {
        labelEn: 'Small arguments often linger and turn into recurring friction',
        labelGu: 'નાની વાત પણ ખેંચાય છે અને જૂની વાતો ફરી તાજી થઈ જાય છે',
        points: 1
      }
    ]
  },
  {
    id: 3,
    titleEn: 'Romance, Spark & Lifelong Friendship',
    titleGu: 'શું તમારા સંબંધમાં આજે પણ શરૂઆતના દિવસો જેવો સ્નેહ, રોમાન્સ અને સાચી મિત્રતા અનુભવાય છે?',
    options: [
      {
        labelEn: 'Yes, our romance, mutual respect, and friendship grow stronger each year',
        labelGu: 'હા, અમારો પ્રેમ અને પરસ્પર આદર સમય સાથે વધુ ગાઢ બન્યો છે',
        points: 3
      },
      {
        labelEn: 'We love each other, but family duties have turned our bond into routine',
        labelGu: 'પ્રેમ છે, પરંતુ ઘર-પરિવારની જવાબદારીઓમાં જીવન યાંત્રિક બની ગયું છે',
        points: 2
      },
      {
        labelEn: 'We often feel more like busy roommates managing life together',
        labelGu: 'એકબીજા સાથે સમય વિતાવવા કરતાં જવાબદારીઓ નિભાવવામાં જ દિવસો નીકળી જાય છે',
        points: 1
      }
    ]
  }
];

export function CoupleConnectionQuizSection() {
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<number[]>([]);
  const [isCalculating, setIsCalculating] = useState<boolean>(false);

  const handleSelectOption = (points: number) => {
    const updated = [...selectedAnswers, points];
    setSelectedAnswers(updated);

    if (currentStep < QUIZ_QUESTIONS.length - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      setIsCalculating(true);
      setTimeout(() => {
        setIsCalculating(false);
        setCurrentStep(QUIZ_QUESTIONS.length);
      }, 500);
    }
  };

  const handleReset = () => {
    setSelectedAnswers([]);
    setCurrentStep(0);
    setIsCalculating(false);
  };

  // Calculate score
  const totalPoints = selectedAnswers.reduce((sum, p) => sum + p, 0);
  const maxPoints = QUIZ_QUESTIONS.length * 3;
  const scorePercent = Math.round((totalPoints / maxPoints) * 100);

  let harmonyCategory = {
    title: 'Good Foundation • Ready for Deeper Intimacy',
    titleGu: 'પ્રેમનો મજબૂત પાયો • સંબંધને નવા ઉમંગની જરૂર',
    color: 'text-rose-600',
    bg: 'bg-rose-50',
    border: 'border-rose-200',
    descriptionGu:
      'તમારા દાંપત્યજીવનમાં પ્રેમ અને આદર છે, પરંતુ રોજિંદી વ્યસ્તતા અને પારિવારિક જવાબદારીઓ વચ્ચે મધુર સંવાદ ધીમો પડી ગયો છે. Ek Duje Ke Liye સેમિનારમાં મનીષ વાઘાસિયાના વ્યવહારુ માર્ગદર્શનથી તમારા સંબંધમાં શરૂઆતના દિવસો જેવો રોમાન્સ અને ઊંડી મિત્રતા ફરી જીવંત થશે.',
    descriptionEn:
      'Your marriage has a wonderful foundation of mutual care, but the natural demands of routine have reduced your dedicated couple time. Ek Duje Ke Liye provides practical emotional tools to revive that spark.'
  };

  if (scorePercent >= 85) {
    harmonyCategory = {
      title: 'Strong Bond • Ready to Experience Grand Elevation',
      titleGu: 'ગાઢ પ્રેમ અને અખૂટ વિશ્વાસ • સંબંધનું ઉત્કૃષ્ટ સ્તર',
      color: 'text-amber-600',
      bg: 'bg-amber-50',
      border: 'border-amber-200',
      descriptionGu:
        'તમે બંને એકબીજાને ખૂબ પ્રેમ અને આદર આપો છો. સુરતમાં યોજાનાર ૩,૩૫૦ કપલ્સના ઐતિહાસિક વર્લ્ડ રેકોર્ડ ગ્રાન્ડ ફિનાલેમાં ભાગ લઈને તમારા પ્રેમને એક યાદગાર જીવનભરની ભેટ આપો!',
      descriptionEn:
        'You share exceptional understanding. Join 3,350 couples at our historic Guinness World Records Grand Finale to celebrate and elevate your partnership to a lifetime milestone.'
    };
  } else if (scorePercent <= 50) {
    harmonyCategory = {
      title: 'Crucial Opportunity • Time to Reconnect & Heal',
      titleGu: 'સંબંધને નવું જીવન આપવાનો સોનેરી અવસર',
      color: 'text-rose-700',
      bg: 'bg-rose-50',
      border: 'border-rose-300',
      descriptionGu:
        'નાની-નાની વાતોમાં મતભેદ અને વાતચીતનો અભાવ તમારા સંબંધમાં અંતર વધારી રહ્યો છે. આ સેમિનાર તમને શાંતિથી સંવાદ કરવાની, એકબીજાની લાગણીઓને સમજવાની અને જૂની કડવાશ ભૂલીને નવેસરથી પ્રેમ કરવાની કળા શીખવશે.',
      descriptionEn:
        'Unspoken friction and routine distance are creating unneeded tension. Ek Duje Ke Liye provides the safe, heart-to-heart space you need to rebuild closeness and understanding.'
    };
  }

  const isCompleted = currentStep >= QUIZ_QUESTIONS.length;
  const currentQuestion = QUIZ_QUESTIONS[currentStep];

  return (
    <section id="quiz" className="relative z-10 py-12 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
      <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-stone-200/90 shadow-sm p-6 sm:p-10 md:p-12 relative overflow-hidden text-center sm:text-left">
        {/* Subtle Ambient Radial Glow */}
        <div
          className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-rose-100/40 blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        {/* Section Header */}
        <div className="max-w-2xl mx-auto text-center space-y-2.5 mb-8 sm:mb-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-xs font-black uppercase tracking-wider shadow-2xs">
            <SparklesIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
            <span>60-Second Interactive Couple Assessment</span>
          </div>

          <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-stone-900 tracking-tight leading-snug">
            તમારો સંબંધ કેટલો મજબૂત છે?
          </h2>

          <p className="text-stone-600 text-xs sm:text-sm font-medium leading-relaxed max-w-xl mx-auto">
            Take this quick 3-question reflection to discover your Relationship Harmony Score and see how Mr. Manish Vaghasiya can take your bond to its highest level.
          </p>
        </div>

        {/* Calculating State */}
        {isCalculating ? (
          <div className="py-16 text-center space-y-4">
            <div className="w-12 h-12 border-3 border-rose-600/20 border-t-rose-600 rounded-full animate-spin mx-auto" />
            <p className="text-sm font-bold text-stone-800">
              સંબંધનો સ્કોર ગણાઈ રહ્યો છે... (Calculating Harmony Score)
            </p>
          </div>
        ) : !isCompleted ? (
          /* Active Question Step */
          <div className="max-w-2xl mx-auto space-y-6">
            {/* Progress Header */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-stone-500">
                <span className="uppercase tracking-wider">
                  Step {currentStep + 1} of {QUIZ_QUESTIONS.length}
                </span>
                <span className="text-rose-700">
                  {currentQuestion.titleEn}
                </span>
              </div>

              {/* Progress Bar */}
              <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden">
                <div
                  className="h-full bg-rose-600 transition-all duration-300 rounded-full"
                  style={{ width: `${((currentStep + 1) / QUIZ_QUESTIONS.length) * 100}%` }}
                />
              </div>
            </div>

            {/* Question Text */}
            <div className="p-4 sm:p-5 rounded-2xl bg-stone-50 border border-stone-200/80 text-left space-y-1">
              <span className="text-xs font-bold text-rose-700 uppercase tracking-wider block">
                પ્રશ્ન {currentStep + 1}
              </span>
              <h3 className="text-base sm:text-lg font-black text-stone-900 leading-snug">
                {currentQuestion.titleGu}
              </h3>
            </div>

            {/* Options List */}
            <div className="space-y-3">
              {currentQuestion.options.map((option, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectOption(option.points)}
                  className="w-full p-4 rounded-2xl bg-white hover:bg-rose-50/40 border border-stone-200/90 hover:border-rose-400 shadow-2xs hover:shadow-xs transition-all text-left group cursor-pointer flex items-start gap-3.5"
                >
                  <span className="w-6 h-6 rounded-full border border-stone-300 group-hover:border-rose-600 group-hover:bg-rose-600 group-hover:text-white text-stone-500 font-bold text-xs flex items-center justify-center flex-shrink-0 transition-colors mt-0.5">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className="block text-sm font-extrabold text-stone-900 group-hover:text-rose-700 transition-colors leading-snug">
                      {option.labelGu}
                    </span>
                    <span className="block text-xs text-stone-500 font-normal mt-0.5 leading-snug">
                      {option.labelEn}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* Result Card */
          <div className="max-w-2xl mx-auto space-y-6 text-center animate-fade-in">
            {/* Score Ring */}
            <div className="inline-flex flex-col items-center justify-center p-6 rounded-3xl bg-gradient-to-b from-rose-50 to-white border border-rose-200 shadow-sm mx-auto min-w-[200px]">
              <span className="text-4xl sm:text-5xl font-black text-rose-700 tracking-tight">
                {scorePercent}%
              </span>
              <span className="text-xs font-black uppercase tracking-wider text-stone-700 mt-1">
                Couple Harmony Score
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full mt-2">
                <HeartHandshakeIcon className="w-3 h-3 text-amber-600" />
                {harmonyCategory.titleGu}
              </span>
            </div>

            {/* Analysis & Recommendation Box */}
            <div className="p-5 sm:p-6 rounded-2xl bg-stone-50 border border-stone-200/90 text-left space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-rose-600" />
                <h4 className="text-sm font-black text-stone-900 uppercase tracking-wider">
                  મનીષ વાઘાસિયા નું માર્ગદર્શન (Expert Recommendation)
                </h4>
              </div>

              <p className="text-xs sm:text-sm text-stone-700 leading-relaxed font-medium">
                {harmonyCategory.descriptionGu}
              </p>

              <p className="text-[11px] sm:text-xs text-stone-500 leading-relaxed font-normal pt-1 border-t border-stone-200/60">
                {harmonyCategory.descriptionEn}
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                href="/event/couple-seminar-25-october-2026"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-3.5 min-h-[48px] bg-rose-600 hover:bg-rose-700 text-white font-black text-xs sm:text-sm uppercase tracking-wider rounded-2xl shadow-xl shadow-rose-600/20 transform hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer text-center"
              >
                <TicketIcon className="w-4 h-4 flex-shrink-0" />
                <span>Book Grand Finale Passes (25 Oct Surat) &rarr;</span>
              </Link>

              <button
                type="button"
                onClick={handleReset}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-3.5 min-h-[48px] rounded-2xl bg-white hover:bg-stone-100 border border-stone-300 text-stone-700 font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer text-center"
              >
                <span>↺</span>
                <span>Retake Assessment</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
