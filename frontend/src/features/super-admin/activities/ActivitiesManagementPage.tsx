'use client';
import { useEffect, useState } from 'react';
import { activityApi, ActivityItem } from '@/services/activityApi';
import { useAdmin } from '@/features/admin/context/AdminContext';
import { ActivityEditor } from './ActivityEditor';
import { PortalSettingsEditor } from './PortalSettingsEditor';
import { SectionHeading, EmptyState } from '@/features/attendee-portal/components/PortalShared';
import '@/features/attendee-portal/portal.css';
const blank = (eventId: string): ActivityItem => ({ id: '', title: '', description: '', targetAudience: 'COUPLE', category: 'DAILY_BONDING', estimatedMinutes: 10, mentorNote: '', eventId: eventId === 'all' ? '' : eventId, type: 'TASK', steps: [], options: [], promptQuestions: [], publicationStatus: 'DRAFT', version: 0, isActive: false, sortOrder: 0 });
export function ActivitiesManagementPage() {
  const { programs, selectedProgramId } = useAdmin();
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [editorVersion, setEditorVersion] = useState(0);
  const [editing, setEditing] = useState<ActivityItem | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => { setPage(1); setEditing(null); }, [selectedProgramId]);
  useEffect(() => {
    let current = true; setLoading(true); setError('');
    activityApi.getAdminActivities(selectedProgramId, page).then(r => { if (current) { setActivities(r.activities); setHasMore(r.hasMore); } })
      .catch(err => { if (current) setError(err instanceof Error ? err.message : 'Unable to load activities.'); }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [selectedProgramId, page, revision]);
  const save = async (body: Partial<ActivityItem>) => {
    if (!editing) return;
    setBusy(true); setError(''); setMessage('');
    try {
      if (editing.id) await activityApi.updateActivity(editing.id, body); else await activityApi.createActivity(body);
      setEditing(null); setRevision(n => n + 1); setMessage('Activity saved.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save.'); }
    finally { setBusy(false); }
  };
  const changeState = async (activity: ActivityItem, action: 'pause' | 'archive') => {
    setBusy(true); setError('');
    try {
      if (action === 'archive') await activityApi.deleteActivity(activity.id, activity.version);
      else await activityApi.toggleActivity(activity.id, 'PAUSED', activity.version);
      setRevision(n => n + 1); setMessage(action === 'archive' ? 'Archived. Participation history is preserved.' : 'Activity paused.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to update.'); }
    finally { setBusy(false); }
  };
  return <div className="couple-portal portal-stack" style={{ padding: 24 }}>
    <SectionHeading eyebrow="Super-admin / couple experience" title="Activities & journeys" description="Create useful experiences, assign them to an event, preview and publish. Private notes are not exposed in this report." />
    <PortalSettingsEditor />
    {error && <div role="alert" className="portal-error">{error}</div>}{message && <p role="status">{message}</p>}
    <div className="portal-actions"><button className="portal-button" disabled={busy} onClick={() => { setEditorVersion(n => n + 1); setEditing(blank(selectedProgramId)); }}>Create activity</button><button className="portal-button secondary" onClick={() => setRevision(n => n + 1)}>Refresh</button></div>
    {editing && <ActivityEditor key={editorVersion} activity={editing} events={programs} busy={busy} onSave={save} onClose={() => setEditing(null)} />}
    {loading ? <p role="status">Loading activities…</p> : !activities.length ? <EmptyState title="No activities for this selection">Create an activity or change the event selector. Content is never automatically seeded.</EmptyState> : <div className="portal-list">{activities.map(a => <article key={a.id}>
      <div className="portal-row"><div><p className="portal-kicker">{a.publicationStatus} · {a.type}</p><h2>{a.title}</h2><p className="portal-muted">{programs.find(p => p.id === a.eventId)?.name || 'Unassigned / legacy content'} · Order {a.sortOrder} · {a.totalCompletions || 0} completed</p></div><span className="portal-status">{a.targetAudience}</span></div>
      <div className="portal-actions"><button className="portal-link" onClick={() => { setEditorVersion(n => n + 1); setEditing(a); }}>Edit & preview</button><button className="portal-link" onClick={() => { setEditorVersion(n => n + 1); setEditing({ ...a, id: '', version: 0, publicationStatus: 'DRAFT', eventId: selectedProgramId === 'all' ? '' : selectedProgramId, userResponse: null }); }}>Copy to a new draft</button>{a.publicationStatus === 'PUBLISHED' && <button disabled={busy} className="portal-link" onClick={() => changeState(a, 'pause')}>Pause</button>}{a.publicationStatus !== 'ARCHIVED' && <button disabled={busy} className="portal-link" onClick={() => changeState(a, 'archive')}>Archive</button>}</div>
    </article>)}</div>}
    <div className="portal-row"><button className="portal-button secondary" disabled={page === 1 || loading} onClick={() => setPage(p => p - 1)}>Previous</button><span>Page {page}</span><button className="portal-button secondary" disabled={!hasMore || loading} onClick={() => setPage(p => p + 1)}>Next</button></div>
  </div>;
}


