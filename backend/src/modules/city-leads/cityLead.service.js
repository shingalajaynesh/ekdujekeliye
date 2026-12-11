import mongoose from 'mongoose';
import { CityLead } from '../../models/CityLead.js';
import { Event } from '../../models/Event.js';
import {
  INDIAN_STATES,
  CITIES_BY_STATE,
  cleanIndianPhone,
  isValidIndianPhone,
  normalizeStateValue,
  normalizeFilterToken,
  resolveCanonicalLocation
} from '../../config/locations.js';
import { recordAuditLog } from '../../services/auditLog.service.js';

const ALLOWED_LEAD_STATUSES = ['new', 'contacted', 'converted', 'archived'];

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return '';
  let s = String(value).trim();
  if (/^[=+\-@]/.test(s)) {
    s = `'${s}`;
  }
  return s.replace(/"/g, '""');
}

function formatIstDateTime(dateInput) {
  if (!dateInput) return '';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).format(new Date(dateInput));
  } catch {
    return '';
  }
}

async function fetchActiveUpcomingEventsByCity() {
  const events = await Event.find({
    visibleToPublic: true,
    status: { $in: ['upcoming', 'few_seats', 'registration_open', 'date_tba'] }
  })
    .select('id name slug city date time venue status registrationMode externalRegistrationUrl sortOrder sequenceNumber')
    .sort({ sortOrder: 1, sequenceNumber: 1 })
    .lean();

  const byCity = {};
  for (const ev of events) {
    const cityKey = normalizeFilterToken(ev.city);
    if (!cityKey) continue;
    if (!byCity[cityKey]) byCity[cityKey] = [];
    byCity[cityKey].push({
      id: ev.id,
      name: ev.name,
      slug: ev.slug || ev.id,
      city: ev.city,
      date: ev.date,
      time: ev.time || '8:30 PM',
      venue: ev.venue || '',
      status: ev.status,
      registrationMode: ev.registrationMode || 'internal',
      externalRegistrationUrl: ev.externalRegistrationUrl || ''
    });
  }
  return byCity;
}

export async function getPublicCityLeadOptions() {
  const activeEventsByCity = await fetchActiveUpcomingEventsByCity();
  return {
    states: INDIAN_STATES,
    citiesByState: CITIES_BY_STATE,
    activeEventsByCity
  };
}

export async function submitPublicCityLead(payload = {}) {
  // Subtle honeypot trap against automated bot submissions
  if (payload.website || payload.company) {
    const err = new Error('Invalid form submission.');
    err.statusCode = 400;
    throw err;
  }

  const husbandName = String(payload.husbandName || '').trim().replace(/\s+/g, ' ');
  const wifeName = String(payload.wifeName || '').trim().replace(/\s+/g, ' ');
  const surname = String(payload.surname || '').trim().replace(/\s+/g, ' ');
  const phoneNumber = cleanIndianPhone(payload.phoneNumber);

  if (!husbandName || husbandName.length > 80) {
    const err = new Error('કૃપા કરીને પતિનું પૂરું નામ (Husband Name) દાખલ કરો.');
    err.statusCode = 400;
    throw err;
  }
  if (!wifeName || wifeName.length > 80) {
    const err = new Error('કૃપા કરીને પત્નીનું પૂરું નામ (Wife Name) દાખલ કરો.');
    err.statusCode = 400;
    throw err;
  }
  if (!surname || surname.length > 80) {
    const err = new Error('કૃપા કરીને અટક (Family Surname) દાખલ કરો.');
    err.statusCode = 400;
    throw err;
  }
  if (!isValidIndianPhone(phoneNumber)) {
    const err = new Error('કૃપા કરીને માન્ય 10-આંકડાનો વોટ્સએપ મોબાઇલ નંબર દાખલ કરો.');
    err.statusCode = 400;
    throw err;
  }

  const { state, stateNormalized, city, cityNormalized } = resolveCanonicalLocation(
    payload.state,
    payload.city,
    payload.customCity
  );

  const now = new Date();
  const whatsappOptIn = Boolean(payload.whatsappOptIn);
  const source = String(payload.source || 'public_request_show').trim().slice(0, 80) || 'public_request_show';

  const setFields = {
    husbandName,
    wifeName,
    surname,
    state,
    city,
    lastSubmittedAt: now,
    source,
    utmSource: String(payload.utmSource || '').trim().slice(0, 80),
    utmMedium: String(payload.utmMedium || '').trim().slice(0, 80),
    utmCampaign: String(payload.utmCampaign || '').trim().slice(0, 120),
    whatsappOptIn,
    whatsappOptInSource: source
  };
  if (whatsappOptIn) {
    setFields.whatsappOptInAt = now;
  }

  const lead = await CityLead.findOneAndUpdate(
    {
      phoneNumber,
      stateNormalized,
      cityNormalized
    },
    {
      $set: setFields,
      $inc: { submissionCount: 1 },
      $setOnInsert: {
        phoneNumber,
        stateNormalized,
        cityNormalized,
        status: 'new',
        adminNotes: ''
      }
    },
    {
      upsert: true,
      returnDocument: 'after',
      setDefaultsOnInsert: true
    }
  ).lean();

  const activeEventsByCity = await fetchActiveUpcomingEventsByCity();
  const matchedLiveEvents = activeEventsByCity[cityNormalized] || [];

  return {
    lead: {
      id: String(lead._id),
      husbandName: lead.husbandName,
      wifeName: lead.wifeName,
      surname: lead.surname,
      state: lead.state,
      city: lead.city,
      whatsappOptIn: Boolean(lead.whatsappOptIn),
      submissionCount: lead.submissionCount || 1,
      isRepeat: (lead.submissionCount || 1) > 1
    },
    matchedLiveEvents
  };
}

