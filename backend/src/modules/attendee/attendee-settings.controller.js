import { Setting } from '../../models/Setting.js';
import { sections, portalSettings } from './attendee.policy.js';
export async function getPortalSettings(_req, res) {
  try {
    const doc = await Setting.findOne({ key: 'global' }).select('couplePortal').lean();
    res.json({ success: true, data: portalSettings(doc?.couplePortal) });
  } catch { res.status(500).json({ success: false, error: 'Unable to load portal settings.' }); }
}
export async function updatePortalSettings(req, res) {
  const body = req.body;
  if (!body || Object.keys(body).some(k => !['homeTitle', 'homeIntro', 'sectionOrder', 'hiddenSections'].includes(k))) return res.status(400).json({ error: 'Unsupported setting.' });
  for (const [key, max] of [['homeTitle', 120], ['homeIntro', 500]]) {
    if (typeof body[key] !== 'string' || !body[key].trim() || body[key].length > max || /\p{Extended_Pictographic}|<[^>]*>/u.test(body[key])) return res.status(400).json({ error: 'Use plain text without emoji for the home title and introduction.' });
  }
  if (!Array.isArray(body.sectionOrder) || body.sectionOrder.length !== sections.length || new Set(body.sectionOrder).size !== sections.length || body.sectionOrder.some(s => !sections.includes(s))) return res.status(400).json({ error: 'Include every section exactly once.' });
  if (!Array.isArray(body.hiddenSections) || body.hiddenSections.some(s => !['activities', 'memories', 'history'].includes(s))) return res.status(400).json({ error: 'Passes, payments, profile, home and support must remain accessible.' });
  try {
    const settings = { ...body, homeTitle: body.homeTitle.trim(), homeIntro: body.homeIntro.trim() };
    const updated = await Setting.findOneAndUpdate({ key: 'global' }, { $set: { couplePortal: settings } }, { new: true, runValidators: true }).lean();
    if (!updated) return res.status(409).json({ error: 'Configure global settings before editing the portal.' });
    res.json({ success: true, data: portalSettings(updated.couplePortal) });
  } catch { res.status(500).json({ error: 'Unable to save portal settings.' }); }
}

