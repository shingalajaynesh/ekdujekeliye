import mongoose from 'mongoose';
import { EventSchema, Event } from '../models/Event.js';
import { RegistrationSchema, Registration } from '../models/Registration.js';
import { PaymentSchema, Payment } from '../models/Payment.js';
import { PromoCodeSchema, PromoCode } from '../models/PromoCode.js';
import { FreeSeatLinkSchema, FreeSeatLink } from '../models/FreeSeatLink.js';
import { env } from '../config/env.js';

/**
 * Returns isolated Mongoose model instances pointing to the dedicated Cluster0 database.
 * Uses Mongoose connection pooling via useDb with caching.
 */
const syncedDbs = new Set();

function ensureIndexes(dbName, registrationModel) {
  if (syncedDbs.has(dbName) || env.APP_ENV === 'production') return;
  syncedDbs.add(dbName);
  registrationModel.syncIndexes()
    .catch((err) => {
      console.warn(`[megaEventDb] Index sync skipped for ${dbName}:`, err.message);
    });
}

/**
 * Returns isolated Mongoose model instances pointing to the dedicated Cluster0 database.
 * Uses Mongoose connection pooling via useDb with caching.
 */
export function getOct25Database(customDbName = null) {
  const fallbackDbName = env.APP_ENV === 'production' ? 'ekdujekeliye_oct25' : 'ekdujekeliye_test_oct25';
  let dbName = customDbName || env.OCT25_DB_NAME || fallbackDbName;
  if (!customDbName && env.APP_ENV !== 'production' && dbName === 'ekdujekeliye_oct25') {
    dbName = env.OCT25_DB_NAME || 'ekdujekeliye_test_oct25';
  }
  if (!dbName) {
    throw new Error('Dedicated event database is not configured.');
  }
  const connection = mongoose.connection.useDb(dbName, { useCache: true });

  const registrationModel = connection.models.Submission || connection.model('Submission', RegistrationSchema);
  ensureIndexes(dbName, registrationModel);

  return {
    connection,
    Event: connection.models.Program || connection.model('Program', EventSchema),
    Registration: registrationModel,
    Payment: connection.models.Payment || connection.model('Payment', PaymentSchema),
    PromoCode: connection.models.PromoCode || connection.model('PromoCode', PromoCodeSchema),
    FreeSeatLink: connection.models.FreeSeatLink || connection.model('FreeSeatLink', FreeSeatLinkSchema)
  };
}

/**
 * Determines whether an event object or identifier refers to the dedicated Oct 25 Mega Event.
 */
export function isMegaEventRecord(eventOrId) {
  return Boolean(
    eventOrId &&
    (
      (typeof eventOrId === 'object' && (
        eventOrId.isMegaEvent ||
        eventOrId.id === 'prog-25oct-mega-seminar-2026' ||
        eventOrId.slug === 'couple-seminar-25-october-2026' ||
        eventOrId.date === '2026-10-25' ||
        eventOrId.date === '25-10-2026' ||
        (eventOrId.targetDatabase && eventOrId.targetDatabase !== 'primary' && eventOrId.targetDatabase !== 'default')
      )) ||
      (typeof eventOrId === 'string' && (
        eventOrId === 'prog-25oct-mega-seminar-2026' ||
        eventOrId === 'couple-seminar-25-october-2026' ||
        eventOrId === '2026-10-25' ||
        eventOrId === '25-10-2026' ||
        eventOrId.includes('25oct')
      ))
    )
  );
}

/**
 * Resolves the authoritative Inquiry ID prefix for an event:
 * - 'EKDL' strictly for the Oct 25 Mega Event
 * - 'EK09', 'EK10', ... from event.sequenceNumber for regular events
 */
/**
 * Step-1 lead identity (e.g. EK10-INQ-001): couple clicked "Next" but has not chosen a category.
 * Leads never hold seats, never receive automated/broadcast WhatsApp, and never block other registration flows.
 */
export const LEAD_INQUIRY_ID_REGEX = /-INQ-[A-Z0-9]+$/i;

export function resolveEventInquiryPrefix(eventOrId) {
  if (isMegaEventRecord(eventOrId)) {
    return 'EKDL';
  }
  const seq = Number(typeof eventOrId === 'object' ? eventOrId?.sequenceNumber : NaN);
  if (Number.isFinite(seq) && seq > 0) {
    return `EK${String(seq).padStart(2, '0')}`;
  }
  return 'EK01';
}

/**
 * Resolves the appropriate model (isolated DB vs primary DB) based on the event or eventId.
 * Guarantees zero cross-contamination for 25 October 2026.
 */
export function resolveModelsForEvent(eventOrId) {
  const isMega = isMegaEventRecord(eventOrId);

  if (isMega) {
    const fallbackDbName = env.APP_ENV === 'production' ? 'ekdujekeliye_oct25' : 'ekdujekeliye_test_oct25';
    let targetDb = (typeof eventOrId === 'object' && eventOrId.targetDatabase && eventOrId.targetDatabase !== 'primary' && eventOrId.targetDatabase !== 'default')
      ? eventOrId.targetDatabase
      : (env.OCT25_DB_NAME || fallbackDbName);
    if (env.APP_ENV !== 'production' && targetDb === 'ekdujekeliye_oct25') {
      targetDb = env.OCT25_DB_NAME || 'ekdujekeliye_test_oct25';
    }
    return getOct25Database(targetDb);
  }

  return {
    connection: mongoose.connection,
    Event,
    Registration,
    Payment,
    PromoCode
  };
}
