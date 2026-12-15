import crypto from 'crypto';
import { OrganizerAgreement } from '../../models/OrganizerAgreement.js';
import { isEventAllowedForUser } from '../../middleware/auth.js';

/**
 * Agreements are contracts, so an agreement with no event is visible only to all-events admins.
 * Replies 403 and returns true when the admin may not see or change an agreement for this event.
 */
function denyAgreementEvent(req, res, eventId) {
  const allowed = eventId
    ? isEventAllowedForUser(req.user, String(eventId))
    : isEventAllowedForUser(req.user, '__every_event__');
  if (allowed) return false;
  res.status(403).json({
    error: eventId ? 'Access Denied: You are not assigned to this event.' : 'Access Denied: choose one of your events for this agreement.',
    code: eventId ? 'EVENT_NOT_ASSIGNED' : 'EVENT_REQUIRED'
  });
  return true;
}

function generateAgreementCode(city = 'EVENT') {
  const cleanCity = String(city || 'EVENT').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'EVNT';
  const year = new Date().getFullYear();
  const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `AGR-${cleanCity}-${year}-${randomHex}`;
}

export const getPublicAgreement = async (req, res) => {
  try {
    const { code } = req.params;
    if (!code) {
      return res.status(400).json({ error: 'Agreement code is required.' });
    }

    const agreement = await OrganizerAgreement.findOne({
      $or: [
        { agreementCode: code },
        ...(code.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: code }] : [])
      ]
    });

    if (!agreement) {
      return res.status(404).json({ error: 'Organizer Agreement not found or invalid link.' });
    }

    // Auto update status to VIEWED if it was in SENT state
    if (agreement.status === 'SENT') {
      agreement.status = 'VIEWED';
    }
    agreement.viewCount = (agreement.viewCount || 0) + 1;
    agreement.lastViewedAt = new Date();
    await agreement.save();

    return res.status(200).json({
      success: true,
      agreement
    });
  } catch (error) {
    console.error('Error fetching public agreement:', error);
    return res.status(500).json({ error: 'Failed to retrieve organizer agreement.' });
  }
};

export const agreeToPolicy = async (req, res) => {
  try {
    const { code } = req.params;
    const {
      signatoryName,
      signatoryDesignation,
      signatoryPhone,
      signature,
      language
    } = req.body;

    if (!signatoryName || !signatoryName.trim()) {
      return res.status(400).json({ error: 'Authorized Signatory Name is mandatory.' });
    }
    if (!signatoryDesignation || !signatoryDesignation.trim()) {
      return res.status(400).json({ error: 'Signatory Designation / Role is mandatory.' });
    }
    if (!signature || !signature.trim()) {
      return res.status(400).json({ error: 'Digital Signature is mandatory to accept policy.' });
    }

    const agreement = await OrganizerAgreement.findOne({
      $or: [
        { agreementCode: code },
        ...(code.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: code }] : [])
      ]
    });

    if (!agreement) {
      return res.status(404).json({ error: 'Organizer Agreement not found.' });
    }

    // If already signed, return existing agreement (idempotent)
    if (agreement.status === 'AGREED' && agreement.agreedAt) {
      return res.status(200).json({
        success: true,
        message: 'Agreement has already been officially accepted.',
        alreadyAgreed: true,
        agreement
      });
    }

    // Capture audit telemetry
    const forwarded = req.headers['x-forwarded-for'];
    const clientIp = typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.socket?.remoteAddress || '';
    const userAgent = String(req.headers['user-agent'] || '');

    agreement.status = 'AGREED';
    agreement.agreedAt = new Date();
    agreement.agreedSignatoryName = signatoryName.trim();
    agreement.agreedSignatoryDesignation = signatoryDesignation.trim();
    agreement.agreedSignatoryPhone = signatoryPhone ? signatoryPhone.trim() : agreement.organizerPhone;
    agreement.agreedSignatorySignature = signature.trim();
    agreement.agreedLanguage = ['gu', 'hi', 'en'].includes(language) ? language : 'gu';
    agreement.agreedIpAddress = clientIp;
    agreement.agreedUserAgent = userAgent;

    await agreement.save();

    return res.status(200).json({
      success: true,
      message: 'Event Booking Policy & Agreement successfully accepted and recorded.',
      agreement
    });
  } catch (error) {
    console.error('Error accepting organizer agreement:', error);
    return res.status(500).json({ error: 'Failed to record agreement acceptance.' });
  }
};

