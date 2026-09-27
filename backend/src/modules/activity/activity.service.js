import { Activity } from '../../models/Activity.js';
import { ActivityResponse } from '../../models/ActivityResponse.js';
import { findRegistrationsForUser } from '../auth/auth.service.js';
import { eventService } from '../events/event.service.js';
import { fail, sessionIdentity, isAvailable, validateActivity, validatePublication, validateProgress, responseId } from './activity.policy.js';

export function activityView(doc) {
  return { ...doc, id: String(doc._id), type: doc.type || 'REFLECTION', steps: doc.steps || [], options: doc.options || [],
    publicationStatus: doc.publicationStatus || 'DRAFT', version: doc.version || 0 };
}

export async function ownedRegistration(user, inquiryId) {
  if (typeof inquiryId !== 'string' || !inquiryId || inquiryId.length > 100) fail('Choose your event registration.');
  const identity = sessionIdentity(user);
  const registrations = await findRegistrationsForUser(identity);
  const registration = registrations.find(r => r.inquiryId === inquiryId);
  if (!registration) fail('Registration not found for this account.', 404);
  const event = await eventService.getEventBySlug(registration.programId);
  if (!event?.id) fail('Event is unavailable.', 404);
  return { registration, event, identity };
}

export async function listActivities(user, query) {
  const { event, identity, registration } = await ownedRegistration(user, query.inquiryId);
  const page = Math.max(1, Math.min(10000, Math.floor(Number(query.page) || 1)));
  const filter = { eventId: event.id, publicationStatus: 'PUBLISHED', isActive: true };
  const now = new Date();
  filter.$and = [
    { $or: [{ availableFrom: null }, { availableFrom: { $lte: now } }] },
    { $or: [{ availableUntil: null }, { availableUntil: { $gt: now } }] }
  ];
  const docs = await Activity.find(filter).sort({ sortOrder: 1, _id: 1 }).skip((page - 1) * 30).limit(31).lean();
  const activities = docs.slice(0, 30);
  const responses = await ActivityResponse.find({ activityId: { $in: activities.map(a => a._id) }, inquiryId: registration.inquiryId, eventId: event.id, ownerKey: identity.ownerKey }).lean();
  const byActivity = new Map(responses.map(r => [String(r.activityId), r]));
  return { success: true, activities: activities.map(a => ({ ...activityView(a), userResponse: responseView(byActivity.get(String(a._id))), isCompleted: Boolean(byActivity.get(String(a._id))?.isCompleted) })), count: activities.length, hasMore: docs.length > 30, page };
}

function responseView(doc) {
  if (!doc) return null;
  const { state, responses, checkedSteps, choice, planDate, elapsedSeconds, revision, completedAt, activityVersion, activitySnapshot, isCompleted } = doc;
  return { state, responses, checkedSteps, choice, planDate, elapsedSeconds, revision, completedAt, activityVersion, activitySnapshot, isCompleted };
}

export async function participationHistory(user, query) {
  const { identity, registration } = await ownedRegistration(user, query.inquiryId);
  const inquiryIds = [registration.inquiryId, registration.previousInquiryId, ...(registration.transferHistory || []).map(h => h.oldInquiryId)].filter(Boolean);
  const page = Math.max(1, Math.min(10000, Math.floor(Number(query.page) || 1)));
  const ownership = [{ ownerKey: identity.ownerKey }];
  if (identity.phone) ownership.push({ ownerKey: { $exists: false }, phone: { $in: [identity.phone, `91${identity.phone}`, `+91${identity.phone}`] } });
  const docs = await ActivityResponse.find({ inquiryId: { $in: inquiryIds }, $or: ownership })
    .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * 30).limit(31).lean();
  const rows = docs.slice(0, 30);
  const content = await Activity.find({ _id: { $in: rows.filter(r => !r.activitySnapshot).map(r => r.activityId) } }).lean();
  const titles = new Map(content.map(a => [String(a._id), a.title]));
  return { success: true, data: rows.map(r => ({ id: String(r._id), title: r.activitySnapshot?.title || titles.get(String(r.activityId)) || 'Previous activity',
    state: r.state || (r.isCompleted ? 'COMPLETED' : 'IN_PROGRESS'), responses: r.responses || [], completedAt: r.completedAt || null,
    legacy: !r.ownerKey })), page, hasMore: docs.length > 30 };
}

