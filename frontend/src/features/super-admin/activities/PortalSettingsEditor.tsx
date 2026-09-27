'use client';
import { useEffect, useState } from 'react';
import { activityApi } from '@/services/activityApi';
import { CouplePortalSettings } from '@/services/attendeeApi';
import { sectionLabels } from '@/features/attendee-portal/components/PortalShared';
import { DashboardSection } from '@/features/attendee-portal/types';
export function PortalSettingsEditor() {
  const [form, setForm] = useState<CouplePortalSettings | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    activityApi.getPortalSettings().then(r => { if (current) setForm(r.data); }).catch(() => { if (current) setMessage('Unable to load portal settings.'); });
    return () => { current = false; };
  }, [retry]);
  const save = async () => {
    if (!form) return; setBusy(true); setMessage('');
    try { const r = await activityApi.savePortalSettings(form); setForm(r.data); setMessage('Portal settings saved.'); }
    catch (err) { setMessage(err instanceof Error ? err.message : 'Unable to save.'); }
    finally { setBusy(false); }
  };
  const move = (index: number, offset: number) => {
    if (!form) return;
    const sectionOrder = [...form.sectionOrder];
    [sectionOrder[index], sectionOrder[index + offset]] = [sectionOrder[index + offset], sectionOrder[index]];
    setForm({ ...form, sectionOrder });
  };
  return <details className="portal-panel"><summary className="portal-link" style={{ cursor: 'pointer' }}>Home page & navigation settings</summary>
    <div className="portal-stack" style={{ marginTop: 20 }}>{message && <p role="status">{message}</p>}{!form ? <button className="portal-link" onClick={() => setRetry(n => n + 1)}>Load settings</button> : <>
      <label className="portal-field">Home title<input maxLength={120} value={form.homeTitle} onChange={e => setForm({ ...form, homeTitle: e.target.value })} /></label>
      <label className="portal-field">Home introduction<textarea maxLength={500} value={form.homeIntro} onChange={e => setForm({ ...form, homeIntro: e.target.value })} /></label>
      <p className="portal-muted">Reorder desktop navigation. Only activities, memories and history can be hidden. Existing records remain stored. Brand styling is fixed.</p>
      {form.sectionOrder.map((section, i) => <div className="portal-row" key={section}><span>{sectionLabels[section as DashboardSection]}</span><div className="portal-actions">{['activities', 'memories', 'history'].includes(section) && <label className="portal-check"><input type="checkbox" checked={!form.hiddenSections.includes(section)} onChange={e => setForm({ ...form, hiddenSections: e.target.checked ? form.hiddenSections.filter(s => s !== section) : [...form.hiddenSections, section] })} />Visible</label>}<button className="portal-button secondary" disabled={i === 0} aria-label={'Move ' + section + ' up'} onClick={() => move(i, -1)}>Up</button><button className="portal-button secondary" disabled={i === form.sectionOrder.length - 1} aria-label={'Move ' + section + ' down'} onClick={() => move(i, 1)}>Down</button></div></div>)}
      <button className="portal-button" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save portal settings'}</button>
    </>}</div>
  </details>;
}
