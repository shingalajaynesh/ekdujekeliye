'use client';

import React, { useEffect, useState } from 'react';
import { activityApi, ActivityItem, ActivityProgress, ActivityState } from '@/services/activityApi';
import { AttendeeTicket } from '../types';
import { Portrait } from './PortalShared';
import { usePortalLanguage } from '../i18n/LanguageContext';
import { CheckIcon } from '@/components/Icons';

export function ActivityWorkspace({
  activity,
  ticket,
  onSaved,
  preview = false
}: {
  activity: ActivityItem;
  ticket?: AttendeeTicket;
  onSaved?: (progress: ActivityProgress) => void;
  preview?: boolean;
}) {
  const { language, t } = usePortalLanguage();
  const content = activity.userResponse?.activitySnapshot || activity;
  const rawTranslations = (content as any).translations?.[language];

  const description = rawTranslations?.description || content.description;
  const mentorNote = rawTranslations?.mentorNote || content.mentorNote;
  const steps = rawTranslations?.steps && rawTranslations.steps.length ? rawTranslations.steps : content.steps;
  const options = rawTranslations?.options && rawTranslations.options.length ? rawTranslations.options : content.options;
  const promptQuestions =
    rawTranslations?.promptQuestions && rawTranslations.promptQuestions.length
      ? rawTranslations.promptQuestions
      : content.promptQuestions;

  const [progress, setProgress] = useState<ActivityProgress>(
    activity.userResponse || {
      state: 'IN_PROGRESS',
      responses: [],
      checkedSteps: [],
      choice: null,
      planDate: '',
      elapsedSeconds: 0,
      revision: 0
    }
  );
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const complete = progress.state === 'COMPLETED';
  const targetSeconds = content.estimatedMinutes * 60;

  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const delta = Math.floor((now - last) / 1000);
      if (delta > 0) {
        last += delta * 1000;
        setProgress(p => ({
          ...p,
          elapsedSeconds: Math.min(targetSeconds, p.elapsedSeconds + delta)
        }));
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [running, targetSeconds]);

  useEffect(() => {
    if (progress.elapsedSeconds >= targetSeconds) setRunning(false);
  }, [progress.elapsedSeconds, targetSeconds]);

  const setResponse = (index: number, text: string) =>
    setProgress(p => {
      const responses = [...p.responses];
      responses[index] = text;
      return { ...p, responses };
    });

  const save = async (state: ActivityState) => {
    if (preview || !ticket) {
      setMessage(
        language === 'gu'
          ? 'ફક્ત પ્રિવ્યુ. કોઈ નોંધ સાચવવામાં આવી નથી.'
          : language === 'hi'
          ? 'केवल पूर्वावलोकन।'
          : 'Preview only. No participation is saved.'
      );
      return;
    }
    setRunning(false);
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const r = await activityApi.respondActivity({
        activityId: activity.id,
        inquiryId: ticket.inquiryId,
        state,
        responses: progress.responses,
        checkedSteps: progress.checkedSteps,
        choice: progress.choice,
        planDate: progress.planDate,
        elapsedSeconds: progress.elapsedSeconds,
        revision: progress.revision,
        activityVersion: content.version
      });
      setProgress(r.response);
      onSaved?.(r.response);
      setMessage(
        state === 'COMPLETED'
          ? language === 'gu'
            ? 'પ્રવૃત્તિ પૂર્ણ થઈ! તમારી પ્રગતિ સચવાઈ ગઈ છે.'
            : language === 'hi'
            ? 'गतिविधि पूर्ण हुई! आपकी प्रगति सहेज ली गई है।'
            : 'Activity completed. Your progress is saved.'
          : language === 'gu'
          ? 'પ્રગતિ સચવાઈ ગઈ છે.'
          : language === 'hi'
          ? 'प्रगति सहेज ली गई है।'
          : 'Progress saved.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save. Your input is still here.');
    } finally {
      setSaving(false);
    }
  };

  const remaining = Math.max(0, targetSeconds - progress.elapsedSeconds);

  return (
    <div className="space-y-6 text-stone-800">
      {/* Description */}
      <p className="text-stone-700 text-sm sm:text-base leading-relaxed">{description}</p>

      {/* Mentor Note */}
      {mentorNote && (
        <div className="p-5 bg-amber-50/80 border border-amber-200/80 rounded-2xl space-y-1">
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-900 block">
            {language === 'gu' ? 'ટીમ તરફથી ખાસ સંદેશ' : language === 'hi' ? 'आयोजक टीम का संदेश' : 'A note from the event team'}
          </span>
          <p className="text-sm text-stone-700 leading-relaxed font-normal">{mentorNote}</p>
        </div>
      )}

      {activity.userResponse?.activitySnapshot && activity.userResponse.activityVersion !== activity.version && (
        <p className="text-xs text-stone-500 italic">
          {language === 'gu' ? 'તમે શરૂ કરેલ સંસ્કરણ ચાલુ રાખી રહ્યા છો.' : 'You are continuing the edition you started.'}
        </p>
      )}

      <fieldset disabled={complete || saving} className="space-y-5 border-0 p-0 m-0">
        {/* TASK / JOURNEY Steps */}
        {['TASK', 'JOURNEY'].includes(content.type) && (
          <div className="space-y-2.5">
            {steps.map((step: string, i: number) => {
              const isChecked = progress.checkedSteps.includes(i);
              return (
                <label
                  key={i}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${
                    isChecked
                      ? 'bg-rose-50/60 border-rose-200 text-rose-950 font-semibold'
                      : 'bg-stone-50/50 border-stone-200 hover:bg-stone-50 text-stone-800'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={e =>
                      setProgress(p => ({
                        ...p,
                        checkedSteps: e.target.checked
                          ? [...p.checkedSteps, i]
                          : p.checkedSteps.filter(n => n !== i)
                      }))
                    }
                    className="mt-1 w-4 h-4 rounded text-rose-600 focus:ring-rose-500 border-stone-300"
                  />
                  <span className="text-sm leading-relaxed">{step}</span>
                </label>
              );
            })}
          </div>
        )}

        {/* TIMER */}
        {content.type === 'TIMER' && (
          <div className="bg-stone-50/70 border border-stone-200/80 rounded-2xl p-6 text-center space-y-4">
            <span className="text-xs font-bold text-amber-800 uppercase tracking-wider block">
              {progress.elapsedSeconds < targetSeconds / 2
                ? language === 'gu'
                  ? 'પહેલો સાંભળવાનો વારો'
                  : 'First listening turn'
                : language === 'gu'
                ? 'હવે પાર્ટનરનો વારો'
                : 'Switch roles for the second turn'}
            </span>
            <div className="text-5xl sm:text-6xl font-extrabold text-stone-900 tracking-tight font-mono">
              {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
            </div>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setRunning(!running)}
                disabled={remaining === 0}
                className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold rounded-xl text-xs uppercase tracking-wider shadow-md shadow-rose-600/20"
              >
                {running ? 'Pause timer' : 'Start timer'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setProgress(p => ({ ...p, elapsedSeconds: 0 }));
                }}
                className="px-4 py-2.5 bg-white hover:bg-stone-50 text-stone-700 font-bold border border-stone-200 rounded-xl text-xs uppercase tracking-wider"
              >
                Reset
              </button>
            </div>
            <p className="text-xs text-stone-500">
              {language === 'gu' ? 'એકબીજાને ધ્યાનથી સાંભળો. કોઈ ઓડિયો રેકોર્ડ થતો નથી.' : 'Give each other time to speak. No audio is recorded.'}
            </p>
          </div>
        )}

        {/* DATE PLAN */}
        {content.type === 'DATE' && (
          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold text-stone-700 uppercase tracking-wider block mb-1.5">
                {language === 'gu' ? 'આપણો પ્લાન' : 'Our plan together'}
              </label>
              <textarea
                maxLength={4000}
                rows={4}
                value={progress.responses[0] || ''}
                onChange={e => setResponse(0, e.target.value)}
                placeholder="Write something special you would love to do together..."
                className="w-full p-3.5 rounded-xl border border-stone-200 bg-stone-50/50 text-stone-900 text-sm focus:border-rose-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-stone-700 uppercase tracking-wider block mb-1.5">
                {language === 'gu' ? 'પ્લાન તારીખ (વૈકલ્પિક)' : 'Planned date (optional)'}
              </label>
              <input
                type="date"
                value={progress.planDate}
                onChange={e => setProgress(p => ({ ...p, planDate: e.target.value }))}
                className="px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50/50 text-stone-900 text-sm focus:border-rose-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* MEMORY */}
        {content.type === 'MEMORY' && ticket && (
          <div className="max-w-sm mx-auto">
            <Portrait src={ticket.couplePhoto} name={ticket.coupleName} />
          </div>
        )}

        {/* CHOICE */}
        {content.type === 'CHOICE' && (
          <div className="space-y-2.5">
            <span className="text-xs font-bold text-stone-700 uppercase tracking-wider block mb-1">
              {language === 'gu' ? 'સાથે પસંદ કરો' : 'Choose together'}
            </span>
            {options.map((option: string, i: number) => {
              const isSelected = progress.choice === i;
              return (
                <label
                  key={i}
                  className={`flex items-center gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-rose-50/60 border-rose-200 text-rose-950 font-bold'
                      : 'bg-stone-50/50 border-stone-200 hover:bg-stone-50 text-stone-800'
                  }`}
                >
                  <input
                    type="radio"
                    name={'choice-' + activity.id}
                    checked={isSelected}
                    onChange={() => setProgress(p => ({ ...p, choice: i }))}
                    className="w-4 h-4 text-rose-600 focus:ring-rose-500 border-stone-300"
                  />
                  <span className="text-sm">{option}</span>
                </label>
              );
            })}
          </div>
        )}

        {/* REFLECTION PROMPTS */}
        {content.type === 'REFLECTION' && (
          <div className="space-y-4">
            {promptQuestions.map((q: string, i: number) => (
              <div key={i} className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800 uppercase tracking-wider block">
                  {q}
                </label>
                <textarea
                  maxLength={4000}
                  rows={3}
                  value={progress.responses[i] || ''}
                  onChange={e => setResponse(i, e.target.value)}
                  className="w-full p-3.5 rounded-xl border border-stone-200 bg-stone-50/50 text-stone-900 text-sm focus:border-rose-500 focus:bg-white focus:outline-none"
                />
              </div>
            ))}
          </div>
        )}

        {/* GENERAL NOTE */}
        {!['DATE', 'REFLECTION'].includes(content.type) && (
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700 uppercase tracking-wider block">
              {language === 'gu' ? 'યાદ રાખવા જેવી નોંધ (વૈકલ્પિક)' : 'A note to remember (optional)'}
            </label>
            <textarea
              maxLength={4000}
              rows={3}
              value={progress.responses[0] || ''}
              onChange={e => setResponse(0, e.target.value)}
              placeholder="You can complete this activity without writing a note..."
              className="w-full p-3.5 rounded-xl border border-stone-200 bg-stone-50/50 text-stone-900 text-sm focus:border-rose-500 focus:bg-white focus:outline-none"
            />
          </div>
        )}
      </fieldset>

      {/* Error or Message */}
      {error && <p className="text-xs font-bold text-rose-700">{error}</p>}
      {message && <p className="text-xs font-bold text-emerald-700">{message}</p>}

      {/* Actions */}
      {complete ? (
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold tracking-wide">
          <CheckIcon className="w-4 h-4 text-emerald-600" />
          <span>{t.common.completedBadge}</span>
          {progress.completedAt && (
            <span className="text-emerald-600 font-normal">
              &bull; {new Date(progress.completedAt).toLocaleDateString('en-IN')}
            </span>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => save('COMPLETED')}
            className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider shadow-md shadow-rose-600/20 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Mark complete'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => save('IN_PROGRESS')}
            className="px-4 py-2.5 bg-white hover:bg-stone-50 disabled:opacity-50 text-stone-700 font-bold border border-stone-200 rounded-xl text-xs uppercase tracking-wider cursor-pointer"
          >
            Save progress
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => save('PAUSED')}
            className="text-xs font-bold text-stone-500 hover:text-stone-800 uppercase tracking-wider px-2"
          >
            Pause
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => save('SKIPPED')}
            className="text-xs font-bold text-stone-400 hover:text-stone-700 uppercase tracking-wider px-2"
          >
            Skip for now
          </button>
        </div>
      )}
    </div>
  );
}
