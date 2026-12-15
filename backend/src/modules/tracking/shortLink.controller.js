import { FreeSeatLink } from '../../models/FreeSeatLink.js';
import { TrackingLink } from '../../models/TrackingLink.js';
import { getOct25Database } from '../../db/megaEventDb.js';
import { getCodeAliases } from './tracking.controller.js';

const SHORT_CODE = /^[a-z0-9_-]{2,40}$/i;

/**
 * Short link lookup: ekdujekeliye.in/<code> -> the page that link already uses.
 * Free-seat links go to /free-pass (that page shows a closed or full link itself);
 * active tracking links go to their event's registration page. Read-only: clicks are
 * counted by the destination page, so a click is never counted twice.
 */
export async function resolveShortLink(req, res) {
  const rawCode = String(req.params.code || '').trim();
  if (!SHORT_CODE.test(rawCode)) return res.status(404).json({ found: false });

  try {
    const lower = rawCode.toLowerCase();
    let freeSeat = await FreeSeatLink.findOne({ code: lower }).select('code').lean();
    if (!freeSeat) {
      freeSeat = await getOct25Database().FreeSeatLink.findOne({ code: lower }).select('code').lean().catch(() => null);
    }
    if (freeSeat) {
      return res.json({ found: true, type: 'free_seat', destination: `/free-pass?code=${encodeURIComponent(freeSeat.code)}` });
    }

    const link = await TrackingLink.findOne({ code: { $in: getCodeAliases(rawCode) }, status: 'ACTIVE' })
      .select('code programId targetZoneId allowedTiers')
      .lean();
    if (link?.programId) {
      const tiers = link.allowedTiers?.length ? link.allowedTiers : [link.targetZoneId].filter(Boolean);
      const tierParam = tiers.length === 1 ? `&tier=${encodeURIComponent(tiers[0])}` : '';
      return res.json({
        found: true,
        type: 'tracking',
        destination: `/event/${encodeURIComponent(link.programId)}?ref=${encodeURIComponent(link.code)}${tierParam}`
      });
    }

    return res.status(404).json({ found: false });
  } catch (err) {
    console.error('[resolveShortLink Error]:', err.message);
    return res.status(500).json({ found: false });
  }
}