function buildAdminFilterQuery({ state, city, status, search } = {}) {
  const query = {};
  const normState = normalizeFilterToken(state);
  const normCity = normalizeFilterToken(city);

  if (normState) {
    const normalizedCanonicalState = normalizeStateValue(normState).toLowerCase();
    query.stateNormalized = normalizedCanonicalState;
  }
  if (normCity) {
    query.cityNormalized = normCity;
  }
  if (status && status !== 'all' && ALLOWED_LEAD_STATUSES.includes(String(status))) {
    query.status = String(status);
  }

  const cleanSearch = String(search || '').trim();
  if (cleanSearch) {
    const escaped = escapeRegex(cleanSearch);
    const digitsOnly = cleanSearch.replace(/\D/g, '');
    const orConditions = [
      { husbandName: { $regex: escaped, $options: 'i' } },
      { wifeName: { $regex: escaped, $options: 'i' } },
      { surname: { $regex: escaped, $options: 'i' } },
      { city: { $regex: escaped, $options: 'i' } },
      { state: { $regex: escaped, $options: 'i' } }
    ];
    if (digitsOnly) {
      orConditions.push({ phoneNumber: { $regex: escapeRegex(digitsOnly) } });
    } else {
      orConditions.push({ phoneNumber: { $regex: escaped, $options: 'i' } });
    }
    query.$or = orConditions;
  }

  return query;
}

export async function getAdminCityLeadsOverview(queryParams = {}) {
  const page = Math.max(1, Number.parseInt(queryParams.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(queryParams.limit, 10) || 25));
  const skip = (page - 1) * limit;

  const statusFilter =
    queryParams.status && queryParams.status !== 'all' && ALLOWED_LEAD_STATUSES.includes(String(queryParams.status))
      ? String(queryParams.status)
      : 'all';

  const statusMatch = statusFilter !== 'all' ? { status: statusFilter } : {};
  const stateFilterNorm = normalizeFilterToken(queryParams.state);
  const stateMatch = stateFilterNorm
    ? { ...statusMatch, stateNormalized: normalizeStateValue(stateFilterNorm).toLowerCase() }
    : { ...statusMatch };

  const listQuery = buildAdminFilterQuery({
    state: queryParams.state,
    city: queryParams.city,
    status: statusFilter,
    search: queryParams.search
  });

  const [leads, filteredTotal, overallCountsAgg, byStateAgg, byCityAgg] = await Promise.all([
    CityLead.find(listQuery)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CityLead.countDocuments(listQuery),
    CityLead.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]),
    CityLead.aggregate([
      { $match: statusMatch },
      {
        $group: {
          _id: '$stateNormalized',
          state: { $first: '$state' },
          totalLeads: { $sum: 1 },
          newCount: { $sum: { $cond: [{ $eq: ['$status', 'new'] }, 1, 0] } },
          contactedCount: { $sum: { $cond: [{ $eq: ['$status', 'contacted'] }, 1, 0] } },
          convertedCount: { $sum: { $cond: [{ $eq: ['$status', 'converted'] }, 1, 0] } },
          whatsappOptInCount: { $sum: { $cond: ['$whatsappOptIn', 1, 0] } },
          cities: { $addToSet: '$cityNormalized' },
          latestLeadAt: { $max: '$createdAt' }
        }
      },
      {
        $project: {
          _id: 0,
          stateNormalized: '$_id',
          state: 1,
          totalLeads: 1,
          newCount: 1,
          contactedCount: 1,
          convertedCount: 1,
          whatsappOptInCount: 1,
          cityCount: { $size: '$cities' },
          latestLeadAt: 1
        }
      },
      { $sort: { totalLeads: -1, state: 1 } }
    ]),
    CityLead.aggregate([
      { $match: stateMatch },
      {
        $group: {
          _id: {
            stateNormalized: '$stateNormalized',
            cityNormalized: '$cityNormalized'
          },
          state: { $first: '$state' },
          city: { $first: '$city' },
          totalLeads: { $sum: 1 },
          newCount: { $sum: { $cond: [{ $eq: ['$status', 'new'] }, 1, 0] } },
          contactedCount: { $sum: { $cond: [{ $eq: ['$status', 'contacted'] }, 1, 0] } },
          convertedCount: { $sum: { $cond: [{ $eq: ['$status', 'converted'] }, 1, 0] } },
          whatsappOptInCount: { $sum: { $cond: ['$whatsappOptIn', 1, 0] } },
          latestLeadAt: { $max: '$createdAt' }
        }
      },
      {
        $project: {
          _id: 0,
          stateNormalized: '$_id.stateNormalized',
          cityNormalized: '$_id.cityNormalized',
          state: 1,
          city: 1,
          totalLeads: 1,
          newCount: 1,
          contactedCount: 1,
          convertedCount: 1,
          whatsappOptInCount: 1,
          latestLeadAt: 1
        }
      },
      { $sort: { totalLeads: -1, city: 1 } }
    ])
  ]);

  const statusCounts = { all: 0, new: 0, contacted: 0, converted: 0, archived: 0 };
  for (const row of overallCountsAgg) {
    if (row?._id && Object.prototype.hasOwnProperty.call(statusCounts, row._id)) {
      statusCounts[row._id] = row.count;
      statusCounts.all += row.count;
    }
  }

  return {
    leads,
    pagination: {
      page,
      limit,
      total: filteredTotal,
      totalPages: Math.max(1, Math.ceil(filteredTotal / limit))
    },
    summary: {
      totalLeads: statusFilter === 'all' ? statusCounts.all : statusCounts[statusFilter] || 0,
      filteredTotal,
      uniqueStatesCount: byStateAgg.length,
      uniqueCitiesCount: byCityAgg.length,
      statusCounts,
      byState: byStateAgg,
      byCity: byCityAgg
    },
    catalog: {
      states: INDIAN_STATES,
      citiesByState: CITIES_BY_STATE
    }
  };
}