export async function saveProgress(user, body) {
  const { event, identity, registration } = await ownedRegistration(user, body.inquiryId);
  if (!/^[a-f\d]{24}$/i.test(body.activityId || '')) fail('Invalid activity.');
  const rawActivity = await Activity.findById(body.activityId).lean();
  if (!rawActivity || !isAvailable(rawActivity, event.id)) fail('This activity is not available for this event.', 404);
  const activity = activityView(rawActivity);
  const id = responseId(activity.id, registration.inquiryId, identity.ownerKey);
  const existing = await ActivityResponse.findById(id).lean();
  if (!existing && body.activityVersion !== activity.version) fail('The event team updated this activity. Reload before starting.', 409);
  const content = existing?.activitySnapshot || activity;
  const progress = validateProgress(body, content);
  if (!Number.isInteger(body.revision) || body.revision < 0) fail('Refresh this activity before saving.');
  if (existing?.state === 'COMPLETED' && body.state === 'COMPLETED') return { success: true, response: responseView(existing) };
  if (existing && existing.revision !== body.revision) fail('This activity changed in another window. Reload to see the saved version.', 409);
  if (existing?.state === 'COMPLETED') fail('This completed activity is kept as part of your history.', 409);
  const update = { ...progress, completedAt: progress.isCompleted ? new Date() : null };
  if (!existing) {
    if (body.revision !== 0) fail('Activity progress changed. Reload and try again.', 409);
    try {
      const created = await ActivityResponse.create({ _id: id, activityId: activity.id, inquiryId: registration.inquiryId,
        eventId: event.id, ownerKey: identity.ownerKey, phone: identity.phone, partnerRole: activity.targetAudience,
        activityVersion: activity.version, activitySnapshot: activity, revision: 1, ...update });
      return { success: true, response: responseView(created.toObject()) };
    } catch (error) {
      if (error.code === 11000) fail('Progress already exists. Reload before continuing. If this persists, contact support.', 409);
      throw error;
    }
  }
  const saved = await ActivityResponse.findOneAndUpdate({ _id: id, revision: body.revision }, { $set: update, $inc: { revision: 1 } }, { new: true, runValidators: true }).lean();
  if (!saved) fail('This activity changed in another window. Reload before saving.', 409);
  return { success: true, response: responseView(saved) };
}

export async function saveActivity(id, body) {
  const updates = validateActivity(body);
  let current = null;
  if (id) {
    if (!/^[a-f\d]{24}$/i.test(id)) fail('Invalid activity.');
    current = await Activity.findById(id).lean();
    if (!current) fail('Activity not found.', 404);
    if (body.version !== (current.version || 0)) fail('Another editor changed this activity. Reload before saving.', 409);
    if (updates.eventId !== undefined && updates.eventId !== current.eventId && await ActivityResponse.exists({ activityId: id })) fail('This activity has participation history. Create a copy for a different event.');
  }
  const merged = { type: 'TASK', publicationStatus: 'DRAFT', steps: [], options: [], ...current, ...updates };
  validatePublication(merged);
  if (merged.eventId && merged.eventId !== 'all') {
    const event = await eventService.getEventBySlug(merged.eventId);
    if (!event || event.id !== merged.eventId) fail('Select a valid canonical event.');
  }
  updates.isActive = merged.publicationStatus === 'PUBLISHED';
  if (!id) return Activity.create({ ...updates, version: 1 });
  const versionFilter = current.version === undefined ? { version: { $exists: false } } : { version: current.version };
  const saved = await Activity.findOneAndUpdate({ _id: id, ...versionFilter }, { $set: updates, $inc: { version: 1 } }, { new: true, runValidators: true });
  if (!saved) fail('Another editor changed this activity. Reload before saving.', 409);
  return saved;
}
