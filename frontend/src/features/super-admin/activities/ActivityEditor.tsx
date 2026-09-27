'use client';
import { useState } from 'react';
import { ActivityItem, ActivityType, ActivityTranslation } from '@/services/activityApi';
import { Program } from '@/types/event';
import { ActivityWorkspace } from '@/features/attendee-portal/components/ActivityWorkspace';
import { LanguageProvider } from '@/features/attendee-portal/i18n/LanguageContext';
import { SupportedLanguage } from '@/features/attendee-portal/i18n/translations';

const types: ActivityType[] = ['TASK', 'TIMER', 'DATE', 'APPRECIATION', 'MEMORY', 'CHOICE', 'JOURNEY', 'REFLECTION'];

type EditorLang = 'en' | 'gu' | 'hi';

export function ActivityEditor({ activity, events, onSave, onClose, busy }: { activity: ActivityItem; events: Program[]; onSave: (data: Partial<ActivityItem>) => Promise<void>; onClose: () => void; busy: boolean }) {
  const [form, setForm] = useState<ActivityItem>({
    ...activity,
    translations: {
      gu: {
        title: activity.translations?.gu?.title || '',
        description: activity.translations?.gu?.description || '',
        mentorNote: activity.translations?.gu?.mentorNote || '',
        steps: activity.translations?.gu?.steps || [],
        options: activity.translations?.gu?.options || [],
        promptQuestions: activity.translations?.gu?.promptQuestions || [],
      },
      hi: {
        title: activity.translations?.hi?.title || '',
        description: activity.translations?.hi?.description || '',
        mentorNote: activity.translations?.hi?.mentorNote || '',
        steps: activity.translations?.hi?.steps || [],
        options: activity.translations?.hi?.options || [],
        promptQuestions: activity.translations?.hi?.promptQuestions || [],
      }
    }
  });

  const [activeLang, setActiveLang] = useState<EditorLang>('en');
  const [preview, setPreview] = useState(false);
  const [previewLang, setPreviewLang] = useState<SupportedLanguage>('gu');

  const set = <K extends keyof ActivityItem>(key: K, value: ActivityItem[K]) => setForm(p => ({ ...p, [key]: value }));

  const setTranslation = <K extends keyof ActivityTranslation>(lang: 'gu' | 'hi', key: K, value: ActivityTranslation[K]) => {
    setForm(p => ({
      ...p,
      translations: {
        ...p.translations,
        [lang]: {
          ...(p.translations?.[lang] || {}),
          [key]: value
        }
      }
    }));
  };

  const listKey = form.type === 'CHOICE' ? 'options' : form.type === 'REFLECTION' ? 'promptQuestions' : 'steps';

  const payload = () => {
    const { title, description, type, targetAudience, category, estimatedMinutes, mentorNote, eventId, sortOrder, publicationStatus, version, availableFrom, availableUntil, translations } = form;
    const cleanList = (arr?: string[]) => (arr || []).map(s => s.trim()).filter(Boolean);

    return {
      title,
      description,
      type,
      targetAudience,
      category,
      estimatedMinutes,
      mentorNote,
      eventId: eventId === 'all' ? '' : eventId,
      sortOrder,
      publicationStatus,
      version,
      availableFrom,
      availableUntil,
      steps: cleanList(form.steps),
      options: cleanList(form.options),
      promptQuestions: cleanList(form.promptQuestions),
      translations: {
        gu: {
          title: translations?.gu?.title?.trim() || '',
          description: translations?.gu?.description?.trim() || '',
          mentorNote: translations?.gu?.mentorNote?.trim() || '',
          steps: cleanList(translations?.gu?.steps),
          options: cleanList(translations?.gu?.options),
          promptQuestions: cleanList(translations?.gu?.promptQuestions),
        },
        hi: {
          title: translations?.hi?.title?.trim() || '',
          description: translations?.hi?.description?.trim() || '',
          mentorNote: translations?.hi?.mentorNote?.trim() || '',
          steps: cleanList(translations?.hi?.steps),
          options: cleanList(translations?.hi?.options),
          promptQuestions: cleanList(translations?.hi?.promptQuestions),
        }
      }
    };
  };

  const dateValue = (value?: string | null) => value ? new Date(new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';

  return (
    <section className="portal-panel portal-stack">
      <div className="portal-row">
        <div>
          <h2>{activity.id ? 'Edit Activity & Quizzes' : 'Create New Activity'}</h2>
          <p className="portal-muted" style={{ fontSize: '0.875rem', margin: '0.25rem 0 0' }}>
            Support dynamic couple content in English, Gujarati (ગુજરાતી), and Hindi (हिन्दी).
          </p>
        </div>
        <button className="portal-link" disabled={busy} onClick={onClose}>Close editor</button>
      </div>

      {/* Language Switcher Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--portal-border)', paddingBottom: '0.75rem', marginTop: '0.5rem' }}>
        <button
          type="button"
          onClick={() => setActiveLang('en')}
          style={{
            padding: '0.5rem 1rem',
            borderRadius: '9999px',
            border: activeLang === 'en' ? '2px solid var(--portal-primary)' : '1px solid var(--portal-border)',
            background: activeLang === 'en' ? 'rgba(136, 19, 55, 0.08)' : 'transparent',
            fontWeight: activeLang === 'en' ? 600 : 400,
            cursor: 'pointer',
            fontSize: '0.875rem'
          }}
        >
          English (Default)
        </button>
        <button
          type="button"
          onClick={() => setActiveLang('gu')}
          style={{
            padding: '0.5rem 1rem',
            borderRadius: '9999px',
            border: activeLang === 'gu' ? '2px solid var(--portal-primary)' : '1px solid var(--portal-border)',
            background: activeLang === 'gu' ? 'rgba(136, 19, 55, 0.08)' : 'transparent',
            fontWeight: activeLang === 'gu' ? 600 : 400,
            cursor: 'pointer',
            fontSize: '0.875rem'
          }}
        >
          ગુજરાતી (Gujarati) {Boolean(form.translations?.gu?.title) && '✓'}
        </button>
        <button
          type="button"
          onClick={() => setActiveLang('hi')}
          style={{
            padding: '0.5rem 1rem',
            borderRadius: '9999px',
            border: activeLang === 'hi' ? '2px solid var(--portal-primary)' : '1px solid var(--portal-border)',
            background: activeLang === 'hi' ? 'rgba(136, 19, 55, 0.08)' : 'transparent',
            fontWeight: activeLang === 'hi' ? 600 : 400,
            cursor: 'pointer',
            fontSize: '0.875rem'
          }}
        >
          हिन्दी (Hindi) {Boolean(form.translations?.hi?.title) && '✓'}
        </button>
      </div>

      <form className="portal-stack" onSubmit={e => { e.preventDefault(); void onSave(payload()); }}>
        {activeLang === 'en' ? (
          <>
            <label className="portal-field">
              Title (English)
              <input required maxLength={200} value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. 7-Day Couple Connection Challenge" />
            </label>
            <label className="portal-field">
              Instructions (English)
              <textarea required maxLength={4000} value={form.description} onChange={e => set('description', e.target.value)} placeholder="Write clear guidance for the couple..." />
            </label>
            {['TASK', 'JOURNEY', 'CHOICE', 'REFLECTION'].includes(form.type) && (
              <label className="portal-field">
                {listKey === 'options' ? 'Choices (English)' : listKey === 'steps' ? 'Steps (English)' : 'Reflection Prompts (English)'} — one per line
                <textarea rows={6} value={form[listKey].join('\n')} onChange={e => set(listKey, e.target.value.split('\n'))} placeholder={'Option 1\nOption 2\nOption 3'} />
              </label>
            )}
            <label className="portal-field">
              Reviewed Guidance / Mentor Note (English, optional)
              <textarea maxLength={2000} value={form.mentorNote} onChange={e => set('mentorNote', e.target.value)} placeholder="Insight or wisdom for couples completing this activity..." />
            </label>
          </>
        ) : (
          <div className="portal-stack" style={{ background: 'rgba(255, 255, 255, 0.5)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--portal-border)' }}>
            <p className="portal-kicker">
              {activeLang === 'gu' ? 'ગુજરાતી સામગ્રી (Gujarati Content)' : 'हिन्दी सामग्री (Hindi Content)'}
            </p>
            <label className="portal-field">
              {activeLang === 'gu' ? 'શીર્ષક (Gujarati Title)' : 'शीर्षक (Hindi Title)'}
              <input
                maxLength={200}
                value={form.translations?.[activeLang]?.title || ''}
                onChange={e => setTranslation(activeLang, 'title', e.target.value)}
                placeholder={activeLang === 'gu' ? 'દા.ત. ૭-દિવસીય દંપતી જોડાણ પડકાર' : 'उदा. ७-दिवसीय युगल संवाद गतिविधि'}
              />
            </label>
            <label className="portal-field">
              {activeLang === 'gu' ? 'સૂચનાઓ (Gujarati Instructions)' : 'निर्देश (Hindi Instructions)'}
              <textarea
                maxLength={4000}
                value={form.translations?.[activeLang]?.description || ''}
                onChange={e => setTranslation(activeLang, 'description', e.target.value)}
                placeholder={activeLang === 'gu' ? 'દંપતી માટે માર્ગદર્શિકા...' : 'युगल के लिए स्पष्ट मार्गदर्शन...'}
              />
            </label>
            {['TASK', 'JOURNEY', 'CHOICE', 'REFLECTION'].includes(form.type) && (
              <label className="portal-field">
                {listKey === 'options'
                  ? (activeLang === 'gu' ? 'વિકલ્પો (Gujarati Choices)' : 'विकल्प (Hindi Choices)')
                  : listKey === 'steps'
                  ? (activeLang === 'gu' ? 'પગલાંઓ (Gujarati Steps)' : 'कदम (Hindi Steps)')
                  : (activeLang === 'gu' ? 'પ્રશ્નો (Gujarati Prompts)' : 'प्रश्न (Hindi Prompts)')} — one per line
                <textarea
                  rows={6}
                  value={(form.translations?.[activeLang]?.[listKey] || []).join('\n')}
                  onChange={e => setTranslation(activeLang, listKey, e.target.value.split('\n'))}
                  placeholder={'વિકલ્પ ૧\nવિકલ્પ ૨\nવિકલ્પ ૩'}
                />
              </label>
            )}
            <label className="portal-field">
              {activeLang === 'gu' ? 'માર્ગદર્શક નોંધ (Gujarati Mentor Note, optional)' : 'मार्गदर्शक विचार (Hindi Mentor Note, optional)'}
              <textarea
                maxLength={2000}
                value={form.translations?.[activeLang]?.mentorNote || ''}
                onChange={e => setTranslation(activeLang, 'mentorNote', e.target.value)}
              />
            </label>
          </div>
        )}

        <hr style={{ border: 'none', borderTop: '1px solid var(--portal-border)', margin: '1rem 0' }} />

        {/* Global Settings */}
        <div className="portal-grid">
          <label className="portal-field">Activity type<select value={form.type} onChange={e => set('type', e.target.value as ActivityType)}>{types.map(t => <option key={t} value={t}>{t.toLowerCase()}</option>)}</select></label>
          <label className="portal-field">Event assignment<select value={form.eventId === 'all' ? '' : form.eventId} onChange={e => set('eventId', e.target.value)}><option value="">Unassigned draft</option>{events.map(event => <option key={event.id} value={event.id}>{event.name} · {event.date}</option>)}</select></label>
          <label className="portal-field">Audience<select value={form.targetAudience} onChange={e => set('targetAudience', e.target.value as ActivityItem['targetAudience'])}><option value="COUPLE">Together</option><option value="HUSBAND">Husband</option><option value="WIFE">Wife</option></select></label>
          <label className="portal-field">Category<select value={form.category} onChange={e => set('category', e.target.value as ActivityItem['category'])}>{['PRE_SEMINAR', 'WORKSHOP_STAGE', 'POST_SEMINAR_7DAY', 'DAILY_BONDING'].map(c => <option key={c} value={c}>{c.replaceAll('_', ' ')}</option>)}</select></label>
          <label className="portal-field">Duration in minutes<input type="number" min={1} max={120} required value={form.estimatedMinutes} onChange={e => set('estimatedMinutes', Number(e.target.value))} /></label>
          <label className="portal-field">Display order<input type="number" min={0} max={10000} required value={form.sortOrder} onChange={e => set('sortOrder', Number(e.target.value))} /></label>
        </div>
        <div className="portal-grid">
          <label className="portal-field">Available from (your local time)<input type="datetime-local" value={dateValue(form.availableFrom)} onChange={e => set('availableFrom', e.target.value ? new Date(e.target.value).toISOString() : null)} /></label>
          <label className="portal-field">Available until (your local time)<input type="datetime-local" value={dateValue(form.availableUntil)} onChange={e => set('availableUntil', e.target.value ? new Date(e.target.value).toISOString() : null)} /></label>
        </div>
        <label className="portal-field">Publication<select value={form.publicationStatus} onChange={e => set('publicationStatus', e.target.value as ActivityItem['publicationStatus'])}>{['DRAFT', 'PUBLISHED', 'PAUSED', 'ARCHIVED'].map(s => <option key={s} value={s}>{s.toLowerCase()}</option>)}</select></label>

        <div className="portal-actions">
          <button disabled={busy} className="portal-button" type="submit">{busy ? 'Saving…' : 'Save activity'}</button>
          <button className="portal-button secondary" type="button" onClick={() => setPreview(!preview)}>{preview ? 'Hide preview' : 'Preview attendee experience'}</button>
        </div>
      </form>

      {preview && (
        <div className="portal-panel" style={{ marginTop: '1rem' }}>
          <div className="portal-row" style={{ marginBottom: '1rem' }}>
            <p className="portal-kicker" style={{ margin: 0 }}>Attendee Preview Experience</p>
            <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--portal-muted)' }}>Preview as:</span>
              {(['gu', 'hi', 'en'] as SupportedLanguage[]).map(lang => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setPreviewLang(lang)}
                  style={{
                    padding: '0.25rem 0.5rem',
                    fontSize: '0.75rem',
                    borderRadius: '4px',
                    border: previewLang === lang ? '1px solid var(--portal-primary)' : '1px solid #ccc',
                    background: previewLang === lang ? 'var(--portal-primary)' : 'transparent',
                    color: previewLang === lang ? '#fff' : 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  {lang.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <LanguageProvider initialLanguage={previewLang}>
            <ActivityWorkspace key={`${previewLang}-${JSON.stringify(payload())}`} activity={{ ...form, ...payload() } as ActivityItem} preview />
          </LanguageProvider>
        </div>
      )}
    </section>
  );
}

