import { Setting } from '../models/Setting.js';
import { Event } from '../models/Event.js';
import { BioLink } from '../models/BioLink.js';
import { OFFICIAL_HELPLINE, RETIRED_HELPLINE_REGEX, isRetiredPublicHelpline } from '../config/helpline.js';

/**
 * Idempotently replaces retired public helpline numbers (88666 32835, 92135 32835)
 * and the BioLink registration-support inquiry WhatsApp link with the single
 * official registration helpline (+91 98985 32835) on server startup or migration.
 */
export async function ensureOfficialHelplineInDb() {
  const results = { settingsUpdated: false, eventsUpdated: 0, bioLinksUpdated: 0 };

  // 1. Global & any Setting documents carrying supportPhone / supportWhatsapp
  const settings = await Setting.find({
    $or: [
      { key: 'global' },
      { supportPhone: { $regex: RETIRED_HELPLINE_REGEX } },
      { supportWhatsapp: { $regex: RETIRED_HELPLINE_REGEX } }
    ]
  });
  for (const setting of settings) {
    let changed = false;
    if (!setting.supportPhone || isRetiredPublicHelpline(setting.supportPhone)) {
      setting.supportPhone = OFFICIAL_HELPLINE.display;
      changed = true;
    }
    if (!setting.supportWhatsapp || isRetiredPublicHelpline(setting.supportWhatsapp)) {
      setting.supportWhatsapp = OFFICIAL_HELPLINE.display;
      changed = true;
    }
    if (changed) {
      await setting.save();
      results.settingsUpdated = true;
    }
  }

  // 2. Event contact fields (only rewrite retired numbers; keep blanks or custom overrides)
  const events = await Event.find({
    $or: [
      { contactPhone: { $regex: RETIRED_HELPLINE_REGEX } },
      { contactWhatsapp: { $regex: RETIRED_HELPLINE_REGEX } }
    ]
  });
  for (const ev of events) {
    let changed = false;
    if (isRetiredPublicHelpline(ev.contactPhone)) {
      ev.contactPhone = OFFICIAL_HELPLINE.raw10;
      changed = true;
    }
    if (isRetiredPublicHelpline(ev.contactWhatsapp)) {
      ev.contactWhatsapp = OFFICIAL_HELPLINE.wa;
      changed = true;
    }
    if (changed) {
      await ev.save();
      results.eventsUpdated += 1;
    }
  }

  // 3. BioLink registration-support inquiry CTA & social WhatsApp
  const bioDocs = await BioLink.find({});
  for (const doc of bioDocs) {
    let changed = false;
    if (Array.isArray(doc.links)) {
      for (const link of doc.links) {
        if (
          link.id === 'link_whatsapp_inquiry' &&
          typeof link.url === 'string' &&
          (link.url.includes('918320594829') || isRetiredPublicHelpline(link.url))
        ) {
          link.url = `https://wa.me/${OFFICIAL_HELPLINE.wa}?text=Hello%20Ek%20Duje%20Ke%20Liye%20Team`;
          changed = true;
        }
      }
    }
    if (
      doc.socialLinks &&
      typeof doc.socialLinks.whatsapp === 'string' &&
      (doc.socialLinks.whatsapp.includes('8320594829') || isRetiredPublicHelpline(doc.socialLinks.whatsapp))
    ) {
      doc.socialLinks.whatsapp = OFFICIAL_HELPLINE.wa;
      changed = true;
    }
    if (changed) {
      await doc.save();
      results.bioLinksUpdated += 1;
    }
  }

  return results;
}
