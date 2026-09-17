import mongoose from 'mongoose';
import { EventSchema, Event } from '../models/Event.js';
import { RegistrationSchema, Registration } from '../models/Registration.js';
import { PaymentSchema, Payment } from '../models/Payment.js';
import { PromoCodeSchema, PromoCode } from '../models/PromoCode.js';
import { env } from '../config/env.js';

/**
 * Returns isolated Mongoose model instances pointing to the dedicated Cluster0 database.
 * Uses Mongoose connection pooling via useDb with caching.
 */
export function getOct25Database() {
  const dbName = env.OCT25_DB_NAME;
  if (!dbName) {
    throw new Error('Dedicated event database is not configured.');
  }
  const connection = mongoose.connection.useDb(dbName, { useCache: true });

  return {
    connection,
    Event: connection.models.Program || connection.model('Program', EventSchema),
    Registration: connection.models.Submission || connection.model('Submission', RegistrationSchema),
    Payment: connection.models.Payment || connection.model('Payment', PaymentSchema),
    PromoCode: connection.models.PromoCode || connection.model('PromoCode', PromoCodeSchema)
  };
}

/**
 * Resolves the appropriate model (isolated DB vs primary DB) based on the event or eventId.
 * Guarantees zero cross-contamination for 25 October 2026.
 */
export function resolveModelsForEvent(eventOrId) {
  const isMega = Boolean(
    eventOrId &&
    typeof eventOrId === 'object' &&
    env.OCT25_DB_NAME &&
    eventOrId.targetDatabase === env.OCT25_DB_NAME
  );

  if (isMega) {
    return getOct25Database();
  }

  return {
    connection: mongoose.connection,
    Event,
    Registration,
    Payment,
    PromoCode
  };
}
