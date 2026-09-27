import crypto from 'node:crypto';

export const ACTIVITY_TYPES = ['TASK', 'TIMER', 'DATE', 'APPRECIATION', 'MEMORY', 'CHOICE', 'JOURNEY', 'REFLECTION'];
export const ACTIVITY_STATES = ['DRAFT', 'PUBLISHED', 'PAUSED', 'ARCHIVED'];
export const RESPONSE_STATES = ['IN_PROGRESS', 'PAUSED', 'SKIPPED', 'COMPLETED'];
const audiences = ['COUPLE', 'HUSBAND', 'WIFE'];
const categories = ['PRE_SEMINAR', 'WORKSHOP_STAGE', 'POST_SEMINAR_7DAY', 'DAILY_BONDING'];

export function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}

export function sessionIdentity(user) {
  if (user?.role !== 'ATTENDEE') fail('An attendee session is required.', 403);
  const identifier = String(user.identifier || '');
  const phone = String(user.phone || (/^\+?\d{10,13}$/.test(identifier) ? identifier : '')).replace(/\D/g, '').slice(-10);
  const email = String(user.email || (identifier.includes('@') ? identifier : '')).trim().toLowerCase();
  if (!phone && !email) fail('Please sign in again.', 401);
  const ownerKey = crypto.createHash('sha256').update(phone ? `phone:${phone}` : `email:${email}`).digest('hex');
  return { phone, email, ownerKey };
}

function plainText(value, name, max, required = false) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) fail(`Check ${name}.`);
  if (/<\/?[a-z][^>]*>/i.test(value) || /\p{Extended_Pictographic}/u.test(value)) fail(`${name} must use plain text.`);
  return value.trim();
}

export function validateActivity(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail('Provide an activity object.');
  const allowed = ['title', 'description', 'targetAudience', 'category', 'estimatedMinutes', 'mentorNote', 'eventId', 'sortOrder', 'type', 'steps', 'options', 'promptQuestions', 'publicationStatus', 'availableFrom', 'availableUntil', 'translations'];
  if (Object.keys(body).some(key => ![...allowed, 'version'].includes(key))) fail('Unsupported activity field.');
  const out = {};
  for (const key of ['title', 'description', 'mentorNote', 'eventId']) {
    if (key in body) out[key] = plainText(body[key], key, key === 'description' ? 4000 : key === 'mentorNote' ? 2000 : 200, key === 'title');
  }
  if (out.eventId === 'all') fail('Select one event, or keep this as an unassigned draft.');
  for (const [key, values] of Object.entries({ type: ACTIVITY_TYPES, publicationStatus: ACTIVITY_STATES, targetAudience: audiences, category: categories })) {
    if (key in body) {
      if (!values.includes(body[key])) fail(`Invalid ${key}.`);
      out[key] = body[key];
    }
  }
  for (const [key, min, max] of [['estimatedMinutes', 1, 120], ['sortOrder', 0, 10000]]) {
    if (key in body) {
      if (!Number.isInteger(body[key]) || body[key] < min || body[key] > max) fail(`Invalid ${key}.`);
      out[key] = body[key];
    }
  }
  for (const key of ['steps', 'options', 'promptQuestions']) {
    if (key in body) {
      if (!Array.isArray(body[key]) || body[key].length > 30) fail(`Use at most 30 ${key}.`);
      out[key] = body[key].map(v => plainText(v, key, 1000, true));
    }
  }
  for (const key of ['availableFrom', 'availableUntil']) {
    if (key in body) {
      if (body[key] && (typeof body[key] !== 'string' || !Number.isFinite(Date.parse(body[key])))) fail(`Invalid ${key}.`);
      out[key] = body[key] ? new Date(body[key]) : null;
    }
  }
  if (body.translations && typeof body.translations === 'object') {
    out.translations = {};
    for (const lang of ['gu', 'hi']) {
      if (body.translations[lang] && typeof body.translations[lang] === 'object') {
        out.translations[lang] = {
          title: typeof body.translations[lang].title === 'string' ? plainText(body.translations[lang].title, `${lang}.title`, 200) : '',
          description: typeof body.translations[lang].description === 'string' ? plainText(body.translations[lang].description, `${lang}.description`, 4000) : '',
          mentorNote: typeof body.translations[lang].mentorNote === 'string' ? plainText(body.translations[lang].mentorNote, `${lang}.mentorNote`, 2000) : '',
          steps: Array.isArray(body.translations[lang].steps) ? body.translations[lang].steps.map(s => plainText(s, `${lang}.steps`, 1000, true)) : [],
          options: Array.isArray(body.translations[lang].options) ? body.translations[lang].options.map(o => plainText(o, `${lang}.options`, 1000, true)) : [],
          promptQuestions: Array.isArray(body.translations[lang].promptQuestions) ? body.translations[lang].promptQuestions.map(p => plainText(p, `${lang}.promptQuestions`, 1000, true)) : []
        };
      }
    }
  }
  return out;
}


