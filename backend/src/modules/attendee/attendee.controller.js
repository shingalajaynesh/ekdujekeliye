import { findRegistrationsForUser } from '../auth/auth.service.js';
import { Pass } from '../../models/Pass.js';
import { eventService } from '../events/event.service.js';
import { qrPassService } from '../passes/qrPass.service.js';
import { formatToDDMMYYYY } from '../../utils/dateFormat.js';

function parseDateForComparison(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  // Handle DD-MM-YYYY
  const ddmmyyyy = dateStr.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (ddmmyyyy) {
    return new Date(Number(ddmmyyyy[3]), Number(ddmmyyyy[2]) - 1, Number(ddmmyyyy[1]));
  }
  // Handle YYYY-MM-DD
  const yyyymmdd = dateStr.match(/^(\d{4})[-/](\d{2})[-/](\d{2})$/);
  if (yyyymmdd) {
    return new Date(Number(yyyymmdd[1]), Number(yyyymmdd[2]) - 1, Number(yyyymmdd[3]));
  }
  const parsed = new Date(dateStr);
  return isNaN(parsed.getTime()) ? null : parsed;
}

function formatDisplayDate(dateStr) {
  const d = parseDateForComparison(dateStr);
  if (!d) return dateStr || 'Date TBA';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(d.getDate()).padStart(2, '0');
  const month = months[d.getMonth()];
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

/**
 * GET /api/attendee/dashboard
 * Return authenticated user's active passes, event history & attendance status
 */
export async function getAttendeeDashboard(req, res) {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized: Attendee login required.' });
    }

    const phone = user.phone || (user.identifier?.startsWith('91') ? user.identifier.slice(2) : '');
    const email = user.email || (user.identifier?.includes('@') ? user.identifier : '');

    const registrations = await findRegistrationsForUser({ phone, email });

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const processedItems = await Promise.all(
      registrations.map(async (reg) => {
        let event = null;
        if (reg.programId) {
          try {
            event = await eventService.getEventBySlug(reg.programId);
          } catch {}
        }

        const isApprovedOrPaid = reg.status === 'approved' || reg.payment?.status === 'captured';

        // Check or generate digital pass
        let pass = await Pass.findOne({
          $or: [
            { inquiryId: reg.inquiryId },
            { registrationId: reg._id }
          ]
        }).lean();

        if (!pass && isApprovedOrPaid) {
          try {
            pass = await qrPassService.ensurePass(reg, event);
          } catch (e) {
            console.warn('[AttendeeController] Failed to auto-ensure pass:', e.message);
          }
        }

        const rawEventDate = event?.date || reg.programDate || '';
        const parsedEventDate = parseDateForComparison(rawEventDate);
        const isPast = parsedEventDate ? parsedEventDate < todayStart : false;

        const coupleName = `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim() || 'Attendee Couple';

        const item = {
          inquiryId: reg.inquiryId,
          passId: pass?.passId || null,
          qrToken: pass?.qrToken || null,
          status: pass?.status || (isApprovedOrPaid ? 'ACTIVE' : (reg.status || 'pending').toUpperCase()),
          attendanceStatus: pass?.firstScannedAt ? 'ATTENDED' : 'AWAITING_ENTRY',
          firstScannedAt: pass?.firstScannedAt || null,
          coupleName,
          husbandName: reg.husbandName || '',
          wifeName: reg.wifeName || '',
          surname: reg.surname || '',
          couplePhoto: reg.couplePhoto || '/sample_couple.png',
          programId: reg.programId || '',
          programName: event?.name || reg.programName || 'Ek Duje Ke Liye - World Record Couple Seminar',
          programDate: formatToDDMMYYYY(rawEventDate) || '25-10-2026',
          programDateFormatted: formatDisplayDate(rawEventDate) || '25 Oct 2026',
          programTime: event?.time || reg.programTime || '8:30 PM',
          venue: event?.venue || reg.venue || 'Pandit Dindayal Upadhyay Indoor Stadium',
          venueAddress: event?.venueAddress || 'Athwalines, Surat, Gujarat 395007',
          zoneName: reg.zoneName || 'Couple Entry (2 Persons)',
          zonePrice: reg.zonePrice || reg.payment?.amount || 999,
          paymentStatus: reg.payment?.status || (isApprovedOrPaid ? 'captured' : 'pending'),
          isApprovedOrPaid,
          registeredAt: formatToDDMMYYYY(reg.createdAt) || '',
          passUrl: `/pass/${reg.inquiryId}`,
          inquiryUrl: `/inquiry/${reg.inquiryId}`
        };

        return { item, isPast };
      })
    );

    const activePasses = [];
    const pastEvents = [];

    for (const { item, isPast } of processedItems) {
      if (isPast && item.attendanceStatus === 'ATTENDED') {
        pastEvents.push(item);
      } else if (isPast) {
        pastEvents.push(item);
      } else {
        activePasses.push(item);
      }
    }

    const attendedCount = processedItems.filter(p => p.item.attendanceStatus === 'ATTENDED').length;

    return res.json({
      success: true,
      user: {
        name: user.name || (processedItems[0]?.item.coupleName) || 'Attendee',
        phone: user.phone || phone,
        email: user.email || email,
        role: user.role
      },
      summary: {
        totalRegistrations: registrations.length,
        activeTickets: activePasses.length,
        pastEventsCount: pastEvents.length,
        attendedCount
      },
      activePasses,
      pastEvents
    });
  } catch (err) {
    console.error('[getAttendeeDashboard Error]:', err);
    return res.status(500).json({ error: 'Server error retrieving attendee tickets.', details: err.message });
  }
}
