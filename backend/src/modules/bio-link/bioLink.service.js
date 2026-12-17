import fs from 'fs';
import path from 'path';
import { BioLink } from '../../models/BioLink.js';
import { Event } from '../../models/Event.js';
import { r2Provider } from '../../integrations/r2/r2.provider.js';
import crypto from 'crypto';
import { OFFICIAL_HELPLINE } from '../../config/helpline.js';

const DEFAULT_LINKS = [
  {
    id: 'link_ahmedabad_28_29nov_event',
    title: 'Ek Duje Ke Liye - Apno Ke Liye - 28/29 Nov - Ahmedabad',
    subtitle: 'Sardar Patel Auditorium, Nikol • 28 & 29 Nov (Afternoon & Night Seminars)',
    url: 'https://wowsly.com/events/apno-ke-liye/3748',
    badge: 'Ahmedabad • 28-29 Nov',
    icon: 'Calendar',
    thumbnailUrl: 'https://res.cloudinary.com/rh3wmfta/image/upload/v1793655984/linktree/ahmedabad_apno_ke_liye_28_29.jpg',
    group: 'Ahmedabad Event',
    city: 'Ahmedabad',
    isActive: true,
    isHighlighted: true,
    order: 0,
    clickCount: 0
  },
  {
    id: 'link_jamnagar_04dec_event',
    title: 'Ek Duje Ke Liye - 04 December - Jamnagar',
    subtitle: 'M.P. Shah Municipal Town Hall, Jamnagar • 04 December',
    url: 'https://wowsly.com/events/ek-duje-ke-liye---04-december---jamnagar/3601',
    badge: 'Jamnagar • 04 Dec',
    icon: 'Calendar',
    thumbnailUrl: 'https://res.cloudinary.com/rh3wmfta/image/upload/v1793271844/linktree/jamnagar_04dec_poster.jpg',
    group: 'Jamnagar Event',
    city: 'Jamnagar',
    isActive: true,
    isHighlighted: true,
    order: 1,
    clickCount: 0
  },
  {
    id: 'link_surat_06dec_event',
    title: 'Ek Duje Ke Liye - 06 December - Surat',
    subtitle: 'Sardar Patel Smruti Bhavan, Varachha • 06 December',
    url: 'https://www.ekdujekeliye.in/event/surat-6-december-2026',
    badge: 'Surat • 06 Dec',
    icon: 'Calendar',
    thumbnailUrl: '/images/linktree/surat.jpg',
    group: 'Surat Event',
    city: 'Surat',
    isActive: true,
    isHighlighted: true,
    order: 2,
    clickCount: 0
  },
  {
    id: 'link_rajkot_08dec_event',
    title: 'Ek Duje Ke Liye - 08 December - Rajkot',
    subtitle: 'Hemu Gadhvi Hall, Tagore Marg, Rajkot • 08 December',
    url: 'https://thanganat.co.in/events/ek-duje-k-liye-manish-vaghasiya?utm_source=whatsapp&utm_medium=social_share',
    badge: 'Rajkot • 08 Dec',
    icon: 'Calendar',
    thumbnailUrl: 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/linktree/rajkot_08dec.jpg',
    group: 'Rajkot Event',
    city: 'Rajkot',
    isActive: true,
    isHighlighted: true,
    order: 3,
    clickCount: 0
  },
  {
    id: 'link_surat_13dec_event',
    title: 'Ek Duje Ke Liye - 13 December - Surat',
    subtitle: 'Sanjeev Kumar Auditorium, Adajan • 13 December',
    url: 'https://www.ekdujekeliye.in/event/surat-13-december-2026',
    badge: 'Surat • 13 Dec',
    icon: 'Calendar',
    thumbnailUrl: '/images/linktree/surat.jpg',
    group: 'Surat Event',
    city: 'Surat',
    isActive: true,
    isHighlighted: true,
    order: 4,
    clickCount: 0
  },
  {
    id: 'link_ahmedabad_19dec_event',
    title: 'Ek Duje Ke Liye - Fornex - 19 Dec - Ahmedabad - Pandit Deendayal',
    subtitle: 'Pandit Deendayal Auditorium • 19 December',
    url: 'https://wowsly.com/events/ak-duje-ke-liye-by-manish-vaghasiya/3780',
    badge: 'Fornex • 19 Dec',
    icon: 'Calendar',
    thumbnailUrl: 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/linktree/ahmedabad_19dec_pandit_dindayal.jpg',
    group: 'Ahmedabad Event',
    city: 'Ahmedabad',
    isActive: true,
    isHighlighted: true,
    order: 5,
    clickCount: 0
  },
  {
    id: 'link_mehsana_25dec_event',
    title: 'Ek Duje Ke Liye - 25 December - Mehsana',
    subtitle: 'Pandit Deendayal Upadhyaya Town Hall, Mehsana • 25 December (8:30 PM - 11:45 PM)',
    url: 'https://ekaaevent.com/events/ek-duje-ke-liye-ekaa-event',
    badge: 'Mehsana • 25 Dec',
    icon: 'Calendar',
    thumbnailUrl: '/logo.png',
    group: 'Mehsana Event',
    city: 'Mehsana',
    isActive: true,
    isHighlighted: true,
    order: 6,
    clickCount: 0
  },
  {
    id: 'link_anand_27dec_event',
    title: 'Ek Duje Ke Liye - 27 December - Anand',
    subtitle: 'Anand • 27 December (2:00 PM - 6:00 PM)',
    url: 'https://www.instagram.com/p/Ded1RtVxYmA/',
    badge: 'Anand • 27 Dec',
    icon: 'Calendar',
    thumbnailUrl: '/logo.png',
    group: 'Anand Event',
    city: 'Anand',
    isActive: true,
    isHighlighted: true,
    order: 7,
    clickCount: 0
  },
  {
    id: 'link_whatsapp_inquiry',
    title: 'Official WhatsApp Helpline & Inquiries',
    subtitle: 'Direct WhatsApp assistance for passes and registrations',
    url: `https://wa.me/${OFFICIAL_HELPLINE.wa}?text=Hello%20Ek%20Duje%20Ke%20Liye%20Team`,
    badge: 'WhatsApp',
    icon: 'MessageCircle',
    thumbnailUrl: '/logo.png',
    group: 'Direct Support',
    city: 'All',
    isActive: true,
    isHighlighted: false,
    order: 8,
    clickCount: 0
  },
  {
    id: 'link_official_website',
    title: 'Ek Duje Ke Liye Official Website',
    subtitle: 'Explore full gallery, stories and seminars',
    url: 'https://www.ekdujekeliye.in',
    badge: 'Website',
    icon: 'Globe',
    thumbnailUrl: '/logo.png',
    group: 'Official',
    city: 'All',
    isActive: true,
    isHighlighted: false,
    order: 9,
    clickCount: 0
  }
];