export async function updateCityLeadById(id, payload = {}) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const err = new Error('Invalid city lead identifier.');
    err.statusCode = 400;
    throw err;
  }

  const updateFields = {};
  if (payload.status !== undefined) {
    const nextStatus = String(payload.status).trim();
    if (!ALLOWED_LEAD_STATUSES.includes(nextStatus)) {
      const err = new Error('Invalid status value.');
      err.statusCode = 400;
      throw err;
    }
    updateFields.status = nextStatus;
  }

  if (payload.adminNotes !== undefined) {
    updateFields.adminNotes = String(payload.adminNotes || '').trim().slice(0, 1000);
  }

  if (payload.matchedEventId !== undefined) {
    updateFields.matchedEventId = payload.matchedEventId ? String(payload.matchedEventId).trim() : null;
  }

  const updated = await CityLead.findByIdAndUpdate(
    id,
    { $set: updateFields },
    { returnDocument: 'after' }
  ).lean();

  if (!updated) {
    const err = new Error('City lead not found.');
    err.statusCode = 404;
    throw err;
  }

  return updated;
}

export async function exportCityLeadsCsv(queryParams = {}) {
  const listQuery = buildAdminFilterQuery({
    state: queryParams.state,
    city: queryParams.city,
    status: queryParams.status,
    search: queryParams.search
  });

  const rows = await CityLead.find(listQuery)
    .sort({ stateNormalized: 1, cityNormalized: 1, createdAt: -1 })
    .limit(25000)
    .lean();

  const headers = [
    'Submitted Date (IST)',
    'State',
    'City',
    'Husband Name',
    'Wife Name',
    'Surname',
    'Phone Number',
    'WhatsApp Opt-In',
    'Status',
    'Submissions',
    'Admin Notes',
    'Source'
  ];

  const lines = [headers.map((h) => `"${sanitizeCsvCell(h)}"`).join(',')];
  for (const row of rows) {
    const cells = [
      formatIstDateTime(row.lastSubmittedAt || row.createdAt),
      row.state || '',
      row.city || '',
      row.husbandName || '',
      row.wifeName || '',
      row.surname || '',
      row.phoneNumber || '',
      row.whatsappOptIn ? 'YES' : 'NO',
      row.status || 'new',
      String(row.submissionCount || 1),
      row.adminNotes || '',
      row.source || 'public_request_show'
    ];
    lines.push(cells.map((cell) => `"${sanitizeCsvCell(cell)}"`).join(','));
  }

  const statePart = normalizeFilterToken(queryParams.state).replace(/[^a-z0-9]+/g, '_') || 'all_states';
  const cityPart = normalizeFilterToken(queryParams.city).replace(/[^a-z0-9]+/g, '_') || 'all_cities';
  const datePart = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

  return {
    csvContent: `\uFEFF${lines.join('\r\n')}`,
    filename: `city_leads_${statePart}_${cityPart}_${datePart}.csv`,
    count: rows.length
  };
}

export async function deleteCityLeadById(id, req = null) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const err = new Error('Invalid city lead identifier.');
    err.statusCode = 400;
    throw err;
  }

  const deleted = await CityLead.findByIdAndDelete(id).lean();
  if (!deleted) {
    const err = new Error('City lead not found.');
    err.statusCode = 404;
    throw err;
  }

  if (req) {
    void recordAuditLog({
      req,
      category: 'DATA_MANAGEMENT',
      action: 'DELETE_CITY_LEAD',
      entityType: 'CityLead',
      entityId: String(id),
      status: 'SUCCESS',
      summary: `Deleted city lead (${deleted.city}, ${deleted.state})`
    });
  }

  return deleted;
}