export const getAdminAgreements = async (req, res) => {
  try {
    const { search, status, eventId } = req.query;
    const filter = {};

    if (status && status !== 'ALL') {
      filter.status = status;
    }
    if (eventId) {
      if (denyAgreementEvent(req, res, eventId)) return;
      filter.eventId = eventId;
    } else if (!isEventAllowedForUser(req.user, '__every_event__')) {
      // "All" for an admin limited to some events = their events' agreements only.
      const assigned = (Array.isArray(req.user?.assignedEvents) ? req.user.assignedEvents : []).filter((e) => e && e !== 'all');
      filter.eventId = { $in: assigned };
    }
    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { agreementCode: { $regex: q, $options: 'i' } },
        { organizerName: { $regex: q, $options: 'i' } },
        { organizerRepresentative: { $regex: q, $options: 'i' } },
        { programName: { $regex: q, $options: 'i' } },
        { eventCity: { $regex: q, $options: 'i' } },
        { organizerPhone: { $regex: q, $options: 'i' } }
      ];
    }

    const agreements = await OrganizerAgreement.find(filter)
      .sort({ createdAt: -1 })
      .lean();

    // Stats
    const totalCount = await OrganizerAgreement.countDocuments();
    const agreedCount = await OrganizerAgreement.countDocuments({ status: 'AGREED' });
    const pendingCount = await OrganizerAgreement.countDocuments({ status: { $in: ['SENT', 'VIEWED'] } });
    const draftCount = await OrganizerAgreement.countDocuments({ status: 'DRAFT' });

    const totalAgreedFeeResult = await OrganizerAgreement.aggregate([
      { $match: { status: 'AGREED' } },
      { $group: { _id: null, total: { $sum: '$manishVaghasiyaFee' } } }
    ]);
    const totalAgreedFee = totalAgreedFeeResult[0]?.total || 0;

    return res.status(200).json({
      success: true,
      agreements,
      stats: {
        total: totalCount,
        agreed: agreedCount,
        pending: pendingCount,
        draft: draftCount,
        totalAgreedFee
      }
    });
  } catch (error) {
    console.error('Error fetching admin agreements:', error);
    return res.status(500).json({ error: 'Failed to retrieve agreements list.' });
  }
};

export const getAdminAgreementById = async (req, res) => {
  try {
    const { id } = req.params;
    const agreement = await OrganizerAgreement.findById(id);
    if (!agreement) {
      return res.status(404).json({ error: 'Agreement not found.' });
    }
    if (denyAgreementEvent(req, res, agreement.eventId)) return;
    return res.status(200).json({ success: true, agreement });
  } catch (error) {
    console.error('Error fetching agreement by id:', error);
    return res.status(500).json({ error: 'Failed to fetch agreement details.' });
  }
};