export async function getOrCreateBioLinkDoc() {
  let doc = await BioLink.findOne({ slug: 'default' });
  if (!doc) {
    doc = await BioLink.create({
      slug: 'default',
      profileTitle: 'Ek Duje Ke Liye',
      profileTagline: 'by MANISH VAGHASIYA',
      profileBio: 'एक दूજે કે लिए ❤️ by \nMANISH VAGHASIYA\nપતિ-પત્ની કે બીચ પ્યાર, વિશ્વાસ ઔર\nમજબૂત રિશ્તે કી ગહરી સમજ।',
      avatarUrl: '/logo.png',
      socialLinks: {
        instagram: 'https://instagram.com/ekdujekeliye01',
        whatsapp: OFFICIAL_HELPLINE.wa,
        youtube: '',
        website: 'https://www.ekdujekeliye.in'
      },
      links: DEFAULT_LINKS,
      autoIncludeLiveEvents: true
    });
  }
  return doc;
}

export async function getPublicBioLinks() {
  const doc = await getOrCreateBioLinkDoc();

  // Strictly obey admin-controlled isActive flags without hardcoded exclusions
  const activeLinks = (doc.links || [])
    .filter((link) => Boolean(link.isActive))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  return {
    profileTitle: doc.profileTitle,
    profileTagline: doc.profileTagline,
    profileBio: doc.profileBio,
    avatarUrl: doc.avatarUrl,
    socialLinks: doc.socialLinks,
    links: activeLinks
  };
}

export async function getAdminBioLinkConfig() {
  const doc = await getOrCreateBioLinkDoc();
  return doc;
}

