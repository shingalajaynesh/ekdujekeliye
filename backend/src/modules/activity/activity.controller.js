import { Activity } from '../../models/Activity.js';
import { ActivityResponse } from '../../models/ActivityResponse.js';
import { activityView, listActivities, saveProgress, saveActivity, participationHistory } from './activity.service.js';
import { fail } from './activity.policy.js';

const endpoint = action => async (req, res) => {
  try { await action(req, res); }
  catch (error) {
    const status = error.status || (error.name === 'ValidationError' ? 400 : 500);
    if (status === 500) console.error('[Activity] Request failed:', error.name);
    res.status(status).json({ success: false, error: status === 500 ? 'Unable to process this activity. Please try again.' : error.message });
  }
};
export const getActivities = endpoint(async (req, res) => res.json(await listActivities(req.user, req.query)));
export const getParticipationHistory = endpoint(async (req, res) => res.json(await participationHistory(req.user, req.query)));
export const respondActivity = endpoint(async (req, res) => res.json(await saveProgress(req.user, req.body)));
export const getAdminActivities = endpoint(async (req, res) => {
  const page = Math.max(1, Math.min(10000, Math.floor(Number(req.query.page) || 1)));
  const filter = req.query.eventId && req.query.eventId !== 'all' ? { eventId: String(req.query.eventId) } : {};
  const docs = await Activity.find(filter).sort({ sortOrder: 1, _id: 1 }).skip((page - 1) * 30).limit(31).lean();
  const visible = docs.slice(0, 30);
  const stats = await ActivityResponse.aggregate([
    { $match: { activityId: { $in: visible.map(a => a._id) }, isCompleted: true } },
    { $group: { _id: '$activityId', count: { $sum: 1 } } }
  ]);
  const counts = new Map(stats.map(s => [String(s._id), s.count]));
  res.json({ success: true, activities: visible.map(a => ({ ...activityView(a), totalCompletions: counts.get(String(a._id)) || 0 })), count: visible.length, page, hasMore: docs.length > 30 });
});
export const createActivity = endpoint(async (req, res) => {
  const activity = await saveActivity(null, req.body);
  res.status(201).json({ success: true, activity: activityView(activity.toObject()) });
});
export const updateActivity = endpoint(async (req, res) => {
  const activity = await saveActivity(req.params.id, req.body);
  res.json({ success: true, activity: activityView(activity.toObject()) });
});
// Preserve existing URLs; explicit desired state prevents retries reversing an action.
export const toggleActivity = endpoint(async (req, res) => {
  if (!['PUBLISHED', 'PAUSED'].includes(req.body.publicationStatus)) fail('Choose publish or pause explicitly.');
  const activity = await saveActivity(req.params.id, { publicationStatus: req.body.publicationStatus, version: req.body.version });
  res.json({ success: true, activity: activityView(activity.toObject()) });
});
export const deleteActivity = endpoint(async (req, res) => {
  const activity = await saveActivity(req.params.id, { publicationStatus: 'ARCHIVED', version: req.body.version });
  res.json({ success: true, message: 'Activity archived. Participation history is preserved.', activity: activityView(activity.toObject()) });
});
