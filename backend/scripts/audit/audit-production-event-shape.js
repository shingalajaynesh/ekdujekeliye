/**
 * Purpose: read-only inventory of production event metadata and registration field coverage.
 * Collections: program, submission.
 * Environment: production only through PROD_MONGO_URI.
 * Safety: fixed projections, bounded event reads, aggregate counts only, no PII output, no writes.
 * Usage: node scripts/audit/audit-production-event-shape.js --production-read-only
 *        --extra-database=<reviewed-database-name>
 */
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const CONFIRMATION_FLAG = '--production-read-only';

function loadLocalEnvironment() {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), 'backend', '.env')
  ];

  for (const candidate of candidates) {
    if (!fs.existsSync(candidate)) continue;
    const content = fs.readFileSync(candidate, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const separatorIndex = trimmed.indexOf('=');
      if (separatorIndex < 1) continue;
      const key = trimmed.slice(0, separatorIndex).trim();
      const value = trimmed.slice(separatorIndex + 1).trim();
      if (!process.env[key]) process.env[key] = value;
    }
    return;
  }
}

function getDatabaseName(uri) {
  try {
    const parsed = new URL(uri);
    return parsed.pathname.replace(/^\//, '').trim();
  } catch {
    return '';
  }
}

function getExtraDatabaseNames() {
  const fromArguments = process.argv
    .filter((argument) => argument.startsWith('--extra-database='))
    .map((argument) => argument.slice('--extra-database='.length));
  const fromEnvironment = String(process.env.EVENT_AUDIT_EXTRA_DATABASES || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  return [...new Set([...fromArguments, ...fromEnvironment])].map((databaseName) => {
    if (!/^[A-Za-z0-9_-]{1,63}$/.test(databaseName)) {
      throw new Error(`Invalid extra database name: ${databaseName}`);
    }
    return databaseName;
  });
}

function nonEmpty(fieldName) {
  return {
    $and: [
      { $ne: [{ $type: `$${fieldName}` }, 'missing'] },
      { $ne: [`$${fieldName}`, null] },
      { $ne: [`$${fieldName}`, ''] }
    ]
  };
}

function eventRegistrationMatch(event) {
  const canonicalIds = [event.id, event.slug].filter(Boolean);
  const clauses = [];
  if (canonicalIds.length > 0) clauses.push({ programId: { $in: canonicalIds } });
  if (event.date) clauses.push({ programDate: event.date });
  return clauses.length > 0 ? { $or: clauses } : { _id: null };
}

async function summarizeRegistrations(database, event) {
  const [summary] = await database.collection('submission').aggregate([
    { $match: eventRegistrationMatch(event) },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        active: { $sum: { $cond: [{ $ne: ['$isDeleted', true] }, 1, 0] } },
        approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
        captured: { $sum: { $cond: [{ $eq: ['$payment.status', 'captured'] }, 1, 0] } },
        primaryPhone: { $sum: { $cond: [nonEmpty('phoneNumber'), 1, 0] } },
        husbandPhone: { $sum: { $cond: [nonEmpty('husbandPhone'), 1, 0] } },
        wifePhone: { $sum: { $cond: [nonEmpty('wifePhone'), 1, 0] } },
        primaryEmail: { $sum: { $cond: [nonEmpty('email'), 1, 0] } },
        husbandEmail: { $sum: { $cond: [nonEmpty('husbandEmail'), 1, 0] } },
        wifeEmail: { $sum: { $cond: [nonEmpty('wifeEmail'), 1, 0] } },
        accountLinked: { $sum: { $cond: [nonEmpty('accountId'), 1, 0] } },
        withZone: { $sum: { $cond: [nonEmpty('zoneId'), 1, 0] } }
      }
    },
    { $project: { _id: 0 } }
  ], { allowDiskUse: false, maxTimeMS: 15000 }).toArray();

  return summary || {
    total: 0,
    active: 0,
    approved: 0,
    captured: 0,
    primaryPhone: 0,
    husbandPhone: 0,
    wifePhone: 0,
    primaryEmail: 0,
    husbandEmail: 0,
    wifeEmail: 0,
    accountLinked: 0,
    withZone: 0
  };
}

async function auditDatabase(baseConnection, databaseName) {
  const database = baseConnection.useDb(databaseName, { useCache: true }).db;
  const events = await database.collection('program').find(
    {},
    {
      projection: {
        _id: 0,
        id: 1,
        slug: 1,
        name: 1,
        shortName: 1,
        date: 1,
        time: 1,
        city: 1,
        venue: 1,
        status: 1,
        capacity: 1,
        bookingsCount: 1,
        hasZones: 1,
        targetDatabase: 1,
        isRegistrationOpen: 1,
        isPaymentEnabled: 1,
        earlyRegistrationMode: 1,
        zones: {
          id: 1,
          name: 1,
          capacity: 1,
          bookedCouples: 1
        }
      },
      sort: { date: 1, sequenceNumber: 1 },
      limit: 100,
      maxTimeMS: 15000
    }
  ).toArray();

  const eventSummaries = [];
  for (const event of events) {
    eventSummaries.push({
      event,
      registrationCoverage: await summarizeRegistrations(database, event)
    });
  }

  return {
    databaseName,
    eventCount: events.length,
    events: eventSummaries
  };
}

async function main() {
  if (!process.argv.includes(CONFIRMATION_FLAG)) {
    throw new Error(`Refusing production access without ${CONFIRMATION_FLAG}.`);
  }

  loadLocalEnvironment();
  const uri = String(process.env.PROD_MONGO_URI || '').trim();
  if (!uri) throw new Error('PROD_MONGO_URI is required.');

  const primaryDatabase = getDatabaseName(uri);
  if (!primaryDatabase || /test|dev|staging/i.test(primaryDatabase)) {
    throw new Error(`Resolved database is not an allowed production target: ${primaryDatabase || '(empty)'}.`);
  }

  const databaseNames = [...new Set([primaryDatabase, ...getExtraDatabaseNames()])];

  const connection = await mongoose.createConnection(uri, {
    dbName: primaryDatabase,
    maxPoolSize: 3,
    minPoolSize: 0,
    serverSelectionTimeoutMS: 15000,
    socketTimeoutMS: 30000,
    readPreference: 'secondaryPreferred',
    family: 4,
    autoIndex: false,
    autoCreate: false
  }).asPromise();

  try {
    const databases = [];
    for (const databaseName of databaseNames) {
      databases.push(await auditDatabase(connection, databaseName));
    }
    console.log(JSON.stringify({
      mode: 'PRODUCTION_READ_ONLY',
      piiReturned: false,
      auditedAt: new Date().toISOString(),
      databases
    }, null, 2));
  } finally {
    await connection.close();
  }
}

main().catch((error) => {
  console.error(`[ProductionEventShapeAudit] ${error.message}`);
  process.exitCode = 1;
});