export async function updateAdminBioLinkConfig(payload = {}) {
  const doc = await getOrCreateBioLinkDoc();

  if (payload.profileTitle !== undefined) doc.profileTitle = String(payload.profileTitle).trim();
  if (payload.profileTagline !== undefined) doc.profileTagline = String(payload.profileTagline).trim();
  if (payload.profileBio !== undefined) doc.profileBio = String(payload.profileBio).trim();
  if (payload.avatarUrl !== undefined) doc.avatarUrl = String(payload.avatarUrl).trim();
  if (payload.socialLinks !== undefined && typeof payload.socialLinks === 'object') {
    doc.socialLinks = {
      instagram: payload.socialLinks.instagram !== undefined ? String(payload.socialLinks.instagram).trim() : doc.socialLinks.instagram,
      whatsapp: payload.socialLinks.whatsapp !== undefined ? String(payload.socialLinks.whatsapp).trim() : doc.socialLinks.whatsapp,
      youtube: payload.socialLinks.youtube !== undefined ? String(payload.socialLinks.youtube).trim() : doc.socialLinks.youtube,
      website: payload.socialLinks.website !== undefined ? String(payload.socialLinks.website).trim() : doc.socialLinks.website
    };
  }
  if (payload.autoIncludeLiveEvents !== undefined) {
    doc.autoIncludeLiveEvents = Boolean(payload.autoIncludeLiveEvents);
  }

  if (Array.isArray(payload.links)) {
    doc.links = payload.links.map((link, index) => ({
      id: link.id || `link_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      title: String(link.title || '').trim(),
      subtitle: String(link.subtitle || '').trim(),
      url: String(link.url || '').trim(),
      badge: String(link.badge || '').trim(),
      icon: link.icon || 'Ticket',
      thumbnailUrl: String(link.thumbnailUrl || '').trim(),
      group: String(link.group || 'Events').trim(),
      city: String(link.city || '').trim(),
      isActive: link.isActive !== undefined ? Boolean(link.isActive) : true,
      isHighlighted: Boolean(link.isHighlighted),
      order: link.order !== undefined ? Number(link.order) : index,
      clickCount: Number(link.clickCount || 0)
    }));
  }

  await doc.save();
  return doc;
}

export async function uploadBioLinkImage(fileBuffer, originalName = 'bio-image.png', mimeType = 'image/png') {
  const cleanName = String(originalName || 'bio-image.png').replace(/[^a-zA-Z0-9.-]/g, '_');
  const filename = `bio_${Date.now()}_${cleanName}`;
  const lower = cleanName.toLowerCase();
  const resolvedContentType = mimeType && mimeType.startsWith('image/')
    ? mimeType
    : lower.endsWith('.jpg') || lower.endsWith('.jpeg')
      ? 'image/jpeg'
      : lower.endsWith('.webp')
        ? 'image/webp'
        : 'image/png';

  if (r2Provider.enabled) {
    try {
      const publicUrl = await r2Provider.upload({
        data: fileBuffer,
        folder: 'linktree',
        filename,
        bucket: r2Provider.publicBucket,
        contentType: resolvedContentType
      });
      if (publicUrl) return publicUrl;
    } catch (r2Err) {
      console.warn('[BioLink] R2 image upload failed, falling back to local storage:', r2Err.message);
    }
  }

  const uploadsDir = path.resolve(process.cwd(), 'uploads', 'linktree');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const targetPath = path.join(uploadsDir, filename);
  fs.writeFileSync(targetPath, fileBuffer);
  return `/uploads/linktree/${filename}`;
}

export async function syncLiveEventsToBioLinks() {
  const doc = await getOrCreateBioLinkDoc();
  const existingUrls = new Set(
    (doc.links || []).flatMap((l) => {
      const u = (l.url || '').toLowerCase();
      return [u, u.replace(/^https?:\/\/[^/]+/, '')];
    })
  );

  // Fetch all non-test active upcoming events
  const events = await Event.find({
    status: { $in: ['upcoming', 'few_seats'] }
  }).sort({ date: 1 }).lean();

  const realEvents = events.filter(e => {
    const slug = (e.slug || '').toLowerCase();
    const name = (e.name || '').toLowerCase();
    return !slug.includes('test') && !slug.includes('isolation') && !name.includes('test');
  });

  let addedCount = 0;
  let currentMaxOrder = doc.links.reduce((max, l) => Math.max(max, l.order || 0), 0);

  for (const event of realEvents) {
    const eventUrl = event.externalRegistrationUrl || `/event/${event.slug || event._id}`;
    const cleanPath = eventUrl.replace(/^https?:\/\/[^/]+/, '').toLowerCase();
    if (!existingUrls.has(eventUrl.toLowerCase()) && !existingUrls.has(cleanPath)) {
      currentMaxOrder += 1;
      const isGrandFinale = event.isMegaEvent || event.isRecordAttempt || event.isGuinnessAttempt || (event.slug || '').includes('25-october');
      doc.links.push({
        id: `link_event_${event._id}`,
        title: `${event.name || 'Couple Seminar'} (${event.city || 'Gujarat'})`,
        subtitle: `₹${event.price?.toLocaleString('en-IN') || '1,500'} / Couple • ${event.venue || event.city || 'Gujarat'}`,
        url: eventUrl,
        badge: isGrandFinale ? 'Grand Finale' : 'Book Pass',
        icon: 'Ticket',
        // The event has no bannerImage field: use its poster, then hero image.
        thumbnailUrl: event.posterImage || event.heroImage || '/logo.png',
        group: isGrandFinale ? 'Grand Finale 2026' : (event.city ? `${event.city} Event` : 'Upcoming Events'),
        isActive: true,
        isHighlighted: isGrandFinale,
        order: currentMaxOrder,
        clickCount: 0
      });
      existingUrls.add(eventUrl.toLowerCase());
      addedCount += 1;
    }
  }

  if (addedCount > 0) {
    await doc.save();
  }

  return {
    addedCount,
    totalLinks: doc.links.length,
    doc
  };
}

export async function incrementBioLinkClick(linkId) {
  if (!linkId) return;
  await BioLink.updateOne(
    { slug: 'default', 'links.id': linkId },
    { $inc: { 'links.$.clickCount': 1 } }
  );
}