export const createAgreement = async (req, res) => {
  try {
    const body = req.body;
    if (denyAgreementEvent(req, res, body.eventId)) return;

    if (!body.programName || !body.organizerName || !body.eventDate || !body.eventVenue || !body.eventCity) {
      return res.status(400).json({
        error: 'Program Name, Organizer Name, Event Date, Event Venue, and Event City are mandatory.'
      });
    }

    const agreementCode = body.agreementCode && body.agreementCode.trim()
      ? body.agreementCode.trim()
      : generateAgreementCode(body.eventCity);

    const manishFee = Number(body.manishVaghasiyaFee) || 0;
    const advance = Number(body.advancePayment) || 0;
    const remaining = Number(body.remainingPayment) !== undefined && body.remainingPayment !== null && !isNaN(Number(body.remainingPayment))
      ? Number(body.remainingPayment)
      : Math.max(0, manishFee - advance);

    const kitCharge = Number(body.kitChargesPerCouple) || 0;
    const couples = Number(body.confirmedCouples) || 0;
    const totalKit = Number(body.totalKitCharges) || (kitCharge * couples);

    const agreement = new OrganizerAgreement({
      agreementCode,
      eventId: body.eventId || null,
      programName: body.programName.trim(),
      organizerName: body.organizerName.trim(),
      organizerRepresentative: body.organizerRepresentative ? body.organizerRepresentative.trim() : '',
      organizerPhone: body.organizerPhone ? body.organizerPhone.trim() : '',
      organizerEmail: body.organizerEmail ? body.organizerEmail.trim() : '',
      eventDate: body.eventDate.trim(),
      eventTime: body.eventTime ? body.eventTime.trim() : '8:30 PM',
      eventVenue: body.eventVenue.trim(),
      eventCity: body.eventCity.trim(),
      manishVaghasiyaFee: manishFee,
      transportationCharges: Number(body.transportationCharges) || 0,
      transportationNotes: body.transportationNotes || 'Organizer Responsibility / As Agreed',
      kitChargesPerCouple: kitCharge,
      confirmedCouples: couples,
      totalKitCharges: totalKit,
      advancePayment: advance,
      remainingPayment: remaining,
      hotelRoomsCount: Number(body.hotelRoomsCount) || 2,
      hotelBookingDuration: body.hotelBookingDuration || '1 Full Day (24 Hours) Compulsory',
      teamMembersCount: Number(body.teamMembersCount) || 5,
      soundRiderEnabled: body.soundRiderEnabled !== false,
      ledRiderEnabled: body.ledRiderEnabled !== false,
      mandatoryAcClause: body.mandatoryAcClause !== false,
      specialTerms: body.specialTerms || '',
      status: body.status || 'SENT',
      createdBy: req.user?.phone || req.user?.identifier || 'superadmin'
    });

    await agreement.save();

    return res.status(201).json({
      success: true,
      message: 'Organizer agreement created successfully.',
      agreement
    });
  } catch (error) {
    console.error('Error creating agreement:', error);
    if (error.code === 11000) {
      return res.status(400).json({ error: 'An agreement with this code already exists.' });
    }
    return res.status(500).json({ error: 'Failed to create agreement.' });
  }
};

export const updateAgreement = async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body;

    const agreement = await OrganizerAgreement.findById(id);
    if (!agreement) {
      return res.status(404).json({ error: 'Agreement not found.' });
    }
    if (denyAgreementEvent(req, res, agreement.eventId)) return;
    // Moving it to another event needs access to that event too.
    if (body.eventId !== undefined && denyAgreementEvent(req, res, body.eventId)) return;

    const updatableFields = [
      'programName', 'organizerName', 'organizerRepresentative', 'organizerPhone', 'organizerEmail',
      'eventDate', 'eventTime', 'eventVenue', 'eventCity', 'eventId',
      'manishVaghasiyaFee', 'transportationCharges', 'transportationNotes',
      'kitChargesPerCouple', 'confirmedCouples', 'totalKitCharges',
      'advancePayment', 'remainingPayment', 'hotelRoomsCount', 'hotelBookingDuration',
      'teamMembersCount', 'soundRiderEnabled', 'ledRiderEnabled', 'mandatoryAcClause',
      'specialTerms', 'status', 'agreementCode'
    ];

    updatableFields.forEach(field => {
      if (body[field] !== undefined) {
        agreement[field] = body[field];
      }
    });

    // Recalculate remaining payment if not explicitly given
    if (body.remainingPayment === undefined && (body.manishVaghasiyaFee !== undefined || body.advancePayment !== undefined)) {
      agreement.remainingPayment = Math.max(0, agreement.manishVaghasiyaFee - agreement.advancePayment);
    }

    await agreement.save();

    return res.status(200).json({
      success: true,
      message: 'Agreement updated successfully.',
      agreement
    });
  } catch (error) {
    console.error('Error updating agreement:', error);
    return res.status(500).json({ error: 'Failed to update agreement.' });
  }
};

export const deleteAgreement = async (req, res) => {
  try {
    const { id } = req.params;
    const target = await OrganizerAgreement.findById(id).select('eventId').lean();
    if (target && denyAgreementEvent(req, res, target.eventId)) return;
    const agreement = await OrganizerAgreement.findByIdAndDelete(id);
    if (!agreement) {
      return res.status(404).json({ error: 'Agreement not found.' });
    }
    return res.status(200).json({
      success: true,
      message: 'Agreement deleted successfully.'
    });
  } catch (error) {
    console.error('Error deleting agreement:', error);
    return res.status(500).json({ error: 'Failed to delete agreement.' });
  }
};