export function validatePublication(activity) {
  if (activity.availableFrom && activity.availableUntil && new Date(activity.availableFrom) >= new Date(activity.availableUntil)) fail('Availability must end after it starts.');
  if (activity.publicationStatus !== 'PUBLISHED') return;
  if (!activity.eventId || activity.eventId === 'all') fail('A published activity needs an event.');
  if (!activity.title?.trim() || !activity.description?.trim()) fail('Add a title and instructions before publishing.');
  if (activity.type === 'CHOICE' && (!activity.options || activity.options.length < 2)) fail('Add at least two choices.');
  if (['TASK', 'JOURNEY'].includes(activity.type) && !activity.steps?.length) fail('Add at least one step.');
}

export function isAvailable(activity, eventId, now = new Date()) {
  return activity.publicationStatus === 'PUBLISHED' && activity.eventId === eventId && activity.isActive !== false &&
    (!activity.availableFrom || new Date(activity.availableFrom) <= now) &&
    (!activity.availableUntil || new Date(activity.availableUntil) > now);
}

export function validateProgress(body, activity) {
  if (!RESPONSE_STATES.includes(body.state)) fail('Choose a valid progress state.');
  const responses = body.responses ?? [];
  if (!Array.isArray(responses) || responses.length > 30 || responses.some(v => typeof v !== 'string' || v.length > 4000)) fail('Response is too long.');
  const checkedSteps = body.checkedSteps ?? [];
  if (!Array.isArray(checkedSteps) || checkedSteps.length > 30 || checkedSteps.some(v => !Number.isInteger(v) || v < 0 || v >= activity.steps.length)) fail('Invalid checklist progress.');
  const choice = body.choice ?? null;
  if (choice !== null && (!Number.isInteger(choice) || choice < 0 || choice >= activity.options.length)) fail('Invalid choice.');
  const planDate = body.planDate || '';
  if (planDate && (!/^\d{4}-\d{2}-\d{2}$/.test(planDate) || !Number.isFinite(Date.parse(planDate)) || new Date(planDate).toISOString().slice(0, 10) !== planDate)) fail('Choose a valid date.');
  const elapsedSeconds = body.elapsedSeconds ?? 0;
  if (!Number.isInteger(elapsedSeconds) || elapsedSeconds < 0 || elapsedSeconds > 14400) fail('Invalid timer progress.');
  if (body.state === 'COMPLETED') {
    if (['TASK', 'JOURNEY'].includes(activity.type) && new Set(checkedSteps).size !== activity.steps.length) fail('Complete every step first, or save your progress.');
    if (activity.type === 'CHOICE' && choice === null) fail('Choose an option before completing.');
  }
  return { state: body.state, responses, checkedSteps: [...new Set(checkedSteps)], choice, planDate, elapsedSeconds, isCompleted: body.state === 'COMPLETED' };
}

export function responseId(activityId, inquiryId, ownerKey) {
  return crypto.createHash('sha256').update(`${activityId}:${inquiryId}:${ownerKey}`).digest('hex').slice(0, 24);
}
